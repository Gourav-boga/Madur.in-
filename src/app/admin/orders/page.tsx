"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faShoppingBag,
  faTrash,
  faChevronRight,
  faMapMarkerAlt,
  faPhone,
  faCalendarAlt,
  faFileExcel,
  faFilePdf,
  faSearch,
  faUsers,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import {
  AdminOrderRecord,
  buildCustomerWhatsAppUrl,
  exportOrdersToExcel,
  exportOrdersToPdf,
  formatISTDateTime,
  getISTDateISO,
  getISTTodayAndOffsets,
  normalizeProductImageUrl,
} from "@/lib/orderExports";
import { formatDeliveryDateFriendly } from "@/lib/meatSchedule";
import {
  ORDER_STATUS_OPTIONS,
  getOrderStatusMeta,
  normalizeOrderStatus,
} from "@/lib/orderStatus";

export default function AdminOrdersPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [savedStatusId, setSavedStatusId] = useState<string | null>(null);

  const offsets = useMemo(() => getISTTodayAndOffsets(), []);
  const [dateMode, setDateMode] = useState<"order" | "delivery">("order");
  const [selectedDay, setSelectedDay] = useState<string>(offsets.today); // 'all' or YYYY-MM-DD
  const [searchQuery, setSearchQuery] = useState("");
  const [customerKeyFilter, setCustomerKeyFilter] = useState<string | null>(null);

  useEffect(() => {
    const isAdmin = sessionStorage.getItem("isAdminAuthenticated");
    if (isAdmin !== "true") {
      router.push("/admin/login");
    } else {
      setIsAuthorized(true);
      fetchOrders();
    }
  }, [router]);

  async function fetchOrders() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching orders:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const deleteOrder = async (orderId: string | number, name: string) => {
    if (!confirm(`Delete order #${orderId} from ${name}?`)) return;
    try {
      const response = await fetch(`/api/admin/orders?id=${orderId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete");
      fetchOrders();
    } catch {
      alert("Error deleting order!");
    }
  };

  const handleInlineStatusChange = async (orderId: string | number, nextStatus: string) => {
    const idKey = String(orderId);
    const normalized = normalizeOrderStatus(nextStatus);
    const prevOrders = orders;

    setUpdatingStatusId(idKey);
    setOrders((prev) =>
      prev.map((o) => (String(o.id) === idKey ? { ...o, status: normalized } : o))
    );

    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId, status: normalized }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      setSavedStatusId(idKey);
      setTimeout(() => {
        setSavedStatusId((cur) => (cur === idKey ? null : cur));
      }, 2000);
    } catch {
      setOrders(prevOrders);
      alert("Failed to update order status. Please try again.");
    } finally {
      setUpdatingStatusId((cur) => (cur === idKey ? null : cur));
    }
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return orders.filter((order) => {
      if (selectedDay !== "all") {
        if (dateMode === "order") {
          const orderDay = getISTDateISO(order.created_at);
          if (orderDay !== selectedDay) return false;
        } else {
          if (order.meat_delivery_date !== selectedDay) return false;
        }
      }

      if (customerKeyFilter && order.customer_key !== customerKeyFilter) {
        return false;
      }

      if (q) {
        const matchText = [
          String(order.id),
          order.customer_name || "",
          order.customer_phone || "",
          order.customer_email || "",
          order.meat_community || "",
          order.shipping_address || "",
          ...(order.items || []).map((i) => i.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!matchText.includes(q)) return false;
      }

      return true;
    });
  }, [orders, selectedDay, dateMode, searchQuery, customerKeyFilter]);

  const summary = useMemo(() => {
    let totalRevenue = 0;
    let totalUnits = 0;
    const customerKeys = new Set<string>();
    const repeatKeys = new Set<string>();

    for (const o of filteredOrders) {
      totalRevenue += Number(o.total_amount || 0);
      totalUnits += (o.items || []).reduce((acc, i) => acc + Number(i.quantity || 1), 0);
      if (o.customer_key) {
        if (customerKeys.has(o.customer_key)) repeatKeys.add(o.customer_key);
        customerKeys.add(o.customer_key);
      }
    }

    return {
      count: filteredOrders.length,
      revenue: totalRevenue,
      units: totalUnits,
      repeatCount: repeatKeys.size,
    };
  }, [filteredOrders]);

  const activeFilterLabel = useMemo(() => {
    const prefix = dateMode === "order" ? "Order Date" : "Delivery Date";
    if (selectedDay === "all") return "All Days";
    if (selectedDay === offsets.today) return `${prefix}: Today (${formatDeliveryDateFriendly(selectedDay)})`;
    if (selectedDay === offsets.tomorrow) return `${prefix}: Tomorrow (${formatDeliveryDateFriendly(selectedDay)})`;
    if (selectedDay === offsets.yesterday) return `${prefix}: Yesterday (${formatDeliveryDateFriendly(selectedDay)})`;
    return `${prefix}: ${formatDeliveryDateFriendly(selectedDay)}`;
  }, [selectedDay, dateMode, offsets]);

  const activeFileSlug = selectedDay === "all" ? "all-days" : `${dateMode}-${selectedDay}`;

  const handleExcelDownload = async () => {
    if (filteredOrders.length === 0) return;
    setIsExportingExcel(true);
    try {
      await exportOrdersToExcel(filteredOrders, activeFilterLabel, activeFileSlug);
    } catch (err) {
      console.error("Excel export error:", err);
      alert("Failed to generate Excel file. Please try again.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handlePdfDownload = async () => {
    if (filteredOrders.length === 0) return;
    setIsExportingPdf(true);
    try {
      await exportOrdersToPdf(filteredOrders, activeFilterLabel, activeFileSlug);
    } catch (err) {
      console.error("PDF export error:", err);
      alert("Failed to generate PDF file. Please try again.");
    } finally {
      setIsExportingPdf(false);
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
    <div className="p-3.5 sm:p-6 md:p-8 text-black">
      <div className="container mx-auto max-w-7xl space-y-5 sm:space-y-6">
        {/* Top Header + Export Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/admin"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 shadow-sm shrink-0 lg:hidden"
            >
              <FontAwesomeIcon icon={faArrowLeft} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-black">Order Management</h1>
              <p className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider sm:tracking-widest">
                Day-wise orders, repeat-customer clarity, WhatsApp redirects &amp; Excel/PDF exports
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExcelDownload}
              disabled={filteredOrders.length === 0 || isExportingExcel}
              className="bg-[#174D32] text-white font-black px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl shadow hover:opacity-90 transition-all text-[11px] sm:text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 sm:gap-2 disabled:opacity-40 cursor-pointer"
            >
              <FontAwesomeIcon icon={faFileExcel} />
              <span className="truncate">{isExportingExcel ? "Exporting..." : `Excel (${filteredOrders.length})`}</span>
            </button>

            <button
              type="button"
              onClick={handlePdfDownload}
              disabled={filteredOrders.length === 0 || isExportingPdf}
              className="bg-black text-white font-black px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl shadow hover:bg-gray-800 transition-all text-[11px] sm:text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 sm:gap-2 disabled:opacity-40 cursor-pointer"
            >
              <FontAwesomeIcon icon={faFilePdf} />
              <span className="truncate">{isExportingPdf ? "Generating..." : `PDF (${filteredOrders.length})`}</span>
            </button>
          </div>
        </div>

        {/* Day-Wise Filter & Search Controls */}
        <div className="bg-white rounded-3xl md:rounded-[2rem] p-4 sm:p-5 md:p-6 shadow-sm border border-gray-100 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
            {/* Mode Switch: Order Date vs Meat Delivery Date */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 mr-1">
                Filter By:
              </span>
              <div className="inline-flex rounded-xl bg-gray-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setDateMode("order");
                    if (selectedDay === offsets.tomorrow) setSelectedDay(offsets.today);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                    dateMode === "order" ? "bg-[#174D32] text-white shadow" : "text-gray-600"
                  }`}
                >
                  Order Date
                </button>
                <button
                  type="button"
                  onClick={() => setDateMode("delivery")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                    dateMode === "delivery" ? "bg-[#174D32] text-white shadow" : "text-gray-600"
                  }`}
                >
                  Delivery Date
                </button>
              </div>

              {/* Day Quick Pills */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: offsets.today, label: "Today" },
                  { key: offsets.tomorrow, label: "Tomorrow" },
                  { key: offsets.yesterday, label: "Yesterday" },
                  { key: "all", label: "All Days" },
                ].map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setSelectedDay(pill.key)}
                    className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-black transition-all border ${
                      selectedDay === pill.key
                        ? "bg-secondary text-white border-secondary shadow-sm"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Date Picker + Search */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 w-full sm:w-auto">
                <FontAwesomeIcon icon={faCalendarAlt} className="text-secondary text-xs shrink-0" />
                <input
                  type="date"
                  value={selectedDay === "all" ? "" : selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value || "all")}
                  className="bg-transparent text-xs font-bold outline-none w-full"
                />
              </div>

              <div className="relative w-full sm:w-64">
                <FontAwesomeIcon
                  icon={faSearch}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs"
                />
                <input
                  type="text"
                  placeholder="Search name, phone, item, #ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl py-2.5 pl-9 pr-4 text-xs font-bold outline-none focus:border-secondary"
                />
              </div>
            </div>
          </div>

          {/* Active Customer Filter Pill (when filtering repeat orders) */}
          {customerKeyFilter && (
            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-xs">
              <span className="font-black text-[#174D32]">
                Showing all matching orders for this repeat customer
              </span>
              <button
                type="button"
                onClick={() => setCustomerKeyFilter(null)}
                className="font-black text-secondary hover:underline flex items-center gap-1"
              >
                <FontAwesomeIcon icon={faTimes} />
                Clear Customer Filter
              </button>
            </div>
          )}

          {/* Day Totals Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-gray-100">
            <div className="bg-accent/40 rounded-2xl p-3.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Orders ({selectedDay === "all" ? "All" : selectedDay})
              </p>
              <p className="text-2xl font-black text-gray-900 mt-0.5">{summary.count}</p>
            </div>
            <div className="bg-emerald-50/70 rounded-2xl p-3.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-secondary">
                Day Revenue
              </p>
              <p className="text-2xl font-black text-secondary mt-0.5">
                ₹{Math.floor(summary.revenue).toLocaleString()}
              </p>
            </div>
            <div className="bg-accent/40 rounded-2xl p-3.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Total Units Ordered
              </p>
              <p className="text-2xl font-black text-gray-900 mt-0.5">{summary.units}</p>
            </div>
            <div className="bg-amber-50/70 rounded-2xl p-3.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-800">
                Repeat Customers Today
              </p>
              <p className="text-2xl font-black text-amber-900 mt-0.5">{summary.repeatCount}</p>
            </div>
          </div>
        </div>

        {/* Orders List: Mobile Cards + Desktop Table */}
        <div className="bg-white rounded-3xl md:rounded-[2.5rem] shadow-xl border border-gray-100 overflow-hidden">
          <div className="p-4 sm:p-6 md:p-8 border-b bg-secondary/5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg sm:text-xl font-black">Orders List</h3>
              <p className="text-[11px] sm:text-xs text-gray-500 font-bold mt-1 uppercase tracking-wider sm:tracking-widest">
                {activeFilterLabel} · {filteredOrders.length} orders shown
              </p>
            </div>
          </div>

          {/* Mobile Order Cards */}
          <div className="md:hidden divide-y divide-gray-100">
            {isLoading ? (
              <div className="px-4 py-16 text-center">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="px-4 py-16 text-center space-y-2">
                <FontAwesomeIcon icon={faShoppingBag} className="text-4xl text-gray-200" />
                <p className="text-gray-500 font-black text-sm">No orders found for this day filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDay("all");
                    setCustomerKeyFilter(null);
                    setSearchQuery("");
                  }}
                  className="text-xs font-black text-secondary underline"
                >
                  Show All Days
                </button>
              </div>
            ) : (
              filteredOrders.map((order) => {
                const customerWaUrl = buildCustomerWhatsAppUrl(order);
                const isRepeat = (order.customer_order_total || 1) > 1;
                const statusMeta = getOrderStatusMeta(order.status);
                const isUpdating = updatingStatusId === String(order.id);
                const isSaved = savedStatusId === String(order.id);
                return (
                  <div key={order.id} className="p-4 space-y-3">
                    {/* Top Row: ID, Time, Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-sm font-black text-[#174D32]">#{order.id}</span>
                        <p className="text-[11px] font-bold text-gray-500 mt-0.5">
                          {formatISTDateTime(order.created_at)}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${statusMeta.pillClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    {/* Repeat & Delivery Date Badges */}
                    {(isRepeat || order.meat_delivery_date) && (
                      <div className="flex flex-wrap gap-1.5">
                        {isRepeat && (
                          <button
                            type="button"
                            onClick={() =>
                              setCustomerKeyFilter(
                                customerKeyFilter === order.customer_key
                                  ? null
                                  : order.customer_key || null
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-[#174D32] border border-emerald-200"
                          >
                            <FontAwesomeIcon icon={faUsers} className="text-[9px]" />
                            Order {order.customer_order_index} of {order.customer_order_total}
                          </button>
                        )}
                        {order.meat_delivery_date && (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                            Del: {formatDeliveryDateFriendly(order.meat_delivery_date)}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Customer & Community Info */}
                    <div className="space-y-1">
                      <p className="font-black text-sm text-gray-900 uppercase tracking-tight break-words">
                        {order.customer_name || "Guest Order"}
                      </p>
                      <a
                        href={order.customer_phone ? `tel:${order.customer_phone}` : undefined}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600"
                      >
                        <FontAwesomeIcon icon={faPhone} className="text-[10px] text-gray-400" />
                        <span>{order.customer_phone || "No Phone"}</span>
                      </a>
                      {order.meat_community && (
                        <p className="text-[11px] font-black text-secondary">
                          📍 {order.meat_community}
                        </p>
                      )}
                      {order.shipping_address && (
                        <p className="text-[11px] font-medium text-gray-500 leading-relaxed break-words">
                          {order.shipping_address}
                        </p>
                      )}
                    </div>

                    {/* Products Ordered */}
                    <div className="bg-accent/30 rounded-2xl p-3 space-y-2">
                      {(order.items || []).length === 0 ? (
                        <span className="text-xs text-gray-400 font-bold">
                          {order.item_count || 0} items
                        </span>
                      ) : (
                        (order.items || []).map((item, idx) => {
                          const thumb = normalizeProductImageUrl(item.image_url);
                          return (
                            <div key={idx} className="flex items-center gap-2.5">
                              <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                                {thumb ? (
                                  <Image
                                    src={thumb}
                                    alt={item.name}
                                    fill
                                    className="object-cover"
                                    unoptimized
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-xs text-gray-400 font-bold">
                                    📦
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1 text-xs">
                                <p className="font-black text-gray-800 truncate">{item.name}</p>
                                <p className="text-[11px] font-bold text-gray-500">
                                  {item.quantity} × {item.unit || "unit"} · ₹
                                  {Math.floor(Number(item.price) * Number(item.quantity))}
                                </p>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Paid Total */}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                        Paid ({order.payment_method || "-"})
                      </span>
                      <span className="font-black text-lg text-secondary">
                        ₹{Math.floor(Number(order.total_amount || 0))}
                      </span>
                    </div>

                    {/* Inline Status Switcher */}
                    <div className="flex items-center justify-between gap-2 bg-gray-50 rounded-xl px-3 py-2 border border-gray-100">
                      <span className={`text-[10px] font-black uppercase tracking-wider ${isSaved ? "text-emerald-700" : "text-gray-500"}`}>
                        {isUpdating ? "Updating..." : isSaved ? "Saved ✓" : "Order Status"}
                      </span>
                      <select
                        aria-label={`Update status for order #${order.id}`}
                        value={statusMeta.value}
                        disabled={isUpdating}
                        onChange={(e) => handleInlineStatusChange(order.id, e.target.value)}
                        className={`h-8 rounded-lg border px-2.5 text-xs font-black outline-none cursor-pointer disabled:opacity-60 ${statusMeta.selectClass}`}
                      >
                        {ORDER_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Full-Width Action Bar */}
                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={customerWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-10 rounded-xl bg-[#25D366] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 fill-current" viewBox="0 0 448 512"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-5.5-2.8-23.4-8.6-44.5-27.4-16.4-14.6-27.4-32.8-30.7-38.4-3.2-5.5-.3-8.5 2.5-11.2 2.5-2.5 5.5-6.5 8.3-9.7 2.8-3.3 3.8-5.7 5.7-9.4 1.9-3.7 1-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 13.2 5.8 23.5 9.2 31.5 11.8 13.3 4.2 25.4 3.6 35 2.2 10.7-1.5 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" /></svg>
                        WhatsApp
                      </a>
                      {order.location_link && (
                        <a
                          href={order.location_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-10 px-3 rounded-xl bg-blue-50 text-blue-700 font-black text-xs flex items-center justify-center gap-1"
                          title="Open Map Location"
                        >
                          <FontAwesomeIcon icon={faMapMarkerAlt} />
                          Map
                        </a>
                      )}
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="flex-1 h-10 rounded-xl bg-[#174D32] text-white font-black text-xs flex items-center justify-center gap-1"
                      >
                        Details
                        <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => deleteOrder(order.id, order.customer_name || "Guest")}
                        className="w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center shrink-0"
                        title="Delete Order"
                      >
                        <FontAwesomeIcon icon={faTrash} size="sm" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-accent/50 text-gray-500 text-[10px] font-black uppercase tracking-[0.2em]">
                  <th className="px-6 py-4">Order &amp; Time</th>
                  <th className="px-6 py-4">Customer &amp; Community</th>
                  <th className="px-6 py-4">Products Ordered</th>
                  <th className="px-6 py-4">Paid &amp; Status</th>
                  <th className="px-6 py-4 text-right">Actions &amp; Links</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center">
                      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center space-y-2">
                      <FontAwesomeIcon icon={faShoppingBag} className="text-4xl text-gray-200" />
                      <p className="text-gray-500 font-black">No orders found for this day filter.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDay("all");
                          setCustomerKeyFilter(null);
                          setSearchQuery("");
                        }}
                        className="text-xs font-black text-secondary underline"
                      >
                        Show All Days
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const customerWaUrl = buildCustomerWhatsAppUrl(order);
                    const isRepeat = (order.customer_order_total || 1) > 1;

                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-gray-50/60 transition-colors cursor-pointer align-top"
                        onClick={() => router.push(`/admin/orders/${order.id}`)}
                      >
                        {/* Order ID + IST Timestamp */}
                        <td className="px-6 py-5 whitespace-nowrap">
                          <div className="font-mono text-sm font-black text-[#174D32]">
                            #{order.id}
                          </div>
                          <div className="text-[11px] font-bold text-gray-500 mt-0.5">
                            {formatISTDateTime(order.created_at)}
                          </div>
                          {order.meat_delivery_date && (
                            <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                              Del: {formatDeliveryDateFriendly(order.meat_delivery_date)}
                            </span>
                          )}
                        </td>

                        {/* Customer + Repeat Order Clarity + Community */}
                        <td className="px-6 py-5 max-w-[260px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-black text-gray-900 text-sm uppercase tracking-tight">
                              {order.customer_name || "Guest Order"}
                            </span>
                            {isRepeat && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCustomerKeyFilter(
                                    customerKeyFilter === order.customer_key
                                      ? null
                                      : order.customer_key || null
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-[#174D32] border border-emerald-200 hover:bg-emerald-100"
                                title="Click to view all orders from this customer"
                              >
                                <FontAwesomeIcon icon={faUsers} className="text-[9px]" />
                                Order {order.customer_order_index} of {order.customer_order_total}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-xs font-bold text-gray-600">
                            <FontAwesomeIcon icon={faPhone} className="text-[10px] text-gray-400" />
                            <span>{order.customer_phone || "No Phone"}</span>
                          </div>
                          {order.meat_community && (
                            <p className="text-[11px] font-black text-secondary mt-1">
                              📍 {order.meat_community}
                            </p>
                          )}
                          <p className="text-[11px] font-medium text-gray-400 line-clamp-2 mt-0.5">
                            {order.shipping_address}
                          </p>
                        </td>

                        {/* Itemized Products with Images */}
                        <td className="px-6 py-5 min-w-[240px]">
                          <div className="space-y-2">
                            {(order.items || []).length === 0 ? (
                              <span className="text-xs text-gray-400 font-bold">
                                {order.item_count || 0} items
                              </span>
                            ) : (
                              (order.items || []).map((item, idx) => {
                                const thumb = normalizeProductImageUrl(item.image_url);
                                return (
                                  <div key={idx} className="flex items-center gap-2.5">
                                    <div className="relative w-9 h-9 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                                      {thumb ? (
                                        <Image
                                          src={thumb}
                                          alt={item.name}
                                          fill
                                          className="object-cover"
                                          unoptimized
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center text-[10px] text-gray-400 font-bold">
                                          📦
                                        </div>
                                      )}
                                    </div>
                                    <div className="min-w-0 text-xs">
                                      <p className="font-black text-gray-800 truncate max-w-[180px]">
                                        {item.name}
                                      </p>
                                      <p className="text-[11px] font-bold text-gray-500">
                                        {item.quantity} × {item.unit || "unit"} · ₹
                                        {Math.floor(Number(item.price) * Number(item.quantity))}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </td>

                        {/* Amount + Payment Method + Status */}
                        {(() => {
                          const statusMeta = getOrderStatusMeta(order.status);
                          const isUpdating = updatingStatusId === String(order.id);
                          const isSaved = savedStatusId === String(order.id);
                          return (
                            <>
                              <td className="px-6 py-5 whitespace-nowrap">
                                <div className="font-black text-base text-secondary">
                                  ₹{Math.floor(Number(order.total_amount || 0))}
                                </div>
                                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">
                                  {order.payment_method || "-"}
                                </div>
                                <span
                                  className={`inline-block mt-1.5 px-3 py-0.5 rounded-full text-[10px] font-black uppercase ${statusMeta.pillClass}`}
                                >
                                  {statusMeta.label}
                                </span>
                              </td>

                              {/* Actions: Direct Customer WhatsApp Redirect, Location Map, Delete, Details + Inline Status Switcher */}
                              <td className="px-6 py-5 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-2">
                                  {order.location_link && (
                                    <a
                                      href={order.location_link}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                                      title="Open Shared Map Location"
                                    >
                                      <FontAwesomeIcon icon={faMapMarkerAlt} size="sm" />
                                    </a>
                                  )}

                                  <a
                                    href={customerWaUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="h-9 px-3 rounded-xl bg-green-50 text-green-700 hover:bg-[#25D366] hover:text-white transition-all shadow-sm flex items-center gap-1.5 text-[11px] font-black"
                                    title="Message Customer on WhatsApp"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="w-4 h-4 fill-current"
                                      viewBox="0 0 448 512"
                                    >
                                      <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-5.5-2.8-23.4-8.6-44.5-27.4-16.4-14.6-27.5-32.8-30.7-38.4-3.2-5.5-.3-8.5 2.5-11.2 2.5-2.5 5.5-6.5 8.3-9.7 2.8-3.3 3.8-5.7 5.7-9.4 1.9-3.7 1-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 13.2 5.8 23.5 9.2 31.5 11.8 13.3 4.2 25.4 3.6 35 2.2 10.7-1.5 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
                                    </svg>
                                    <span>WhatsApp</span>
                                  </a>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteOrder(order.id, order.customer_name || "Guest");
                                    }}
                                    className="w-9 h-9 rounded-xl bg-red-50 text-red-400 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                    title="Delete Order"
                                  >
                                    <FontAwesomeIcon icon={faTrash} size="sm" />
                                  </button>

                                  <Link
                                    href={`/admin/orders/${order.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-9 h-9 rounded-xl bg-accent text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-all shadow-sm"
                                    title="Open Order Detail"
                                  >
                                    <FontAwesomeIcon icon={faChevronRight} />
                                  </Link>
                                </div>

                                <div
                                  className="flex items-center justify-end gap-2 mt-2.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {(isUpdating || isSaved) && (
                                    <span
                                      className={`text-[10px] font-black ${
                                        isSaved ? "text-emerald-700" : "text-gray-400"
                                      }`}
                                    >
                                      {isUpdating ? "Saving..." : "Saved ✓"}
                                    </span>
                                  )}
                                  <select
                                    aria-label={`Update status for order #${order.id}`}
                                    value={statusMeta.value}
                                    disabled={isUpdating}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      e.stopPropagation();
                                      handleInlineStatusChange(order.id, e.target.value);
                                    }}
                                    className={`h-8 rounded-xl border px-2.5 text-[11px] font-black outline-none cursor-pointer disabled:opacity-60 transition-colors ${statusMeta.selectClass}`}
                                  >
                                    {ORDER_STATUS_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </td>
                            </>
                          );
                        })()}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
