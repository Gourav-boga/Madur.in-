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
} from "@fortawesome/free-solid-svg-icons";
import { logoutAction } from "@/lib/actions/auth";
import InvoiceModal from "@/components/common/InvoiceModal";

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
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [mobileTab, setMobileTab] = useState<"profile" | "orders">(
    tabParam === "orders" ? "orders" : "profile"
  );
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  // Sync mobile view when URL ?tab=orders or #orders changes
  useEffect(() => {
    const wantsOrders =
      tabParam === "orders" ||
      (typeof window !== "undefined" && window.location.hash === "#orders");
    setMobileTab(wantsOrders ? "orders" : "profile");
  }, [tabParam]);

  // Smoothly scroll to #orders on desktop once loaded
  useEffect(() => {
    if (isLoading) return;
    const wantsOrders =
      tabParam === "orders" ||
      (typeof window !== "undefined" && window.location.hash === "#orders");
    if (wantsOrders) {
      const el = document.getElementById("orders");
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      }
    }
  }, [isLoading, tabParam]);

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

        const orderRes = await fetch(
          `/api/orders?email=${encodeURIComponent(session.user.email)}`,
          { signal: controller.signal, cache: "no-store" }
        );
        if (orderRes.ok) {
          const orderData = await orderRes.json();
          if (Array.isArray(orderData)) setOrders(orderData);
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

  const switchToProfile = () => {
    setMobileTab("profile");
    router.push("/account", { scroll: false });
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed":
        return <FontAwesomeIcon icon={faCheckCircle} className="text-green-500" />;
      case "pending":
        return <FontAwesomeIcon icon={faClock} className="text-orange-400" />;
      case "processing":
        return <FontAwesomeIcon icon={faSpinner} className="text-blue-500 animate-spin" />;
      default:
        return <FontAwesomeIcon icon={faBoxOpen} className="text-gray-400" />;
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
            {mobileTab === "orders" ? "My Orders" : "My Dashboard"}
          </h1>
        </div>

        {/* Mobile Tab Switcher: lets My Orders show Orders directly without Profile blocking it */}
        <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-gray-200 shadow-sm mb-5 md:hidden">
          <button
            type="button"
            onClick={switchToProfile}
            className={`py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
              mobileTab === "profile"
                ? "bg-secondary text-white shadow"
                : "text-gray-500"
            }`}
          >
            <FontAwesomeIcon icon={faUser} />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={switchToOrders}
            className={`py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
              mobileTab === "orders"
                ? "bg-secondary text-white shadow"
                : "text-gray-500"
            }`}
          >
            <FontAwesomeIcon icon={faBoxOpen} />
            <span>My Orders ({orders.length})</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-6 md:gap-8">
          {/* Sidebar / Profile Card (hidden on mobile when viewing My Orders directly) */}
          <div className={`md:w-1/3 ${mobileTab === "orders" ? "hidden md:block" : "block"}`}>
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

          {/* Main Content Area (on mobile when tab=orders, Orders appear FIRST at the top!) */}
          <div className={`md:w-2/3 ${mobileTab === "profile" ? "hidden md:block" : "block"}`}>
            <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] p-5 sm:p-7 md:p-10 shadow-2xl border border-gray-100 flex flex-col gap-10">
              {/* Order History FIRST on mobile/orders view */}
              <div id="orders" className="scroll-mt-36">
                <div className="flex items-center justify-between mb-5 md:mb-8 pb-4 md:pb-6 border-b border-gray-100">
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
                </div>

                {Array.isArray(orders) && orders.length > 0 ? (
                  <div className="space-y-3 md:space-y-4">
                    {orders.map((order) => (
                      <div
                        key={order.id}
                        className="bg-accent/20 border-2 border-transparent hover:border-primary/20 hover:bg-white transition-all rounded-2xl md:rounded-[1.5rem] p-4 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
                      >
                        <div>
                          <div className="flex items-center gap-2 mb-1.5">
                            {getStatusIcon(order.status)}
                            <span className="text-xs font-black uppercase tracking-widest text-gray-800">
                              {order.status}
                            </span>
                            <span className="text-[10px] font-bold text-gray-400 uppercase ml-1">
                              #{String(order.id)}
                            </span>
                          </div>
                          <p className="text-xs md:text-sm font-bold text-gray-500">
                            Ordered on {new Date(order.created_at).toLocaleDateString()}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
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
                    ))}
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

              {/* Milk Subscription Logs */}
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

                {Array.isArray(subscriptions) && subscriptions.length > 0 ? (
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
                ) : (
                  <div className="bg-accent/10 rounded-3xl p-6 text-center border-2 border-dashed border-accent/30">
                    <FontAwesomeIcon icon={faClock} className="text-2xl text-gray-300 mb-2" />
                    <p className="text-xs md:text-sm font-bold text-gray-500 italic">
                      No active milk subscriptions found for your email.
                    </p>
                  </div>
                )}
              </div>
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
