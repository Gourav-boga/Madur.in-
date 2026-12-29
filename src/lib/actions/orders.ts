"use server";

import mysql from "@/lib/mysql";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import {
  DEFAULT_MEAT_CUTOFF_TIME,
  formatDeliveryDateFriendly,
  getNowIST,
  isDeliveryDateOpen,
  isSundayISO,
  MeatDeliveryDateRow,
} from "@/lib/meatSchedule";

const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret-for-dev-only-change-this";

export async function placeOrderAction(orderData: {
  total_amount: number;
  shipping_address: string;
  payment_method: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  location_link?: string;
  meat_community?: string;
  meat_delivery_date?: string;
  block?: string;
  flat_number?: string;
  packing_note?: string;
  delivery_charge: number;
  items: {
    product_id: string;
    quantity: number;
    price: number;
    unit?: string;
  }[];
}) {
  try {
    // 1. Get user email from session cookie
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;
    
    if (!token) throw new Error("You must be logged in to place an order.");
    
    const decoded = jwt.verify(token, JWT_SECRET) as { email: string };
    const email = decoded.email.toLowerCase();

    // 2. Ensure Tables Exist (Self-healing)
    await mysql.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_email VARCHAR(255),
        customer_name VARCHAR(255),
        customer_name_old VARCHAR(255),
        customer_phone VARCHAR(20),
        customer_email VARCHAR(255),
        shipping_address TEXT,
        location_link TEXT,
        total_amount DECIMAL(10, 2),
        delivery_charge DECIMAL(10, 2) DEFAULT 0.00,
        payment_method VARCHAR(50),
        status VARCHAR(20) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await mysql.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT,
        product_id INT,
        quantity INT,
        price DECIMAL(10, 2),
        unit VARCHAR(50),
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
      )
    `);

    // Add columns if they missed in migration
    try {
      await mysql.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name VARCHAR(255)`);
      await mysql.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(20)`);
      await mysql.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email VARCHAR(255)`);
      await mysql.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS location_link TEXT`);
      await mysql.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_charge DECIMAL(10, 2) DEFAULT 0.00`);
      await mysql.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS meat_community VARCHAR(255) DEFAULT NULL`);
      await mysql.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS meat_delivery_date VARCHAR(32) DEFAULT NULL`);
    } catch (e) { /* ignore */ }

    if (orderData.meat_delivery_date) {
      const dateRows = (await mysql.query(
        "SELECT `id`, `delivery_date`, `label`, `cutoff_time`, `is_active` FROM `meat_delivery_dates` WHERE `delivery_date` = ? LIMIT 1",
        [orderData.meat_delivery_date]
      )) as MeatDeliveryDateRow[];
      const settingRows = (await mysql.query(
        "SELECT `key`, `value` FROM `settings` WHERE `key` IN ('meat_default_cutoff_time', 'meat_enable_all_sundays')"
      )) as Array<{ key: string; value: string }>;

      let defaultCutoff = DEFAULT_MEAT_CUTOFF_TIME;
      let enableAllSundays = false;
      for (const s of settingRows || []) {
        if (s.key === "meat_default_cutoff_time" && s.value) defaultCutoff = s.value;
        if (s.key === "meat_enable_all_sundays") {
          enableAllSundays = s.value === "1" || s.value === "true";
        }
      }

      const nowIST = getNowIST();
      let isAllowed = false;
      if (Array.isArray(dateRows) && dateRows.length > 0) {
        isAllowed = isDeliveryDateOpen(dateRows[0], nowIST, defaultCutoff);
      } else if (enableAllSundays && isSundayISO(orderData.meat_delivery_date)) {
        isAllowed = isDeliveryDateOpen(
          { delivery_date: orderData.meat_delivery_date, cutoff_time: null, is_active: 1 },
          nowIST,
          defaultCutoff
        );
      }

      if (!isAllowed) {
        return {
          success: false,
          error: "That Fresh Meat delivery date is no longer available. Please choose another available date.",
        };
      }
    }

    const meatMetaParts: string[] = [];
    if (orderData.meat_community) meatMetaParts.push(`Meat Community: ${orderData.meat_community}`);
    if (orderData.meat_delivery_date) {
      meatMetaParts.push(`Meat Delivery Date: ${formatDeliveryDateFriendly(orderData.meat_delivery_date)}`);
    }
    if (orderData.block) meatMetaParts.push(`Block: ${orderData.block}`);
    if (orderData.flat_number) meatMetaParts.push(`Flat/House: ${orderData.flat_number}`);
    if (orderData.packing_note) meatMetaParts.push(`Note: ${orderData.packing_note}`);

    const formattedShippingAddress =
      meatMetaParts.length > 0
        ? `[${meatMetaParts.join(" | ")}] ${orderData.shipping_address}`
        : orderData.shipping_address;

    // 3. Insert Order
    const orderResult: any = await mysql.insert('orders', {
      user_email: email,
      customer_name: orderData.customer_name,
      customer_phone: orderData.customer_phone,
      customer_email: orderData.customer_email,
      shipping_address: formattedShippingAddress,
      location_link: orderData.location_link,
      meat_community: orderData.meat_community || null,
      meat_delivery_date: orderData.meat_delivery_date || null,
      total_amount: orderData.total_amount,
      delivery_charge: orderData.delivery_charge,
      payment_method: orderData.payment_method,
      status: "pending"
    });

    const orderId = orderResult.insertId;

    // 3. Insert Order Items
    for (const item of orderData.items) {
      await mysql.insert('order_items', {
        order_id: orderId,
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.price,
        unit: item.unit
      });
    }

    // 4. Send Admin email alert immediately for COD orders (Online orders send after Razorpay verify)
    if (
      orderData.payment_method === "Cash on Delivery" ||
      orderData.payment_method.toLowerCase() === "cod"
    ) {
      try {
        const { sendAdminOrderNotification } = await import("@/lib/emailUtil");
        await sendAdminOrderNotification(orderId.toString(), "order", {
          customer_name: orderData.customer_name,
          customer_phone: orderData.customer_phone,
          shipping_address: formattedShippingAddress,
          total_amount: orderData.total_amount,
        });
      } catch (e) {
        console.warn("COD admin email alert skipped:", e);
      }
    }

    return { success: true, orderId: orderId.toString() };
  } catch (error: any) {
    console.error("Place order action error:", error);
    return { success: false, error: error.message || "Failed to place order." };
  }
}

