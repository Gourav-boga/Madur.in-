"use client";

import { useEffect } from "react";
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

export default function InvoiceModal({ isOpen, onClose, order }: InvoiceModalProps) {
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
    window.print();
  };

  const handleDownloadPDF = async () => {
    try {
      const element = document.getElementById("invoice-content");
      if (!element) return;

      const html2pdf = (await import("html2pdf.js")).default;

      const opt = {
        margin: 10,
        filename: `madur_invoice_${order.id || "download"}.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
      };

      html2pdf().set(opt).from(element).save();
    } catch (error) {
      console.error("PDF generation failed:", error);
      alert("Could not generate PDF. You can use the Print button to save as PDF.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 print:static print:bg-white print:p-0"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Order Invoice"
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden print:max-h-none print:rounded-none print:shadow-none print:overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header — Not visible during print */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-100 bg-gray-50/90 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-3 print:hidden">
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
              className="px-3 py-2 bg-[#174D32] text-white rounded-xl hover:opacity-90 transition-all shadow-sm flex items-center justify-center gap-1.5 font-black text-[11px] uppercase tracking-wider cursor-pointer"
            >
              <FontAwesomeIcon icon={faDownload} className="text-[10px]" />
              <span>PDF</span>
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
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain print:overflow-visible">
          <div id="invoice-content" className="p-4 sm:p-8 md:p-10 bg-white print:p-0">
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

            {/* Mobile Item Cards (zero clipping / horizontal scroll on phones) */}
            <div className="sm:hidden print:hidden border border-gray-100 rounded-2xl divide-y divide-gray-100 mb-6 overflow-hidden">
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

            {/* Desktop & Print Table */}
            <table className="hidden sm:table print:table w-full mb-8">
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

            {/* Bottom Back Button (hidden during print) */}
            <div className="mt-6 pb-2 flex justify-center print:hidden">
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
