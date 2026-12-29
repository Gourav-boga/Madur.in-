import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDeliveryDateFriendly } from "./meatSchedule";

export interface AdminOrderItem {
  id?: string | number;
  product_id?: string | number;
  name: string;
  unit?: string | null;
  quantity: number;
  price: number;
  image_url?: string | null;
}

export interface AdminOrderRecord {
  id: string | number;
  user_email?: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  shipping_address?: string;
  location_link?: string | null;
  meat_community?: string | null;
  meat_delivery_date?: string | null;
  total_amount: number;
  delivery_charge?: number;
  payment_method?: string;
  status?: string;
  created_at: string;
  item_count?: number;
  customer_key?: string;
  customer_order_index?: number;
  customer_order_total?: number;
  items?: AdminOrderItem[];
}

export function getISTDateISO(dateInput: string | Date): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function getISTTodayAndOffsets(): { today: string; yesterday: string; tomorrow: string } {
  const now = new Date();
  const today = getISTDateISO(now);
  const [y, m, day] = today.split("-").map(Number);
  const baseUtc = Date.UTC(y, m - 1, day);
  return {
    today,
    yesterday: new Date(baseUtc - 86400000).toISOString().slice(0, 10),
    tomorrow: new Date(baseUtc + 86400000).toISOString().slice(0, 10),
  };
}

export function formatISTDateTime(dateInput: string): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return dateInput;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function normalizeWhatsAppDigits(phone?: string | null): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

/**
 * Builds a direct customer WhatsApp chat URL containing order details & shared location link.
 */
