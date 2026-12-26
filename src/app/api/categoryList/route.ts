import { NextResponse } from 'next/server';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';
import { categories as staticCategories } from '@/lib/data';

function normalizeVertical(val?: string | null): 'farm' | 'meat' {
  return val === 'meat' ? 'meat' : 'farm';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const vertical = searchParams.get('vertical');

  try {
    await ensureStorefrontSchema();

    let sql = 'SELECT * FROM categories';
    const params: any[] = [];

    if (vertical === 'farm' || vertical === 'meat') {
      sql += ' WHERE vertical = ?';
      params.push(vertical);
    }

    sql += ' ORDER BY display_order ASC, name ASC';
    const categories = await mysql.query(sql, params);

    if (Array.isArray(categories) && categories.length === 0 && !vertical) {
      return NextResponse.json(
        staticCategories.map((c, idx) => ({ ...c, vertical: 'farm', display_order: idx }))
      );
    }

    return NextResponse.json(categories);
  } catch (error) {
    console.error('API Categories Error:', error);
    if (vertical === 'meat') return NextResponse.json([]);
    return NextResponse.json(
      staticCategories.map((c, idx) => ({ ...c, vertical: 'farm', display_order: idx }))
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureStorefrontSchema();
    const data = await request.json();
    const parsedOrder = Number(data.display_order);
    const result = await mysql.insert('categories', {
      id: `cat_${Date.now()}`,
      name: data.name,
      image_url: data.image_url || '',
      vertical: normalizeVertical(data.vertical),
      display_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
    });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('API Categories POST Error:', error);
    return NextResponse.json({ error: error.message || 'Failed' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureStorefrontSchema();
    const data = await request.json();
    if (!data.id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const parsedOrder = Number(data.display_order);
    const result = await mysql.update(
      'categories',
      {
        name: data.name,
        image_url: data.image_url,
        vertical: normalizeVertical(data.vertical),
        display_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
      },
      'id',
      data.id
    );
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('API Categories PATCH Error:', error);
    return NextResponse.json({ error: error.message || 'Failed' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

  try {
    await mysql.remove('categories', 'id', id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('API Categories DELETE Error:', error);
    return NextResponse.json({ error: error.message || 'Failed' }, { status: 500 });
  }
}
