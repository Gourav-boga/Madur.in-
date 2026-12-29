"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faUser,
  faBoxOpen,
  faSignOutAlt,
  faArrowRight,
  faChevronRight,
  faClock,
  faCheckCircle,
  faSpinner,
  faSync,
  faTruck,
  faTimesCircle,
  faMapMarkerAlt,
} from "@fortawesome/free-solid-svg-icons";
import { logoutAction } from "@/lib/actions/auth";
import InvoiceModal from "@/components/common/InvoiceModal";
import SavedAddressesSection from "@/components/account/SavedAddressesSection";
import { getOrderStatusMeta } from "@/lib/orderStatus";
import { formatDeliveryDateFriendly } from "@/lib/meatSchedule";
import type { SavedAddress } from "@/lib/addresses";

interface Order {
  id: string;
  total_amount: number;
  status: string;
  created_at: string;
  items?: any[];
  user_email?: string;
  shipping_address?: string;
  payment_method?: string;
  delivery_charge?: number;
  isSubscription?: boolean;
  plan_details?: string;
  meat_community?: string | null;
  meat_delivery_date?: string | null;
}

interface Subscription {
  id: string;
  plan_details: string;
  status: string;
  quantity: number;
  customer_name: string;
  customer_email?: string;
  address?: string;
  created_at: string;
  amount_paid?: number;
  deliveries?: Delivery[];
}

interface Delivery {
  id: string;
  subscription_id: string;
  delivery_date: string;
  quantity_delivered: number;
  status: string;
}

