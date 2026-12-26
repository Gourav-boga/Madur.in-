import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';
import {
  findFileInPreviousVersions,
  getPersistentUploadDir,
  getPublicUploadDir,
} from '@/lib/uploads';

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.webp': return 'image/webp';
    case '.svg': return 'image/svg+xml';
    case '.gif': return 'image/gif';
    case '.mp4': return 'video/mp4';
    case '.webm': return 'video/webm';
    case '.mov': return 'video/quicktime';
    default: return 'application/octet-stream';
  }
}

function cacheIntoPersistentDir(safePath: string, buffer: Buffer) {
  try {
    const target = path.join(getPersistentUploadDir(), safePath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (!fs.existsSync(target)) {
      fs.writeFileSync(target, buffer);
    }
  } catch {
    // Non-fatal
  }
}

function resolveDiskFile(safePath: string): string | null {
  const persistentCandidate = path.join(getPersistentUploadDir(), safePath);
  if (fs.existsSync(persistentCandidate) && fs.statSync(persistentCandidate).isFile()) {
    return persistentCandidate;
  }

  const publicCandidate = path.join(getPublicUploadDir(), safePath);
  if (fs.existsSync(publicCandidate) && fs.statSync(publicCandidate).isFile()) {
    return publicCandidate;
  }

  // Recover files from previous Hostinger deploy folders and heal them into persistent_uploads
  const recoveredPath = findFileInPreviousVersions(safePath);
  if (recoveredPath) {
    try {
      const buf = fs.readFileSync(recoveredPath);
      cacheIntoPersistentDir(safePath, buf);
    } catch {
      // Non-fatal
    }
    return recoveredPath;
  }

  return null;
}

function serveBufferWithRange(
  buffer: Buffer,
  mimeType: string,
  rangeHeader: string | null
): NextResponse {
  const totalSize = buffer.length;

  if (rangeHeader && mimeType.startsWith('video/')) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;

      if (start >= totalSize || start > end) {
        return new NextResponse(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${totalSize}` },
        });
      }

      const slice = buffer.subarray(start, end + 1);
      return new NextResponse(new Uint8Array(slice), {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(slice.length),
          'Content-Type': mimeType,
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }
  }

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': mimeType,
      'Content-Length': String(totalSize),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string[] }> }
) {
  try {
    const resolvedParams = await params;
    const filenameParts = resolvedParams.filename || [];
    const relativePath = filenameParts.join('/');

    // Prevent path traversal
    const safePath = path.normalize(relativePath).replace(/^(\.\.[\/\\])+/, '');
    const rangeHeader = request.headers.get('range');

    const fullPath = resolveDiskFile(safePath);
    if (fullPath) {
      const stat = fs.statSync(fullPath);
      const totalSize = stat.size;
      const mimeType = getMimeType(fullPath);

      if (rangeHeader && mimeType.startsWith('video/')) {
        const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
        if (match) {
          const start = match[1] ? parseInt(match[1], 10) : 0;
          const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;

          if (start >= totalSize || start > end) {
            return new NextResponse(null, {
              status: 416,
              headers: { 'Content-Range': `bytes */${totalSize}` },
            });
          }

          const chunkSize = end - start + 1;
          const fd = fs.openSync(fullPath, 'r');
          const chunk = Buffer.alloc(chunkSize);
          fs.readSync(fd, chunk, 0, chunkSize, start);
          fs.closeSync(fd);

          return new NextResponse(new Uint8Array(chunk), {
            status: 206,
            headers: {
              'Content-Range': `bytes ${start}-${end}/${totalSize}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': String(chunkSize),
              'Content-Type': mimeType,
              'Cache-Control': 'public, max-age=86400',
            },
          });
        }
      }

      const fileBuffer = fs.readFileSync(fullPath);
      return serveBufferWithRange(fileBuffer, mimeType, null);
    }

    // Fallback: Check MySQL uploaded_media table and rehydrate to persistent disk
    try {
      await ensureStorefrontSchema();
      const lookupName = path.basename(safePath);
      const rows = await mysql.query(
        'SELECT `mime_type`, `data` FROM `uploaded_media` WHERE `filename` = ? LIMIT 1',
        [lookupName]
      );
      if (Array.isArray(rows) && rows.length > 0 && rows[0]?.data) {
        const buf = Buffer.isBuffer(rows[0].data) ? rows[0].data : Buffer.from(rows[0].data);
        const mimeType = rows[0].mime_type || getMimeType(lookupName);
        cacheIntoPersistentDir(safePath, buf);
        return serveBufferWithRange(buf, mimeType, rangeHeader);
      }
    } catch (dbErr: any) {
      console.warn('uploaded_media lookup skipped:', dbErr?.message);
    }

    return new NextResponse('File not found', { status: 404 });
  } catch (error) {
    console.error('Uploads route error:', error);
    return new NextResponse('Internal server error', { status: 500 });
  }
}
