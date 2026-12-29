"use client";

import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMapMarkerAlt,
  faPlus,
  faEdit,
  faTrash,
  faHome,
  faBuilding,
  faTag,
  faCheckCircle,
  faTimes,
  faPhone,
  faStar,
} from "@fortawesome/free-solid-svg-icons";
import type { SavedAddress } from "@/lib/addresses";

interface SavedAddressesSectionProps {
  addresses: SavedAddress[];
  onAddressesChange: (next: SavedAddress[]) => void;
  defaultName?: string;
}

const PRESET_LABELS = ["Home", "Office", "Other"];

export default function SavedAddressesSection({
  addresses,
  onAddressesChange,
  defaultName = "",
}: SavedAddressesSectionProps) {
  const [communities, setCommunities] = useState<Array<{ id: number; name: string; area?: string | null }>>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [formError, setFormError] = useState("");

  const [labelPreset, setLabelPreset] = useState("Home");
  const [customLabel, setCustomLabel] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [community, setCommunity] = useState("");
  const [block, setBlock] = useState("");
  const [flatNumber, setFlatNumber] = useState("");
  const [address, setAddress] = useState("");
  const [locationLink, setLocationLink] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    fetch("/api/meatLocations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => setCommunities(Array.isArray(rows) ? rows : []))
      .catch(() => setCommunities([]));
  }, []);

  useEffect(() => {
    if (!isModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isModalOpen]);

  const openAddModal = () => {
    setEditingAddress(null);
    setLabelPreset("Home");
    setCustomLabel("");
    setFullName(defaultName);
    setPhone("");
    setCommunity("");
    setBlock("");
    setFlatNumber("");
    setAddress("");
    setLocationLink("");
    setIsDefault(addresses.length === 0);
    setFormError("");
    setIsModalOpen(true);
  };

  const openEditModal = (addr: SavedAddress) => {
    setEditingAddress(addr);
    const existingLabel = addr.label || "Home";
    if (existingLabel === "Home" || existingLabel === "Office") {
      setLabelPreset(existingLabel);
      setCustomLabel("");
    } else {
      setLabelPreset("Other");
      setCustomLabel(existingLabel === "Other" ? "" : existingLabel);
    }
    setFullName(addr.full_name || "");
    setPhone(addr.phone || "");
    setCommunity(addr.community || "");
    setBlock(addr.block || "");
    setFlatNumber(addr.flat_number || "");
    setAddress(addr.address || "");
    setLocationLink(addr.location_link || "");
    setIsDefault(Boolean(addr.is_default));
    setFormError("");
    setIsModalOpen(true);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported on this device.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationLink(`https://www.google.com/maps?q=${pos.coords.latitude},${pos.coords.longitude}`);
        setIsLocating(false);
      },
      () => {
        alert("Unable to fetch GPS location.");
        setIsLocating(false);
      }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const finalLabel =
      labelPreset === "Other" ? customLabel.trim() || "Other" : labelPreset;

    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      setFormError("Please enter Full Name, Mobile Number, and Delivery Address.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/addresses", {
        method: editingAddress ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingAddress ? { id: editingAddress.id } : {}),
          label: finalLabel,
          full_name: fullName.trim(),
          phone: phone.trim(),
          community: community.trim() || null,
          block: block.trim() || null,
          flat_number: flatNumber.trim() || null,
          address: address.trim(),
          location_link: locationLink.trim() || null,
          is_default: isDefault,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save address");
      if (Array.isArray(data.addresses)) {
        onAddressesChange(data.addresses);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || "Error saving address. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (addr: SavedAddress) => {
    setBusyId(addr.id);
    try {
      const res = await fetch("/api/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: addr.id, set_default_only: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update default address");
      if (Array.isArray(data.addresses)) {
        onAddressesChange(data.addresses);
      }
    } catch (err: any) {
      alert(err.message || "Could not set default address.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (addr: SavedAddress) => {
    if (!confirm(`Delete saved address "${addr.label}"?`)) return;
    setBusyId(addr.id);
    try {
      const res = await fetch(`/api/addresses?id=${addr.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete address");
      if (Array.isArray(data.addresses)) {
        onAddressesChange(data.addresses);
      }
    } catch (err: any) {
      alert(err.message || "Could not delete address.");
    } finally {
      setBusyId(null);
    }
  };

  const getLabelIcon = (label: string) => {
    const l = (label || "").toLowerCase();
    if (l === "home") return faHome;
    if (l === "office" || l === "work") return faBuilding;
    return faTag;
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 md:mb-6 pb-4 md:pb-5 border-b border-gray-100">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-[#174D32] shadow-inner shrink-0">
            <FontAwesomeIcon icon={faMapMarkerAlt} />
          </div>
          <div>
            <h3 className="text-lg md:text-2xl font-black text-gray-800">Saved Addresses</h3>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
              {addresses.length} {addresses.length === 1 ? "address" : "addresses"} saved for faster checkout
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="bg-[#174D32] text-white font-black px-4 py-2.5 rounded-xl shadow-sm hover:opacity-90 transition-all text-[11px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <FontAwesomeIcon icon={faPlus} />
          <span>Add Address</span>
        </button>
      </div>

      {/* Empty State vs Cards */}
      {addresses.length === 0 ? (
        <div className="bg-[#FAF6EE] rounded-3xl p-6 sm:p-8 text-center border-2 border-dashed border-[#E5DAC3] space-y-3">
          <div className="w-12 h-12 rounded-full bg-white text-[#174D32] flex items-center justify-center mx-auto shadow-sm border border-[#E5DAC3]">
            <FontAwesomeIcon icon={faMapMarkerAlt} className="text-lg" />
          </div>
          <p className="font-black text-sm sm:text-base text-gray-800">No saved addresses yet</p>
          <p className="text-xs text-gray-500 font-semibold max-w-sm mx-auto">
            Save your Home, Office, or other delivery locations so you can select them in one tap at checkout.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 bg-[#174D32] text-white font-black px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider hover:opacity-90 cursor-pointer"
          >
            <FontAwesomeIcon icon={faPlus} />
            <span>Add Your First Address</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((addr) => {
            const isDef = Boolean(addr.is_default);
            const isBusy = busyId === addr.id;
            return (
              <div
                key={addr.id}
                className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col gap-3 transition-all ${
                  isDef
                    ? "bg-[#EEF6EE]/55 border-[#174D32]"
                    : "bg-[#FAF6EE]/60 border-[#E5DAC3] hover:border-[#174D32]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#174D32] bg-white px-2.5 py-1 rounded-full border border-[#D4E4D6]">
                    <FontAwesomeIcon icon={getLabelIcon(addr.label)} className="text-[10px]" />
                    {addr.label}
                  </span>
                  {isDef && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-[#174D32] text-white px-2.5 py-1 rounded-full">
                      <FontAwesomeIcon icon={faCheckCircle} className="text-[9px]" />
                      Default
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs flex-1">
                  <p className="font-black text-sm text-gray-900 break-words">{addr.full_name}</p>
                  <p className="font-bold text-gray-600 flex items-center gap-1.5">
                    <FontAwesomeIcon icon={faPhone} className="text-[10px] text-gray-400" />
                    {addr.phone}
                  </p>
                  {addr.community && (
                    <p className="font-black text-[#174D32] text-[11px]">
                      📍 {addr.community}
                    </p>
                  )}
                  {(addr.block || addr.flat_number) && (
                    <p className="font-bold text-gray-600 text-[11px]">
                      {[addr.block && `Block: ${addr.block}`, addr.flat_number && `Flat: ${addr.flat_number}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  <p className="text-gray-600 font-medium leading-relaxed break-words pt-0.5">
                    {addr.address}
                  </p>
                  {addr.location_link && (
                    <a
                      href={addr.location_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-[11px] font-black text-[#174D32] hover:underline pt-0.5"
                    >
                      Open Saved GPS Pin →
                    </a>
                  )}
                </div>

                <div className="pt-2.5 border-t border-black/5 flex flex-wrap items-center gap-2">
                  {!isDef && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSetDefault(addr)}
                      className="flex-1 min-w-[110px] h-8 px-2.5 rounded-lg bg-white border border-[#174D32]/30 text-[#174D32] hover:bg-[#174D32] hover:text-white font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <FontAwesomeIcon icon={faStar} className="text-[9px]" />
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEditModal(addr)}
                    className="h-8 px-3 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <FontAwesomeIcon icon={faEdit} className="text-[10px]" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(addr)}
                    className="h-8 px-3 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <FontAwesomeIcon icon={faTrash} className="text-[10px]" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Address Modal (Viewport-safe scrollable bottom sheet on mobile) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white w-full max-w-lg max-h-[92dvh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="shrink-0 px-5 py-4 border-b border-gray-100 bg-[#FAF6EE] flex items-center justify-between gap-3">
              <h3 className="text-lg font-black text-gray-900">
                {editingAddress ? "Edit Saved Address" : "Add Delivery Address"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-white border border-[#E5DAC3] text-gray-600 flex items-center justify-center"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>

            {/* Scrollable Form */}
            <form
              onSubmit={handleSave}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-4"
            >
              {formError && (
                <div className="p-3 bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] rounded-xl text-xs font-black">
                  {formError}
                </div>
              )}

              {/* Label Chips */}
              <div className="space-y-2">
                <label className="text-[11px] font-black uppercase tracking-wider text-gray-500 block">
                  Address Label
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_LABELS.map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setLabelPreset(lbl)}
                      className={`px-4 py-2 rounded-xl text-xs font-black border-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                        labelPreset === lbl
                          ? "bg-[#174D32] border-[#174D32] text-white"
                          : "bg-[#FAF6EE] border-[#E5DAC3] text-gray-700"
                      }`}
                    >
                      <FontAwesomeIcon icon={getLabelIcon(lbl)} className="text-[10px]" />
                      {lbl}
                    </button>
                  ))}
                </div>
                {labelPreset === "Other" && (
                  <input
                    type="text"
                    placeholder="Custom label (e.g. Parents House, Hostel)"
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl px-4 py-2.5 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#1B2B22] block">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Recipient name"
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl px-4 py-3 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#1B2B22] block">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit mobile"
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl px-4 py-3 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              {communities.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#1B2B22] block">
                    Community (optional — auto-selected for Fresh Meat)
                  </label>
                  <select
                    value={community}
                    onChange={(e) => setCommunity(e.target.value)}
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl px-4 py-3 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                  >
                    <option value="">None / Select later</option>
                    {communities.map((loc) => (
                      <option key={loc.id} value={loc.name}>
                        {loc.area && !loc.name.toLowerCase().includes(loc.area.toLowerCase())
                          ? `${loc.name} (${loc.area})`
                          : loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#1B2B22] block">
                    Block / Tower (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Block A"
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl px-4 py-3 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#1B2B22] block">
                    Flat / House No. (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 402"
                    className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl px-4 py-3 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32]"
                    value={flatNumber}
                    onChange={(e) => setFlatNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#1B2B22] block">
                  Complete Delivery Address *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="House/Flat No., Street, Landmark, Area..."
                  className="w-full bg-[#F3ECE0] border border-[#E5DAC3] rounded-xl px-4 py-3 text-sm font-bold text-[#1B2B22] outline-none focus:border-[#174D32] resize-none"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={isLocating}
                  className="w-full bg-[#EEF6EE] text-[#174D32] font-black py-2.5 rounded-xl border border-[#BFD9C4] flex items-center justify-center gap-2 hover:bg-[#E1EFE2] transition-all text-xs cursor-pointer"
                >
                  <FontAwesomeIcon icon={faMapMarkerAlt} className={isLocating ? "animate-bounce" : ""} />
                  {isLocating ? "Fetching GPS Location..." : "Attach My GPS Location (Optional)"}
                </button>
                {locationLink && (
                  <p className="text-[11px] font-bold text-[#174D32] truncate bg-[#FAF6EE] px-3 py-1.5 rounded-lg border border-[#E5DAC3]">
                    📍 {locationLink}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF6EE] border border-[#E5DAC3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="w-4 h-4 accent-[#174D32]"
                />
                <span className="text-xs font-black text-gray-800">
                  Set as default delivery address
                </span>
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-gray-100 text-gray-700 font-black py-3 rounded-xl text-xs uppercase tracking-wider"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 bg-[#174D32] text-white font-black py-3 rounded-xl text-xs uppercase tracking-wider shadow-md hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? "Saving..." : editingAddress ? "Update Address" : "Save Address"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
