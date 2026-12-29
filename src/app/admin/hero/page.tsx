"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faTrash, faArrowLeft, faUpload, faEdit, faTimes } from "@fortawesome/free-solid-svg-icons";

interface HeroImage {
  id: string;
  image_url: string;
  title?: string;
  subtitle?: string;
  target_url?: string;
  cta_label?: string;
  isDefault?: boolean;
}

const TARGET_PRESETS = [
  { label: "Fresh Farm", url: "/products?vertical=farm", cta: "Shop Fresh Farm" },
  { label: "Fresh Meat", url: "/products?vertical=meat", cta: "Shop Fresh Meat" },
  { label: "All Products", url: "/products", cta: "Shop Now" },
];

export default function AdminHeroPage() {
  const [images, setImages] = useState<HeroImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<HeroImage | null>(null);
  const [formData, setFormData] = useState({
    image_url: "",
    title: "",
    subtitle: "",
    target_url: "/products?vertical=farm",
    cta_label: "Shop Fresh Farm",
  });

  useEffect(() => {
    fetchImages();
  }, []);

  async function fetchImages() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/heroSlides", { cache: "no-store" });
      const data = await res.json();
      setImages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching images:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!e.target.files || e.target.files.length === 0) return;

      const file = e.target.files[0];
      const uploadData = new FormData();
      uploadData.append("file", file);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: uploadData,
      });

      if (!response.ok) throw new Error("Upload failed");

      const { publicUrl } = await response.json();
      setFormData((prev) => ({ ...prev, image_url: publicUrl }));
    } catch (error) {
      console.error("Error uploading hero image:", error);
      alert("Error uploading image!");
    } finally {
      setUploading(false);
    }
  };

  const openModal = (slide: HeroImage | null = null) => {
    if (slide && !slide.isDefault) {
      setEditingSlide(slide);
      setFormData({
        image_url: slide.image_url,
        title: slide.title || "",
        subtitle: slide.subtitle || "",
        target_url: slide.target_url || "/products",
        cta_label: slide.cta_label || "Shop Now",
      });
    } else {
      setEditingSlide(null);
      setFormData({
        image_url: "",
        title: "",
        subtitle: "",
        target_url: "/products?vertical=farm",
        cta_label: "Shop Fresh Farm",
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.image_url) {
      alert("Please upload a banner image first.");
      return;
    }

    try {
      setUploading(true);
      const res = await fetch("/api/heroSlides", {
        method: editingSlide ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingSlide ? { ...formData, id: editingSlide.id } : formData),
      });
      if (!res.ok) throw new Error("Failed to save banner");
      setIsModalOpen(false);
      setEditingSlide(null);
      fetchImages();
    } catch (err: any) {
      alert(err.message || "Error saving banner!");
    } finally {
      setUploading(false);
    }
  };

  const handleMigrateDefaults = async () => {
    try {
      setUploading(true);
      const defaults = [
        {
          image_url: "/hero/banner-fresh-farm.jpg",
          title: "Fresh Farm, Delivered Pure",
          target_url: "/products?vertical=farm",
          cta_label: "Shop Fresh Farm",
        },
        {
          image_url: "/hero/banner-fresh-meat.jpg",
          title: "Fresh Meat, Delivered Fresh",
          target_url: "/products?vertical=meat",
          cta_label: "Shop Fresh Meat",
        },
        {
          image_url: "/hero/hero-1.png",
          title: "Pure Ghee & Wood Pressed Oils",
          target_url: "/products",
          cta_label: "Shop Now",
        },
      ];

      for (const slide of defaults) {
        await fetch("/api/heroSlides", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(slide),
        });
      }

      fetchImages();
    } catch (error) {
      console.error("Error migrating defaults:", error);
      alert("Error migrating defaults!");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string, isDefault?: boolean) => {
    if (isDefault) {
      alert("System defaults cannot be deleted until you click 'Migrate Defaults to Manager'.");
      return;
    }
    if (confirm("Delete this hero banner?")) {
      try {
        const response = await fetch(`/api/heroSlides?id=${id}`, {
          method: "DELETE",
        });
        if (!response.ok) throw new Error("Failed to delete");
        fetchImages();
      } catch {
        alert("Error deleting image!");
      }
    }
  };

  const hasOnlyDefaults = images.length > 0 && images.every((img) => img.isDefault);

  return (
    <div className="p-3.5 sm:p-6 md:p-8 text-black">
      <div className="container mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 md:mb-10">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <Link href="/admin" className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center hover:bg-gray-50 shadow-sm shrink-0 lg:hidden">
              <FontAwesomeIcon icon={faArrowLeft} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tighter">Hero Banners</h1>
              <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest mt-1">
                Separate Fresh Farm &amp; Fresh Meat Banners + Target Links
              </p>
            </div>
          </div>

          <button
            onClick={() => openModal(null)}
            className="bg-primary text-black font-black px-5 sm:px-8 py-3 sm:py-4 rounded-2xl shadow-lg hover:bg-white transition-all flex items-center gap-2 sm:gap-3 text-xs sm:text-sm"
          >
            <FontAwesomeIcon icon={faUpload} />
            Add Banner
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {images.map((img, index) => (
            <div key={img.id ?? index} className="group relative bg-white p-4 rounded-[2.5rem] shadow-xl border border-gray-100 overflow-hidden">
              <div className="absolute top-8 left-8 z-10 bg-black/70 backdrop-blur-md text-white px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ring-1 ring-white/20">
                {img.isDefault ? `Default ${index + 1}` : `Slide ${index + 1}`}
              </div>

              <div className="relative aspect-[16/9] rounded-[1.5rem] overflow-hidden shadow-inner bg-accent/20">
                <Image src={img.image_url} alt={img.title || "Hero Banner"} fill className="object-cover group-hover:scale-105 transition-transform duration-700" unoptimized />
              </div>

              <div className="pt-4 px-2 flex flex-wrap justify-between items-center gap-2">
                <div className="text-xs space-y-0.5 min-w-0">
                  <div className="font-black text-gray-900 truncate">{img.title || "Hero Slide"}</div>
                  <div className="text-[11px] font-bold text-secondary truncate">
                    CTA: {img.cta_label || "Shop Now"} → {img.target_url || "/products"}
                  </div>
                </div>
                {!img.isDefault && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => openModal(img)}
                      className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100"
                    >
                      <FontAwesomeIcon icon={faEdit} />
                    </button>
                    <button
                      onClick={() => handleDelete(img.id, img.isDefault)}
                      className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-100"
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {(images.length === 0 || hasOnlyDefaults) && !isLoading && (
          <div className="mt-12 p-10 bg-white rounded-[3rem] border-2 border-dashed border-primary/20 text-center shadow-2xl">
            <h3 className="text-2xl font-black text-black mb-3">Ready to Customize Default Banners</h3>
            <p className="max-w-xl mx-auto text-gray-500 font-bold mb-6 leading-relaxed text-sm">
              Import the Fresh Farm, Fresh Meat, and Pantry banners into your database so you can edit or delete them anytime.
            </p>
            <button
              onClick={handleMigrateDefaults}
              disabled={uploading}
              className="bg-black text-primary font-black px-10 py-4 rounded-[2rem] hover:scale-105 transition-all shadow-2xl active:scale-95 flex items-center gap-3 mx-auto"
            >
              <FontAwesomeIcon icon={faPlus} />
              {uploading ? "Configuring..." : "Save Default Banners to Manager"}
            </button>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-3xl md:rounded-[2.5rem] p-5 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 hover:text-red-500"
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
            <h2 className="text-2xl font-black mb-6">{editingSlide ? "Edit Hero Banner" : "Add Hero Banner"}</h2>

            <form onSubmit={handleSave} className="space-y-5">
              {!editingSlide && (
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Banner Image (16:9)</label>
                  {formData.image_url && (
                    <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-gray-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={formData.image_url} alt="Banner Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <label className="block bg-accent hover:bg-accent/70 transition-colors py-4 px-6 rounded-2xl text-center cursor-pointer font-bold text-sm">
                    {uploading ? "Uploading..." : formData.image_url ? "Change Banner Image" : "Upload Banner Image"}
                    <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} disabled={uploading} />
                  </label>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Banner Section Preset</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {TARGET_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          target_url: preset.url,
                          cta_label: preset.cta,
                        }))
                      }
                      className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all ${
                        formData.target_url === preset.url
                          ? "border-secondary bg-emerald-50 text-secondary"
                          : "border-gray-100 bg-gray-50 text-gray-600"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Title (Alt / Reference)</label>
                <input
                  type="text"
                  placeholder="e.g., Fresh Farm, Delivered Pure"
                  className="w-full bg-accent/50 border-none rounded-2xl py-3.5 px-5 font-bold outline-none"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">CTA Button Text</label>
                  <input
                    type="text"
                    className="w-full bg-accent/50 border-none rounded-2xl py-3.5 px-5 font-bold outline-none"
                    value={formData.cta_label}
                    onChange={(e) => setFormData({ ...formData, cta_label: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Target URL</label>
                  <input
                    type="text"
                    className="w-full bg-accent/50 border-none rounded-2xl py-3.5 px-5 font-bold outline-none"
                    value={formData.target_url}
                    onChange={(e) => setFormData({ ...formData, target_url: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-gray-100 font-bold py-3.5 rounded-2xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="flex-1 bg-primary text-black font-black py-3.5 rounded-2xl shadow-lg disabled:opacity-50"
                >
                  {uploading ? "Saving..." : "Save Banner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
