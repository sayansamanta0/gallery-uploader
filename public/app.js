const IMAGE_EXT = /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i;
const CONCURRENCY = 3;

const folderBtn = document.getElementById('folderBtn');
const filesBtn = document.getElementById('filesBtn');
const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const statusEl = document.getElementById('status');
const percentEl = document.getElementById('percent');
const progressBar = document.getElementById('progressBar');
const logEl = document.getElementById('log');
const galleryGrid = document.getElementById('galleryGrid');
const photoCount = document.getElementById('photoCount');
const refreshBtn = document.getElementById('refreshBtn');

// Hide folder access button on browsers that don't support File System Access API
if (!('showDirectoryPicker' in window)) {
  folderBtn.style.display = 'none';
}

function addLog(msg, type = 'ok') {
  const line = document.createElement('div');
  line.className = type === 'err' ? 'log-err' : 'log-ok';
  line.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  logEl.prepend(line);
}

function setUploadingState(isUploading) {
  folderBtn.disabled = isUploading;
  filesBtn.disabled = isUploading;
}

// Recursively collect all image files from a selected folder
async function collectImagesFromDir(dirHandle, files = []) {
  for await (const entry of dirHandle.values()) {
    if (entry.kind === 'file' && IMAGE_EXT.test(entry.name)) {
      files.push(await entry.getFile());
    } else if (entry.kind === 'directory') {
      await collectImagesFromDir(entry, files);
    }
  }
  return files;
}

// Upload a single file to the Node.js backend
async function uploadFile(file) {
  const formData = new FormData();
  formData.append('photo', file);

  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

// Upload queue with controlled concurrency
async function uploadAll(files) {
  const imageFiles = files.filter(
    (f) => (f.type && f.type.startsWith('image/')) || IMAGE_EXT.test(f.name)
  );

  if (!imageFiles.length) {
    statusEl.textContent = 'No image files found.';
    return;
  }

  setUploadingState(true);
  let completed = 0;
  let failed = 0;
  const total = imageFiles.length;

  progressBar.max = total;
  progressBar.value = 0;
  percentEl.textContent = '0%';
  statusEl.textContent = `Uploading 0 / ${total}...`;

  const queue = [...imageFiles];

  async function worker() {
    while (queue.length > 0) {
      const file = queue.shift();
      try {
        await uploadFile(file);
        completed++;
        addLog(`Uploaded: ${file.name}`, 'ok');
      } catch (err) {
        failed++;
        addLog(`Failed: ${file.name} (${err.message})`, 'err');
      }
      const processed = completed + failed;
      progressBar.value = processed;
      percentEl.textContent = `${Math.round((processed / total) * 100)}%`;
      statusEl.textContent = `Uploaded ${completed} / ${total} (Failed: ${failed})`;
    }
  }

  const workers = Array.from(
    { length: Math.min(CONCURRENCY, total) },
    () => worker()
  );
  await Promise.all(workers);

  statusEl.textContent = `Done. Uploaded: ${completed}, Failed: ${failed}`;
  setUploadingState(false);
  await loadGallery();
}

// Fetch and render uploaded images from the server
async function loadGallery() {
  try {
    const res = await fetch('/api/photos');
    const data = await res.json();
    const photos = data.photos || [];
    photoCount.textContent = photos.length;

    if (!photos.length) {
      galleryGrid.innerHTML = '<p class="empty-state">No photos uploaded yet.</p>';
      return;
    }

    galleryGrid.innerHTML = '';
    for (const photo of photos) {
      const card = document.createElement('div');
      card.className = 'photo-card';

      const img = document.createElement('img');
      img.src = photo.url;
      img.alt = photo.filename;
      img.loading = 'lazy';

      const delBtn = document.createElement('button');
      delBtn.className = 'photo-delete';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        await fetch(`/api/photos/${encodeURIComponent(photo.filename)}`, {
          method: 'DELETE'
        });
        await loadGallery();
      });

      card.appendChild(img);
      card.appendChild(delBtn);
      galleryGrid.appendChild(card);
    }
  } catch (err) {
    galleryGrid.innerHTML = '<p class="empty-state">Failed to load gallery.</p>';
  }
}

// Desktop folder access button
folderBtn.addEventListener('click', async () => {
  try {
    const dirHandle = await window.showDirectoryPicker({ mode: 'read' });
    statusEl.textContent = 'Scanning folder for images...';
    const files = await collectImagesFromDir(dirHandle);
    await uploadAll(files);
  } catch (err) {
    if (err.name !== 'AbortError') {
      statusEl.textContent = `Error: ${err.message}`;
    }
  }
});

// Mobile & fallback multi-file button
filesBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files);
  await uploadAll(files);
  fileInput.value = '';
});

// Drag & drop support
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const files = Array.from(e.dataTransfer.files);
  await uploadAll(files);
});

refreshBtn.addEventListener('click', loadGallery);

// Initial gallery load
loadGallery();
