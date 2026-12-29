"use client";

import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTimes,
  faPrint,
  faFileInvoice,
  faCheckCircle,
  faArrowLeft,
  faDownload,
} from "@fortawesome/free-solid-svg-icons";
import Image from "next/image";
import { getOrderStatusMeta } from "@/lib/orderStatus";

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: any;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildPrintableInvoiceHtml(
  order: any,
  statusText: string,
  origin: string
): string {
  const hasItems = Array.isArray(order.items) && order.items.length > 0;
  const totalAmount = Number(order.total_amount || 0);
  const deliveryCharge = Number(order.delivery_charge || 0);
  const subtotal = Math.floor(totalAmount - deliveryCharge);
  const customerName = order.customer_name || order.user_email?.split("@")[0] || "Customer";
  const orderDate = new Date(order.created_at).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const rowsHtml = hasItems
    ? order.items
        .map((item: any) => {
          const qty = Number(item.quantity || 1);
          const price = Math.floor(Number(item.price || 0));
          const lineTotal = Math.floor(Number(item.price || 0) * qty);
          return `
            <tr>
              <td>
                <div class="prod-name">${escapeHtml(item.name)}</div>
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
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #1f2937;
      background: #ffffff;
    }
    .sheet { max-width: 720px; margin: 0 auto; }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      padding-bottom: 18px;
      border-bottom: 3px solid #174D32;
    }
    .logo { height: 42px; width: auto; display: block; margin-bottom: 6px; }
    .tagline { font-size: 10px; font-weight: 700; letter-spacing: 0.18em; color: #6b7280; text-transform: uppercase; }
    .inv-title { text-align: right; }
    .inv-title h1 { margin: 0; font-size: 28px; font-weight: 900; color: #174D32; letter-spacing: 0.04em; }
    .inv-title .id { font-size: 13px; font-weight: 700; color: #4b5563; margin-top: 4px; font-family: monospace; }
    .meta {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 24px;
      padding: 18px 0;
      border-bottom: 1px solid #e5e7eb;
    }
    .label { font-size: 10px; font-weight: 800; color: #9ca3af; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 8px; }
    .cust-name { font-size: 15px; font-weight: 800; color: #111827; margin-bottom: 4px; }
    .cust-addr { font-size: 12px; color: #4b5563; line-height: 1.5; }
    .cust-email { font-size: 12px; font-weight: 700; color: #6b7280; margin-top: 6px; word-break: break-all; }
    .kv { display: flex; justify-content: flex-end; gap: 10px; font-size: 12px; margin-bottom: 5px; }
    .kv .k { color: #6b7280; font-weight: 700; text-transform: uppercase; font-size: 10px; padding-top: 2px; }
    .kv .v { color: #111827; font-weight: 800; }
    .kv .v.green { color: #174D32; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    thead th {
      background: #f3f4f6;
      color: #4b5563;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      padding: 10px 12px;
      text-align: left;
      border-bottom: 1px solid #e5e7eb;
    }
    tbody td { padding: 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; vertical-align: top; }
    .prod-name { font-weight: 800; color: #111827; text-transform: uppercase; }
    .prod-unit { font-size: 11px; font-weight: 700; color: #6b7280; margin-top: 2px; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 800; color: #111827; }
    .totals-wrap { display: flex; justify-content: flex-end; margin-top: 18px; }
    .totals { width: 260px; }
    .tot-row { display: flex; justify-content: space-between; font-size: 13px; padding: 5px 0; color: #4b5563; font-weight: 700; }
    .tot-final {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 8px;
      padding-top: 10px;
      border-top: 2px solid #174D32;
      font-size: 18px;
      font-weight: 900;
      color: #174D32;
    }
    .footer {
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 999px;
      background: #ecfdf5;
      color: #174D32;
      border: 1px solid #bbf7d0;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    .thanks { font-size: 11px; font-weight: 800; color: #6b7280; letter-spacing: 0.18em; text-transform: uppercase; margin: 0 0 6px; }
    .note { font-size: 10px; color: #9ca3af; margin: 0; }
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
        <div class="cust-addr">${escapeHtml(order.shipping_address || "No address provided")}</div>
        ${order.user_email ? `<div class="cust-email">${escapeHtml(order.user_email)}</div>` : ""}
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
      <div class="badge">&#10003; Payment Recorded</div>
      <p class="thanks">Thank you for your business!</p>
      <p class="note">Computer-generated invoice — no physical signature required. Madurfoods.in · Pure Farm Fresh Produce.</p>
    </div>
  </div>
</body>
</html>`;
}

export default function InvoiceModal({ isOpen, onClose, order }: InvoiceModalProps) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!isOpen || !order) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  const statusText = order.isSubscription
    ? order.status
    : getOrderStatusMeta(order.status).label;

  const hasItems = Array.isArray(order.items) && order.items.length > 0;
  const subtotal = Math.floor(Number(order.total_amount || 0) - Number(order.delivery_charge || 0));
  const deliveryCharge = Number(order.delivery_charge || 0);

  const handlePrint = () => {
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
      setTimeout(() => {
        iframe.remove();
      }, 1500);
    };

    const img = doc.querySelector("img");
    if (img && !img.complete) {
      img.addEventListener("load", triggerPrint, { once: true });
      img.addEventListener("error", triggerPrint, { once: true });
      setTimeout(triggerPrint, 600);
    } else {
      setTimeout(triggerPrint, 120);
    }
  };

  const handleDownloadPDF = async () => {
    setDownloadingPdf(true);
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);

      const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const pageW = doc.internal.pageSize.getWidth();

      // Header Banner
      doc.setFillColor(23, 77, 50); // #174D32
      doc.rect(0, 0, pageW, 28, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text("MADUR.IN", 14, 15);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text("Purity. Freshness. Healthy Living.", 14, 21);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("INVOICE", pageW - 14, 14, { align: "right" });
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`#${String(order.id)}`, pageW - 14, 21, { align: "right" });

      // Customer & Details Section
      doc.setTextColor(120, 120, 120);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("INVOICE TO", 14, 38);
      doc.text("ORDER DETAILS", pageW - 14, 38, { align: "right" });

      const customerName = order.customer_name || order.user_email?.split("@")[0] || "Customer";
      doc.setTextColor(20, 20, 20);
      doc.setFontSize(11);
      doc.text(customerName, 14, 44);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const addrLines = doc.splitTextToSize(
        String(order.shipping_address || "No address provided"),
        100
      );
      doc.text(addrLines, 14, 49);
      const afterAddrY = 49 + addrLines.length * 4.2;
      if (order.user_email) {
        doc.setTextColor(90, 90, 90);
        doc.text(String(order.user_email), 14, afterAddrY + 1);
      }

      const orderDateStr = new Date(order.created_at).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(9);
      doc.text(`Date: ${orderDateStr}`, pageW - 14, 44, { align: "right" });
      doc.text(`Payment: ${order.payment_method || "Paid Online"}`, pageW - 14, 50, {
        align: "right",
      });
      doc.setFont("helvetica", "bold");
      doc.setTextColor(23, 77, 50);
      doc.text(`Status: ${String(statusText).toUpperCase()}`, pageW - 14, 56, {
        align: "right",
      });

      const tableStartY = Math.max(afterAddrY + 10, 66);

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
              `Rs. ${Number(order.total_amount || 0)}`,
              `Rs. ${Number(order.total_amount || 0)}`,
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
          cellPadding: 3.5,
          textColor: [30, 30, 30],
        },
        columnStyles: {
          2: { halign: "center" },
          3: { halign: "right" },
          4: { halign: "right", fontStyle: "bold" },
        },
      });

      const finalY = ((doc as any).lastAutoTable?.finalY || tableStartY + 24) + 10;

      // Totals Box
      const boxX = pageW - 84;
      doc.setFillColor(250, 246, 238);
      doc.setDrawColor(229, 218, 195);
      doc.roundedRect(boxX, finalY, 70, 28, 3, 3, "FD");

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
      doc.text(`Rs. ${Number(order.total_amount || 0)}`, boxX + 65, finalY + 23, {
        align: "right",
      });

      // Footer
      const footerY = Math.min(finalY + 44, doc.internal.pageSize.getHeight() - 18);
      doc.setTextColor(120, 120, 120);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text("THANK YOU FOR YOUR BUSINESS!", pageW / 2, footerY, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.text(
        "Computer-generated invoice — no physical signature required. Madurfoods.in · Pure Farm Fresh Produce.",
        pageW / 2,
        footerY + 5,
        { align: "center" }
      );

      doc.save(`madur_invoice_${order.id || "order"}.pdf`);
    } catch (error) {
      console.error("PDF generation failed:", error);
      alert("Could not generate PDF. You can use the Print button to save as PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Order Invoice"
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-100 bg-gray-50/90 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center text-[#174D32] shrink-0">
                <FontAwesomeIcon icon={faFileInvoice} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black text-gray-900 truncate">
                  Order Invoice
                </h2>
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider sm:hidden">
                  #{String(order.id)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="sm:hidden w-9 h-9 rounded-full bg-white border border-gray-200 text-gray-600 flex items-center justify-center shrink-0"
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloadingPdf}
              className="px-3 py-2 bg-[#174D32] text-white rounded-xl hover:opacity-90 transition-all shadow-sm flex items-center justify-center gap-1.5 font-black text-[11px] uppercase tracking-wider cursor-pointer disabled:opacity-60"
            >
              <FontAwesomeIcon icon={faDownload} className="text-[10px]" />
              <span>{downloadingPdf ? "..." : "PDF"}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-all shadow-sm flex items-center justify-center gap-1.5 font-black text-[11px] uppercase tracking-wider cursor-pointer"
            >
              <FontAwesomeIcon icon={faPrint} className="text-[10px]" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 bg-primary text-black rounded-xl hover:opacity-90 transition-all shadow-sm flex items-center justify-center gap-1.5 font-black text-[11px] uppercase tracking-wider cursor-pointer"
            >
              <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* Dedicated Scrollable Invoice Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div id="invoice-content" className="p-4 sm:p-8 md:p-10 bg-white">
            {/* Brand & Invoice ID Header */}
            <div className="flex items-start justify-between gap-3 mb-6 sm:mb-10">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-2 sm:mb-3">
                  <Image
                    src="/logo.png"
                    alt="Madurfoods.in"
                    width={160}
                    height={44}
                    className="h-8 sm:h-10 w-auto object-contain"
                    unoptimized
                  />
                </div>
                <p className="text-[9px] sm:text-xs font-bold text-gray-400 uppercase tracking-[0.15em] sm:tracking-[0.2em]">
                  Purity. Freshness. Healthy Living.
                </p>
              </div>
              <div className="text-right shrink-0">
                <h1 className="text-xl sm:text-3xl font-black text-gray-800 mb-0.5 uppercase">
                  Invoice
                </h1>
                <p className="text-xs font-bold text-gray-500 font-mono">
                  #{String(order.id)}
                </p>
              </div>
            </div>

            {/* Invoice To & Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-8 mb-6 sm:mb-10 border-y py-5 sm:py-7 border-gray-100">
              <div className="min-w-0">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 sm:mb-3">
                  Invoice To:
                </p>
                <h4 className="font-black text-sm sm:text-base text-gray-900 mb-1 break-words">
                  {order.customer_name || order.user_email?.split("@")[0] || "Customer"}
                </h4>
                <p className="text-xs text-gray-600 leading-relaxed break-words">
                  {order.shipping_address || "No address provided"}
                </p>
                {order.user_email && (
                  <p className="text-xs text-gray-400 font-bold mt-2 break-all">
                    {order.user_email}
                  </p>
                )}
              </div>

              <div className="sm:text-right">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 sm:mb-3">
                  Details:
                </p>
                <div className="space-y-1.5">
                  <div className="flex justify-between sm:justify-end gap-3 text-xs">
                    <span className="font-bold text-gray-400 uppercase">Order Date:</span>
                    <span className="font-black text-gray-800">
                      {new Date(order.created_at).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between sm:justify-end gap-3 text-xs">
                    <span className="font-bold text-gray-400 uppercase">Payment:</span>
                    <span className="font-black text-[#174D32] tracking-wider uppercase text-right">
                      {order.payment_method || "Paid Online"}
                    </span>
                  </div>
                  <div className="flex justify-between sm:justify-end gap-3 text-xs">
                    <span className="font-bold text-gray-400 uppercase">Status:</span>
                    <span className="font-black text-green-700 tracking-wider uppercase">
                      {statusText}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Item Cards */}
            <div className="sm:hidden border border-gray-100 rounded-2xl divide-y divide-gray-100 mb-6 overflow-hidden">
              <div className="bg-accent/50 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-500 flex justify-between">
                <span>Item</span>
                <span>Total</span>
              </div>
              {hasItems ? (
                order.items.map((item: any, i: number) => (
                  <div key={i} className="px-4 py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-black text-gray-900 text-sm uppercase tracking-tight break-words">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-gray-500 font-bold mt-0.5">
                        {item.unit ? `${item.unit} · ` : ""}Qty {item.quantity} × ₹{Math.floor(Number(item.price || 0))}
                      </p>
                    </div>
                    <span className="font-black text-gray-900 text-sm shrink-0">
                      ₹{Math.floor(Number(item.price || 0) * Number(item.quantity || 1))}
                    </span>
                  </div>
                ))
              ) : (
                <div className="px-4 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-black text-gray-900 text-sm">
                      {order.isSubscription ? "Fresh Milk Subscription" : "Farm Fresh Grocery Items"}
                    </p>
                    <p className="text-[11px] text-gray-500 font-bold mt-0.5">
                      {order.isSubscription ? order.plan_details : "Assorted Selection"} · Qty 1
                    </p>
                  </div>
                  <span className="font-black text-gray-900 text-sm shrink-0">
                    ₹{order.total_amount}
                  </span>
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <table className="hidden sm:table w-full mb-8">
              <thead>
                <tr className="bg-accent/50 text-[10px] font-black uppercase tracking-widest text-gray-500">
                  <th className="px-4 py-3.5 text-left">Product</th>
                  <th className="px-4 py-3.5 text-center">Qty</th>
                  <th className="px-4 py-3.5 text-right">Price</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {hasItems ? (
                  order.items.map((item: any, i: number) => (
                    <tr key={i} className="hover:bg-gray-50/50">
                      <td className="px-4 py-4">
                        <p className="font-black text-gray-800 text-sm uppercase tracking-tight">
                          {item.name}
                        </p>
                        {item.unit && (
                          <p className="text-[10px] text-gray-400 font-bold uppercase mt-0.5">
                            {item.unit}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center font-bold text-gray-600">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-4 text-right font-bold text-gray-600">
                        ₹{Math.floor(Number(item.price || 0))}
                      </td>
                      <td className="px-4 py-4 text-right font-black text-gray-800">
                        ₹{Math.floor(Number(item.price || 0) * Number(item.quantity || 1))}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr className="hover:bg-gray-50/50">
                    <td className="px-4 py-4">
                      <p className="font-black text-gray-800 text-sm">
                        {order.isSubscription ? "Fresh Milk Subscription" : "Farm Fresh Grocery Items"}
                      </p>
                      <p className="text-[10px] text-gray-400 font-bold uppercase mt-0.5">
                        {order.isSubscription ? order.plan_details : "Assorted Selection"}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-center font-bold text-gray-600">1</td>
                    <td className="px-4 py-4 text-right font-bold text-gray-600">
                      ₹{order.total_amount}
                    </td>
                    <td className="px-4 py-4 text-right font-black text-gray-800">
                      ₹{order.total_amount}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Totals */}
            <div className="flex justify-end pt-5 sm:pt-6 border-t border-gray-100">
              <div className="w-full sm:max-w-xs space-y-2.5 sm:space-y-3">
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-bold text-gray-400 uppercase tracking-widest">
                    Subtotal
                  </span>
                  <span className="font-bold text-gray-800">₹{subtotal}</span>
                </div>
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-bold text-gray-400 uppercase tracking-widest">
                    Delivery Charge
                  </span>
                  <span
                    className={
                      deliveryCharge === 0
                        ? "font-bold text-green-600 uppercase tracking-widest"
                        : "font-bold text-gray-800 uppercase tracking-widest"
                    }
                  >
                    {deliveryCharge === 0 ? "FREE" : `₹${Math.floor(deliveryCharge)}`}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-4 border-t-2 border-primary/30">
                  <span className="text-base sm:text-xl font-black text-gray-900 uppercase tracking-tight">
                    Total Paid
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-[#174D32]">
                    ₹{order.total_amount}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-8 sm:mt-12 pt-6 border-t border-gray-100 text-center">
              <div className="flex justify-center mb-4">
                <div className="bg-green-50 text-green-700 px-4 sm:px-6 py-2.5 rounded-2xl flex items-center gap-2 border border-green-100">
                  <FontAwesomeIcon icon={faCheckCircle} />
                  <span className="font-black text-[10px] uppercase tracking-widest">
                    Payment Recorded
                  </span>
                </div>
              </div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.25em] mb-2.5">
                Thank you for your business!
              </p>
              <p className="text-[9px] text-gray-400 font-bold max-w-sm mx-auto uppercase leading-relaxed tracking-wider">
                Computer-generated invoice — no physical signature required. Madurfoods.in · Pure Farm Fresh Produce.
              </p>
            </div>

            {/* Bottom Back Button */}
            <div className="mt-6 pb-2 flex justify-center">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto flex items-center justify-center gap-2.5 bg-primary text-black font-black px-8 py-3.5 rounded-2xl shadow-md hover:opacity-90 transition-all text-xs uppercase tracking-widest cursor-pointer"
              >
                <FontAwesomeIcon icon={faArrowLeft} />
                Back to Account
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
