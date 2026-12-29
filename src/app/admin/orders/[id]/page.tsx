"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faMapMarkerAlt, faPhone, faEnvelope, faCalendarAlt, faCreditCard, faTruck, faCheckCircle, faClock, faDownload, faTimesCircle } from "@fortawesome/free-solid-svg-icons";
import { buildCustomerWhatsAppUrl, formatISTDateTime, normalizeProductImageUrl } from "@/lib/orderExports";
import { formatDeliveryDateFriendly } from "@/lib/meatSchedule";
import { ORDER_STATUS_OPTIONS, getOrderStatusMeta } from "@/lib/orderStatus";

interface OrderItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  price: number;
  image_url?: string | null;
}

interface Order {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  location_link?: string;
  meat_community?: string | null;
  meat_delivery_date?: string | null;
  total_amount: number;
  delivery_charge: number;
  payment_method: string;
  status: string;
  created_at: string;
  items: OrderItem[];
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const isAdmin = sessionStorage.getItem("isAdminAuthenticated");
    if (isAdmin !== "true") {
      router.push("/admin/login");
    } else {
      fetchOrderDetails();
    }
  }, [resolvedParams.id]);

  async function fetchOrderDetails() {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/orders?id=${resolvedParams.id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || data?.error) {
        setOrder(null);
      } else {
        setOrder(data);
      }
    } catch (err) {
      console.error("Error fetching order details:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const updateStatus = async (newStatus: string) => {
    try {
      const res = await fetch(`/api/admin/orders`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: resolvedParams.id, status: newStatus })
      });
      if (res.ok) fetchOrderDetails();
    } catch (err) {
      alert("Failed to update status");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-accent/30">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-accent/30 text-black">
        <h2 className="text-2xl font-black mb-4">Order Not Found</h2>
        <Link href="/admin/orders" className="bg-primary text-black px-6 py-2 rounded-xl font-bold">Back to Orders</Link>
      </div>
    );
  }

  return (
    <div className="p-3.5 sm:p-6 md:p-8 text-black">
      <div className="container mx-auto max-w-5xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link href="/admin/orders" className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 shadow-sm shrink-0">
              <FontAwesomeIcon icon={faArrowLeft} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black">Order File</h1>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em] truncate">#{order.id.toString().toUpperCase()}</p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 no-print">
            <a
              href={buildCustomerWhatsAppUrl(order)}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#25D366] text-white font-black px-3 sm:px-4 py-2.5 rounded-xl hover:opacity-90 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs uppercase tracking-wider text-center"
            >
              WhatsApp Customer
            </a>
            <button 
              onClick={() => window.print()} 
              className="bg-white text-gray-800 font-bold px-3 sm:px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs uppercase tracking-wider text-center"
            >
              <FontAwesomeIcon icon={faDownload} />
              Download PDF
            </button>
            <select
              aria-label="Update order status"
              value={getOrderStatusMeta(order.status).value}
              onChange={(e) => updateStatus(e.target.value)}
              className={`col-span-2 sm:col-span-1 h-10 rounded-xl border px-3 text-xs font-black outline-none cursor-pointer ${getOrderStatusMeta(order.status).selectClass}`}
            >
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Status: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8 text-black">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-6 md:space-y-8">
            <div className="bg-white rounded-3xl md:rounded-[2.5rem] p-5 sm:p-8 shadow-sm border border-gray-100">
               <h3 className="text-lg font-black mb-6 flex items-center gap-2">
                 <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">📦</div>
                 Order Summary
               </h3>
               
               <div className="space-y-4">
                 {(order.items || []).map((item, i) => {
                   const thumb = normalizeProductImageUrl(item.image_url);
                   return (
                     <div key={i} className="flex justify-between items-center py-4 border-b last:border-none gap-4">
                       <div className="flex items-center gap-3 min-w-0">
                         {thumb && (
                           <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                             <Image src={thumb} alt={item.name} fill className="object-cover" unoptimized />
                           </div>
                         )}
                         <div className="min-w-0">
                           <p className="font-black text-sm uppercase tracking-tight truncate">{item.name}</p>
                           <p className="text-[10px] text-gray-400 font-bold uppercase">{item.quantity} x {item.unit}</p>
                         </div>
                       </div>
                       <span className="font-black text-secondary shrink-0">₹{Math.floor(item.price * item.quantity)}</span>
                     </div>
                   );
                 })}
               </div>

               <div className="mt-8 pt-6 border-t border-dashed border-gray-200 space-y-3">
                 <div className="flex justify-between items-center text-sm">
                   <span className="text-gray-400 font-bold uppercase tracking-widest">Items Total</span>
                   <span className="font-bold text-gray-700">₹{Math.floor(order.total_amount - (order.delivery_charge || 0))}</span>
                 </div>
                 <div className="flex justify-between items-center text-sm">
                   <span className="text-gray-400 font-bold uppercase tracking-widest">Delivery Charge</span>
                   <span className="font-bold text-gray-700">₹{Math.floor(order.delivery_charge || 0)}</span>
                 </div>
                 <div className="flex justify-between items-center pt-3 border-t">
                   <span className="text-gray-400 font-black uppercase tracking-widest text-xs">Total Amount</span>
                   <span className="text-3xl font-black text-secondary">₹{Math.floor(order.total_amount)}</span>
                 </div>
               </div>
            </div>

            <div className="bg-white rounded-3xl md:rounded-[2.5rem] p-5 sm:p-8 shadow-sm border border-gray-100 space-y-4">
               <h3 className="text-lg font-black">Delivery Address &amp; Schedule</h3>
               {(order.meat_community || order.meat_delivery_date) && (
                 <div className="flex flex-wrap gap-2">
                   {order.meat_community && (
                     <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-black text-[#174D32]">
                       Community: {order.meat_community}
                     </span>
                   )}
                   {order.meat_delivery_date && (
                     <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-black text-amber-800">
                       Delivery Date: {formatDeliveryDateFriendly(order.meat_delivery_date)}
                     </span>
                   )}
                 </div>
               )}
               <p className="bg-accent/30 p-4 sm:p-6 rounded-2xl font-bold text-gray-700 leading-relaxed border border-gray-50 break-words">
                 {order.shipping_address}
               </p>
               {order.location_link && (
                 <a href={order.location_link} target="_blank" rel="noopener noreferrer" className="mt-4 w-full bg-green-50 text-green-600 font-black py-3.5 sm:py-4 rounded-2xl flex items-center justify-center gap-3 border border-green-100 hover:bg-green-100 transition-all">
                   <FontAwesomeIcon icon={faMapMarkerAlt} />
                   View on Google Maps
                 </a>
               )}
            </div>
          </div>

          {/* Sidebar Info */}
          <div className="space-y-6 md:space-y-8 text-black">
             <div className="bg-white rounded-3xl md:rounded-[2.5rem] p-5 sm:p-8 shadow-sm border border-gray-100">
                <h3 className="text-lg font-black mb-5 sm:mb-6">Customer Profile</h3>
                <div className="space-y-5 sm:space-y-6">
                   <div className="flex items-center gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center text-gray-400 shrink-0">
                        <FontAwesomeIcon icon={faPhone} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Phone</p>
                        <p className="font-bold break-words">{order.customer_phone}</p>
                      </div>
                   </div>
                   <div className="flex items-center gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center text-gray-400 shrink-0">
                        <FontAwesomeIcon icon={faEnvelope} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Email</p>
                        <p className="font-bold break-all text-sm">{order.customer_email}</p>
                      </div>
                   </div>
                   <div className="flex items-center gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center text-gray-400 shrink-0">
                        <FontAwesomeIcon icon={faCalendarAlt} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Order Date (IST)</p>
                        <p className="font-bold text-sm">{formatISTDateTime(order.created_at)}</p>
                      </div>
                   </div>
                </div>
             </div>

             <div className="bg-white rounded-3xl md:rounded-[2.5rem] p-5 sm:p-8 shadow-sm border border-gray-100">
                <h3 className="text-lg font-black mb-6">Order Status</h3>
                {(() => {
                  const statusMeta = getOrderStatusMeta(order.status);
                  const steps = [
                    { key: "pending", label: "Pending", icon: faClock, activeCls: "bg-amber-50 border-amber-200 text-amber-700" },
                    { key: "processing", label: "Processing", icon: faTruck, activeCls: "bg-blue-50 border-blue-200 text-blue-700" },
                    { key: "out_for_delivery", label: "Out for Delivery", icon: faTruck, activeCls: "bg-indigo-50 border-indigo-200 text-indigo-700" },
                    { key: "completed", label: "Delivered", icon: faCheckCircle, activeCls: "bg-green-50 border-green-200 text-green-700" },
                    { key: "cancelled", label: "Cancelled", icon: faTimesCircle, activeCls: "bg-rose-50 border-rose-200 text-rose-700" },
                  ];
                  return (
                    <div className="space-y-3">
                      {steps.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => updateStatus(s.key)}
                          className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
                            statusMeta.value === s.key
                              ? s.activeCls
                              : "bg-gray-50 border-gray-100 text-gray-400 hover:bg-gray-100"
                          }`}
                        >
                          <FontAwesomeIcon icon={s.icon} />
                          <span className="font-black text-[10px] uppercase tracking-widest">{s.label}</span>
                        </button>
                      ))}
                    </div>
                  );
                })()}
                
                <div className="mt-8 pt-6 border-t">
                   <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Payment Method</p>
                   <div className="flex items-center gap-2 font-black text-secondary">
                      <FontAwesomeIcon icon={order.payment_method === 'Online Payment' ? faCreditCard : faTruck} />
                      {order.payment_method}
                   </div>
                </div>
             </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: white !important;
            padding: 0 !important;
          }
          .container {
            max-width: 100% !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .grid {
            display: block !important;
          }
          .lg\\:col-span-2, .space-y-8 {
            width: 100% !important;
          }
          .rounded-\\[2\\.5rem\\], .rounded-2xl {
            border-radius: 0 !important;
            border: 1px solid #eee !important;
            box-shadow: none !important;
            margin-bottom: 20px !important;
          }
          .bg-accent\\/30 {
            background: white !important;
          }
          a[href^="https://www.google.com/maps"] {
            display: none !important;
          }
          /* Ensure text is black */
          h1, h2, h3, p, span {
            color: black !important;
          }
          /* Custom header for print */
          .print-header {
            display: block !important;
            text-align: center;
            margin-bottom: 40px;
            border-bottom: 2px solid #2F6B3F;
            padding-bottom: 20px;
          }
          .print-header h1 {
            color: #2F6B3F !important;
            font-size: 32px;
          }
        }
        @media screen {
          .print-header {
            display: none;
          }
        }
      `}</style>
      
      {/* Hidden header for print only */}
      <div className="print-header hidden">
        <h1>MADUR.IN</h1>
        <p className="font-bold">Fresh Produce Order Invoice</p>
      </div>
    </div>
  );
}
