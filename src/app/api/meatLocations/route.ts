import { NextResponse } from 'next/server';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';

export async function GET(request: Request) {
  try {
    await ensureStorefrontSchema();
    const { searchParams } = new URL(request.url);
    const includeAll = searchParams.get('all') === '1';

    const sql = includeAll
      ? 'SELECT * FROM `meat_locations` ORDER BY `display_order` ASC, `name` ASC'
      : 'SELECT * FROM `meat_locations` WHERE `is_active` = 1 ORDER BY `display_order` ASC, `name` ASC';

    const rows = await mysql.query(sql);
    return NextResponse.json(Array.isArray(rows) ? rows : []);
  } catch (error: any) {
    console.error('Error fetching meat locations:', error);
    return NextResponse.json({ error: error.message || 'Failed to load locations' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureStorefrontSchema();
    const body = await request.json();

    // Support both bulk line-by-line additions and single-location creation
    if (Array.isArray(body.names)) {
      const area = typeof body.area === 'string' && body.area.trim() ? body.area.trim() : null;
      const isActive = body.is_active === false || body.is_active === 0 ? 0 : 1;
      const cleaned = body.names
        .map((n: unknown) => (typeof n === 'string' ? n.trim() : ''))
        .filter((n: string) => n.length > 0);

      if (cleaned.length === 0) {
        return NextResponse.json({ error: 'At least one community name is required' }, { status: 400 });
      }

      for (const name of cleaned) {
        await mysql.insert('meat_locations', {
          name,
          area,
          is_active: isActive,
          display_order: 0,
        });
      }
      return NextResponse.json({ success: true, added: cleaned.length });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return NextResponse.json({ error: 'Community name is required' }, { status: 400 });
    }

    const area = typeof body.area === 'string' && body.area.trim() ? body.area.trim() : null;
    const isActive = body.is_active === false || body.is_active === 0 ? 0 : 1;
    const displayOrder = Number.isFinite(Number(body.display_order)) ? Number(body.display_order) : 0;

    const result: any = await mysql.insert('meat_locations', {
      name,
      area,
      is_active: isActive,
      display_order: displayOrder,
    });

    return NextResponse.json({
      success: true,
      id: result?.insertId,
      name,
      area,
      is_active: isActive,
      display_order: displayOrder,
    });
  } catch (error: any) {
    console.error('Error creating meat location:', error);
    return NextResponse.json({ error: error.message || 'Failed to create location' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await ensureStorefrontSchema();
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: 'Location ID is required' }, { status: 400 });
    }

    const updateData: Record<string, any> = {};
    if (typeof body.name === 'string' && body.name.trim()) {
      updateData.name = body.name.trim();
    }
    if (body.area !== undefined) {
      updateData.area = typeof body.area === 'string' && body.area.trim() ? body.area.trim() : null;
    }
    if (body.is_active !== undefined) {
      updateData.is_active = body.is_active === true || body.is_active === 1 ? 1 : 0;
    }
    if (body.display_order !== undefined && Number.isFinite(Number(body.display_order))) {
      updateData.display_order = Number(body.display_order);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No fields provided to update' }, { status: 400 });
    }

    await mysql.update('meat_locations', updateData, 'id', id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error updating meat location:', error);
    return NextResponse.json({ error: error.message || 'Failed to update location' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureStorefrontSchema();
    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');
    const id = idParam ? Number(idParam) : null;

    if (!id) {
      return NextResponse.json({ error: 'Location ID is required' }, { status: 400 });
    }

    await mysql.remove('meat_locations', 'id', id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting meat location:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete location' }, { status: 500 });
  }
}
