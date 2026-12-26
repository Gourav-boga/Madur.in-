import fs from 'fs';
import path from 'path';

/**
 * Finds the Hostinger `hbuilds` root directory anywhere in `process.cwd()` (or its realpath / parents),
 * regardless of whether Node starts inside `nodejs/`, `.next/standalone/`, or `current/`.
 */
export function findHbuildsRoot(): string | null {
  const candidates = [process.cwd()];
  try {
    const real = fs.realpathSync(process.cwd());
    if (real && real !== process.cwd()) candidates.push(real);
  } catch {
    // ignore realpath errors
  }

  for (const startPath of candidates) {
    // 1. Check if `hbuilds` is an ancestor in the path
    const match = startPath.match(/^(.*[/\\]hbuilds)(?:[/\\]|$)/i);
    if (match && match[1] && fs.existsSync(match[1])) {
      return match[1];
    }

    // 2. Check if `hbuilds` sits alongside or one level up (e.g. cwd is domain root or public_html)
    let dir = startPath;
    for (let i = 0; i < 4; i++) {
      const sibling = path.join(dir, 'hbuilds');
      if (fs.existsSync(sibling) && fs.statSync(sibling).isDirectory()) {
        return sibling;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  return null;
}

/**
 * Resolves a persistent upload directory that survives Hostinger `hbuilds/versions/<id>` redeploys.
 */
export function getPersistentUploadDir(): string {
  if (process.env.UPLOAD_DIR) {
    return process.env.UPLOAD_DIR;
  }

  const hbuildsRoot = findHbuildsRoot();
  if (hbuildsRoot) {
    return path.join(hbuildsRoot, 'persistent_uploads');
  }

  return path.join(process.cwd(), 'public', 'uploads');
}

export function getPublicUploadDir(): string {
  return path.join(process.cwd(), 'public', 'uploads');
}

/**
 * Searches older Hostinger `hbuilds/versions/<id>/nodejs/public/uploads` folders (newest first)
 * so files uploaded before a deploy are automatically recovered.
 */
export function findFileInPreviousVersions(safePath: string): string | null {
  const hbuildsRoot = findHbuildsRoot();
  if (!hbuildsRoot) return null;

  const versionsDir = path.join(hbuildsRoot, 'versions');
  if (!fs.existsSync(versionsDir)) return null;

  try {
    const entries = fs
      .readdirSync(versionsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => {
        const full = path.join(versionsDir, d.name);
        let mtime = 0;
        try {
          mtime = fs.statSync(full).mtimeMs;
        } catch {
          mtime = 0;
        }
        return { name: d.name, mtime };
      })
      .sort((a, b) => b.mtime - a.mtime);

    for (const entry of entries) {
      const candidate = path.join(versionsDir, entry.name, 'nodejs', 'public', 'uploads', safePath);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
      const standaloneCandidate = path.join(
        versionsDir,
        entry.name,
        'nodejs',
        '.next',
        'standalone',
        'public',
        'uploads',
        safePath
      );
      if (fs.existsSync(standaloneCandidate) && fs.statSync(standaloneCandidate).isFile()) {
        return standaloneCandidate;
      }
    }
  } catch {
    // ignore scan errors
  }

  return null;
}
