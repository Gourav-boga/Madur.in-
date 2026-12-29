"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faTrash, faArrowLeft, faImages, faCheck, faClock, faUserPlus, faChevronRight } from "@fortawesome/free-solid-svg-icons";


interface Subscription {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address: string;
  plan_details: string;
  status: string;
  created_at: string;
  location_link?: string;
  payment_screenshot_url?: string;
  amount_paid?: number;
  delivery_count?: number;
  product_id?: string;
  quantity?: number;
  products?: {
    name: string;
    unit: string;
  };
}

interface Delivery {
  id: string;
  subscription_id: string;
  delivery_date: string;
  status: string;
  notes: string;
}

export default function AdminSubscriptionsPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [deliveriesToday, setDeliveriesToday] = useState<Delivery[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    customer_name: "",
    customer_email: "",
    customer_phone: "",
    address: "",
    plan_details: "",
    status: "active",
    product_id: "",
    quantity: 1,
    street: "",
    location_link: ""
  });
  const [dairyProducts, setDairyProducts] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    const isAdmin = sessionStorage.getItem("isAdminAuthenticated");
    if (isAdmin !== "true") {
      router.push("/admin/login");
    } else {
      setIsAuthorized(true);
      fetchData();
    }
  }, [selectedDate]);

  async function fetchData() {
    setIsLoading(true);
    try {
      // 1. Fetch Products
      const prodRes = await fetch(`${window.location.origin}/api/productList`, { cache: "no-store" });
      const prodData = await prodRes.json();
      setDairyProducts(Array.isArray(prodData) ? prodData : []);
      if (Array.isArray(prodData) && prodData.length > 0 && !formData.product_id) {
        setFormData(prev => ({ ...prev, product_id: prodData[0].id }));
      }

      // 2. Fetch all subscriptions
      const subRes = await fetch(`${window.location.origin}/api/subscriptions`, { cache: "no-store" });
      const fetchedSubData = await subRes.json();

      // 3. Fetch all deliveries (to calculate counts)
      const delAllRes = await fetch(`${window.location.origin}/api/deliveries`, { cache: "no-store" });
      const allDeliveries = await delAllRes.json();

      // Calculate delivery counts
      const counts: Record<string, number> = {};
      (Array.isArray(allDeliveries) ? allDeliveries : []).forEach((d: any) => {
        counts[d.subscription_id] = (counts[d.subscription_id] || 0) + 1;
      });

      // 4. Fetch today's deliveries
      const delTodayRes = await fetch(`${window.location.origin}/api/deliveries?date=${selectedDate}`, { cache: "no-store" });
      const dateDel = await delTodayRes.json();
      setDeliveriesToday(Array.isArray(dateDel) ? dateDel : []);

      // Enrich subscriptions with counts and product names
      const enrichedSubscriptions = (Array.isArray(fetchedSubData) ? fetchedSubData : []).map((sub: any) => {
        const prod = (Array.isArray(prodData) ? prodData : []).find((p: any) => p.id === sub.product_id);
        return {
          ...sub,
          delivery_count: counts[sub.id] || 0,
          products: prod ? { name: prod.name, unit: prod.unit } : null
        };
      });

      setSubscriptions(enrichedSubscriptions);

    } catch (err) {
      console.error("Error fetching admin data:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const selectedProd = dairyProducts.find(p => p.id === formData.product_id);
      const finalPlanDetails = formData.plan_details || `Daily ${formData.quantity}${selectedProd?.unit || 'L'} ${selectedProd?.name || 'Milk'}`;

      const response = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          plan_details: finalPlanDetails
        })
      });

      if (!response.ok) throw new Error("Failed to add subscription");

      setIsModalOpen(false);
      setFormData({
        customer_name: "",
        customer_email: "",
        customer_phone: "",
        address: "",
        plan_details: "",
        status: "active",
        product_id: dairyProducts[0]?.id || "",
        quantity: 1,
        street: "",
        location_link: ""
      });
      fetchData();
    } catch (err) {
      alert("Error adding subscription!");
    } finally {
      setIsLoading(false);
    }
  };

  const deleteSubscriber = async (subId: string, name: string) => {
    if (!confirm(`Delete "${name}"? This will also remove all their delivery history.`)) return;
    try {
      const response = await fetch(`/api/subscriptions?id=${subId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete");
      fetchData();
    } catch (err) {
      alert("Error deleting subscriber!");
    }
  };

  const toggleDelivery = async (subId: string) => {
    const existing = deliveriesToday.find(d => d.subscription_id === subId);
    try {
      if (existing) {
        await fetch(`/api/deliveries?id=${existing.id}`, { method: "DELETE" });
      } else {
        await fetch("/api/deliveries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subscription_id: subId,
            delivery_date: selectedDate,
            status: 'delivered'
          })
        });
      }
      fetchData();
    } catch (err) {
      alert("Error toggling delivery!");
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-accent/30 text-primary">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-current"></div>
      </div>
    );
  }

  return (
    <div className="p-3.5 sm:p-6 md:p-8">
      <div className="container mx-auto max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link href="/admin" className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 shadow-sm transition-all duration-300 shrink-0 lg:hidden">
              <FontAwesomeIcon icon={faArrowLeft} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-black">Subscription Board</h1>
              <p className="text-gray-500 font-bold text-[11px] sm:text-xs md:text-sm uppercase tracking-wider sm:tracking-widest truncate">Active Date: {new Date(selectedDate).toDateString()}</p>
            </div>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-primary text-black font-black px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl shadow-lg hover:opacity-90 transition-all flex items-center justify-center gap-2 text-xs sm:text-sm shrink-0"
          >
            <FontAwesomeIcon icon={faUserPlus} />
            New Subscriber
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:gap-8">
          <div className="bg-white rounded-3xl md:rounded-[2.5rem] shadow-xl border border-gray-100 overflow-hidden">
            <div className="p-4 sm:p-6 md:p-8 border-b bg-primary/5 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 sm:gap-4">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-black">Active Subscribers &amp; Daily Tracking</h3>
                <p className="text-xs sm:text-sm text-gray-400 font-bold mt-1 uppercase tracking-wider sm:tracking-widest">Mark delivery status for {new Date(selectedDate).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-2 sm:gap-3 bg-white p-2 rounded-2xl shadow-sm border border-gray-100 w-full sm:w-auto">
                 <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2 shrink-0">Date:</span>
                 <input 
                   type="date" 
                   className="bg-accent/50 border-none rounded-xl py-2 px-3 sm:px-4 font-bold outline-none focus:ring-2 ring-primary/20 text-xs sm:text-sm cursor-pointer flex-1 min-w-0"
                   value={selectedDate}
                   onChange={(e) => setSelectedDate(e.target.value)}
                 />
              </div>
            </div>

            {/* Mobile Subscriber Cards */}
            <div className="md:hidden divide-y divide-gray-100 text-black">
              {(!Array.isArray(subscriptions) || subscriptions.length === 0) ? (
                <div className="px-4 py-16 text-center text-gray-400 font-bold text-sm">No active subscribers found.</div>
              ) : subscriptions.map((sub) => {
                const isDelivered = Array.isArray(deliveriesToday) && deliveriesToday.some((d) => d.subscription_id === sub.id);
                return (
                  <div key={sub.id} className={`p-4 space-y-3 ${isDelivered ? "bg-green-50/40" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <Link href={`/admin/subscriptions/${sub.id}`} className="min-w-0 flex-1">
                        <p className="font-black text-sm text-gray-900 uppercase tracking-tight truncate">{sub.customer_name}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] text-primary font-black uppercase">
                            {(sub.quantity ?? 1) >= 1 ? `${sub.quantity ?? 1} L` : `${Math.round((sub.quantity ?? 1) * 1000)} ml`}
                          </span>
                          <span className="text-[10px] text-gray-400">•</span>
                          <span className="text-[11px] text-secondary font-black uppercase">Fresh Milk</span>
                        </div>
                        <p className="text-xs text-gray-500 font-bold mt-0.5">{sub.customer_phone}</p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleDelivery(sub.id)}
                        className={`h-10 px-3 rounded-xl flex items-center justify-center gap-1.5 font-black text-[11px] uppercase tracking-wider shrink-0 transition-all shadow-sm ${
                          isDelivered
                            ? "bg-green-500 text-white"
                            : "bg-white text-gray-700 border border-gray-200"
                        }`}
                      >
                        <FontAwesomeIcon icon={isDelivered ? faCheck : faClock} />
                        {isDelivered ? "Done" : "Mark"}
                      </button>
                    </div>

                    {(sub.location_link || sub.payment_screenshot_url) && (
                      <div className="flex items-center gap-3">
                        {sub.location_link && (
                          <a href={sub.location_link} target="_blank" rel="noopener noreferrer" className="text-secondary bg-emerald-50 px-3 py-1.5 rounded-lg font-black text-[11px]">
                            Open Maps
                          </a>
                        )}
                        {sub.payment_screenshot_url && (
                          <Link href={sub.payment_screenshot_url} target="_blank" className="flex items-center gap-2 text-[11px] font-bold text-gray-600 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200">
                            <div className="relative w-6 h-6 rounded overflow-hidden shrink-0">
                              <Image src={sub.payment_screenshot_url} alt="Payment" fill className="object-cover" />
                            </div>
                            Payment Proof
                          </Link>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          const message = `*Subscription details :*\n*Client:* ${sub.customer_name}\n*Phone:* ${sub.customer_phone}\n*Quantity:* ${sub.quantity ?? 1} L\n*Address:* ${sub.address}\n*Location:* ${sub.location_link || "Not provided"}\n*Subscription Link:* ${window.location.origin}/admin/subscriptions/${sub.id}`;
                          window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
                        }}
                        className="flex-1 h-9 rounded-xl bg-green-50 text-green-700 font-black text-xs flex items-center justify-center gap-1.5"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 fill-current" viewBox="0 0 448 512"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-5.5-2.8-23.4-8.6-44.5-27.4-16.4-14.6-27.4-32.8-30.7-38.4-3.2-5.5-.3-8.5 2.5-11.2 2.5-2.5 5.5-6.5 8.3-9.7 2.8-3.3 3.8-5.7 5.7-9.4 1.9-3.7 1-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 13.2 5.8 23.5 9.2 31.5 11.8 13.3 4.2 25.4 3.6 35 2.2 10.7-1.5 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" /></svg>
                        WhatsApp
                      </button>
                      <Link
                        href={`/admin/subscriptions/${sub.id}`}
                        className="flex-1 h-9 rounded-xl bg-[#174D32] text-white font-black text-xs flex items-center justify-center gap-1"
                      >
                        Account
                        <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => deleteSubscriber(sub.id, sub.customer_name)}
                        className="w-9 h-9 rounded-xl bg-red-50 text-red-500 flex items-center justify-center shrink-0"
                        title="Delete customer"
                      >
                        <FontAwesomeIcon icon={faTrash} size="sm" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-accent/50 text-gray-500 text-[10px] font-black uppercase tracking-[0.2em]">
                    <th className="px-8 py-5 text-center">Status</th>
                    <th className="px-8 py-5">Customer</th>
                    <th className="px-8 py-5">Maps Link</th>
                    <th className="px-8 py-5">Payment Proof</th>
                    <th className="px-8 py-5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(!Array.isArray(subscriptions) || subscriptions.length === 0) ? (
                    <tr><td colSpan={5} className="px-8 py-20 text-center text-gray-400 font-bold">No active subscribers found.</td></tr>
                  ) : subscriptions.map(sub => {
                    const isDelivered = Array.isArray(deliveriesToday) && deliveriesToday.some(d => d.subscription_id === sub.id);
                    return (
                      <tr
                        key={sub.id}
                        className={`hover:bg-gray-50/50 transition-colors cursor-pointer ${isDelivered ? 'bg-green-50/30' : ''}`}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('a')) return;
                          router.push(`/admin/subscriptions/${sub.id}`);
                        }}
                      >
                        <td className="px-8 py-6 text-center">
                          <button
                            onClick={() => toggleDelivery(sub.id)}
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all shadow-md active:scale-90 ${isDelivered ? 'bg-green-500 text-white shadow-green-200' : 'bg-white text-gray-300 border border-gray-100 hover:border-primary/50'}`}
                          >
                            <FontAwesomeIcon icon={isDelivered ? faCheck : faClock} className={isDelivered ? 'text-xl' : 'text-lg'} />
                          </button>
                        </td>
                        <td className="px-8 py-6">
                          <Link href={`/admin/subscriptions/${sub.id}`} className="group/name flex flex-col">
                            <span className="font-black text-gray-800 text-sm uppercase tracking-tight group-hover/name:text-primary transition-colors">{sub.customer_name}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-primary font-black uppercase">
                                {(sub.quantity ?? 1) >= 1 ? `${sub.quantity ?? 1} L` : `${Math.round((sub.quantity ?? 1) * 1000)} ml`}
                              </span>
                              <span className="text-[10px] text-gray-400 font-bold uppercase">•</span>
                              <span className="text-[10px] text-secondary font-black uppercase">Fresh Milk</span>
                            </div>
                            <span className="text-[10px] text-gray-400 font-bold uppercase">{sub.customer_phone}</span>
                          </Link>
                        </td>
                        <td className="px-8 py-6">
                          {sub.location_link ? (
                            <a href={sub.location_link} target="_blank" rel="noopener noreferrer" className="text-secondary hover:underline font-bold text-xs uppercase tracking-tighter">Open Maps</a>
                          ) : (
                            <span className="text-gray-300 text-xs">-</span>
                          )}
                        </td>
                        <td className="px-8 py-6">
                          {sub.payment_screenshot_url ? (
                            <Link href={sub.payment_screenshot_url} target="_blank" className="relative block w-12 h-12 rounded-lg overflow-hidden border border-gray-200 hover:border-primary transition-all">
                              <Image src={sub.payment_screenshot_url} alt="Payment" fill className="object-cover" />
                            </Link>
                          ) : (
                            <span className="text-gray-300 text-xs">-</span>
                          )}
                        </td>
                        <td className="px-8 py-6 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={(e) => { 
                                e.stopPropagation();
                                const message = `*Subscription details :*\n*Client:* ${sub.customer_name}\n*Phone:* ${sub.customer_phone}\n*Quantity:* ${sub.quantity ?? 1} L\n*Address:* ${sub.address}\n*Location:* ${sub.location_link || 'Not provided'}\n*Subscription Link:* ${window.location.origin}/admin/subscriptions/${sub.id}`;
                                const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
                                window.open(url, '_blank');
                              }}
                              className="w-10 h-10 rounded-xl bg-green-50 text-green-600 flex items-center justify-center hover:bg-green-600 hover:text-white transition-all shadow-sm"
                              title="Share to WhatsApp"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 fill-current" viewBox="0 0 448 512"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-5.5-2.8-23.4-8.6-44.5-27.4-16.4-14.6-27.5-32.8-30.7-38.4-3.2-5.5-.3-8.5 2.5-11.2 2.5-2.5 5.5-6.5 8.3-9.7 2.8-3.3 3.8-5.7 5.7-9.4 1.9-3.7 1-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 13.2 5.8 23.5 9.2 31.5 11.8 13.3 4.2 25.4 3.6 35 2.2 10.7-1.5 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"/></svg>
                            </button>
                            <button
                              onClick={() => deleteSubscriber(sub.id, sub.customer_name)}
                              className="w-10 h-10 rounded-xl bg-red-50 text-red-400 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-sm"
                              title="Delete customer"
                            >
                              <FontAwesomeIcon icon={faTrash} size="sm" />
                            </button>
                            <Link
                              href={`/admin/subscriptions/${sub.id}`}
                              className="w-10 h-10 rounded-xl bg-accent text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-all shadow-sm"
                            >
                              <FontAwesomeIcon icon={faChevronRight} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>

              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Add Subscription Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl md:rounded-[3rem] p-5 sm:p-8 md:p-10 max-w-lg w-full shadow-2xl animate-in zoom-in-95 my-4 sm:my-8 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-black mb-6 text-black">New Subscription</h2>
            <form onSubmit={handleAddSubscription} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Customer Name</label>
                <input required
                  className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 text-black"
                  value={formData.customer_name}
                  onChange={e => setFormData({ ...formData, customer_name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Customer Email (to link with account)</label>
                <input required type="email"
                  className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 text-black"
                  placeholder="customer@email.com"
                  value={formData.customer_email}
                  onChange={e => setFormData({ ...formData, customer_email: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Phone</label>
                  <input required
                    className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 text-black"
                    value={formData.customer_phone}
                    onChange={e => setFormData({ ...formData, customer_phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Quantity (Daily)</label>
                  <select
                    required
                    className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 appearance-none text-black"
                    value={formData.quantity}
                    onChange={e => setFormData({ ...formData, quantity: parseFloat(e.target.value) })}
                  >
                    <option value="1">1 Litre</option>
                    <option value="0.5">500 ml</option>
                    <option value="1.5">1.5 Litres</option>
                    <option value="2">2 Litres</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Plan Details (Optional)</label>
                <input
                  placeholder="e.g. Daily 1L Milk (Auto-generated if empty)"
                  className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 text-black"
                  value={formData.plan_details}
                  onChange={e => setFormData({ ...formData, plan_details: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Street / Landmark / House No.</label>
                <input
                  className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 text-black"
                  placeholder="e.g. Near Hanuman Temple, Road No 1"
                  value={formData.street}
                  onChange={e => setFormData({ ...formData, street: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Location Link (Google Maps)</label>
                <input
                  type="url"
                  className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 text-black"
                  placeholder="https://maps.google.com/..."
                  value={formData.location_link}
                  onChange={e => setFormData({ ...formData, location_link: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Address</label>
                <textarea required
                  className="w-full bg-accent/50 rounded-2xl py-4 px-6 font-bold outline-none border-none focus:ring-4 ring-primary/20 h-24 text-black"
                  value={formData.address}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 bg-gray-100 font-bold py-4 rounded-xl text-black">Cancel</button>
                <button type="submit" className="flex-1 bg-primary text-black font-black py-4 rounded-xl shadow-lg">Save Subscriber</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
