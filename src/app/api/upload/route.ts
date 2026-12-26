import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';
import { getPersistentUploadDir, getPublicUploadDir } from '@/lib/uploads';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_DB_BACKUP_BYTES = 15 * 1024 * 1024; // Store backup in MySQL up to 15 MB

function inferMimeType(fileName: string, providedType?: string): string {
  if (providedType) return providedType;
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mov') return 'video/quicktime';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const mimeType = inferMimeType(file.name, file.type);
    const isVideo = mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);

    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json({ error: 'Video size must be 50 MB or less' }, { status: 400 });
    }
    if (!isVideo && file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Image size must be 15 MB or less' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '-').toLowerCase();
    const fileName = `${Date.now()}-${safeName}`;

    let savedToDisk = false;
    let savedToDb = false;

    // 1. Write to persistent Hostinger directory outside hbuilds/versions
    try {
      const persistentDir = getPersistentUploadDir();
      await mkdir(persistentDir, { recursive: true });
      await writeFile(path.join(persistentDir, fileName), buffer);
      savedToDisk = true;

      const publicDir = getPublicUploadDir();
      if (path.resolve(persistentDir) !== path.resolve(publicDir)) {
        try {
          await mkdir(publicDir, { recursive: true });
          await writeFile(path.join(publicDir, fileName), buffer);
        } catch {
          // Non-fatal; /uploads/[...filename] reads from persistentDir
        }
      }
    } catch (fsError: any) {
      console.warn('Disk upload write failed:', fsError?.message);
    }

    // 2. Also back up in MySQL uploaded_media so future Git redeploys can never lose the file
    if (buffer.length <= MAX_DB_BACKUP_BYTES) {
      try {
        await ensureStorefrontSchema();
        await mysql.query(
          'INSERT INTO `uploaded_media` (`filename`, `mime_type`, `data`, `size_bytes`) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE `mime_type` = VALUES(`mime_type`), `data` = VALUES(`data`), `size_bytes` = VALUES(`size_bytes`)',
          [fileName, mimeType, buffer, buffer.length]
        );
        savedToDb = true;
      } catch (dbErr: any) {
        console.warn('MySQL media backup skipped:', dbErr?.message);
      }
    }

    if (savedToDisk || savedToDb) {
      return NextResponse.json({
        publicUrl: `/uploads/${fileName}`,
        mediaType: isVideo ? 'video' : 'image',
        persistedTo: { disk: savedToDisk, db: savedToDb },
      });
    }

    if (isVideo) {
      return NextResponse.json(
        { error: 'Could not store video on server disk or database.' },
        { status: 500 }
      );
    }

    // Final fallback for small images only
    const base64 = buffer.toString('base64');
    return NextResponse.json({
      publicUrl: `data:${mimeType};base64,${base64}`,
      mediaType: 'image',
    });
  } catch (error: any) {
    console.error('Upload Error:', error);
    return NextResponse.json({ error: `Failed to upload file: ${error.message}` }, { status: 500 });
  }
}
