import { NextResponse } from 'next/server';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get('email');

  try {
    await ensureStorefrontSchema();

    let query = 'SELECT * FROM orders';
    const params: any[] = [];

    if (email) {
      query +=
        " WHERE TRIM(LOWER(COALESCE(user_email, ''))) = TRIM(LOWER(?)) OR TRIM(LOWER(COALESCE(customer_email, ''))) = TRIM(LOWER(?))";
      params.push(email, email);
    }

    query += ' ORDER BY created_at DESC';
    const orders = (await mysql.query(query, params)) as any[];
    
    // Fetch items for each order (LEFT JOIN preserves line items even if a product is edited/removed)
    const ordersWithItems = await Promise.all((Array.isArray(orders) ? orders : []).map(async (order) => {
      const items = await mysql.query(`
        SELECT oi.*, COALESCE(p.name, 'Product') as name, COALESCE(oi.unit, p.unit) as unit, p.image_url
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
        ORDER BY oi.id ASC
      `, [order.id]);
      
      return {
        ...order,
        items: Array.isArray(items) ? items : []
      };
    }));

    return NextResponse.json(ordersWithItems, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Fetch orders error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const result = await mysql.insert('orders', {
      user_email: data.user_email,
      total_amount: data.total_amount,
      status: data.status || 'pending',
      items: JSON.stringify(data.items || []),
      shipping_address: typeof data.shipping_address === 'string' ? data.shipping_address : JSON.stringify(data.shipping_address || {})
    });
    return NextResponse.json({ id: (result as any).insertId });
  } catch (error) {
    console.error('Order Error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
