let directoryHandle;
let files = [];

const pickFolderBtn = document.getElementById('pickFolderBtn');
const backupBtn = document.getElementById('backupBtn');
const folderName = document.getElementById('folderName');
const statusEl = document.getElementById('status');
const fileListEl = document.getElementById('fileList');
const progressEl = document.getElementById('progress');
const sessionNameEl = document.getElementById('sessionName');

const supportsFsAccess = typeof window.showDirectoryPicker === 'function';
if (!supportsFsAccess) {
  pickFolderBtn.disabled = true;
  statusEl.textContent = 'This browser does not support folder access. Use latest Chromium-based browser.';
}

pickFolderBtn.addEventListener('click', async () => {
  try {
    directoryHandle = await window.showDirectoryPicker({ mode: 'read' });
    files = await collectFiles(directoryHandle);

    folderName.textContent = `Selected: ${directoryHandle.name}`;
    statusEl.textContent = `Found ${files.length} file(s). Ready to upload.`;
    backupBtn.disabled = files.length === 0;
    renderFileList(files);
  } catch (error) {
    statusEl.textContent = `Permission was not granted. ${error?.message || ''}`.trim();
  }
});

backupBtn.addEventListener('click', async () => {
  const sessionId = sessionNameEl.value.trim() || `${directoryHandle.name}-${Date.now()}`;

  if (!files.length) {
    statusEl.textContent = 'No files selected.';
    return;
  }

  progressEl.hidden = false;
  progressEl.value = 0;
  backupBtn.disabled = true;

  try {
    for (let i = 0; i < files.length; i += 1) {
      const item = files[i];
      const file = await item.handle.getFile();
      const contentBase64 = await fileToBase64(file);

      const response = await fetch('/.netlify/functions/backup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          relativePath: item.path,
          mimeType: file.type,
          lastModified: file.lastModified,
          contentBase64
        })
      });

      if (!response.ok) {
        const errorPayload = await response.text();
        throw new Error(`Upload failed for ${item.path}: ${errorPayload}`);
      }

      progressEl.value = Math.round(((i + 1) / files.length) * 100);
      statusEl.textContent = `Uploaded ${i + 1}/${files.length}: ${item.path}`;
    }

    await fetch('/.netlify/functions/backup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, finalize: true, fileCount: files.length })
    });

    statusEl.textContent = `Backup completed. Session: ${sessionId}`;
  } catch (error) {
    statusEl.textContent = `Backup failed: ${error.message}`;
  } finally {
    backupBtn.disabled = false;
  }
});

async function collectFiles(rootHandle, basePath = '') {
  const collected = [];

  for await (const [name, handle] of rootHandle.entries()) {
    const currentPath = basePath ? `${basePath}/${name}` : name;

    if (handle.kind === 'file') {
      collected.push({ path: currentPath, handle });
    } else if (handle.kind === 'directory') {
      const nested = await collectFiles(handle, currentPath);
      collected.push(...nested);
    }
  }

  return collected;
}

function renderFileList(items) {
  fileListEl.innerHTML = '';
  for (const item of items) {
    const li = document.createElement('li');
    li.textContent = item.path;
    fileListEl.appendChild(li);
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const [, base64 = ''] = String(reader.result).split(',');
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