export function buildCustomerWhatsAppUrl(order: AdminOrderRecord): string {
  const waDigits = normalizeWhatsAppDigits(order.customer_phone);
  const itemsText = (order.items || [])
    .map((it) => `• ${it.name} (${it.unit || "unit"}) x ${it.quantity} = Rs.${Math.floor(Number(it.price) * Number(it.quantity))}`)
    .join("\n");

  const lines = [
    `Hello ${order.customer_name || "Customer"}, update regarding your MADUR.IN Order #${order.id}:`,
    order.meat_community ? `Community: ${order.meat_community}` : "",
    order.meat_delivery_date ? `Delivery Date: ${formatDeliveryDateFriendly(order.meat_delivery_date)}` : "",
    itemsText ? `\nItems:\n${itemsText}` : "",
    `\nPaid/Total: Rs.${Math.floor(Number(order.total_amount || 0))} (${order.payment_method || "Order"})`,
    `Address: ${order.shipping_address || "-"}`,
    order.location_link ? `Shared Location: ${order.location_link}` : "",
  ].filter(Boolean);

  const encoded = encodeURIComponent(lines.join("\n"));
  return waDigits ? `https://wa.me/${waDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function normalizeProductImageUrl(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("data:") || url.startsWith("/")) return url;
  if (url.startsWith("http")) return `/api/admin/proxy-image?url=${encodeURIComponent(url)}`;
  return `/${url}`;
}

/**
 * Loads an image URL as a compressed JPEG Data URL in browser canvas so jsPDF can embed it cleanly without CORS issues.
 */
async function loadImageAsDataUrl(url?: string | null): Promise<string | null> {
  const resolved = normalizeProductImageUrl(url);
  if (!resolved) return null;
  if (resolved.startsWith("data:image/jpeg") || resolved.startsWith("data:image/png")) {
    return resolved;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 4000);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 96;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };

    img.src = resolved;
  });
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Exports filtered orders into a styled 2-sheet Excel (.xlsx) workbook with clickable URLs.
 */
export async function exportOrdersToExcel(orders: AdminOrderRecord[], filterLabel: string, fileSlug: string) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "MADUR.IN Admin";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Orders Detail");
  sheet.columns = [
    { header: "Order ID", key: "orderId", width: 12 },
    { header: "Customer Sequence", key: "seq", width: 18 },
    { header: "Order Date & Time (IST)", key: "createdAt", width: 22 },
    { header: "Customer Name", key: "customerName", width: 22 },
    { header: "Contact Number", key: "phone", width: 16 },
    { header: "Email", key: "email", width: 24 },
    { header: "Meat Community", key: "community", width: 24 },
    { header: "Delivery Date", key: "deliveryDate", width: 18 },
    { header: "Delivery Address", key: "address", width: 38 },
    { header: "Location Map Link", key: "mapLink", width: 24 },
    { header: "WhatsApp Redirect", key: "waLink", width: 24 },
    { header: "Product Name", key: "productName", width: 28 },
    { header: "Weight / Unit", key: "unit", width: 14 },
    { header: "Qty", key: "qty", width: 8 },
    { header: "Unit Price (INR)", key: "unitPrice", width: 15 },
    { header: "Line Total (INR)", key: "lineTotal", width: 15 },
    { header: "Delivery Charge (INR)", key: "deliveryCharge", width: 18 },
    { header: "Paid / Order Total (INR)", key: "orderTotal", width: 20 },
    { header: "Payment Method", key: "paymentMethod", width: 18 },
    { header: "Status", key: "status", width: 14 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF174D32" } };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 24;

  const productTotals = new Map<string, { name: string; unit: string; qty: number; revenue: number }>();

  for (const order of orders) {
    const items = order.items && order.items.length > 0
      ? order.items
      : [{ name: "Farm Fresh Items", unit: "-", quantity: 1, price: Number(order.total_amount || 0) }];

    const seqText =
      (order.customer_order_total || 1) > 1
        ? `Order ${order.customer_order_index} of ${order.customer_order_total}`
        : "Single Order";

    const waUrl = buildCustomerWhatsAppUrl(order);
    const mapUrl = order.location_link || "";
    const deliveryDateText = order.meat_delivery_date
      ? formatDeliveryDateFriendly(order.meat_delivery_date)
      : "-";

    items.forEach((item, idx) => {
      const qty = Number(item.quantity || 1);
      const unitPrice = Number(item.price || 0);
      const lineTotal = qty * unitPrice;

      const row = sheet.addRow({
        orderId: `#${order.id}`,
        seq: seqText,
        createdAt: formatISTDateTime(order.created_at),
        customerName: order.customer_name || "Guest",
        phone: order.customer_phone || "-",
        email: order.customer_email || order.user_email || "-",
        community: order.meat_community || "-",
        deliveryDate: deliveryDateText,
        address: order.shipping_address || "-",
        mapLink: mapUrl
          ? { text: "Open Maps Location", hyperlink: mapUrl, tooltip: mapUrl }
          : "-",
        waLink: {
          text: "Open WhatsApp Chat",
          hyperlink: waUrl,
          tooltip: "Message customer on WhatsApp",
        },
        productName: item.name,
        unit: item.unit || "-",
        qty,
        unitPrice,
        lineTotal,
        deliveryCharge: idx === 0 ? Number(order.delivery_charge || 0) : "",
        orderTotal: idx === 0 ? Number(order.total_amount || 0) : "",
        paymentMethod: order.payment_method || "-",
        status: (order.status || "pending").toUpperCase(),
      });

      row.alignment = { vertical: "middle", horizontal: "left", wrapText: true };

      if (mapUrl) {
        const c = row.getCell("mapLink");
        c.font = { name: "Arial", size: 10, color: { argb: "FF0563C1" }, underline: true };
      }

      const waCell = row.getCell("waLink");
      waCell.font = { name: "Arial", size: 10, color: { argb: "FF174D32" }, bold: true, underline: true };

      if (order.customer_phone) {
        const phCell = row.getCell("phone");
        phCell.value = {
          text: order.customer_phone,
          hyperlink: `tel:${order.customer_phone}`,
          tooltip: `Call ${order.customer_phone}`,
        };
        phCell.font = { name: "Arial", size: 10, color: { argb: "FF0563C1" }, underline: true };
      }

      const summaryKey = `${item.name}__${item.unit || "-"}`;
      const existing = productTotals.get(summaryKey) || {
        name: item.name,
        unit: item.unit || "-",
        qty: 0,
        revenue: 0,
      };
      existing.qty += qty;
      existing.revenue += lineTotal;
      productTotals.set(summaryKey, existing);
    });
  }

  sheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });
  });

  // Second worksheet: Product Dispatch Totals
  const summarySheet = workbook.addWorksheet("Product Dispatch Totals");
  summarySheet.columns = [
    { header: "Filter Scope", key: "scope", width: 28 },
    { header: "Product Name", key: "name", width: 32 },
    { header: "Weight / Unit", key: "unit", width: 16 },
    { header: "Total Units Ordered", key: "qty", width: 20 },
    { header: "Total Item Value (INR)", key: "revenue", width: 22 },
  ];
  const sumHeader = summarySheet.getRow(1);
  sumHeader.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
  sumHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF174D32" } };
  sumHeader.height = 24;

  Array.from(productTotals.values())
    .sort((a, b) => b.qty - a.qty)
    .forEach((entry) => {
      summarySheet.addRow({
        scope: filterLabel,
        name: entry.name,
        unit: entry.unit,
        qty: entry.qty,
        revenue: entry.revenue,
      });
    });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerBrowserDownload(blob, `madur-orders-${fileSlug}.xlsx`);
}