function AccountContent() {
  const [user, setUser] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [mobileTab, setMobileTab] = useState<"profile" | "orders" | "addresses">(
    tabParam === "orders"
      ? "orders"
      : tabParam === "addresses"
        ? "addresses"
        : "profile"
  );
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  // Sync mobile view when URL ?tab=orders / ?tab=addresses or hash changes
  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (tabParam === "orders" || hash === "#orders") {
      setMobileTab("orders");
    } else if (tabParam === "addresses" || hash === "#addresses") {
      setMobileTab("addresses");
    } else {
      setMobileTab("profile");
    }
  }, [tabParam]);

  // Smoothly scroll to #orders or #addresses on desktop once loaded
  useEffect(() => {
    if (isLoading) return;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const targetId =
      tabParam === "orders" || hash === "#orders"
        ? "orders"
        : tabParam === "addresses" || hash === "#addresses"
          ? "addresses"
          : null;
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      }
    }
  }, [isLoading, tabParam]);

  const fetchOrdersList = async (email: string, signal?: AbortSignal) => {
    const orderRes = await fetch(
      `/api/orders?email=${encodeURIComponent(email)}&_t=${Date.now()}`,
      {
        signal,
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
      }
    );
    if (!orderRes.ok) return;
    const orderData = await orderRes.json();
    if (!Array.isArray(orderData)) return;
    setOrders(orderData);
    setSelectedOrder((prev) => {
      if (!prev || prev.isSubscription) return prev;
      const fresh = orderData.find((o: any) => String(o.id) === String(prev.id));
      return fresh || prev;
    });
  };

  useEffect(() => {
    const controller = new AbortController();

    async function fetchUserData() {
      try {
        const sessionRes = await fetch("/api/auth/session", {
          signal: controller.signal,
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (!sessionRes.ok) throw new Error("Session check failed");
        const session = await sessionRes.json();

        if (!session || !session.user) {
          const target =
            tabParam === "orders" ? "/login?redirect=/account?tab=orders" : "/login";
          router.push(target);
          return;
        }

        setUser(session.user);

        await fetchOrdersList(session.user.email, controller.signal);

        const addrRes = await fetch("/api/addresses", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (addrRes.ok) {
          const addrData = await addrRes.json();
          if (Array.isArray(addrData)) setAddresses(addrData);
        }

        const subRes = await fetch(
          `/api/subscriptions?email=${encodeURIComponent(session.user.email)}`,
          { signal: controller.signal }
        );
        if (subRes.ok) {
          const subData = await subRes.json();

          if (Array.isArray(subData) && subData.length > 0) {
            const subIds = subData.map((s: any) => s.id).join(",");
            const delRes = await fetch(`/api/deliveries?subscription_ids=${subIds}`, {
              signal: controller.signal,
            });
            if (delRes.ok) {
              const delData = await delRes.json();
              const enrichedSubs = subData.map((sub: any) => ({
                ...sub,
                deliveries: Array.isArray(delData)
                  ? delData.filter((d: any) => d.subscription_id === sub.id)
                  : [],
              }));
              setSubscriptions(enrichedSubs);
            } else {
              setSubscriptions(subData.map((s: any) => ({ ...s, deliveries: [] })));
            }
          } else {
            setSubscriptions([]);
          }
        }
      } catch (err: any) {
        if (err.name !== "AbortError") {
          console.error("Account Dashboard Error:", err);
        }
      } finally {
        setIsLoading(false);
      }
    }

    fetchUserData();

    return () => controller.abort();
  }, [router, tabParam]);

  const handleSignOut = async () => {
    await logoutAction();
    router.push("/");
    router.refresh();
  };

  const switchToOrders = () => {
    setMobileTab("orders");
    router.push("/account?tab=orders", { scroll: false });
    const el = document.getElementById("orders");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const switchToAddresses = () => {
    setMobileTab("addresses");
    router.push("/account?tab=addresses", { scroll: false });
    const el = document.getElementById("addresses");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const switchToProfile = () => {
    setMobileTab("profile");
    router.push("/account", { scroll: false });
  };

  const handleRefreshOrders = async () => {
    if (!user?.email) return;
    setRefreshingOrders(true);
    try {
      await fetchOrdersList(user.email);
    } catch {
      // ignore transient errors
    } finally {
      setRefreshingOrders(false);
    }
  };

  // Auto-refresh orders when user returns to this tab so Admin updates appear immediately
  useEffect(() => {
    if (!user?.email) return;
    const syncNow = () => {
      fetchOrdersList(user.email).catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") syncNow();
    };
    window.addEventListener("focus", syncNow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", syncNow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [user?.email]);

  const getStatusIcon = (status: string) => {
    const meta = getOrderStatusMeta(status);
    switch (meta.value) {
      case "completed":
        return <FontAwesomeIcon icon={faCheckCircle} className="text-green-600" />;
      case "out_for_delivery":
        return <FontAwesomeIcon icon={faTruck} className="text-indigo-600" />;
      case "processing":
        return <FontAwesomeIcon icon={faSpinner} className="text-blue-600 animate-spin" />;
      case "cancelled":
        return <FontAwesomeIcon icon={faTimesCircle} className="text-rose-600" />;
      case "pending":
      default:
        return <FontAwesomeIcon icon={faClock} className="text-amber-500" />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex justify-center items-center bg-accent/20">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-[80vh] bg-accent/20 pt-4 md:pt-10 pb-24 md:pb-14 px-3 sm:px-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-64 bg-primary/5 -z-10 blur-3xl rounded-b-[100px]"></div>

      <div className="max-w-4xl mx-auto z-10 relative">
        <div className="flex items-center justify-between gap-3 mb-4 md:mb-8 px-1 md:px-0">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-black tracking-tighter">
            {mobileTab === "orders"
              ? "My Orders"
              : mobileTab === "addresses"
                ? "Saved Addresses"
                : "My Dashboard"}
          </h1>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 bg-white p-1.5 rounded-2xl border border-gray-200 shadow-sm mb-5 md:hidden">
          <button
            type="button"
            onClick={switchToProfile}
            className={`py-2.5 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 ${
              mobileTab === "profile"
                ? "bg-secondary text-white shadow"
                : "text-gray-500"
            }`}
          >
            <FontAwesomeIcon icon={faUser} className="text-[10px]" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={switchToOrders}
            className={`py-2.5 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 ${
              mobileTab === "orders"
                ? "bg-secondary text-white shadow"
                : "text-gray-500"
            }`}
          >
            <FontAwesomeIcon icon={faBoxOpen} className="text-[10px]" />
            <span>Orders ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={switchToAddresses}
            className={`py-2.5 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 ${
              mobileTab === "addresses"
                ? "bg-secondary text-white shadow"
                : "text-gray-500"
            }`}
          >
            <FontAwesomeIcon icon={faMapMarkerAlt} className="text-[10px]" />
            <span>Address ({addresses.length})</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-6 md:gap-8">
          {/* Sidebar / Profile Card (hidden on mobile when viewing Orders or Addresses directly) */}
          <div className={`md:w-1/3 ${mobileTab !== "profile" ? "hidden md:block" : "block"}`}>
            <div className="bg-white rounded-[2rem] p-6 md:p-8 shadow-xl border border-gray-100 md:sticky md:top-24">
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-accent text-primary flex items-center justify-center mb-5 shadow-inner ring-4 ring-primary/10">
                  <FontAwesomeIcon icon={faUser} className="text-2xl md:text-3xl" />
                </div>
                <h2 className="text-lg md:text-xl font-black text-gray-800 break-all">
                  {user.email?.split("@")[0]}
                </h2>
                <p className="text-xs md:text-sm text-gray-400 font-bold mb-6 md:mb-8 uppercase tracking-widest break-all">
                  {user.email}
                </p>

                <div className="w-full flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={switchToOrders}
                    className="w-full bg-accent/50 text-black border-2 border-transparent font-black py-3.5 md:py-4 rounded-xl hover:border-primary/20 hover:bg-white transition-all text-xs md:text-sm flex items-center justify-between px-5 md:px-6 group"
                  >
                    <span>Order History ({orders.length})</span>
                    <FontAwesomeIcon icon={faChevronRight} className="text-primary group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button
                    type="button"
                    onClick={switchToAddresses}
                    className="w-full bg-accent/50 text-black border-2 border-transparent font-black py-3.5 md:py-4 rounded-xl hover:border-primary/20 hover:bg-white transition-all text-xs md:text-sm flex items-center justify-between px-5 md:px-6 group"
                  >
                    <span>Saved Addresses ({addresses.length})</span>
                    <FontAwesomeIcon icon={faChevronRight} className="text-primary group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full bg-red-50 text-red-600 font-black py-3.5 md:py-4 rounded-xl hover:bg-red-500 hover:text-white transition-all text-xs md:text-sm flex items-center justify-center gap-3"
                  >
                    <FontAwesomeIcon icon={faSignOutAlt} />
                    SIGN OUT
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className={`md:w-2/3 ${mobileTab === "profile" ? "hidden md:block" : "block"}`}>
            <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] p-5 sm:p-7 md:p-10 shadow-2xl border border-gray-100 flex flex-col gap-10">
              {/* Saved Delivery Addresses */}
              <div
                id="addresses"
                className={`scroll-mt-36 ${mobileTab === "orders" ? "hidden md:block" : "block"}`}
              >
                <SavedAddressesSection
                  addresses={addresses}
                  onAddressesChange={setAddresses}
                  defaultName={user.name || ""}
                />
              </div>

              {/* Order History */}
              <div
                id="orders"
                className={`scroll-mt-36 ${mobileTab === "addresses" ? "hidden md:block" : "block"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5 md:mb-8 pb-4 md:pb-6 border-b border-gray-100">
                  <div className="flex items-center gap-3 md:gap-4">
                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-accent flex items-center justify-center text-primary shadow-inner shrink-0">
                      <FontAwesomeIcon icon={faBoxOpen} />
                    </div>
                    <div>
                      <h3 className="text-lg md:text-2xl font-black text-gray-800">Order History</h3>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                        {orders.length} {orders.length === 1 ? "order" : "orders"} placed
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefreshOrders}
                    disabled={refreshingOrders}
                    className="h-9 px-3.5 rounded-xl bg-emerald-50 text-[#174D32] border border-emerald-200 font-black text-[11px] uppercase tracking-wider flex items-center gap-2 hover:bg-emerald-100 transition-colors disabled:opacity-60"
                  >
                    <FontAwesomeIcon icon={faSync} className={refreshingOrders ? "animate-spin" : ""} />
                    <span>{refreshingOrders ? "Refreshing..." : "Refresh Status"}</span>
                  </button>
                </div>

                {Array.isArray(orders) && orders.length > 0 ? (
                  <div className="space-y-4">
                    {orders.map((order) => {
                      const statusMeta = getOrderStatusMeta(order.status);
                      const steps = ["Placed", "Processing", "Out for Delivery", "Delivered"];
                      return (
                        <div
                          key={order.id}
                          className="bg-accent/20 border border-gray-100 hover:border-primary/25 hover:bg-white transition-all rounded-2xl md:rounded-[1.5rem] p-4 md:p-6 space-y-4 shadow-sm"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${statusMeta.pillClass}`}
                                >
                                  {getStatusIcon(order.status)}
                                  {statusMeta.label}
                                </span>
                                <span className="text-[11px] font-mono font-black text-gray-500">
                                  #{String(order.id)}
                                </span>
                              </div>
                              <p className="text-xs font-bold text-gray-500">
                                Ordered on {new Date(order.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                              </p>
                              {(order.meat_community || order.meat_delivery_date) && (
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {order.meat_community && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-[#174D32] border border-emerald-200">
                                      Community: {order.meat_community}
                                    </span>
                                  )}
                                  {order.meat_delivery_date && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                                      Delivery: {formatDeliveryDateFriendly(order.meat_delivery_date)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100 shrink-0">
                              <span className="text-lg md:text-xl font-black text-secondary">
                                ₹{order.total_amount}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setIsInvoiceOpen(true);
                                }}
                                className="text-[10px] bg-primary/15 border border-primary/30 px-4 py-2 rounded-lg font-black uppercase tracking-widest text-black hover:bg-primary transition-colors"
                              >
                                Invoice
                              </button>
                            </div>
                          </div>

                          {/* Ordered Items Preview */}
                          {Array.isArray(order.items) && order.items.length > 0 && (
                            <div className="bg-white/80 rounded-xl p-3 border border-gray-100 space-y-1">
                              {order.items.slice(0, 3).map((item: any, idx: number) => (
                                <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-bold text-gray-800 truncate">
                                    {item.quantity} × {item.unit ? `${item.unit} ` : ""}{item.name}
                                  </span>
                                  <span className="font-black text-gray-600 shrink-0">
                                    ₹{Math.floor(Number(item.price || 0) * Number(item.quantity || 1))}
                                  </span>
                                </div>
                              ))}
                              {order.items.length > 3 && (
                                <p className="text-[10px] font-bold text-gray-400">
                                  +{order.items.length - 3} more item(s)
                                </p>
                              )}
                            </div>
                          )}

                          {/* 4-Step Order Status Progress Bar */}
                          {statusMeta.value === "cancelled" ? (
                            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 text-xs font-black text-rose-700 flex items-center gap-2">
                              <FontAwesomeIcon icon={faTimesCircle} />
                              <span>This order has been cancelled.</span>
                            </div>
                          ) : (
                            <div className="pt-1">
                              <div className="grid grid-cols-4 gap-1.5">
                                {steps.map((label, idx) => {
                                  const reached = idx <= statusMeta.stepIndex;
                                  return (
                                    <div key={label} className="space-y-1.5">
                                      <div
                                        className={`h-1.5 rounded-full transition-all ${
                                          reached ? "bg-[#174D32]" : "bg-gray-200"
                                        }`}
                                      />
                                      <p
                                        className={`text-[9px] sm:text-[10px] font-black text-center leading-tight ${
                                          reached ? "text-[#174D32]" : "text-gray-400"
                                        }`}
                                      >
                                        {label}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-10 md:py-16 px-4">
                    <div className="w-24 h-24 md:w-32 md:h-32 mx-auto bg-accent/50 rounded-full flex items-center justify-center mb-5 text-primary border-4 md:border-8 border-white shadow-xl">
                      <FontAwesomeIcon icon={faBoxOpen} className="text-3xl md:text-5xl" />
                    </div>
                    <h3 className="text-xl md:text-2xl font-black text-gray-800 mb-2 tracking-tight">
                      No orders yet
                    </h3>
                    <p className="text-xs md:text-sm text-gray-500 font-bold mb-6 md:mb-10 max-w-sm mx-auto leading-relaxed">
                      You haven&apos;t purchased anything yet. Start exploring our Fresh Farm &amp; Fresh Meat products!
                    </p>

                    <Link
                      href="/products"
                      className="inline-flex bg-primary text-black font-black py-3.5 px-8 md:py-4 md:px-10 rounded-2xl shadow-xl hover:-translate-y-0.5 transition-all items-center gap-3 text-xs md:text-sm"
                    >
                      <span>START SHOPPING</span>
                      <FontAwesomeIcon icon={faArrowRight} />
                    </Link>
                  </div>
                )}
              </div>

              {/* Milk Subscription Logs (shown only for existing active subscribers while new subscriptions are on hold) */}
              {Array.isArray(subscriptions) && subscriptions.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-5 md:mb-8 pb-4 md:pb-6 border-b border-gray-100">
                  <div className="flex items-center gap-3 md:gap-4">
                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500 shadow-inner shrink-0">
                      <FontAwesomeIcon icon={faClock} />
                    </div>
                    <div>
                      <h3 className="text-lg md:text-2xl font-black text-gray-800">Milk Subscription Logs</h3>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                        Daily tracking for your active plans
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                    {subscriptions.map((sub) => (
                      <div key={sub.id} className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="p-4 md:p-6 bg-accent/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                          <div>
                            <h4 className="font-black text-base md:text-lg text-gray-800 uppercase tracking-tight">
                              {sub.plan_details}
                            </h4>
                            <div className="flex items-center gap-2 mt-1">
                              <span
                                className={`text-[10px] font-black px-2 py-1 rounded-md uppercase tracking-wider ${
                                  sub.status === "active"
                                    ? "bg-green-100 text-green-600"
                                    : "bg-gray-100 text-gray-500"
                                }`}
                              >
                                {sub.status}
                              </span>
                              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                {sub.quantity}L per day
                              </span>
                            </div>
                          </div>
                          <div className="sm:text-right">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-0.5">
                              Total Deliveries
                            </p>
                            <p className="text-xl md:text-2xl font-black text-primary leading-none">
                              {sub.deliveries?.length || 0}
                            </p>
                          </div>
                        </div>

                        <div className="px-4 md:px-6 py-3 md:py-4 bg-white border-y border-gray-100 flex items-center justify-between sm:justify-end gap-4">
                          <div className="flex flex-col sm:items-end">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5">
                              Total Paid
                            </span>
                            <span className="text-lg md:text-xl font-black text-primary">
                              ₹{sub.amount_paid || 0}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrder({
                                id: sub.id,
                                user_email: sub.customer_email || user.email,
                                shipping_address: sub.address || "Subscription Address",
                                created_at: sub.created_at,
                                payment_method: "Online Payment",
                                status: sub.status,
                                total_amount: sub.amount_paid || 0,
                                isSubscription: true,
                                plan_details: sub.plan_details,
                              });
                              setIsInvoiceOpen(true);
                            }}
                            className="text-[10px] bg-primary/10 border border-primary/20 px-4 md:px-6 py-2.5 md:py-3 rounded-xl font-black uppercase tracking-widest text-black hover:bg-primary transition-colors"
                          >
                            View Invoice
                          </button>
                        </div>

                        <div className="p-4 md:p-6">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">
                            Last 7 Deliveries
                          </p>
                          <div className="grid grid-cols-7 gap-1.5 md:gap-2">
                            {[...Array(7)].map((_, i) => {
                              const date = new Date();
                              date.setDate(date.getDate() - i);
                              const dateStr = date.toISOString().split("T")[0];
                              const delivery = Array.isArray(sub.deliveries)
                                ? sub.deliveries.find((d) => {
                                    const dbDate = d.delivery_date
                                      ? String(d.delivery_date).split("T")[0]
                                      : "";
                                    return dbDate === dateStr;
                                  })
                                : null;
                              const isToday = i === 0;

                              return (
                                <div key={i} className="flex flex-col items-center gap-1.5">
                                  <div
                                    className={`w-full aspect-square rounded-lg md:rounded-xl flex items-center justify-center transition-all ${
                                      delivery
                                        ? "bg-secondary text-white shadow-md"
                                        : "bg-accent/30 text-gray-300"
                                    } ${isToday ? "ring-2 ring-primary ring-offset-1" : ""}`}
                                  >
                                    <FontAwesomeIcon
                                      icon={delivery ? faCheckCircle : faClock}
                                      className="text-xs md:text-base"
                                    />
                                  </div>
                                  <span className="text-[8px] font-black text-gray-400 uppercase">
                                    {isToday ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" })}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
              </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <InvoiceModal
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        order={selectedOrder}
      />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex justify-center items-center bg-accent/20">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
