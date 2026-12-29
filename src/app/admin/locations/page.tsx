"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faPlus,
  faMapMarkerAlt,
  faTrash,
  faEdit,
  faSearch,
  faTimes,
  faCheckCircle,
  faPauseCircle,
  faLayerGroup,
  faCalendarAlt,
  faSave,
  faCommentDots,
} from "@fortawesome/free-solid-svg-icons";

const DEFAULT_UNLISTED_MSG =
  "Your community isn't listed? No worries! 😊 Ping us on WhatsApp. We'll help you with your order.";

interface MeatLocation {
  id: number;
  name: string;
  area?: string | null;
  is_active: number;
  display_order: number;
}

export default function AdminMeatLocationsPage() {
  const [locations, setLocations] = useState<MeatLocation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Single add form state
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [displayOrder, setDisplayOrder] = useState(0);

  // Bulk add state
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkArea, setBulkArea] = useState("");

  // Unlisted community custom message
  const [unlistedMessage, setUnlistedMessage] = useState(DEFAULT_UNLISTED_MSG);
  const [msgSaved, setMsgSaved] = useState(false);

  // Edit modal state
  const [editingLocation, setEditingLocation] = useState<MeatLocation | null>(null);
  const [editName, setEditName] = useState("");
  const [editArea, setEditArea] = useState("");
  const [editOrder, setEditOrder] = useState(0);

  useEffect(() => {
    fetchLocations();
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : {}))
      .then((data: Record<string, any>) => {
        if (data?.meat_unlisted_community_msg) {
          setUnlistedMessage(data.meat_unlisted_community_msg);
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveUnlistedMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMsgSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meat_unlisted_community_msg: unlistedMessage.trim() || DEFAULT_UNLISTED_MSG,
        }),
      });
      if (!res.ok) throw new Error("Failed to save message");
      setMsgSaved(true);
      setTimeout(() => setMsgSaved(false), 3000);
    } catch (err: any) {
      alert(err.message || "Error saving message");
    } finally {
      setIsSaving(false);
    }
  };

  async function fetchLocations() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/meatLocations?all=1", { cache: "no-store" });
      const data = await res.json();
      setLocations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch meat locations:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/meatLocations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          area: area.trim() || null,
          display_order: Number(displayOrder) || 0,
          is_active: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add community");
      setName("");
      setArea("");
      setDisplayOrder(0);
      await fetchLocations();
    } catch (err: any) {
      alert(err.message || "Error adding community");
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return;

    setIsSaving(true);
    try {
      const res = await fetch("/api/meatLocations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          names: lines,
          area: bulkArea.trim() || null,
          is_active: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add communities");
      setBulkText("");
      setBulkArea("");
      setShowBulkModal(false);
      await fetchLocations();
    } catch (err: any) {
      alert(err.message || "Error adding communities");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (loc: MeatLocation) => {
    try {
      const res = await fetch("/api/meatLocations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: loc.id,
          is_active: loc.is_active ? 0 : 1,
        }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      await fetchLocations();
    } catch (err: any) {
      alert(err.message || "Error updating community status");
    }
  };

  const openEditModal = (loc: MeatLocation) => {
    setEditingLocation(loc);
    setEditName(loc.name);
    setEditArea(loc.area || "");
    setEditOrder(loc.display_order || 0);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLocation || !editName.trim()) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/meatLocations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingLocation.id,
          name: editName.trim(),
          area: editArea.trim() || null,
          display_order: Number(editOrder) || 0,
        }),
      });
      if (!res.ok) throw new Error("Failed to save changes");
      setEditingLocation(null);
      await fetchLocations();
    } catch (err: any) {
      alert(err.message || "Error updating community");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (loc: MeatLocation) => {
    if (!confirm(`Delete "${loc.name}" from Fresh Meat delivery communities?`)) return;
    try {
      const res = await fetch(`/api/meatLocations?id=${loc.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      await fetchLocations();
    } catch (err: any) {
      alert(err.message || "Error deleting community");
    }
  };

  const filteredLocations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        (l.area || "").toLowerCase().includes(q)
    );
  }, [locations, searchTerm]);

  const activeCount = useMemo(
    () => locations.filter((l) => Boolean(l.is_active)).length,
    [locations]
  );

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
                Fresh Meat Delivery Locations
              </h1>
              <p className="text-xs md:text-sm font-bold text-gray-500">
                Manage communities shown during Fresh Meat checkout ({activeCount} active / {locations.length} total)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/admin/meat-dates"
              className="bg-white border border-gray-200 text-gray-700 font-black px-4 py-3 rounded-2xl shadow-sm hover:bg-gray-50 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <FontAwesomeIcon icon={faCalendarAlt} />
              Delivery Dates
            </Link>
            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="bg-white border border-rose-200 text-rose-700 font-black px-5 py-3 rounded-2xl shadow-sm hover:bg-rose-50 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <FontAwesomeIcon icon={faLayerGroup} />
              Bulk Add Communities
            </button>
          </div>
        </div>

        {/* Unlisted Community WhatsApp Help Message */}
        <form
          onSubmit={handleSaveUnlistedMsg}
          className="bg-[#FAF6EE] rounded-3xl md:rounded-[2rem] shadow-sm border border-[#E5DAC3] p-4 sm:p-6 md:p-8 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 text-[#174D32] flex items-center justify-center">
                <FontAwesomeIcon icon={faCommentDots} />
              </span>
              <div>
                <h2 className="text-lg font-black text-gray-900">Unlisted Community Checkout Message</h2>
                <p className="text-xs font-semibold text-gray-500">
                  Shown on Checkout when a customer picks &ldquo;My community is not listed&rdquo; (with a direct Ping Us on WhatsApp button).
                </p>
              </div>
            </div>
            {msgSaved && (
              <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                Saved!
              </span>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              className="flex-1 bg-white border border-[#E5DAC3] rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-[#174D32]"
              value={unlistedMessage}
              onChange={(e) => setUnlistedMessage(e.target.value)}
            />
            <button
              type="submit"
              disabled={isSaving}
              className="bg-[#174D32] text-white font-black px-6 py-3 rounded-xl shadow hover:opacity-90 text-xs uppercase tracking-wider flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
            >
              <FontAwesomeIcon icon={faSave} />
              Save Message
            </button>
          </div>
        </form>

        {/* Add Single Community Card */}
        <form
          onSubmit={handleAddSingle}
          className="bg-white rounded-3xl md:rounded-[2rem] shadow-sm border border-gray-100 p-4 sm:p-6 md:p-8 space-y-4"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <FontAwesomeIcon icon={faMapMarkerAlt} />
            </span>
            <h2 className="text-lg font-black text-gray-900">Add Community / Apartment</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Community Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Aparna Zenon / Aditya Casa Grand (Kokapet)"
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Area / Zone (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Kokapet"
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                Sort Order
              </label>
              <input
                type="number"
                className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value) || 0)}
              />
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full bg-secondary text-white font-black py-3 px-4 rounded-xl shadow-md hover:opacity-90 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <FontAwesomeIcon icon={faPlus} />
                {isSaving ? "Saving..." : "Add"}
              </button>
            </div>
          </div>
        </form>

        {/* Search & Communities Table */}
        <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-5 md:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#fdf0f0]/50">
            <div>
              <h3 className="text-lg font-black text-gray-900">Configured Communities</h3>
              <p className="text-xs font-bold text-gray-500">
                Only communities marked <strong>Available</strong> appear in the Fresh Meat dropdown.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <FontAwesomeIcon
                icon={faSearch}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs"
              />
              <input
                type="text"
                placeholder="Search community or area..."
                className="w-full bg-white border border-gray-200 rounded-xl py-2.5 pl-9 pr-4 text-xs font-bold outline-none focus:border-rose-400"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {isLoading ? (
            <div className="p-12 text-center">
              <div className="animate-spin h-8 w-8 border-4 border-secondary border-t-transparent rounded-full mx-auto"></div>
            </div>
          ) : filteredLocations.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="text-4xl">📍</div>
              <p className="font-black text-gray-800">No communities added yet</p>
              <p className="text-xs text-gray-500 font-semibold">
                Add your Fresh Meat delivery communities above so customers can select their community when ordering Fresh Meat.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredLocations.map((loc) => (
                <div
                  key={loc.id}
                  className="px-5 md:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        loc.is_active
                          ? "bg-rose-50 text-rose-600"
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      <FontAwesomeIcon icon={faMapMarkerAlt} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-black text-sm text-gray-900 break-words">{loc.name}</p>
                      <p className="text-xs font-bold text-gray-400">
                        {loc.area ? `${loc.area} · ` : ""}Order #{loc.display_order || 0}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(loc)}
                      className={`px-3 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all ${
                        loc.is_active
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                          : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
                      }`}
                    >
                      <FontAwesomeIcon icon={loc.is_active ? faCheckCircle : faPauseCircle} />
                      {loc.is_active ? "Available" : "Paused"}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(loc)}
                      className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center"
                      title="Edit"
                    >
                      <FontAwesomeIcon icon={faEdit} size="sm" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(loc)}
                      className="w-9 h-9 rounded-xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center"
                      title="Delete"
                    >
                      <FontAwesomeIcon icon={faTrash} size="sm" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bulk Paste Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-gray-900">Bulk Add Communities</h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:text-red-500"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
            <p className="text-xs font-bold text-gray-500">
              Paste one community or apartment name per line. All entries will be added as <strong>Available</strong>.
            </p>
            <form onSubmit={handleBulkAdd} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Community Names (One Per Line) *
                </label>
                <textarea
                  rows={6}
                  required
                  placeholder={"Aditya Casa Grand (KOKAPET)\nAparna Zenon\nBPR Pearl Celestial\nEIPL Apila"}
                  className="w-full bg-accent/40 border border-gray-200 rounded-2xl p-4 text-xs font-bold outline-none focus:border-secondary"
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Shared Area / Zone (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Kokapet / West Hyderabad"
                  className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:border-secondary"
                  value={bulkArea}
                  onChange={(e) => setBulkArea(e.target.value)}
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="flex-1 bg-gray-100 text-gray-700 font-black py-3 rounded-xl text-xs uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 bg-secondary text-white font-black py-3 rounded-xl text-xs uppercase shadow-lg hover:opacity-90"
                >
                  {isSaving ? "Adding..." : "Add All Communities"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingLocation && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 md:p-8 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-gray-900">Edit Community</h3>
              <button
                type="button"
                onClick={() => setEditingLocation(null)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:text-red-500"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Community Name *
                </label>
                <input
                  type="text"
                  required
                  className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Area / Zone
                </label>
                <input
                  type="text"
                  className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                  value={editArea}
                  onChange={(e) => setEditArea(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                  Sort Order
                </label>
                <input
                  type="number"
                  className="w-full bg-accent/40 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-secondary"
                  value={editOrder}
                  onChange={(e) => setEditOrder(Number(e.target.value) || 0)}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLocation(null)}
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
