import { NextResponse } from "next/server";
import mysql from "@/lib/mysql";
import { ensureStorefrontSchema } from "@/lib/schema";
import { normalizeOrderStatus } from "@/lib/orderStatus";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  try {
    await ensureStorefrontSchema();

    if (id) {
      const order: any = await mysql.query("SELECT * FROM `orders` WHERE `id` = ?", [id]);
      if (!Array.isArray(order) || order.length === 0) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const items = await mysql.query(
        `
        SELECT oi.*, COALESCE(p.name, 'Product') as name, COALESCE(oi.unit, p.unit) as unit, p.image_url
        FROM \`order_items\` oi
        LEFT JOIN \`products\` p ON oi.product_id = p.id
        WHERE oi.order_id = ?
        ORDER BY oi.id ASC
      `,
        [id]
      );

      return NextResponse.json(
        { ...order[0], items: Array.isArray(items) ? items : [] },
        { headers: NO_STORE_HEADERS }
      );
    }

    const orders = (await mysql.query(
      "SELECT `o`.* FROM `orders` o ORDER BY `o`.`created_at` DESC"
    )) as any[];

    if (!Array.isArray(orders) || orders.length === 0) {
      return NextResponse.json([], { headers: NO_STORE_HEADERS });
    }

    const allItems = (await mysql.query(`
      SELECT oi.*, COALESCE(p.name, 'Product') as name, COALESCE(oi.unit, p.unit) as unit, p.image_url
      FROM \`order_items\` oi
      LEFT JOIN \`products\` p ON oi.product_id = p.id
      ORDER BY oi.id ASC
    `)) as any[];

    const itemsByOrder = new Map<string, any[]>();
    if (Array.isArray(allItems)) {
      for (const item of allItems) {
        const key = String(item.order_id);
        const list = itemsByOrder.get(key) || [];
        list.push(item);
        itemsByOrder.set(key, list);
      }
    }

    // Track repeat orders clearly per normalized phone / email key (oldest = #1, newest = #N)
    const chronoIdsByCustomer = new Map<string, string[]>();
    const ascending = [...orders].reverse();
    for (const o of ascending) {
      const cleanPhone = String(o.customer_phone || "").replace(/\D/g, "").slice(-10);
      const cleanEmail = String(o.customer_email || o.user_email || "").trim().toLowerCase();
      const customerKey = cleanPhone ? `p:${cleanPhone}` : cleanEmail ? `e:${cleanEmail}` : `id:${o.id}`;
      const list = chronoIdsByCustomer.get(customerKey) || [];
      list.push(String(o.id));
      chronoIdsByCustomer.set(customerKey, list);
    }

    const enriched = orders.map((o) => {
      const key = String(o.id);
      const items = itemsByOrder.get(key) || [];
      const cleanPhone = String(o.customer_phone || "").replace(/\D/g, "").slice(-10);
      const cleanEmail = String(o.customer_email || o.user_email || "").trim().toLowerCase();
      const customerKey = cleanPhone ? `p:${cleanPhone}` : cleanEmail ? `e:${cleanEmail}` : `id:${o.id}`;
      const seqList = chronoIdsByCustomer.get(customerKey) || [key];

      return {
        ...o,
        items,
        item_count: items.length,
        customer_key: customerKey,
        customer_order_index: seqList.indexOf(key) + 1,
        customer_order_total: seqList.length,
      };
    });

    return NextResponse.json(enriched, { headers: NO_STORE_HEADERS });
  } catch (error: any) {
    console.error("Fetch orders error:", error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureStorefrontSchema();
    const { id, status } = await request.json();
    if (!id) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }
    const normalizedStatus = normalizeOrderStatus(status);
    await mysql.query("UPDATE `orders` SET `status` = ? WHERE `id` = ?", [
      normalizedStatus,
      id,
    ]);
    const rows = (await mysql.query(
      "SELECT `id`, `status` FROM `orders` WHERE `id` = ? LIMIT 1",
      [id]
    )) as Array<{ id: number | string; status: string }>;
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json(
      { success: true, id: rows[0].id, status: rows[0].status || normalizedStatus },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  try {
    await mysql.query("DELETE FROM `orders` WHERE `id` = ?", [id]);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
