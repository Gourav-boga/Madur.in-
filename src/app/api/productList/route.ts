import { NextResponse } from 'next/server';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';
import { parseUnitPrices } from '@/lib/productUnits';

import { products as staticProducts } from '@/lib/data';

function serializeUnitPrices(val: unknown): string | null {
  const cleaned = parseUnitPrices(val);
  return Object.keys(cleaned).length > 0 ? JSON.stringify(cleaned) : null;
}

function normalizeSectionTag(val?: string | null): 'farm_new' | 'meat_new' | 'running' {
  if (val === 'farm_new' || val === 'meat_new' || val === 'running') return val;
  return 'running';
}

function serializeGalleryUrls(val: unknown): string | null {
  if (!val) return null;
  if (Array.isArray(val)) {
    const cleaned = val.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
    return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
  }
  if (typeof val === 'string' && val.trim().length > 0) return val.trim();
  return null;
}

function parseGalleryUrls(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === 'string' && u.trim().length > 0) : [];
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const category = searchParams.get('category');
  const search = searchParams.get('search');
  const limit = searchParams.get('limit');
  const isPopular = searchParams.get('is_popular');
  const vertical = searchParams.get('vertical');
  const sectionTag = searchParams.get('section_tag');

  try {
    await ensureStorefrontSchema();

    if (id) {
      const rows = (await mysql.query(
        `
        SELECT p.*, p.original_price, c.name as category_name, COALESCE(c.vertical, 'farm') as vertical
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.id = ?
        LIMIT 1
      `,
        [id]
      )) as any[];

      if (Array.isArray(rows) && rows.length > 0) {
        const p = rows[0];
        return NextResponse.json({
          ...p,
          is_out_of_stock: !p.is_available,
          gallery_urls: parseGalleryUrls(p.gallery_urls),
          unit_prices: parseUnitPrices(p.unit_prices),
        });
      }

      const staticMatch = staticProducts.find((p: any) => String(p.id) === String(id));
      if (staticMatch) {
        return NextResponse.json(staticMatch);
      }

      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    let sql = `
      SELECT p.*, p.original_price, c.name as category_name, COALESCE(c.vertical, 'farm') as vertical
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (category) {
      sql += ` AND c.name = ?`;
      params.push(category);
    }

    if (vertical === 'farm' || vertical === 'meat') {
      sql += ` AND COALESCE(c.vertical, 'farm') = ?`;
      params.push(vertical);
    }

    if (sectionTag === 'farm_new' || sectionTag === 'meat_new' || sectionTag === 'running') {
      sql += ` AND p.section_tag = ?`;
      params.push(sectionTag);
    }

    if (isPopular) {
      sql += ` AND p.is_popular = ?`;
      params.push(isPopular === '1' || isPopular === 'true' ? 1 : 0);
    }

    if (search) {
      sql += ` AND (p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ` ORDER BY p.created_at DESC`;

    if (limit) {
      const parsedLimit = parseInt(limit, 10);
      if (!isNaN(parsedLimit) && parsedLimit > 0) {
        sql += ` LIMIT ?`;
        params.push(parsedLimit);
      }
    }

    const products = await mysql.query(sql, params);

    if (Array.isArray(products) && products.length === 0 && !vertical && !sectionTag && !category && !search && !isPopular) {
      return NextResponse.json(staticProducts.slice(0, limit ? parseInt(limit, 10) : staticProducts.length));
    }

    const mapped = (products as any[]).map((p) => ({
      ...p,
      is_out_of_stock: !p.is_available,
      gallery_urls: parseGalleryUrls(p.gallery_urls),
      unit_prices: parseUnitPrices(p.unit_prices),
    }));

    return NextResponse.json(mapped);
  } catch (error) {
    console.error('API Products Error:', error);
    if (vertical === 'meat' || sectionTag === 'meat_new') {
      return NextResponse.json([]);
    }
    return NextResponse.json(limit ? staticProducts.slice(0, parseInt(limit, 10)) : staticProducts);
  }
}

export async function POST(request: Request) {
  try {
    await ensureStorefrontSchema();
    const data = await request.json();
    const result = await mysql.insert('products', {
      name: data.name,
      category_id: data.category_id,
      price: data.price,
      original_price: data.original_price || null,
      image_url: data.image_url,
      description: data.description,
      unit: data.unit,
      unit_prices: serializeUnitPrices(data.unit_prices),
      is_available: !data.is_out_of_stock,
      is_popular: data.is_popular ? 1 : 0,
      section_tag: normalizeSectionTag(data.section_tag),
      badge_text: data.badge_text?.trim() || null,
      gallery_urls: serializeGalleryUrls(data.gallery_urls),
      video_url: data.video_url?.trim() || null,
    });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('API Products POST Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create product' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureStorefrontSchema();
    const data = await request.json();
    const { id, ...updateData } = data;

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const result = await mysql.update(
      'products',
      {
        name: updateData.name,
        category_id: updateData.category_id,
        price: updateData.price,
        original_price: updateData.original_price || null,
        image_url: updateData.image_url,
        description: updateData.description,
        unit: updateData.unit,
        unit_prices: serializeUnitPrices(updateData.unit_prices),
        is_available: !updateData.is_out_of_stock,
        is_popular: updateData.is_popular ? 1 : 0,
        section_tag: normalizeSectionTag(updateData.section_tag),
        badge_text: updateData.badge_text?.trim() || null,
        gallery_urls: serializeGalleryUrls(updateData.gallery_urls),
        video_url: updateData.video_url?.trim() || null,
      },
      'id',
      id
    );

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('API Products PATCH Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

  try {
    await mysql.remove('products', 'id', id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('API Products DELETE Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete product' }, { status: 500 });
  }
}
