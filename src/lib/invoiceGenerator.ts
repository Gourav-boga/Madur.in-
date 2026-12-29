import { formatDeliveryDateFriendly } from "@/lib/meatSchedule";
import { formatISTDateTime } from "@/lib/orderExports";

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getCustomerName(order: any): string {
  return (
    order?.customer_name ||
    order?.customer_email?.split("@")[0] ||
    order?.user_email?.split("@")[0] ||
    "Customer"
  );
}

function getCustomerEmail(order: any): string {
  return order?.customer_email || order?.user_email || "";
}

function buildPrintableInvoiceHtml(order: any, statusText: string, origin: string): string {
  const hasItems = Array.isArray(order.items) && order.items.length > 0;
  const totalAmount = Number(order.total_amount || 0);
  const deliveryCharge = Number(order.delivery_charge || 0);
  const subtotal = Math.floor(totalAmount - deliveryCharge);
  const customerName = getCustomerName(order);
  const customerEmail = getCustomerEmail(order);
  const customerPhone = order.customer_phone || "";
  const orderDate = formatISTDateTime(order.created_at);
  const meatDeliveryDate = order.meat_delivery_date
    ? formatDeliveryDateFriendly(order.meat_delivery_date)
    : "";

  const rowsHtml = hasItems
    ? order.items
        .map((item: any) => {
          const qty = Number(item.quantity || 1);
          const price = Math.floor(Number(item.price || 0));
          const lineTotal = Math.floor(Number(item.price || 0) * qty);
          return `
            <tr>
              <td>
                <div class="prod-name">${escapeHtml(item.name || "Product")}</div>
                ${item.unit ? `<div class="prod-unit">${escapeHtml(item.unit)}</div>` : ""}
              </td>
              <td class="center">${escapeHtml(qty)}</td>
              <td class="right">&#8377;${price}</td>
              <td class="right bold">&#8377;${lineTotal}</td>
            </tr>
          `;
        })
        .join("")
    : `
      <tr>
        <td>
          <div class="prod-name">${escapeHtml(order.isSubscription ? "Fresh Milk Subscription" : "Farm Fresh Grocery Items")}</div>
          <div class="prod-unit">${escapeHtml(order.isSubscription ? order.plan_details || "" : "Assorted Selection")}</div>
        </td>
        <td class="center">1</td>
        <td class="right">&#8377;${totalAmount}</td>
        <td class="right bold">&#8377;${totalAmount}</td>
      </tr>
    `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>MADUR.IN Invoice #${escapeHtml(order.id)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #1f2937;
      background: #ffffff;
    }
    .sheet { max-width: 720px; margin: 0 auto; page-break-inside: avoid; }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 3px solid #174D32;
    }
    .logo { height: 38px; width: auto; display: block; margin-bottom: 4px; }
    .tagline { font-size: 9px; font-weight: 700; letter-spacing: 0.16em; color: #6b7280; text-transform: uppercase; }
    .inv-title { text-align: right; }
    .inv-title h1 { margin: 0; font-size: 24px; font-weight: 900; color: #174D32; letter-spacing: 0.04em; }
    .inv-title .id { font-size: 12px; font-weight: 800; color: #4b5563; margin-top: 3px; font-family: monospace; }
    .meta {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 20px;
      padding: 14px 0;
      border-bottom: 1px solid #e5e7eb;
    }
    .label { font-size: 9px; font-weight: 800; color: #9ca3af; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 6px; }
    .cust-name { font-size: 14px; font-weight: 800; color: #111827; margin-bottom: 3px; }
    .cust-line { font-size: 11px; color: #374151; line-height: 1.45; margin-top: 2px; word-break: break-word; }
    .pills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .pill {
      display: inline-block;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 999px;
      background: #eef6ee;
      color: #174D32;
      border: 1px solid #cfe3d2;
    }
    .pill.amber { background: #fef9e7; color: #7c5809; border-color: #f3e2a9; }
    .kv { display: flex; justify-content: flex-end; gap: 8px; font-size: 11px; margin-bottom: 4px; }
    .kv .k { color: #6b7280; font-weight: 700; text-transform: uppercase; font-size: 9px; padding-top: 1px; }
    .kv .v { color: #111827; font-weight: 800; }
    .kv .v.green { color: #174D32; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    thead th {
      background: #174D32;
      color: #ffffff;
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      padding: 9px 10px;
      text-align: left;
    }
    tbody td { padding: 10px; border-bottom: 1px solid #e5e7eb; font-size: 12px; vertical-align: top; }
    .prod-name { font-weight: 800; color: #111827; text-transform: uppercase; }
    .prod-unit { font-size: 10px; font-weight: 700; color: #6b7280; margin-top: 2px; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 800; color: #111827; }
    .totals-wrap { display: flex; justify-content: flex-end; margin-top: 14px; }
    .totals { width: 250px; background: #faf6ee; border: 1px solid #e5dac3; border-radius: 10px; padding: 10px 14px; }
    .tot-row { display: flex; justify-content: space-between; font-size: 12px; padding: 3px 0; color: #4b5563; font-weight: 700; }
    .tot-final {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 6px;
      padding-top: 8px;
      border-top: 2px solid #174D32;
      font-size: 16px;
      font-weight: 900;
      color: #174D32;
    }
    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 5px 12px;
      border-radius: 999px;
      background: #ecfdf5;
      color: #174D32;
      border: 1px solid #bbf7d0;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .thanks { font-size: 10px; font-weight: 800; color: #6b7280; letter-spacing: 0.16em; text-transform: uppercase; margin: 0 0 4px; }
    .note { font-size: 9px; color: #9ca3af; margin: 0; }
    .map-link { display: inline-block; margin-top: 6px; font-size: 10px; font-weight: 800; color: #174D32; text-decoration: underline; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <img src="${escapeHtml(origin)}/logo.png" alt="MADUR.IN" class="logo" />
        <div class="tagline">Purity. Freshness. Healthy Living.</div>
      </div>
      <div class="inv-title">
        <h1>INVOICE</h1>
        <div class="id">#${escapeHtml(order.id)}</div>
      </div>
    </div>

    <div class="meta">
      <div>
        <div class="label">Invoice To</div>
        <div class="cust-name">${escapeHtml(customerName)}</div>
        ${customerPhone ? `<div class="cust-line"><strong>Phone:</strong> ${escapeHtml(customerPhone)}</div>` : ""}
        <div class="cust-line">${escapeHtml(order.shipping_address || "No address provided")}</div>
        ${customerEmail ? `<div class="cust-line">${escapeHtml(customerEmail)}</div>` : ""}
        ${(order.meat_community || meatDeliveryDate)
          ? `<div class="pills">
              ${order.meat_community ? `<span class="pill">Community: ${escapeHtml(order.meat_community)}</span>` : ""}
              ${meatDeliveryDate ? `<span class="pill amber">Delivery: ${escapeHtml(meatDeliveryDate)}</span>` : ""}
            </div>`
          : ""}
        ${order.location_link ? `<a href="${escapeHtml(order.location_link)}" class="map-link">Shared Google Maps Location</a>` : ""}
      </div>
      <div style="text-align:right">
        <div class="label">Order Details</div>
        <div class="kv"><span class="k">Order Date:</span><span class="v">${escapeHtml(orderDate)}</span></div>
        <div class="kv"><span class="k">Payment:</span><span class="v green">${escapeHtml(order.payment_method || "Paid Online")}</span></div>
        <div class="kv"><span class="k">Status:</span><span class="v green">${escapeHtml(statusText)}</span></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Product</th>
          <th class="center">Qty</th>
          <th class="right">Price</th>
          <th class="right">Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="totals-wrap">
      <div class="totals">
        <div class="tot-row"><span>Subtotal</span><span>&#8377;${subtotal}</span></div>
        <div class="tot-row"><span>Delivery Charge</span><span>${deliveryCharge === 0 ? "FREE" : `&#8377;${Math.floor(deliveryCharge)}`}</span></div>
        <div class="tot-final"><span>Total Paid</span><span>&#8377;${totalAmount}</span></div>
      </div>
    </div>

    <div class="footer">
      <div class="badge">&#10003; Order Invoice Recorded</div>
      <p class="thanks">Thank you for your business!</p>
      <p class="note">Computer-generated invoice — no physical signature required. Madurfoods.in · Pure Farm Fresh Produce.</p>
    </div>
  </div>
</body>
</html>`;
}

export function printOrderInvoice(order: any, statusText: string): void {
  if (typeof window === "undefined" || !order) return;
  const html = buildPrintableInvoiceHtml(order, statusText, window.location.origin);
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument || win?.document;
  if (!win || !doc) {
    iframe.remove();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    win.focus();
    win.print();
    setTimeout(() => iframe.remove(), 1500);
  };

  const img = doc.querySelector("img");
  if (img && !img.complete) {
    img.addEventListener("load", triggerPrint, { once: true });
    img.addEventListener("error", triggerPrint, { once: true });
    setTimeout(triggerPrint, 600);
  } else {
    setTimeout(triggerPrint, 120);
  }
}

export async function downloadOrderInvoicePdf(
  order: any,
  statusText: string
): Promise<void> {
  if (!order) return;
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const totalAmount = Number(order.total_amount || 0);
  const deliveryCharge = Number(order.delivery_charge || 0);
  const subtotal = Math.floor(totalAmount - deliveryCharge);
  const customerName = getCustomerName(order);
  const customerEmail = getCustomerEmail(order);
  const customerPhone = order.customer_phone || "";
  const hasItems = Array.isArray(order.items) && order.items.length > 0;
  const meatDeliveryDate = order.meat_delivery_date
    ? formatDeliveryDateFriendly(order.meat_delivery_date)
    : "";

  // Header Banner
  doc.setFillColor(23, 77, 50); // #174D32
  doc.rect(0, 0, pageW, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("MADUR.IN", 14, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Purity. Freshness. Healthy Living.", 14, 21);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("INVOICE", pageW - 14, 14, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`#${String(order.id)}`, pageW - 14, 21, { align: "right" });

  // Customer & Details Section
  doc.setTextColor(120, 120, 120);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("INVOICE TO", 14, 37);
  doc.text("ORDER DETAILS", pageW - 14, 37, { align: "right" });

  let leftY = 43;
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(11);
  doc.text(customerName, 14, leftY);
  leftY += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (customerPhone) {
    doc.text(`Phone: ${customerPhone}`, 14, leftY);
    leftY += 4.5;
  }

  const addrLines = doc.splitTextToSize(
    String(order.shipping_address || "No address provided"),
    102
  );
  doc.text(addrLines, 14, leftY);
  leftY += addrLines.length * 4.2 + 1;

  if (customerEmail) {
    doc.setTextColor(90, 90, 90);
    doc.text(customerEmail, 14, leftY);
    leftY += 4.5;
  }

  if (order.meat_community) {
    doc.setTextColor(23, 77, 50);
    doc.setFont("helvetica", "bold");
    doc.text(`Community: ${order.meat_community}`, 14, leftY);
    leftY += 4.5;
  }

  if (meatDeliveryDate) {
    doc.setTextColor(124, 88, 9);
    doc.setFont("helvetica", "bold");
    doc.text(`Delivery Date: ${meatDeliveryDate}`, 14, leftY);
    leftY += 4.5;
  }

  if (order.location_link) {
    doc.setTextColor(23, 77, 50);
    doc.setFont("helvetica", "bold");
    doc.textWithLink("Open Shared Google Maps Location", 14, leftY, {
      url: String(order.location_link),
    });
    leftY += 4.5;
  }

  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Date: ${formatISTDateTime(order.created_at)}`, pageW - 14, 43, {
    align: "right",
  });
  doc.text(`Payment: ${order.payment_method || "Paid Online"}`, pageW - 14, 49, {
    align: "right",
  });
  doc.setFont("helvetica", "bold");
  doc.setTextColor(23, 77, 50);
  doc.text(`Status: ${String(statusText).toUpperCase()}`, pageW - 14, 55, {
    align: "right",
  });

  const tableStartY = Math.max(leftY + 4, 62);

  const bodyRows = hasItems
    ? order.items.map((item: any) => {
        const qty = Number(item.quantity || 1);
        const price = Math.floor(Number(item.price || 0));
        const total = Math.floor(Number(item.price || 0) * qty);
        return [
          String(item.name || "Product"),
          String(item.unit || "-"),
          String(qty),
          `Rs. ${price}`,
          `Rs. ${total}`,
        ];
      })
    : [
        [
          order.isSubscription ? "Fresh Milk Subscription" : "Farm Fresh Grocery Items",
          order.isSubscription ? String(order.plan_details || "-") : "Assorted",
          "1",
          `Rs. ${totalAmount}`,
          `Rs. ${totalAmount}`,
        ],
      ];

  autoTable(doc, {
    startY: tableStartY,
    head: [["Product", "Unit", "Qty", "Price", "Total"]],
    body: bodyRows,
    theme: "striped",
    headStyles: {
      fillColor: [23, 77, 50],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    styles: {
      fontSize: 9,
      cellPadding: 3.2,
      textColor: [30, 30, 30],
    },
    columnStyles: {
      2: { halign: "center" },
      3: { halign: "right" },
      4: { halign: "right", fontStyle: "bold" },
    },
  });

  const finalY = ((doc as any).lastAutoTable?.finalY || tableStartY + 22) + 9;

  // Totals Box
  const boxX = pageW - 84;
  doc.setFillColor(250, 246, 238);
  doc.setDrawColor(229, 218, 195);
  doc.roundedRect(boxX, finalY, 70, 27, 3, 3, "FD");

  doc.setTextColor(90, 90, 90);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Subtotal", boxX + 5, finalY + 7);
  doc.text(`Rs. ${subtotal}`, boxX + 65, finalY + 7, { align: "right" });

  doc.text("Delivery Charge", boxX + 5, finalY + 13);
  doc.text(
    deliveryCharge === 0 ? "FREE" : `Rs. ${Math.floor(deliveryCharge)}`,
    boxX + 65,
    finalY + 13,
    { align: "right" }
  );

  doc.setDrawColor(23, 77, 50);
  doc.line(boxX + 5, finalY + 16.5, boxX + 65, finalY + 16.5);

  doc.setTextColor(23, 77, 50);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Total Paid", boxX + 5, finalY + 23);
  doc.text(`Rs. ${totalAmount}`, boxX + 65, finalY + 23, { align: "right" });

  // Clean Footer on same page
  const footerY = Math.min(Math.max(finalY + 40, pageH - 22), pageH - 14);
  doc.setTextColor(120, 120, 120);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("THANK YOU FOR YOUR BUSINESS!", pageW / 2, footerY, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    "Computer-generated invoice — no physical signature required. Madurfoods.in · Pure Farm Fresh Produce.",
    pageW / 2,
    footerY + 4.5,
    { align: "center" }
  );

  doc.save(`madur_invoice_${order.id || "order"}.pdf`);
}
