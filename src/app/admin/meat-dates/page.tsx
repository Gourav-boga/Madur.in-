"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faCalendarAlt,
  faPlus,
  faEdit,
  faTrash,
  faCheckCircle,
  faPauseCircle,
  faTimes,
  faMapMarkerAlt,
  faClock,
  faSave,
  faToggleOn,
  faToggleOff,
} from "@fortawesome/free-solid-svg-icons";
import {
  buildOpenDeliveryDates,
  DEFAULT_MEAT_CUTOFF_TIME,
  DEFAULT_MEAT_SLOT_TAG,
  formatDeliveryDateFriendly,
  formatTime12Hour,
  getNowIST,
  isDeliveryDateOpen,
  MeatDeliveryDateRow,
} from "@/lib/meatSchedule";

export default function AdminMeatDatesPage() {
  const [dates, setDates] = useState<MeatDeliveryDateRow[]>([]);
  const [slotTag, setSlotTag] = useState(DEFAULT_MEAT_SLOT_TAG);
  const [defaultCutoff, setDefaultCutoff] = useState(DEFAULT_MEAT_CUTOFF_TIME);
  const [enableAllSundays, setEnableAllSundays] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  // Add special date form state
  const [newDate, setNewDate] = useState("");
  const [newLabel, setNewLabel] = useState("Special Day Delivery");
  const [newCutoff, setNewCutoff] = useState("");

  // Edit modal state
  const [editingRow, setEditingRow] = useState<MeatDeliveryDateRow | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [editCutoff, setEditCutoff] = useState("");

  useEffect(() => {
    fetchSchedule();
  }, []);

  async function fetchSchedule() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/meatDeliveryDates?all=1", { cache: "no-store" });
      const data = await res.json();
      if (data.slotTag) setSlotTag(data.slotTag);
      if (data.defaultCutoff) setDefaultCutoff(data.defaultCutoff);
      setEnableAllSundays(Boolean(data.enableAllSundays));
      setDates(Array.isArray(data.dates) ? data.dates : []);
    } catch (err) {
      console.error("Failed to fetch meat delivery schedule:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const handleToggleAllSundays = async () => {
    const nextValue = !enableAllSundays;
    setIsSaving(true);
    try {
      const res = await fetch("/api/meatDeliveryDates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggleSundays",
          enableAllSundays: nextValue,
        }),
      });
      if (!res.ok) throw new Error("Failed to toggle Sundays");
      setEnableAllSundays(nextValue);
    } catch (err: any) {
      alert(err.message || "Error toggling Sunday delivery schedule");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSettingsSavedMsg(false);
    try {
      const res = await fetch("/api/meatDeliveryDates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "updateSettings",
          slotTag: slotTag.trim() || DEFAULT_MEAT_SLOT_TAG,
          defaultCutoff: defaultCutoff || DEFAULT_MEAT_CUTOFF_TIME,
          enableAllSundays,
        }),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      setSettingsSavedMsg(true);
      setTimeout(() => setSettingsSavedMsg(false), 3000);
      await fetchSchedule();
    } catch (err: any) {
      alert(err.message || "Failed to save schedule settings");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/meatDeliveryDates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          delivery_date: newDate,
          label: newLabel.trim() || null,
          cutoff_time: newCutoff || null,
          is_active: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add date");
      setNewDate("");
      setNewCutoff("");
      await fetchSchedule();
    } catch (err: any) {
      alert(err.message || "Failed to add delivery date");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (row: MeatDeliveryDateRow) => {
    try {
      const res = await fetch("/api/meatDeliveryDates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, is_active: row.is_active ? 0 : 1 }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      await fetchSchedule();
    } catch (err: any) {
      alert(err.message || "Error toggling date status");
    }
  };

  const openEdit = (row: MeatDeliveryDateRow) => {
    setEditingRow(row);
    setEditDate(row.delivery_date);
    setEditLabel(row.label || "");
    setEditCutoff(row.cutoff_time || "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow || !editDate) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/meatDeliveryDates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingRow.id,
          delivery_date: editDate,
          label: editLabel.trim() || null,
          cutoff_time: editCutoff || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to save changes");
      setEditingRow(null);
      await fetchSchedule();
    } catch (err: any) {
      alert(err.message || "Error saving date");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (row: MeatDeliveryDateRow) => {
    if (!confirm(`Remove ${formatDeliveryDateFriendly(row.delivery_date)} from Fresh Meat schedule?`)) return;
    try {
      const res = await fetch(`/api/meatDeliveryDates?id=${row.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      await fetchSchedule();
    } catch (err: any) {
      alert(err.message || "Error deleting date");
    }
  };

  const nowIST = getNowIST();
  const openDatesPreview = buildOpenDeliveryDates({
    manualRows: dates,
    enableAllSundays,
    nowIST,
    defaultCutoffTime: defaultCutoff,
  });

  return (
    <div className="p-3.5 sm:p-6 md:p-8 text-black">
      <div className="container mx-auto max-w-5xl space-y-5 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link
              href="/admin"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 shadow-sm shrink-0 lg:hidden"
            >
              <FontAwesomeIcon icon={faArrowLeft} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-black">
                Meat Delivery Schedule
              </h1>
              <p className="text-xs md:text-sm font-bold text-gray-500">
                {openDatesPreview.length} upcoming delivery dates available at Checkout
              </p>
            </div>
          </div>

          <Link
            href="/admin/locations"
            className="bg-white border border-rose-200 text-rose-700 font-black px-5 py-3 rounded-2xl shadow-sm hover:bg-rose-50 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2 shrink-0"
          >
            <FontAwesomeIcon icon={faMapMarkerAlt} />
            Manage Meat Locations
          </Link>
        </div>

        {/* 1-CLICK ALL SUNDAYS ENABLE / DISABLE CARD */}
        <div
          className={`rounded-3xl md:rounded-[2rem] border-2 p-4 sm:p-6 md:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
            enableAllSundays
              ? "bg-emerald-50 border-emerald-300"
              : "bg-white border-rose-200"
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  enableAllSundays
                    ? "bg-emerald-600 text-white"
                    : "bg-gray-200 text-gray-600"
                }`}
              >
                {enableAllSundays ? "Active — All Sundays Enabled" : "Manual Dates Only"}
              </span>
            </div>
            <h2 className="text-xl font-black text-gray-900">
              Automatic Weekly Sunday Deliveries
            </h2>
            <p className="text-xs md:text-sm font-semibold text-gray-600">
              {enableAllSundays
                ? "All upcoming Sundays are automatically enabled on the Checkout calendar (plus any custom special dates below). You can pause a specific Sunday below if needed."
                : "Automatic Sundays are OFF. Turn ON to enable every Sunday automatically, or manually add individual Sundays & special dates below."}
            </p>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleToggleAllSundays}
            className={`px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg flex items-center justify-center gap-3 shrink-0 transition-all cursor-pointer disabled:opacity-50 ${
              enableAllSundays
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : "bg-secondary text-white hover:opacity-90"
            }`}
          >
            <FontAwesomeIcon
              icon={enableAllSundays ? faToggleOn : faToggleOff}
              className="text-lg"
            />
            <span>{enableAllSundays ? "Disable All Sundays" : "Enable All Sundays"}</span>
          </button>
        </div>

        {/* Dynamic Schedule Tag & Auto-Disable Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-3xl md:rounded-[2rem] shadow-sm border-2 border-amber-200 p-4 sm:p-6 md:p-8 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <FontAwesomeIcon icon={faClock} />
              </span>
              <div>
                <h2 className="text-lg font-black text-gray-900">Checkout Time Tag &amp; Same-Day Disable Rule</h2>
                <p className="text-xs font-semibold text-gray-500">
                  Customers see the morning delivery tag below in Checkout; the same-day disable time closes today silently once passed.
                </p>
              </div>
            </div>
            {settingsSavedMsg && (
              <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                Saved!
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Checkout Morning Delivery Tag *
              </label>
              <input
                type="text"
                required
                placeholder="Morning deliveries up to 10:00 AM"
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={slotTag}
                onChange={(e) => setSlotTag(e.target.value)}
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Default Same-Day Auto-Disable Time (IST) *
              </label>
              <input
                type="time"
                required
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={defaultCutoff}
                onChange={(e) => setDefaultCutoff(e.target.value)}
              />
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full bg-secondary text-white font-black py-3 px-4 rounded-xl shadow-md hover:opacity-90 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <FontAwesomeIcon icon={faSave} />
                Save
              </button>
            </div>
          </div>
        </form>

        {/* Add Custom Special Date / Specific Sunday Override Card */}
        <form
          onSubmit={handleAddDate}
          className="bg-white rounded-3xl md:rounded-[2rem] shadow-sm border border-gray-100 p-4 sm:p-6 md:p-8 space-y-4"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <FontAwesomeIcon icon={faCalendarAlt} />
            </span>
            <div>
              <h2 className="text-lg font-black text-gray-900">
                Add Custom Special Date (or Specific Sunday Override)
              </h2>
              <p className="text-xs font-semibold text-gray-500">
                Add festival/special days, or add a specific Sunday to customize its label/disable time or pause it.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-3">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Delivery Date *
              </label>
              <input
                type="date"
                required
                min={nowIST.date}
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Occasion / Label (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Sankranti Special / Sunday Delivery"
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Custom Same-Day Disable (Optional)
              </label>
              <input
                type="time"
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={newCutoff}
                onChange={(e) => setNewCutoff(e.target.value)}
              />
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full bg-rose-600 text-white font-black py-3 px-4 rounded-xl shadow-md hover:opacity-90 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <FontAwesomeIcon icon={faPlus} />
                Add Date
              </button>
            </div>
          </div>
        </form>

        {/* Manual Special Dates / Overrides List */}
        <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-5 md:p-6 border-b border-gray-100 bg-[#fdf0f0]/50 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black text-gray-900">
                Custom Special Dates &amp; Sunday Overrides
              </h3>
              <p className="text-xs font-bold text-gray-500">
                Current IST: {formatDeliveryDateFriendly(nowIST.date)} · {formatTime12Hour(nowIST.time)}
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="p-12 text-center">
              <div className="animate-spin h-8 w-8 border-4 border-rose-600 border-t-transparent rounded-full mx-auto"></div>
            </div>
          ) : dates.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="text-4xl">🗓️</div>
              <p className="font-black text-gray-800">
                {enableAllSundays
                  ? "All upcoming Sundays are enabled automatically!"
                  : "No custom dates added yet"}
              </p>
              <p className="text-xs text-gray-500 font-semibold">
                {enableAllSundays
                  ? "Use the form above anytime to add special festival delivery dates or override a specific Sunday."
                  : "Turn ON 'Enable All Sundays' above or add manual delivery dates. Right now customers see: 'Our next meat delivery date will be announced soon. Stay tuned!'"}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {dates.map((row) => {
                const effCutoff = row.cutoff_time || defaultCutoff;
                const openNow = isDeliveryDateOpen(row, nowIST, defaultCutoff);
                const isPast = row.delivery_date < nowIST.date;
                const isTodayClosed =
                  row.delivery_date === nowIST.date && Boolean(row.is_active) && !openNow;

                return (
                  <div
                    key={row.id}
                    className={`px-5 md:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isPast ? "opacity-55 bg-gray-50/60" : "hover:bg-gray-50/70"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          openNow
                            ? "bg-rose-50 text-rose-600"
                            : "bg-gray-100 text-gray-400"
                        }`}
                      >
                        <FontAwesomeIcon icon={faCalendarAlt} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-black text-sm text-gray-900">
                          {formatDeliveryDateFriendly(row.delivery_date)}
                        </p>
                        <p className="text-xs font-bold text-gray-400 break-words">
                          {row.label || "Scheduled Delivery"} · Same-day disable at{" "}
                          {formatTime12Hour(effCutoff)}{" "}
                          {row.cutoff_time ? "(Custom)" : "(Default)"}
                          {isPast ? " · Past Date" : isTodayClosed ? " · Auto-Disabled Today" : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(row)}
                        className={`px-3 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all ${
                          row.is_active
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                            : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
                        }`}
                      >
                        <FontAwesomeIcon icon={row.is_active ? faCheckCircle : faPauseCircle} />
                        {row.is_active ? "Available" : "Paused"}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center"
                        title="Edit Date & Time"
                      >
                        <FontAwesomeIcon icon={faEdit} size="sm" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        className="w-9 h-9 rounded-xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center"
                        title="Delete"
                      >
                        <FontAwesomeIcon icon={faTrash} size="sm" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 md:p-8 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-gray-900">Edit Delivery Date</h3>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:text-red-500"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Delivery Date *
                </label>
                <input
                  type="date"
                  required
                  className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Occasion / Label
                </label>
                <input
                  type="text"
                  placeholder="e.g. Special Day Delivery"
                  className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Same-Day Auto-Disable Time (Blank = Default {formatTime12Hour(defaultCutoff)})
                </label>
                <div className="flex gap-2">
                  <input
                    type="time"
                    className="flex-1 bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                    value={editCutoff}
                    onChange={(e) => setEditCutoff(e.target.value)}
                  />
                  {editCutoff && (
                    <button
                      type="button"
                      onClick={() => setEditCutoff("")}
                      className="px-3 rounded-xl bg-gray-100 text-xs font-bold text-gray-600 hover:bg-gray-200"
                    >
                      Use Default
                    </button>
                  )}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="flex-1 bg-gray-100 text-gray-700 font-black py-3 rounded-xl text-xs uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 bg-secondary text-white font-black py-3 rounded-xl text-xs uppercase shadow-lg hover:opacity-90"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
