"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faCheckCircle,
  faCreditCard,
  faTruck,
  faMapMarkerAlt,
  faCalendarAlt,
  faChevronLeft,
  faChevronRight,
  faUser,
  faPhone,
  faEnvelope,
  faBuilding,
  faHome,
  faStickyNote,
  faShieldAlt,
  faPlus,
} from "@fortawesome/free-solid-svg-icons";
import { useCart } from "@/context/CartContext";
import { placeOrderAction } from "@/lib/actions/orders";
import { BUSINESS_WHATSAPP, formatOrderWhatsAppMessage } from "@/lib/whatsappUtil";
import { DEFAULT_MEAT_SLOT_TAG, formatDeliveryDateFriendly } from "@/lib/meatSchedule";
import type { SavedAddress } from "@/lib/addresses";

declare global {
  interface Window {
    Razorpay: any;
  }
}

const DEFAULT_UNLISTED_MSG =
  "Your community isn't listed? No worries! 😊 Ping us on WhatsApp. We'll help you with your order.";

export default function CheckoutPage() {
  const { cart, cartTotal, clearCart } = useCart();
  const router = useRouter();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [unlistedCommunityMsg, setUnlistedCommunityMsg] = useState(DEFAULT_UNLISTED_MSG);

  // Delivery & Contact details
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [block, setBlock] = useState("");
  const [flatNumber, setFlatNumber] = useState("");
  const [packingNote, setPackingNote] = useState("");
  const [address, setAddress] = useState("");
  const [locationLink, setLocationLink] = useState("");
  const [isLocating, setIsLocating] = useState(false);

  // Fresh Meat Community & Delivery Schedule (shown when cart has Fresh Meat items)
  const [meatCommunity, setMeatCommunity] = useState("");
  const [meatLocations, setMeatLocations] = useState<Array<{ id: number; name: string; area?: string | null }>>([]);
  const [meatLocationsLoading, setMeatLocationsLoading] = useState(false);

  // Saved delivery addresses
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState<number | "new" | null>(null);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [newAddressLabel, setNewAddressLabel] = useState("Home");
  const [makeNewAddressDefault, setMakeNewAddressDefault] = useState(false);

  const [meatDates, setMeatDates] = useState<Array<{ id: number; delivery_date: string; label?: string | null }>>([]);
  const [meatSlotTag, setMeatSlotTag] = useState(DEFAULT_MEAT_SLOT_TAG);
  const [meatScheduleLoading, setMeatScheduleLoading] = useState(false);
  const [selectedMeatDate, setSelectedMeatDate] = useState("");
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  const [paymentMethod, setPaymentMethod] = useState("Online Payment");
  const [error, setError] = useState("");

  const hasMeatItems = cart.some(
    (item) =>
      item.vertical === "meat" ||
      /chicken|goat|pottelu|boneless|meat/i.test(item.category || "")
  );

  const isMeatLocationUnavailable =
    hasMeatItems &&
    !meatLocationsLoading &&
    (meatLocations.length === 0 || meatCommunity === "__UNLISTED__");

  const isMeatDateUnavailable =
    hasMeatItems && !meatScheduleLoading && meatDates.length === 0;

  const isMeatDeliveryUnavailable =
    isMeatLocationUnavailable || isMeatDateUnavailable;

  const applySavedAddress = (
    addr: SavedAddress,
    availableCommunities?: Array<{ id: number; name: string; area?: string | null }>
  ) => {
    setSelectedAddressId(addr.id);
    setCustomerName(addr.full_name || "");
    setCustomerPhone(addr.phone || "");
    setAddress(addr.address || "");
    setBlock(addr.block || "");
    setFlatNumber(addr.flat_number || "");
    setLocationLink(addr.location_link || "");
    setSaveNewAddress(false);

    if (addr.community) {
      const pool = availableCommunities || meatLocations;
      const match = pool.find(
        (loc) => loc.name.trim().toLowerCase() === addr.community!.trim().toLowerCase()
      );
      if (match) {
        setMeatCommunity(match.name);
      }
    }
    if (error) setError("");
  };

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);

    // Check auth + load session email
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((session) => {
        if (!session || !session.user) {
          router.replace("/login?redirect=/checkout");
          return;
        }
        const email = session.user?.email || session.email;
        if (email) setCustomerEmail(email);
        if (session.user?.name) setCustomerName((prev) => prev || session.user.name);
        setCheckingAuth(false);
      })
      .catch(() => {
        router.replace("/login?redirect=/checkout");
      });

    // Settings (delivery charge + customizable unlisted message)
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data?.delivery_charge) setDeliveryCharge(parseFloat(data.delivery_charge));
        if (data?.meat_unlisted_community_msg) {
          setUnlistedCommunityMsg(data.meat_unlisted_community_msg);
        }
      })
      .catch(() => {});

    // Load saved addresses for 1-click checkout selection
    setAddressesLoading(true);
    fetch("/api/addresses", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        const list: SavedAddress[] = Array.isArray(rows) ? rows : [];
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => Boolean(a.is_default)) || list[0];
          setSelectedAddressId(def.id);
          setCustomerName(def.full_name || "");
          setCustomerPhone(def.phone || "");
          setAddress(def.address || "");
          setBlock(def.block || "");
          setFlatNumber(def.flat_number || "");
          setLocationLink(def.location_link || "");
          setSaveNewAddress(false);
        } else {
          setSelectedAddressId("new");
          setSaveNewAddress(true);
          setMakeNewAddressDefault(true);
        }
      })
      .catch(() => {
        setSavedAddresses([]);
        setSelectedAddressId("new");
      })
      .finally(() => setAddressesLoading(false));

    // Fresh Meat active communities + active delivery dates
    setMeatLocationsLoading(true);
    setMeatScheduleLoading(true);

    fetch("/api/meatLocations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        setMeatLocations(Array.isArray(rows) ? rows : []);
      })
      .catch(() => setMeatLocations([]))
      .finally(() => setMeatLocationsLoading(false));

    fetch("/api/meatDeliveryDates", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { slotTag: DEFAULT_MEAT_SLOT_TAG, dates: [] }))
      .then((data) => {
        if (data?.slotTag) setMeatSlotTag(data.slotTag);
        const rows = Array.isArray(data?.dates) ? data.dates : [];
        setMeatDates(rows);
        if (rows.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(rows[0].delivery_date)) {
          const [y, m] = rows[0].delivery_date.split("-").map(Number);
          setCalYear(y);
          setCalMonth(m - 1);
        }
      })
      .catch(() => setMeatDates([]))
      .finally(() => setMeatScheduleLoading(false));

    return () => {
      const existingScript = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existingScript) {
        document.body.removeChild(existingScript);
      }
    };
  }, [router]);

  // Auto-select saved address's community once meatLocations finishes loading
  useEffect(() => {
    if (
      !meatLocations.length ||
      !selectedAddressId ||
      selectedAddressId === "new" ||
      meatCommunity
    ) {
      return;
    }
    const activeAddr = savedAddresses.find((a) => a.id === selectedAddressId);
    if (activeAddr?.community) {
      const match = meatLocations.find(
        (loc) => loc.name.trim().toLowerCase() === activeAddr.community!.trim().toLowerCase()
      );
      if (match) setMeatCommunity(match.name);
    }
  }, [meatLocations, savedAddresses, selectedAddressId, meatCommunity]);

  const activeMeatDateMap = useMemo(() => {
    const map = new Map<string, { id: number; delivery_date: string; label?: string | null }>();
    for (const d of meatDates) {
      map.set(d.delivery_date, d);
    }
    return map;
  }, [meatDates]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(calYear, calMonth, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const cells: Array<{ day: number | null; iso?: string }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null });
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calYear, calMonth]);

  const calendarMonthLabel = useMemo(() => {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }).format(new Date(Date.UTC(calYear, calMonth, 1)));
  }, [calYear, calMonth]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert("Geolocation not supported on this device");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationLink(`https://www.google.com/maps?q=${pos.coords.latitude},${pos.coords.longitude}`);
        setIsLocating(false);
      },
      () => {
        alert("Unable to fetch location");
        setIsLocating(false);
      }
    );
  };

  const buildUnlistedWhatsAppUrl = () => {
    const itemsList = cart
      .map((i) => `- ${i.name} (${i.selectedUnit || ""}) x ${i.quantity}`)
      .join("\n");
    const msg = `Hi MADUR.IN Team! My community isn't listed on the website for Fresh Meat delivery. Please help me place this order:\n\nName: ${customerName || "-"}\nPhone: ${customerPhone || "-"}\n\nItems:\n${itemsList}`;
    return `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(msg)}`;
  };

  const navigateToSuccessPage = (internalOrderId: string, method: "online" | "cod") => {
    const customerData = {
      name: customerName,
      phone: customerPhone,
      email: customerEmail,
      address,
      location: locationLink,
      block: block.trim() || undefined,
      flatNumber: flatNumber.trim() || undefined,
      packingNote: packingNote.trim() || undefined,
      meatCommunity:
        hasMeatItems && meatCommunity && meatCommunity !== "__UNLISTED__"
          ? meatCommunity
          : undefined,
      meatDeliveryDate:
        hasMeatItems && selectedMeatDate
          ? formatDeliveryDateFriendly(selectedMeatDate)
          : undefined,
    };

    const itemsPayload = cart.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      price: item.price,
      selectedUnit: item.selectedUnit || (item as any).unit,
    }));

    const whatsappMessage = formatOrderWhatsAppMessage(
      internalOrderId,
      customerData,
      itemsPayload,
      cartTotal,
      deliveryCharge,
      method === "cod" ? "Cash on Delivery" : "Paid Online"
    );

    try {
      sessionStorage.setItem(
        "madur_last_order_success",
        JSON.stringify({
          orderId: internalOrderId,
          customerData,
          items: itemsPayload,
          subtotal: cartTotal,
          delivery: deliveryCharge,
          paymentMethod: method,
          whatsappMessage,
        })
      );
    } catch {
      // ignore storage errors
    }

    clearCart();
    router.push(`/checkout/success?orderId=${encodeURIComponent(internalOrderId)}`);
  };

  const handleOnlinePayment = async (internalOrderId: string) => {
    try {
      const res = await fetch("/api/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: cartTotal + deliveryCharge,
          receipt: `order_${internalOrderId}`,
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Unable to start payment");

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: data.amount,
        currency: data.currency,
        name: "Madur.in",
        description: "Fresh Produce & Meat Order",
        order_id: data.orderId,
        handler: async function (response: any) {
          setIsLoading(true);
          const verifyRes = await fetch("/api/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...response,
              order_id: internalOrderId,
            }),
          });

          const verifyData = await verifyRes.json();
          if (verifyData.success) {
            navigateToSuccessPage(internalOrderId, "online");
          } else {
            setError("Payment verification failed. Please contact support.");
            setIsLoading(false);
          }
        },
        modal: {
          ondismiss: function () {
            setIsLoading(false);
          },
        },
        prefill: {
          name: customerName,
          email: customerEmail,
          contact: customerPhone,
        },
        theme: { color: "#174D32" },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      setError(err.message || "Failed to initiate payment.");
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!customerName.trim() || !customerPhone.trim() || !address.trim()) {
      setError("Please fill in your Full Name, Phone Number, and Delivery Address.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (hasMeatItems) {
      if (meatLocationsLoading || meatScheduleLoading) {
        setError("Loading available Fresh Meat communities and delivery dates. Please wait a moment.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (meatLocations.length === 0 || meatCommunity === "__UNLISTED__") {
        setError(unlistedCommunityMsg);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (!meatCommunity) {
        setError("Please select your community for Fresh Meat delivery.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (meatDates.length === 0) {
        setError("Our next meat delivery date will be announced soon. Stay tuned!");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (!selectedMeatDate || !activeMeatDateMap.has(selectedMeatDate)) {
        setError("Please select an available delivery date for your Fresh Meat order.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    setIsLoading(true);

    // Best-effort save of a newly entered address to user's account if opted in
    if ((selectedAddressId === "new" || savedAddresses.length === 0) && saveNewAddress) {
      try {
        await fetch("/api/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: newAddressLabel || "Home",
            full_name: customerName.trim(),
            phone: customerPhone.trim(),
            address: address.trim(),
            community:
              hasMeatItems && meatCommunity && meatCommunity !== "__UNLISTED__"
                ? meatCommunity
                : null,
            block: block.trim() || null,
            flat_number: flatNumber.trim() || null,
            location_link: locationLink || null,
            is_default: makeNewAddressDefault || savedAddresses.length === 0,
          }),
        });
      } catch {
        // Never block order placement if saving the address fails
      }
    }

    const result = await placeOrderAction({
      total_amount: cartTotal + deliveryCharge,
      delivery_charge: deliveryCharge,
      shipping_address: address.trim(),
      payment_method: paymentMethod,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      customer_email: customerEmail.trim(),
      location_link: locationLink,
      meat_community:
        hasMeatItems && meatCommunity && meatCommunity !== "__UNLISTED__"
          ? meatCommunity
          : undefined,
      meat_delivery_date:
        hasMeatItems && selectedMeatDate ? selectedMeatDate : undefined,
      block: block.trim() || undefined,
      flat_number: flatNumber.trim() || undefined,
      packing_note: packingNote.trim() || undefined,
      items: cart.map((item) => ({
        product_id: item.id,
        quantity: item.quantity,
        price: item.price,
        unit: item.selectedUnit,
      })),
    });

    if (result.success && result.orderId) {
      if (paymentMethod === "Online Payment") {
        await handleOnlinePayment(result.orderId);
      } else {
        navigateToSuccessPage(result.orderId, "cod");
      }
    } else {
      setError(result.error || "Failed to place order. Please try again.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      setIsLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#FAF6EE]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#174D32]"></div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="min-h-[70vh] bg-[#FAF6EE] py-16 px-4 flex flex-col items-center justify-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#EFE6D5] flex items-center justify-center text-4xl mb-4">
          🛒
        </div>
        <h1 className="text-2xl font-black text-[#1B2B22] mb-2">Your cart is empty</h1>
        <p className="text-sm text-gray-600 mb-6">Add Fresh Farm or Fresh Meat products before checking out.</p>
        <Link
          href="/products"
          className="bg-[#174D32] text-white font-black px-7 py-3.5 rounded-2xl shadow hover:opacity-90 text-xs uppercase tracking-widest"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6EE] pt-4 sm:pt-6 md:pt-8 pb-28 md:pb-16 text-[#1B2B22]">
      <div className="container max-w-5xl">
        {/* Page Header */}
        <div className="flex items-center justify-between gap-4 mb-5 md:mb-7">
          <div className="flex items-center gap-3">
            <Link
              href="/cart"
              className="w-10 h-10 rounded-full bg-white border border-[#E5DAC3] flex items-center justify-center text-[#174D32] hover:bg-[#F3ECE0] transition-colors shadow-sm"
              aria-label="Back to Cart"
            >
              <FontAwesomeIcon icon={faArrowLeft} className="text-sm" />
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#1B2B22] leading-tight">
                Checkout
              </h1>
              <p className="text-xs font-bold text-gray-500">
                Complete your delivery details below
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-black text-[#174D32] bg-white border border-[#E5DAC3] px-3.5 py-1.5 rounded-full">
            <FontAwesomeIcon icon={faShieldAlt} />
            Secure Checkout
          </span>
        </div>

        {error && (
          <div className="mb-5 p-4 bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] rounded-2xl text-xs font-black flex items-center gap-3 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#D97706] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-start">
          {/* LEFT COLUMN: Delivery & Payment Details Card */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl border border-[#E5DAC3] shadow-sm p-5 sm:p-7 space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-[#EFE6D5]">
                <span className="w-9 h-9 rounded-xl bg-[#EEF6EE] text-[#174D32] flex items-center justify-center">
                  <FontAwesomeIcon icon={faTruck} />
                </span>
                <h2 className="text-lg font-black text-[#1B2B22]">Delivery Details</h2>
              </div>

              {/* Saved Addresses 1-Click Picker */}
              {!addressesLoading && savedAddresses.length > 0 && (
                <div className="bg-[#FAF6EE] border border-[#E5DAC3] rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#174D32] flex items-center gap-2">
                      <FontAwesomeIcon icon={faMapMarkerAlt} />
                      <span>Select a Saved Address</span>
                    </span>
                    <Link
                      href="/account?tab=addresses"
                      className="text-[11px] font-black text-[#174D32] hover:underline uppercase tracking-wider"
                    >
                      Manage
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {savedAddresses.map((addr) => {
                      const isSelected = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => applySavedAddress(addr)}
                          className={`text-left p-3.5 rounded-xl border-2 transition-all flex flex-col gap-1 cursor-pointer ${
                            isSelected
                              ? "border-[#174D32] bg-[#EEF6EE]/80 shadow-sm"
                              : "border-[#E5DAC3] bg-white hover:border-[#174D32]/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] font-black uppercase tracking-wider text-[#174D32] truncate">
                                {addr.label}
                              </span>
                              {Boolean(addr.is_default) && (
                                <span className="text-[9px] font-black uppercase bg-[#174D32] text-white px-2 py-0.5 rounded-full shrink-0">
                                  Default
                                </span>
                              )}
                            </div>
                            {isSelected && (
                              <FontAwesomeIcon icon={faCheckCircle} className="text-[#174D32] shrink-0 text-sm" />
                            )}
                          </div>
                          <p className="text-xs font-black text-[#1B2B22] truncate">{addr.full_name}</p>
                          <p className="text-[11px] font-bold text-gray-500">{addr.phone}</p>
                          {addr.community && (
                            <p className="text-[10px] font-black text-[#174D32] truncate">
                              📍 {addr.community}
                            </p>
                          )}
                          <p className="text-[11px] font-medium text-gray-600 line-clamp-2 leading-snug">
                            {addr.address}
                          </p>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAddressId("new");
                        setAddress("");
                        setBlock("");
                        setFlatNumber("");
                        setLocationLink("");
                        setSaveNewAddress(true);
                        setMakeNewAddressDefault(false);
                      }}
                      className={`p-3.5 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 text-xs font-black transition-all cursor-pointer min-h-[92px] ${
                        selectedAddressId === "new"
                          ? "border-[#174D32] bg-[#EEF6EE]/70 text-[#174D32]"
                          : "border-[#D5C6A8] bg-white/70 text-gray-700 hover:border-[#174D32]/50 hover:text-[#174D32]"
                      }`}
                    >
                      <FontAwesomeIcon icon={faPlus} />
                      <span>Use a Different Address</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Fresh Meat Community & Delivery Date (Shown ONLY when cart has Fresh Meat items — NO RED ANYWHERE) */}
              {hasMeatItems && (
                <div className="space-y-4">
                  {/* Community Selector */}
                  <div className="bg-[#FAF6EE] border border-[#E5DAC3] rounded-2xl p-4 space-y-2.5">
                    <label className="text-xs font-black text-[#174D32] flex items-center gap-2">
                      <FontAwesomeIcon icon={faMapMarkerAlt} />
                      <span>Your Community (Fresh Meat Delivery) *</span>
                    </label>

                    {meatLocationsLoading ? (
                      <div className="bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3 px-4 text-xs font-bold text-gray-500">
                        Loading available communities...
                      </div>
                    ) : meatLocations.length === 0 ? (
                      <div className="bg-white border border-[#CFE3D2] rounded-xl p-4 space-y-3">
                        <p className="text-xs sm:text-sm font-black text-[#174D32] leading-relaxed">
                          {unlistedCommunityMsg}
                        </p>
                        <a
                          href={buildUnlistedWhatsAppUrl()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 bg-[#25D366] text-white font-black px-4 py-2.5 rounded-xl text-xs shadow hover:opacity-90 transition-all"
                        >
                          <span>Ping Us on WhatsApp</span>
                        </a>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <FontAwesomeIcon
                            icon={faMapMarkerAlt}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#174D32] text-sm pointer-events-none"
                          />
                          <select
                            value={meatCommunity}
                            onChange={(e) => {
                              setMeatCommunity(e.target.value);
                              if (error) setError("");
                            }}
                            className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3.5 pl-10 pr-4 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32] cursor-pointer"
                          >
                            <option value="">Select your community</option>
                            {meatLocations.map((loc) => (
                              <option key={loc.id} value={loc.name}>
                                {loc.area && !loc.name.toLowerCase().includes(loc.area.toLowerCase())
                                  ? `${loc.name} (${loc.area})`
                                  : loc.name}
                              </option>
                            ))}
                            <option value="__UNLISTED__">My community is not listed</option>
                          </select>
                        </div>

                        {meatCommunity === "__UNLISTED__" && (
                          <div className="bg-white border border-[#CFE3D2] rounded-xl p-4 space-y-3">
                            <p className="text-xs sm:text-sm font-black text-[#174D32] leading-relaxed">
                              {unlistedCommunityMsg}
                            </p>
                            <a
                              href={buildUnlistedWhatsAppUrl()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-2 bg-[#25D366] text-white font-black px-4 py-2.5 rounded-xl text-xs shadow hover:opacity-90 transition-all"
                            >
                              <span>Ping Us on WhatsApp</span>
                            </a>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Block & Flat/House Number */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-[#1B2B22] block">
                        Your Block / Tower (optional)
                      </label>
                      <div className="relative">
                        <FontAwesomeIcon
                          icon={faBuilding}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs pointer-events-none"
                        />
                        <input
                          type="text"
                          placeholder="e.g. Block A / Tower 2"
                          className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3 pl-9 pr-4 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                          value={block}
                          onChange={(e) => setBlock(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-[#1B2B22] block">
                        Flat / House Number (optional)
                      </label>
                      <div className="relative">
                        <FontAwesomeIcon
                          icon={faHome}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs pointer-events-none"
                        />
                        <input
                          type="text"
                          placeholder="e.g. 101, A-12"
                          className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3 pl-9 pr-4 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                          value={flatNumber}
                          onChange={(e) => setFlatNumber(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Meat Delivery Date Calendar (Zero Red Theme) */}
                  <div className="bg-[#FAF6EE] border border-[#E5DAC3] rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-black text-[#174D32] flex items-center gap-1.5">
                        <FontAwesomeIcon icon={faCalendarAlt} />
                        <span>Select Meat Delivery Date *</span>
                      </label>
                      <span className="text-[11px] font-extrabold text-[#174D32] bg-white px-2.5 py-0.5 rounded-full border border-[#CFE3D2]">
                        Sundays &amp; Special Days Only
                      </span>
                    </div>

                    {/* Morning Delivery Tag */}
                    <div className="bg-[#FEF9E7] border border-[#F3E2A9] rounded-xl px-3.5 py-2 text-xs font-black text-[#7C5809]">
                      🌅 {meatSlotTag}
                    </div>

                    {meatScheduleLoading ? (
                      <div className="bg-white border border-[#E5DAC3] rounded-xl py-4 px-4 text-xs font-bold text-gray-500 text-center">
                        Loading available delivery dates...
                      </div>
                    ) : meatDates.length === 0 ? (
                      <div className="bg-white border border-[#E5DAC3] rounded-xl p-4 text-center">
                        <p className="text-xs font-black text-[#174D32]">
                          Our next meat delivery date will be announced soon. Stay tuned!
                        </p>
                      </div>
                    ) : (
                      <div className="bg-white rounded-xl border border-[#E5DAC3] p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              const dt = new Date(Date.UTC(calYear, calMonth - 1, 1));
                              setCalYear(dt.getUTCFullYear());
                              setCalMonth(dt.getUTCMonth());
                            }}
                            className="w-7 h-7 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE6D5] text-xs font-black flex items-center justify-center"
                            aria-label="Previous month"
                          >
                            <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" />
                          </button>
                          <span className="text-xs font-black text-[#1B2B22] uppercase tracking-wider">
                            {calendarMonthLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const dt = new Date(Date.UTC(calYear, calMonth + 1, 1));
                              setCalYear(dt.getUTCFullYear());
                              setCalMonth(dt.getUTCMonth());
                            }}
                            className="w-7 h-7 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE6D5] text-xs font-black flex items-center justify-center"
                            aria-label="Next month"
                          >
                            <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
                          </button>
                        </div>

                        <div className="grid grid-cols-7 text-center text-[10px] font-black text-gray-400">
                          <span className="text-[#174D32]">SUN</span>
                          <span>MON</span>
                          <span>TUE</span>
                          <span>WED</span>
                          <span>THU</span>
                          <span>FRI</span>
                          <span>SAT</span>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                          {calendarDays.map((cell, idx) => {
                            if (!cell.day || !cell.iso) {
                              return <div key={`empty-${idx}`} />;
                            }
                            const match = activeMeatDateMap.get(cell.iso);
                            const isSelected = selectedMeatDate === cell.iso;

                            if (match) {
                              return (
                                <button
                                  key={cell.iso}
                                  type="button"
                                  title={match.label || "Available"}
                                  onClick={() => {
                                    setSelectedMeatDate(cell.iso!);
                                    if (error) setError("");
                                  }}
                                  className={`h-8 rounded-lg text-xs font-black transition-all ${
                                    isSelected
                                      ? "bg-[#174D32] text-white shadow-sm ring-2 ring-[#174D32]/25"
                                      : "bg-[#EEF6EE] hover:bg-[#DCEAD0] text-[#174D32] border border-[#BFD9C4]"
                                  }`}
                                >
                                  {cell.day}
                                </button>
                              );
                            }

                            return (
                              <button
                                key={cell.iso}
                                type="button"
                                disabled
                                className="h-8 rounded-lg text-gray-300 text-xs font-semibold cursor-not-allowed"
                              >
                                {cell.day}
                              </button>
                            );
                          })}
                        </div>

                        <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2.5 font-bold text-gray-500">
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#EEF6EE] border border-[#BFD9C4] inline-block" />
                              Available
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2.5 h-2.5 rounded-full bg-gray-100 inline-block" />
                              Unavailable
                            </span>
                          </div>
                          <span className="font-black text-[#174D32]">
                            {selectedMeatDate && activeMeatDateMap.has(selectedMeatDate)
                              ? `${formatDeliveryDateFriendly(selectedMeatDate)}${
                                  activeMeatDateMap.get(selectedMeatDate)?.label
                                    ? ` • ${activeMeatDateMap.get(selectedMeatDate)?.label}`
                                    : ""
                                }`
                              : "Tap a highlighted date"}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Customer Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#1B2B22] block">Full Name *</label>
                <div className="relative">
                  <FontAwesomeIcon
                    icon={faUser}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs pointer-events-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Enter your full name"
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3 pl-9 pr-4 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>
              </div>

              {/* Phone + Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#1B2B22] block">Mobile Number *</label>
                  <div className="flex items-stretch rounded-xl overflow-hidden border border-[#E5DAC3] bg-[#F3ECE0] focus-within:border-[#174D32]">
                    <span className="px-3 bg-[#E5DAC3]/70 text-xs font-black text-[#1B2B22] flex items-center gap-1">
                      <FontAwesomeIcon icon={faPhone} className="text-[10px]" />
                      +91
                    </span>
                    <input
                      type="tel"
                      required
                      placeholder="10-digit mobile"
                      className="flex-1 bg-transparent py-3 px-3 text-sm font-bold text-[#1B2B22] outline-none"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#1B2B22] block">Email (optional)</label>
                  <div className="relative">
                    <FontAwesomeIcon
                      icon={faEnvelope}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs pointer-events-none"
                    />
                    <input
                      type="email"
                      placeholder="you@example.com"
                      className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3 pl-9 pr-4 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Complete Delivery Address */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#1B2B22] block">Complete Delivery Address *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="House/Flat No., Street, Landmark, Area..."
                  className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3 px-4 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32] resize-none"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              {/* Share Location Button */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={isLocating}
                  className="w-full bg-[#EEF6EE] text-[#174D32] font-black py-3 rounded-xl border border-[#BFD9C4] flex items-center justify-center gap-2 hover:bg-[#E1EFE2] transition-all text-xs"
                >
                  <FontAwesomeIcon icon={faMapMarkerAlt} className={isLocating ? "animate-bounce" : ""} />
                  {isLocating ? "Fetching GPS Location..." : "Share My Exact GPS Location"}
                </button>
                {locationLink && (
                  <div className="bg-[#FAF6EE] px-3 py-2 rounded-xl border border-[#E5DAC3] truncate text-[11px] font-bold text-[#174D32]">
                    📍 Location attached: {locationLink}
                  </div>
                )}
              </div>

              {/* Optional Save Address Toggle (shown when entering a new address) */}
              {(selectedAddressId === "new" || savedAddresses.length === 0) && (
                <div className="bg-[#FAF6EE] border border-[#E5DAC3] rounded-2xl p-4 space-y-3">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveNewAddress}
                      onChange={(e) => setSaveNewAddress(e.target.checked)}
                      className="w-4 h-4 accent-[#174D32]"
                    />
                    <span className="text-xs font-black text-[#1B2B22]">
                      Save this address to my account for faster checkout
                    </span>
                  </label>

                  {saveNewAddress && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {["Home", "Office", "Other"].map((lbl) => (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setNewAddressLabel(lbl)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-black border transition-all cursor-pointer ${
                              newAddressLabel === lbl
                                ? "bg-[#174D32] border-[#174D32] text-white"
                                : "bg-white border-[#E5DAC3] text-gray-700"
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>

                      {savedAddresses.length > 0 && (
                        <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-gray-600">
                          <input
                            type="checkbox"
                            checked={makeNewAddressDefault}
                            onChange={(e) => setMakeNewAddressDefault(e.target.checked)}
                            className="w-3.5 h-3.5 accent-[#174D32]"
                          />
                          <span>Set as default</span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Optional Packing Note */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#1B2B22] block">Packing / Delivery Note (optional)</label>
                <div className="relative">
                  <FontAwesomeIcon
                    icon={faStickyNote}
                    className="absolute left-3.5 top-3.5 text-gray-500 text-xs pointer-events-none"
                  />
                  <input
                    type="text"
                    placeholder="Any special cutting or delivery instructions..."
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl py-3 pl-9 pr-4 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                    value={packingNote}
                    onChange={(e) => setPackingNote(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Order Summary & Payment Method */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-36">
            <div className="bg-white rounded-3xl border border-[#E5DAC3] shadow-sm p-5 sm:p-7 space-y-5">
              <h2 className="text-lg font-black text-[#1B2B22] pb-3 border-b border-[#EFE6D5]">
                Order Summary ({cart.length} {cart.length === 1 ? "item" : "items"})
              </h2>

              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {cart.map((item, idx) => (
                  <div
                    key={`${item.id}-${item.selectedUnit}-${idx}`}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-black text-[#1B2B22] truncate">{item.name}</p>
                      <p className="text-gray-500 font-semibold">
                        {item.quantity} × {item.selectedUnit || "1 unit"}
                      </p>
                    </div>
                    <span className="font-black text-[#174D32] shrink-0">
                      ₹{Math.floor(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#EFE6D5] space-y-2 text-sm">
                <div className="flex justify-between text-gray-600 font-semibold">
                  <span>Items Total</span>
                  <span>₹{Math.floor(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600 font-semibold">
                  <span>Delivery Charge</span>
                  <span className={deliveryCharge === 0 ? "text-[#174D32] font-black" : ""}>
                    {deliveryCharge === 0 ? "FREE" : `₹${deliveryCharge}`}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-3 border-t border-[#EFE6D5]">
                  <span className="text-base font-black text-[#1B2B22]">Payable Amount</span>
                  <span className="text-2xl font-black text-[#174D32]">
                    ₹{Math.floor(cartTotal + deliveryCharge)}
                  </span>
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-2.5 pt-2">
                <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest block">
                  Choose Payment Method
                </label>

                <div
                  onClick={() => setPaymentMethod("Online Payment")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer flex items-center gap-3.5 transition-all ${
                    paymentMethod === "Online Payment"
                      ? "border-[#174D32] bg-[#EEF6EE]/70"
                      : "border-[#E5DAC3] bg-[#FAF6EE]/50 hover:bg-[#FAF6EE]"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      paymentMethod === "Online Payment" ? "bg-[#174D32] text-white" : "bg-[#E5DAC3] text-gray-600"
                    }`}
                  >
                    <FontAwesomeIcon icon={faCreditCard} className="text-xs" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-black text-[#1B2B22]">Online Payment</p>
                    <p className="text-[10px] font-bold text-gray-500">Pay securely via Razorpay</p>
                  </div>
                  {paymentMethod === "Online Payment" && (
                    <FontAwesomeIcon icon={faCheckCircle} className="text-[#174D32]" />
                  )}
                </div>

                <div
                  onClick={() => setPaymentMethod("Cash on Delivery")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer flex items-center gap-3.5 transition-all ${
                    paymentMethod === "Cash on Delivery"
                      ? "border-[#174D32] bg-[#EEF6EE]/70"
                      : "border-[#E5DAC3] bg-[#FAF6EE]/50 hover:bg-[#FAF6EE]"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      paymentMethod === "Cash on Delivery" ? "bg-[#174D32] text-white" : "bg-[#E5DAC3] text-gray-600"
                    }`}
                  >
                    <FontAwesomeIcon icon={faTruck} className="text-xs" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-black text-[#1B2B22]">Cash on Delivery</p>
                    <p className="text-[10px] font-bold text-gray-500">Pay when you receive items</p>
                  </div>
                  {paymentMethod === "Cash on Delivery" && (
                    <FontAwesomeIcon icon={faCheckCircle} className="text-[#174D32]" />
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || isMeatDeliveryUnavailable}
                className="w-full bg-[#174D32] hover:bg-[#123d27] text-white font-black py-4 rounded-2xl shadow-lg transition-all active:scale-[0.99] flex items-center justify-center gap-2.5 text-sm uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : isMeatDeliveryUnavailable ? (
                  <span>Please Select Available Community &amp; Date</span>
                ) : (
                  <>
                    <FontAwesomeIcon icon={faCheckCircle} />
                    <span>{paymentMethod === "Cash on Delivery" ? "Confirm Order" : "Proceed to Payment"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
