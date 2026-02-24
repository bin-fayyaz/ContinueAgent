let directoryHandle;
let files = [];

const pickFolderBtn = document.getElementById('pickFolderBtn');
const pickFilesBtn = document.getElementById('pickFilesBtn');
const filePicker = document.getElementById('filePicker');
const backupBtn = document.getElementById('backupBtn');
const folderName = document.getElementById('folderName');
const statusEl = document.getElementById('status');
const fileListEl = document.getElementById('fileList');
const progressEl = document.getElementById('progress');
const sessionNameEl = document.getElementById('sessionName');
const capabilityHintEl = document.getElementById('capabilityHint');
const apiBaseEl = document.getElementById('apiBase');

const supportsFsAccess = typeof window.showDirectoryPicker === 'function';
const isSecure = window.isSecureContext;

if (!supportsFsAccess || !isSecure) {
  pickFolderBtn.disabled = true;
  capabilityHintEl.textContent = 'Folder Access API is unavailable in this browser/context. Use "Pick Files (Fallback)".';
}

pickFolderBtn.addEventListener('click', async () => {
  try {
    directoryHandle = await window.showDirectoryPicker({ mode: 'read' });
    files = await collectFiles(directoryHandle);

    folderName.textContent = `Selected folder: ${directoryHandle.name}`;
    statusEl.textContent = `Found ${files.length} file(s). Ready to upload.`;
    backupBtn.disabled = files.length === 0;
    renderFileList(files);
  } catch (error) {
    statusEl.textContent = `Permission was not granted. ${error?.message || ''}`.trim();
  }
});

pickFilesBtn.addEventListener('click', () => {
  filePicker.click();
});

filePicker.addEventListener('change', () => {
  files = Array.from(filePicker.files || []).map((file) => ({
    path: file.webkitRelativePath || file.name,
    file
  }));

  directoryHandle = undefined;
  folderName.textContent = files.length ? `Selected by fallback picker (${files.length} file(s)).` : 'No folder selected.';
  statusEl.textContent = files.length ? `Loaded ${files.length} file(s). Ready to upload.` : 'No files selected.';
  backupBtn.disabled = files.length === 0;
  renderFileList(files);
});

backupBtn.addEventListener('click', async () => {
  const selectedName = sessionNameEl.value.trim();
  const sessionId = selectedName || buildDefaultSessionName();

  if (!files.length) {
    statusEl.textContent = 'No files selected.';
    return;
  }

  const endpoint = `${resolveApiBase()}/backup`;

  progressEl.hidden = false;
  progressEl.value = 0;
  backupBtn.disabled = true;

  try {
    for (let i = 0; i < files.length; i += 1) {
      const item = files[i];
      const file = item.file || await item.handle.getFile();
      const contentBase64 = await fileToBase64(file);

      const response = await fetch(endpoint, {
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

    const finalizeResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, finalize: true, fileCount: files.length })
    });

    if (!finalizeResponse.ok) {
      throw new Error(`Finalize failed: ${await finalizeResponse.text()}`);
    }

    statusEl.textContent = `Backup completed. Session: ${sessionId}`;
  } catch (error) {
    statusEl.textContent = `Backup failed: ${error.message}`;
  } finally {
    backupBtn.disabled = false;
  }
});

function resolveApiBase() {
  const configured = apiBaseEl.value.trim().replace(/\/$/, '');
  if (configured) {
    return configured;
  }

  return '/.netlify/functions';
}

function buildDefaultSessionName() {
  const folderNameValue = directoryHandle?.name || 'backup';
  return `${folderNameValue}-${Date.now()}`;
}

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
