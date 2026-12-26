import path from 'path';

/**
 * Resolves a persistent upload directory that survives Hostinger hbuilds/versions/<id> redeploys.
 */
export function getPersistentUploadDir(): string {
  if (process.env.UPLOAD_DIR) {
    return process.env.UPLOAD_DIR;
  }

  const cwd = process.cwd();
  const hbuildsMatch = cwd.match(/^(.*[/\\]hbuilds)[/\\](?:versions[/\\][^/\\]+|current)[/\\]nodejs$/i);
  if (hbuildsMatch && hbuildsMatch[1]) {
    return path.join(hbuildsMatch[1], 'persistent_uploads');
  }

  return path.join(cwd, 'public', 'uploads');
}

export function getPublicUploadDir(): string {
  return path.join(process.cwd(), 'public', 'uploads');
}
