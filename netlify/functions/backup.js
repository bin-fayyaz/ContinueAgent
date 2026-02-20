const { getStore } = require('@netlify/blobs');

const store = getStore({ name: 'file-backups' });

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return response(204, '');
  }

  if (event.httpMethod !== 'POST') {
    return response(405, { error: 'Method not allowed' });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return response(400, { error: 'Invalid JSON body' });
  }

  const { sessionId, relativePath, contentBase64, mimeType, lastModified, finalize, fileCount } = payload;

  if (!sessionId) {
    return response(400, { error: 'sessionId is required' });
  }

  if (finalize) {
    const manifest = {
      sessionId,
      finalizedAt: new Date().toISOString(),
      fileCount: Number(fileCount || 0)
    };

    await store.set(`${sessionId}/manifest.json`, JSON.stringify(manifest, null, 2), {
      metadata: { kind: 'manifest' }
    });

    return response(200, { ok: true, manifest });
  }

  if (!relativePath || !contentBase64) {
    return response(400, { error: 'relativePath and contentBase64 are required for file uploads' });
  }

  const fileBuffer = Buffer.from(contentBase64, 'base64');
  const key = `${sessionId}/files/${relativePath}`;

  await store.set(key, fileBuffer, {
    metadata: {
      mimeType: mimeType || 'application/octet-stream',
      lastModified: String(lastModified || ''),
      source: 'backup-test-app'
    }
  });

  return response(200, { ok: true, key, bytes: fileBuffer.length });
};

function response(statusCode, body) {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type'
    },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  };
}
