const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

// Configure multer disk storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${uniqueSuffix}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024 // 25 MB max per image
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Serve static frontend files and uploaded images
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadDir));

// Upload a single image
app.post('/api/upload', upload.single('photo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image file provided' });
  }
  res.json({
    status: 'ok',
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    url: `/uploads/${encodeURIComponent(req.file.filename)}`
  });
});

// List all uploaded images (newest first)
app.get('/api/photos', async (req, res) => {
  try {
    const entries = await fs.promises.readdir(uploadDir);
    const photos = [];

    for (const name of entries) {
      if (name === '.gitkeep' || name.startsWith('.')) continue;
      const fullPath = path.join(uploadDir, name);
      const stat = await fs.promises.stat(fullPath);
      if (stat.isFile()) {
        photos.push({
          filename: name,
          url: `/uploads/${encodeURIComponent(name)}`,
          size: stat.size,
          uploadedAt: stat.mtimeMs
        });
      }
    }

    photos.sort((a, b) => b.uploadedAt - a.uploadedAt);
    res.json({ photos });
  } catch (err) {
    res.status(500).json({ error: 'Failed to read uploads directory' });
  }
});

// Delete an uploaded image
app.delete('/api/photos/:filename', async (req, res) => {
  try {
    const safeFile = path.basename(req.params.filename);
    const targetPath = path.join(uploadDir, safeFile);

    if (!fs.existsSync(targetPath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    await fs.promises.unlink(targetPath);
    res.json({ status: 'deleted', filename: safeFile });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// Centralized error handler (including Multer errors)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message || 'Upload failed' });
  }
  next();
});

app.listen(PORT, () => {
  console.log(`Gallery Auto-Uploader running at http://localhost:${PORT}`);
});
