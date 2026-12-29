import { NextResponse } from "next/server";
import mysql from "@/lib/mysql";
import { getSession } from "@/lib/session";
import { ensureStorefrontSchema } from "@/lib/schema";
import type { SavedAddress } from "@/lib/addresses";

async function fetchUserAddresses(userEmail: string): Promise<SavedAddress[]> {
  const rows = await mysql.query<SavedAddress>(
    `SELECT * FROM \`user_addresses\` WHERE LOWER(\`user_email\`) = ? ORDER BY \`is_default\` DESC, \`updated_at\` DESC, \`id\` DESC`,
    [userEmail]
  );
  return Array.isArray(rows) ? rows : [];
}

function cleanStr(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await ensureStorefrontSchema();
    const userEmail = session.user.email.trim().toLowerCase();
    const addresses = await fetchUserAddresses(userEmail);
    return NextResponse.json(addresses);
  } catch (error: any) {
    console.error("GET /api/addresses error:", error);
    return NextResponse.json({ error: error.message || "Failed to load addresses" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await ensureStorefrontSchema();
    const userEmail = session.user.email.trim().toLowerCase();

    const body = await request.json();
    const label = cleanStr(body.label) || "Home";
    const fullName = cleanStr(body.full_name);
    const phone = cleanStr(body.phone);
    const address = cleanStr(body.address);
    const community = cleanStr(body.community) || null;
    const block = cleanStr(body.block) || null;
    const flatNumber = cleanStr(body.flat_number) || null;
    const locationLink = cleanStr(body.location_link) || null;

    if (!fullName || !phone || !address) {
      return NextResponse.json(
        { error: "Full name, phone number, and delivery address are required." },
        { status: 400 }
      );
    }

    const existing = await fetchUserAddresses(userEmail);
    const makeDefault = Boolean(body.is_default) || existing.length === 0 ? 1 : 0;

    if (makeDefault === 1) {
      await mysql.query("UPDATE `user_addresses` SET `is_default` = 0 WHERE LOWER(`user_email`) = ?", [
        userEmail,
      ]);
    }

    const result: any = await mysql.insert("user_addresses", {
      user_email: userEmail,
      label: label.slice(0, 60),
      full_name: fullName.slice(0, 255),
      phone: phone.slice(0, 25),
      address,
      community,
      block,
      flat_number: flatNumber,
      location_link: locationLink,
      is_default: makeDefault,
    });

    const addresses = await fetchUserAddresses(userEmail);
    return NextResponse.json({ success: true, id: result?.insertId, addresses });
  } catch (error: any) {
    console.error("POST /api/addresses error:", error);
    return NextResponse.json({ error: error.message || "Failed to save address" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await ensureStorefrontSchema();
    const userEmail = session.user.email.trim().toLowerCase();

    const body = await request.json();
    const id = Number(body.id);
    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "Valid address ID is required." }, { status: 400 });
    }

    const existingRows = await mysql.query<SavedAddress>(
      "SELECT * FROM `user_addresses` WHERE `id` = ? AND LOWER(`user_email`) = ? LIMIT 1",
      [id, userEmail]
    );
    if (!Array.isArray(existingRows) || existingRows.length === 0) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }
    const existing = existingRows[0];

    if (body.set_default_only) {
      await mysql.query("UPDATE `user_addresses` SET `is_default` = 0 WHERE LOWER(`user_email`) = ?", [
        userEmail,
      ]);
      await mysql.query(
        "UPDATE `user_addresses` SET `is_default` = 1 WHERE `id` = ? AND LOWER(`user_email`) = ?",
        [id, userEmail]
      );
      const addresses = await fetchUserAddresses(userEmail);
      return NextResponse.json({ success: true, addresses });
    }

    const label = cleanStr(body.label) || existing.label || "Home";
    const fullName = cleanStr(body.full_name);
    const phone = cleanStr(body.phone);
    const address = cleanStr(body.address);
    const community = cleanStr(body.community) || null;
    const block = cleanStr(body.block) || null;
    const flatNumber = cleanStr(body.flat_number) || null;
    const locationLink = cleanStr(body.location_link) || null;

    if (!fullName || !phone || !address) {
      return NextResponse.json(
        { error: "Full name, phone number, and delivery address are required." },
        { status: 400 }
      );
    }

    const wantsDefault = body.is_default !== undefined ? Boolean(body.is_default) : Boolean(existing.is_default);

    if (wantsDefault) {
      await mysql.query("UPDATE `user_addresses` SET `is_default` = 0 WHERE LOWER(`user_email`) = ?", [
        userEmail,
      ]);
    }

    await mysql.query(
      `UPDATE \`user_addresses\`
       SET \`label\` = ?, \`full_name\` = ?, \`phone\` = ?, \`address\` = ?,
           \`community\` = ?, \`block\` = ?, \`flat_number\` = ?, \`location_link\` = ?,
           \`is_default\` = ?
       WHERE \`id\` = ? AND LOWER(\`user_email\`) = ?`,
      [
        label.slice(0, 60),
        fullName.slice(0, 255),
        phone.slice(0, 25),
        address,
        community,
        block,
        flatNumber,
        locationLink,
        wantsDefault ? 1 : 0,
        id,
        userEmail,
      ]
    );

    // Ensure at least one default address remains if the user unchecked default on the only default row
    let addresses = await fetchUserAddresses(userEmail);
    if (addresses.length > 0 && !addresses.some((a) => Boolean(a.is_default))) {
      await mysql.query("UPDATE `user_addresses` SET `is_default` = 1 WHERE `id` = ?", [
        addresses[0].id,
      ]);
      addresses = await fetchUserAddresses(userEmail);
    }

    return NextResponse.json({ success: true, addresses });
  } catch (error: any) {
    console.error("PATCH /api/addresses error:", error);
    return NextResponse.json({ error: error.message || "Failed to update address" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await ensureStorefrontSchema();
    const userEmail = session.user.email.trim().toLowerCase();

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "Valid address ID is required." }, { status: 400 });
    }

    const existingRows = await mysql.query<{ id: number; is_default: number }>(
      "SELECT `id`, `is_default` FROM `user_addresses` WHERE `id` = ? AND LOWER(`user_email`) = ? LIMIT 1",
      [id, userEmail]
    );
    if (!Array.isArray(existingRows) || existingRows.length === 0) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }
    const wasDefault = Boolean(existingRows[0].is_default);

    await mysql.query("DELETE FROM `user_addresses` WHERE `id` = ? AND LOWER(`user_email`) = ?", [
      id,
      userEmail,
    ]);

    let addresses = await fetchUserAddresses(userEmail);
    if (wasDefault && addresses.length > 0 && !addresses.some((a) => Boolean(a.is_default))) {
      await mysql.query("UPDATE `user_addresses` SET `is_default` = 1 WHERE `id` = ?", [
        addresses[0].id,
      ]);
      addresses = await fetchUserAddresses(userEmail);
    }

    return NextResponse.json({ success: true, addresses });
  } catch (error: any) {
    console.error("DELETE /api/addresses error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete address" }, { status: 500 });
  }
}
