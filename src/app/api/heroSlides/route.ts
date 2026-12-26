import { NextResponse } from 'next/server';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';

const DEFAULT_HERO_SLIDES = [
  {
    id: 'default-farm',
    image_url: '/hero/banner-fresh-farm.jpg',
    title: 'Fresh Farm, Delivered Pure',
    subtitle: 'Farm-fresh milk, eggs, honey, dry fruits & cold-pressed oils.',
    target_url: '/products?vertical=farm',
    cta_label: 'Shop Fresh Farm',
    isDefault: true,
  },
  {
    id: 'default-meat',
    image_url: '/hero/banner-fresh-meat.jpg',
    title: 'Fresh Meat, Delivered Fresh',
    subtitle: 'Farm-fresh chicken, goat & pottelu cuts. Hygienically packed.',
    target_url: '/products?vertical=meat',
    cta_label: 'Shop Fresh Meat',
    isDefault: true,
  },
  {
    id: 'default-pantry',
    image_url: '/hero/hero-1.png',
    title: 'Pure Ghee & Wood Pressed Oils',
    subtitle: 'Traditional Bilona ghee & natural pantry staples.',
    target_url: '/products',
    cta_label: 'Shop Now',
    isDefault: true,
  },
];

export async function GET() {
  try {
    await ensureStorefrontSchema();
    const slides = await mysql.query('SELECT * FROM hero_slides WHERE active = TRUE ORDER BY created_at DESC');
    if (!Array.isArray(slides) || slides.length === 0) {
      return NextResponse.json(DEFAULT_HERO_SLIDES);
    }
    return NextResponse.json(slides);
  } catch (error) {
    return NextResponse.json(DEFAULT_HERO_SLIDES);
  }
}

export async function POST(request: Request) {
  try {
    await ensureStorefrontSchema();
    const data = await request.json();
    const result = await mysql.insert('hero_slides', {
      image_url: data.image_url,
      title: data.title || '',
      subtitle: data.subtitle || '',
      target_url: data.target_url || '/products',
      cta_label: data.cta_label || 'Shop Now',
      active: true,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureStorefrontSchema();
    const data = await request.json();
    if (!data.id) return NextResponse.json({ error: 'ID required' }, { status: 400 });
    const result = await mysql.update(
      'hero_slides',
      {
        title: data.title ?? '',
        subtitle: data.subtitle ?? '',
        target_url: data.target_url || '/products',
        cta_label: data.cta_label || 'Shop Now',
      },
      'id',
      data.id
    );
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

  try {
    await mysql.remove('hero_slides', 'id', id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
