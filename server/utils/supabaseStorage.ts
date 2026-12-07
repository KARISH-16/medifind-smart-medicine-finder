import path from 'node:path';
import crypto from 'node:crypto';

export const DOCUMENT_BUCKET = 'medifind-documents';

function getStorageConfig(): { url: string; serviceRoleKey: string } {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for document uploads.'
    );
  }
  return { url, serviceRoleKey };
}

function storageHeaders(serviceRoleKey: string, contentType = 'application/json') {
  return {
    Authorization: `Bearer ${serviceRoleKey}`,
    apikey: serviceRoleKey,
    'Content-Type': contentType,
  };
}

export async function ensureDocumentBucket(): Promise<void> {
  const { url, serviceRoleKey } = getStorageConfig();
  const response = await fetch(
    `${url}/storage/v1/bucket/${encodeURIComponent(DOCUMENT_BUCKET)}`,
    { headers: storageHeaders(serviceRoleKey) }
  );

  if (response.ok) return;
  if (response.status !== 404) {
    const message = await response.text().catch(() => '');
    throw new Error(`Failed to inspect Supabase Storage bucket (${response.status}). ${message}`);
  }

  const createResponse = await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST',
    headers: storageHeaders(serviceRoleKey),
    body: JSON.stringify({
      id: DOCUMENT_BUCKET,
      name: DOCUMENT_BUCKET,
      public: false,
      file_size_limit: 5 * 1024 * 1024,
      allowed_mime_types: [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
      ],
    }),
  });

  if (!createResponse.ok) {
    const message = await createResponse.text().catch(() => '');
    throw new Error(`Failed to create Supabase Storage bucket (${createResponse.status}). ${message}`);
  }
}

export async function uploadDocument(
  bucketPath: 'pharmacy-licenses' | 'prescriptions',
  originalName: string,
  mimeType: string,
  buffer: Buffer
): Promise<{ storedPath: string; fileName: string }> {
  const { url, serviceRoleKey } = getStorageConfig();
  const ext = path.extname(originalName || '').toLowerCase();
  const safeExt = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'].includes(ext)
    ? ext
    : '';
  const fileName = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
  const storedPath = `${bucketPath}/${fileName}`;

  const response = await fetch(
    `${url}/storage/v1/object/${encodeURIComponent(DOCUMENT_BUCKET)}/${bucketPath}/${encodeURIComponent(fileName)}`,
    {
      method: 'PUT',
      headers: storageHeaders(serviceRoleKey, mimeType),
      body: new Uint8Array(buffer),
    }
  );

  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw new Error(`Failed to upload document to Supabase (${response.status}). ${message}`);
  }

  return { storedPath, fileName };
}

export async function createDocumentDownloadUrl(storedPath: string): Promise<string> {
  const { url, serviceRoleKey } = getStorageConfig();
  const objectPath = storedPath.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(
    `${url}/storage/v1/object/sign/${encodeURIComponent(DOCUMENT_BUCKET)}/${objectPath}`,
    {
      method: 'POST',
      headers: storageHeaders(serviceRoleKey),
      body: JSON.stringify({ expiresIn: 300 }),
    }
  );

  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw new Error(`Failed to authorize document download (${response.status}). ${message}`);
  }

  const data = await response.json() as { signedURL?: string; signedUrl?: string };
  const signedPath = data.signedURL || data.signedUrl;
  if (!signedPath) throw new Error('Supabase did not return a signed document URL.');
  return signedPath.startsWith('http') ? signedPath : `${url}${signedPath}`;
}
