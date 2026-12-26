import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

function getPersistentUploadsDir(): string {
  // Store outside versioned build folders when UPLOAD_DIR is configured, else public/uploads
  if (process.env.UPLOAD_DIR) {
    return process.env.UPLOAD_DIR;
  }
  return path.join(process.cwd(), 'public', 'uploads');
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const mimeType = file.type || '';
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

    try {
      const uploadDir = getPersistentUploadsDir();
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, fileName), buffer);

      // Also mirror into public/uploads if UPLOAD_DIR is custom so Next static / public lookup stays consistent
      if (process.env.UPLOAD_DIR) {
        try {
          const publicUploads = path.join(process.cwd(), 'public', 'uploads');
          await mkdir(publicUploads, { recursive: true });
          await writeFile(path.join(publicUploads, fileName), buffer);
        } catch {
          // Non-fatal; /uploads/[...filename] route serves from UPLOAD_DIR as well
        }
      }

      return NextResponse.json({ publicUrl: `/uploads/${fileName}`, mediaType: isVideo ? 'video' : 'image' });
    } catch (fsError: any) {
      if (isVideo) {
        return NextResponse.json(
          { error: `Could not store video on server disk: ${fsError.message}` },
          { status: 500 }
        );
      }
      console.warn('Filesystem write failed, using base64 fallback:', fsError.message);
      const base64 = buffer.toString('base64');
      return NextResponse.json({
        publicUrl: `data:${mimeType || 'image/jpeg'};base64,${base64}`,
        mediaType: 'image',
      });
    }
  } catch (error: any) {
    console.error('Upload Error:', error);
    return NextResponse.json({ error: `Failed to upload file: ${error.message}` }, { status: 500 });
  }
}