/**
 * Generates a paginated A4 PDF of all filtered orders including embedded product photos,
 * customer details, paid amount, delivery date, and clickable WhatsApp & Map URLs.
 */
export async function exportOrdersToPdf(orders: AdminOrderRecord[], filterLabel: string, fileSlug: string) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const origin = typeof window !== "undefined" ? window.location.origin : "https://madur.in";

  // Preload unique product images once
  const uniqueUrls = Array.from(
    new Set(
      orders
        .flatMap((o) => o.items || [])
        .map((i) => i.image_url)
        .filter((u): u is string => Boolean(u))
    )
  );

  const imageMap = new Map<string, string>();
  await Promise.all(
    uniqueUrls.map(async (u) => {
      const dataUrl = await loadImageAsDataUrl(u);
      if (dataUrl) imageMap.set(u, dataUrl);
    })
  );

  const totalRevenue = orders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0);

  // Header Banner
  doc.setFillColor(23, 77, 50); // #174D32
  doc.rect(0, 0, 210, 26, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("MADUR.IN - Daily Orders Dispatch Sheet", 14, 12);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Filter: ${filterLabel}   |   Orders: ${orders.length}   |   Total Paid/Amount: Rs.${Math.floor(totalRevenue).toLocaleString()}`,
    14,
    20
  );

  let cursorY = 34;

  orders.forEach((order, orderIndex) => {
    if (cursorY > 235) {
      doc.addPage();
      cursorY = 16;
    }

    const repeatBadge =
      (order.customer_order_total || 1) > 1
        ? ` [Repeat Customer: Order ${order.customer_order_index} of ${order.customer_order_total}]`
        : "";

    // Order header strip
    doc.setFillColor(246, 243, 234);
    doc.rect(14, cursorY, 182, 9, "F");
    doc.setTextColor(23, 77, 50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text(
      `${orderIndex + 1}. Order #${order.id}   (${formatISTDateTime(order.created_at)})${repeatBadge}`,
      17,
      cursorY + 6
    );
    doc.text(
      `Rs.${Math.floor(Number(order.total_amount || 0))}  |  ${(order.status || "pending").toUpperCase()}`,
      193,
      cursorY + 6,
      { align: "right" }
    );
    cursorY += 13;

    // Customer & Delivery Details
    doc.setTextColor(34, 34, 34);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text(`Customer: ${order.customer_name || "Guest"}`, 14, cursorY);

    const phone = order.customer_phone || "Not provided";
    if (order.customer_phone) {
      doc.setTextColor(5, 99, 193);
      doc.textWithLink(`Phone: ${phone}`, 110, cursorY, { url: `tel:${phone}` });
    } else {
      doc.setFont("helvetica", "normal");
      doc.text("Phone: -", 110, cursorY);
    }
    cursorY += 5;

    doc.setTextColor(55, 55, 55);
    doc.setFont("helvetica", "normal");
    const deliveryDateStr = order.meat_delivery_date
      ? formatDeliveryDateFriendly(order.meat_delivery_date)
      : "Standard";
    const metaLine = `Payment: ${order.payment_method || "-"}   |   Delivery Date: ${deliveryDateStr}${
      order.meat_community ? `   |   Community: ${order.meat_community}` : ""
    }`;
    doc.text(metaLine, 14, cursorY);
    cursorY += 5;

    const addrLines = doc.splitTextToSize(`Address: ${order.shipping_address || "-"}`, 182);
    doc.text(addrLines, 14, cursorY);
    cursorY += addrLines.length * 4.2 + 2;

    // Clickable URLs Row: WhatsApp Customer Redirect + Shared Location URL + Admin Order URL
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    const waUrl = buildCustomerWhatsAppUrl(order);
    doc.setTextColor(23, 77, 50);
    doc.textWithLink(">> Open Customer WhatsApp Chat", 14, cursorY, { url: waUrl });

    if (order.location_link) {
      doc.setTextColor(5, 99, 193);
      doc.textWithLink(">> Open Shared Location Map", 80, cursorY, { url: order.location_link });
    }

    doc.setTextColor(80, 80, 80);
    doc.textWithLink(`>> View Order #${order.id}`, 148, cursorY, {
      url: `${origin}/admin/orders/${order.id}`,
    });
    cursorY += 4;

    // Items Table with Product Image thumbnails
    const items = order.items && order.items.length > 0 ? order.items : [];
    const bodyRows = items.map((item) => [
      "",
      item.name,
      item.unit || "-",
      String(item.quantity || 1),
      `Rs.${Math.floor(Number(item.price || 0) * Number(item.quantity || 1))}`,
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: 14, right: 14 },
      head: [["Photo", "Product Name", "Unit / Weight", "Qty", "Amount"]],
      body:
        bodyRows.length > 0
          ? bodyRows
          : [["", "Order items", "-", "1", `Rs.${Math.floor(Number(order.total_amount || 0))}`]],
      styles: {
        fontSize: 8.5,
        cellPadding: 2.5,
        valign: "middle",
      },
      headStyles: {
        fillColor: [47, 107, 63],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      columnStyles: {
        0: { cellWidth: 15, minCellHeight: 13 },
        1: { cellWidth: 85 },
        2: { cellWidth: 32 },
        3: { cellWidth: 18, halign: "center" },
        4: { cellWidth: 32, halign: "right" },
      },
      didDrawCell: (data) => {
        if (data.section === "body" && data.column.index === 0) {
          const item = items[data.row.index];
          const b64 = item?.image_url ? imageMap.get(item.image_url) : undefined;
          if (b64) {
            const imgSize = 10;
            const x = data.cell.x + (data.cell.width - imgSize) / 2;
            const y = data.cell.y + (data.cell.height - imgSize) / 2;
            try {
              doc.addImage(b64, "JPEG", x, y, imgSize, imgSize);
            } catch {
              // skip broken image
            }
          }
        }
      },
    });

    const finalY = (doc as any).lastAutoTable?.finalY || cursorY + 20;
    cursorY = finalY + 8;

    doc.setDrawColor(230, 224, 210);
    doc.line(14, cursorY - 4, 196, cursorY - 4);
  });

  doc.save(`madur-orders-${fileSlug}.pdf`);
}
