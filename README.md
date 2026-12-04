# Gallery Auto-Uploader

A web application that lets users grant folder access (desktop Chrome/Edge) or select multiple photos from their gallery (mobile/Safari) to automatically upload images in parallel batches to a Node.js server.

## Features
- **Folder Auto-Upload:** Uses the File System Access API (`showDirectoryPicker`) to recursively scan and upload all images inside a chosen folder.
- **Mobile & Cross-Browser Fallback:** Uses a multi-file image picker (`accept="image/*" multiple`) and drag-and-drop.
- **Controlled Parallel Uploads:** Uploads 3 files concurrently with a live progress bar and activity log.
- **Server Gallery View:** Displays uploaded images directly from the server with one-click delete support.

## Project Structure
```text
gallery-uploader/
├── package.json
├── server.js          # Express + Multer backend API
├── uploads/           # Uploaded images are saved here
└── public/
    ├── index.html     # Frontend layout
    ├── styles.css     # Responsive styling
    └── app.js         # Upload queue & gallery logic
```

## Quick Start

1. **Install Node.js** (v18+ recommended).
2. **Install dependencies:**
   ```bash
   cd gallery-uploader
   npm install
   ```
3. **Start the server:**
   ```bash
   npm start
   ```
4. Open **http://localhost:3000** in your browser.

## Browser Support Note
Browsers do not allow websites to silently access a device's photo gallery without user action. On desktop Chrome and Edge, clicking **Grant Folder Access & Upload All** lets you select a folder once to upload every image inside. On mobile browsers and Safari, the **Select Photos** button opens the native gallery picker.
