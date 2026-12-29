"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheckCircle, faArrowRight, faShoppingBag } from "@fortawesome/free-solid-svg-icons";
import { buildWhatsAppUrl } from "@/lib/whatsappUtil";

interface SavedSuccessOrder {
  orderId: string;
  customerData: {
    name?: string;
    phone?: string;
    meatCommunity?: string;
    meatDeliveryDate?: string;
    address?: string;
  };
  items: Array<{ name: string; quantity: number; price: number; selectedUnit?: string }>;
  subtotal: number;
  delivery: number;
  paymentMethod: string;
  whatsappMessage: string;
}

function SuccessContent() {
  const searchParams = useSearchParams();
  const urlOrderId = searchParams.get("orderId") || "";
  const [savedOrder, setSavedOrder] = useState<SavedSuccessOrder | null>(null);
  const [alreadyRedirected, setAlreadyRedirected] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("madur_last_order_success");
      if (raw) {
        const parsed = JSON.parse(raw) as SavedSuccessOrder;
        setSavedOrder(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!savedOrder?.whatsappMessage) return;
    const orderKeyId = savedOrder.orderId || urlOrderId || "latest";
    const sentKey = `madur_wa_sent_${orderKeyId}`;
    try {
      if (sessionStorage.getItem(sentKey) === "1") {
        setAlreadyRedirected(true);
        return;
      }
    } catch {
      // ignore storage errors
    }
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(sentKey, "1");
      } catch {
        // ignore storage errors
      }
      window.location.assign(buildWhatsAppUrl(savedOrder.whatsappMessage));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [savedOrder, urlOrderId]);

  const orderId = savedOrder?.orderId || urlOrderId;

  return (
    <div className="min-h-[80vh] bg-[#FAF6EE] py-10 md:py-16 px-4 flex items-center justify-center text-[#1B2B22]">
      <div className="w-full max-w-lg bg-white rounded-[2.2rem] border border-[#E5DAC3] shadow-xl p-6 sm:p-10 text-center space-y-6">
        <div className="w-20 h-20 bg-[#EEF6EE] text-[#174D32] rounded-full flex items-center justify-center mx-auto ring-8 ring-[#EEF6EE]/60">
          <FontAwesomeIcon icon={faCheckCircle} className="text-4xl" />
        </div>

        <div className="space-y-2">
          <span className="inline-block text-[11px] font-black uppercase tracking-widest text-[#174D32] bg-[#EEF6EE] px-3 py-1 rounded-full">
            Order Confirmed {orderId ? `• #${orderId}` : ""}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1B2B22] leading-tight">
            Your order was placed successfully!
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-gray-500">
            Thank you for shopping with MADUR.IN. Your order is being prepared with care.
          </p>
        </div>

        {savedOrder && (
          <div className="bg-[#FAF6EE] border border-[#E5DAC3] rounded-2xl p-4 text-left space-y-2 text-xs">
            {savedOrder.customerData?.meatCommunity && (
              <div className="flex justify-between gap-2">
                <span className="text-gray-500 font-bold">Community</span>
                <span className="font-black text-[#174D32]">{savedOrder.customerData.meatCommunity}</span>
              </div>
            )}
            {savedOrder.customerData?.meatDeliveryDate && (
              <div className="flex justify-between gap-2">
                <span className="text-gray-500 font-bold">Meat Delivery Date</span>
                <span className="font-black text-[#174D32]">{savedOrder.customerData.meatDeliveryDate}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-gray-500 font-bold">Total Amount</span>
              <span className="font-black text-[#174D32]">
                ₹{Math.floor((savedOrder.subtotal || 0) + (savedOrder.delivery || 0))} (
                {savedOrder.paymentMethod === "cod" ? "Cash on Delivery" : "Paid Online"})
              </span>
            </div>
          </div>
        )}

        <div className="space-y-3 pt-2">
          {savedOrder?.whatsappMessage && (
            <>
              <p className="text-[11px] font-bold text-[#174D32]">
                {alreadyRedirected
                  ? "Tap below if WhatsApp didn't open automatically:"
                  : "Redirecting you to WhatsApp to confirm your order..."}
              </p>
              <a
                href={buildWhatsAppUrl(savedOrder.whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#25D366] hover:opacity-95 text-white font-black py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-3 text-xs sm:text-sm uppercase tracking-widest"
              >
                Confirm on WhatsApp
              </a>
            </>
          )}

          <Link
            href="/account?tab=orders"
            className="w-full bg-[#174D32] hover:opacity-95 text-white font-black py-4 rounded-2xl shadow flex items-center justify-center gap-2 text-xs uppercase tracking-widest transition-all"
          >
            <span>View My Orders</span>
            <FontAwesomeIcon icon={faArrowRight} />
          </Link>

          <Link
            href="/products"
            className="w-full bg-[#FAF6EE] hover:bg-[#EFE6D5] text-[#174D32] font-black py-3.5 rounded-2xl border border-[#E5DAC3] flex items-center justify-center gap-2 text-xs uppercase tracking-widest transition-all"
          >
            <FontAwesomeIcon icon={faShoppingBag} />
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center bg-[#FAF6EE]">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#174D32]" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
