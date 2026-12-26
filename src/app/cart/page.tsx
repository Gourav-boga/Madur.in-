"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faMinus, faTrash, faArrowLeft, faShoppingBag } from "@fortawesome/free-solid-svg-icons";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import CheckoutModal from "@/components/checkout/CheckoutModal";

export default function CartPage() {
  const { cart, removeFromCart, updateQuantity, cartTotal } = useCart();
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const router = useRouter();

  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await fetch("/api/settings");
        const data = await res.json();
        if (data.delivery_charge) {
          setDeliveryCharge(parseFloat(data.delivery_charge));
        }
      } catch (err) {
        console.error("Error fetching delivery settings:", err);
      }
    }

    fetchSettings();
  }, []);

  const handleCheckoutClick = async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await res.json();
      if (!session || !session.user) {
        router.push("/login?redirect=/cart");
        return;
      }
      setIsCheckoutOpen(true);
    } catch (err) {
      console.error("Cart checkout auth check failed:", err);
      router.push("/login?redirect=/cart");
    }
  };

  if (cart.length === 0 && !isCheckoutOpen) {
    return (
      <div className="container min-h-[60vh] pt-8 md:pt-16 pb-24 flex flex-col items-center justify-center text-center px-4">
        <div className="w-24 h-24 rounded-full bg-accent/50 flex items-center justify-center text-5xl mb-5">🛒</div>
        <h2 className="text-2xl md:text-3xl font-black mb-3">Your cart is empty</h2>
        <p className="text-xs sm:text-sm text-gray-500 mb-7 max-w-sm leading-relaxed">
          Looks like you haven&apos;t added anything to your cart yet. Fresh Farm &amp; Fresh Meat products are waiting!
        </p>
        <Link
          href="/products"
          className="bg-secondary text-white font-black px-8 py-4 rounded-2xl shadow-lg hover:opacity-90 transition-all active:scale-95 flex items-center gap-3 text-sm"
        >
          <FontAwesomeIcon icon={faShoppingBag} />
          Start Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-3 sm:pt-5 md:pt-8 pb-28 md:pb-16">
      <div className="container">
        <div className="flex items-center gap-3 md:gap-4 mb-5 md:mb-10">
          <Link
            href="/products"
            className="w-9 h-9 md:w-10 md:h-10 rounded-full border border-gray-200 flex items-center justify-center hover:bg-accent transition-colors shrink-0"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="text-xs md:text-sm" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black leading-tight">Shopping Cart</h1>
            <p className="text-[11px] md:text-xs font-bold text-gray-400 uppercase tracking-wider">
              {cart.length} {cart.length === 1 ? "item" : "items"} in cart
            </p>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 md:gap-12">
          {/* Item List */}
          <div className="lg:w-2/3 flex flex-col gap-3 md:gap-6">
            {cart.map((item, index) => (
              <div
                key={`${item.id}-${item.selectedUnit}-${index}`}
                className="bg-white p-3 md:p-6 rounded-2xl md:rounded-3xl shadow-sm border border-gray-100 flex items-start sm:items-center gap-3 md:gap-6"
              >
                <div className="relative w-20 h-20 md:w-32 md:h-32 rounded-xl md:rounded-2xl overflow-hidden shadow-sm shrink-0 bg-gray-50 flex items-center justify-center">
                  {item.image || (item as any).image_url ? (
                    <Image
                      src={item.image || (item as any).image_url}
                      alt={item.name}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="flex flex-col items-center text-gray-300">
                      <span className="text-xl mb-1">📦</span>
                      <span className="text-[8px] font-black uppercase">No Image</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4">
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[10px] md:text-xs font-bold text-secondary mb-0.5 truncate">{item.category}</p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id, item.selectedUnit)}
                        className="text-gray-300 hover:text-red-500 transition-colors p-1 md:hidden shrink-0"
                        aria-label="Remove item"
                      >
                        <FontAwesomeIcon icon={faTrash} className="text-xs" />
                      </button>
                    </div>
                    <h3 className="text-sm md:text-lg font-black text-gray-800 mb-1 flex flex-wrap items-center gap-1.5 leading-snug">
                      <span className="truncate">{item.name}</span>
                      {item.selectedUnit && (
                        <span className="text-[10px] bg-primary/20 text-black px-2 py-0.5 rounded-full font-black uppercase tracking-wider shrink-0">
                          {item.selectedUnit}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs md:text-sm text-secondary font-black">
                      ₹{Math.floor(item.price)} <span className="text-[10px] text-gray-400 font-semibold">each</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 md:gap-8 pt-1.5 md:pt-0 border-t md:border-t-0 border-gray-50">
                    {/* Quantity Selector */}
                    <div className="flex items-center gap-2 md:gap-4 bg-accent rounded-xl px-2 py-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity - 1, item.selectedUnit)}
                        className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center hover:bg-white rounded-lg transition-colors text-gray-500"
                      >
                        <FontAwesomeIcon icon={faMinus} size="xs" />
                      </button>
                      <span className="font-black w-5 md:w-6 text-center text-xs md:text-base">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity + 1, item.selectedUnit)}
                        className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center hover:bg-white rounded-lg transition-colors text-gray-500"
                      >
                        <FontAwesomeIcon icon={faPlus} size="xs" />
                      </button>
                    </div>

                    <p className="font-black text-sm md:text-lg text-gray-900">
                      ₹{Math.floor(item.price * item.quantity)}
                    </p>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id, item.selectedUnit)}
                      className="hidden md:block text-gray-300 hover:text-red-500 transition-colors p-2"
                      aria-label="Remove item"
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:w-1/3">
            <div className="bg-white p-5 md:p-8 rounded-3xl md:rounded-[2.5rem] shadow-2xl border border-gray-100 lg:sticky lg:top-40">
              <h3 className="text-lg md:text-xl font-black mb-4 md:mb-8 pb-3 md:pb-4 border-b">Order Summary</h3>

              <div className="flex flex-col gap-3 md:gap-4 mb-5 md:mb-8 text-sm">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span className="font-bold text-gray-800">₹{Math.floor(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Delivery Charge</span>
                  <span className={deliveryCharge === 0 ? "text-green-600 font-bold" : "font-bold text-gray-800"}>
                    {deliveryCharge === 0 ? "FREE" : `₹${deliveryCharge}`}
                  </span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>GST (Tax)</span>
                  <span className="font-bold text-gray-800">₹0</span>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 md:pt-6 border-t mb-5 md:mb-8">
                <span className="text-base md:text-xl font-black">Total Payable</span>
                <span className="text-xl md:text-3xl font-black text-secondary">
                  ₹{Math.floor(cartTotal + deliveryCharge)}
                </span>
              </div>

              <div className="flex items-center gap-2 mb-5 justify-center bg-gray-50 py-2.5 rounded-xl border border-dashed border-gray-200">
                <div className="w-2 h-2 rounded-full bg-secondary animate-pulse"></div>
                <p className="text-[10px] font-black text-secondary uppercase tracking-[0.2em]">
                  Guaranteed 24 Hours Delivery
                </p>
              </div>

              <button
                type="button"
                onClick={handleCheckoutClick}
                className="w-full bg-secondary text-white font-black py-4 md:py-5 rounded-2xl shadow-xl hover:opacity-90 transition-all active:scale-95 mb-3 text-sm md:text-base"
              >
                Proceed to Checkout
              </button>

              <p className="text-[10px] text-center text-gray-400 font-bold uppercase tracking-widest">
                Secure 256-bit SSL encrypted payment
              </p>
            </div>
          </div>
        </div>
      </div>

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
      />
    </div>
  );
}
