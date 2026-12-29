"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faEdit,
  faTrash,
  faArrowLeft,
  faSearch,
  faImages,
  faBox,
  faStar,
  faTimes,
  faVideo,
  faLeaf,
  faDrumstickBite,
} from "@fortawesome/free-solid-svg-icons";
import { computeUnitPrice, parseAvailableUnits, parseUnitPrices } from "@/lib/productUnits";

interface Product {
  id: string;
  name: string;
  category_id: string;
  vertical?: "farm" | "meat";
  section_tag?: "farm_new" | "meat_new" | "running";
  badge_text?: string | null;
  unit: string;
  unit_prices?: Record<string, number> | string | null;
  price: number;
  original_price?: number;
  image_url: string;
  gallery_urls?: string[];
  video_url?: string | null;
  description: string;
  is_out_of_stock: boolean;
  is_popular?: boolean;
  categories?: { name: string };
}

interface Category {
  id: string;
  name: string;
  vertical?: "farm" | "meat";
}

const AVAILABLE_UNITS = [
  "1 kg",
  "750 g",
  "500 g",
  "1 litre",
  "500 ml",
  "250 ml",
  "1 pc",
  "6 pcs",
  "12 pcs",
  "1 bunch",
];

const BADGE_PRESETS = ["Farm Fresh", "Fresh & Tender", "Premium Cut", "Organic", "Raw & Natural"];

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sectionFilter, setSectionFilter] = useState<"all" | "farm_new" | "meat_new" | "running">("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    category_id: "",
    section_tag: "farm_new" as "farm_new" | "meat_new" | "running",
    badge_text: "Farm Fresh",
    unit: "1 kg",
    unit_prices: {} as Record<string, number>,
    price: 0,
    original_price: 0,
    image_url: "",
    gallery_urls: [] as string[],
    video_url: "",
    description: "",
    is_out_of_stock: false,
    is_popular: false,
  });
  const [customUnitInput, setCustomUnitInput] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setIsLoading(true);
    try {
      const [catRes, prodRes] = await Promise.all([
        fetch("/api/categoryList", { cache: "no-store" }),
        fetch("/api/productList", { cache: "no-store" }),
      ]);

      const catData = await catRes.json();
      const prodData = await prodRes.json();

      setCategories(Array.isArray(catData) ? catData : []);
      const mappedProducts = (Array.isArray(prodData) ? prodData : []).map((p: any) => ({
        ...p,
        categories: { name: p.category_name },
        is_out_of_stock: !p.is_available,
        gallery_urls: Array.isArray(p.gallery_urls) ? p.gallery_urls : [],
        unit_prices: parseUnitPrices(p.unit_prices),
      }));
      setProducts(mappedProducts);
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const normalizeImageUrl = (url: string) => {
    if (!url) return "/placeholder.png";
    if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("/")) return url;
    return `/${url}`;
  };

  async function uploadFile(file: File): Promise<string> {
    const uploadFormData = new FormData();
    uploadFormData.append("file", file);

    const response = await fetch("/api/upload", {
      method: "POST",
      body: uploadFormData,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || "Upload failed");
    }

    const { publicUrl } = await response.json();
    return publicUrl;
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploadingImage(true);
      if (!e.target.files || e.target.files.length === 0) return;
      const file = e.target.files[0];
      const localPreview = URL.createObjectURL(file);
      setFormData((prev) => ({ ...prev, image_url: localPreview }));

      const publicUrl = await uploadFile(file);
      setFormData((prev) => ({ ...prev, image_url: publicUrl }));
    } catch (error: any) {
      setFormData((prev) => ({
        ...prev,
        image_url: prev.image_url?.startsWith("blob:") ? "" : prev.image_url,
      }));
      alert(`Error uploading image: ${error.message}`);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploadingGallery(true);
      if (!e.target.files || e.target.files.length === 0) return;
      const files = Array.from(e.target.files);
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadFile(file);
        uploadedUrls.push(url);
      }
      setFormData((prev) => ({
        ...prev,
        gallery_urls: [...prev.gallery_urls, ...uploadedUrls],
      }));
    } catch (error: any) {
      alert(`Error uploading gallery photo: ${error.message}`);
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploadingVideo(true);
      if (!e.target.files || e.target.files.length === 0) return;
      const file = e.target.files[0];
      const publicUrl = await uploadFile(file);
      setFormData((prev) => ({ ...prev, video_url: publicUrl }));
    } catch (error: any) {
      alert(`Error uploading video: ${error.message}`);
    } finally {
      setUploadingVideo(false);
    }
  };

  const modalCategories = useMemo(() => {
    const targetVertical = formData.section_tag === "meat_new" ? "meat" : "farm";
    const matching = categories.filter((c) => (c.vertical || "farm") === targetVertical);
    return matching.length > 0 ? matching : categories;
  }, [categories, formData.section_tag]);

  const handlePlacementChange = (nextTag: "farm_new" | "meat_new" | "running") => {
    const targetVertical = nextTag === "meat_new" ? "meat" : "farm";
    const matching = categories.filter((c) => (c.vertical || "farm") === targetVertical);
    const currentCatValid = matching.some((c) => c.id === formData.category_id);

    setFormData((prev) => ({
      ...prev,
      section_tag: nextTag,
      category_id: currentCatValid ? prev.category_id : matching[0]?.id || prev.category_id,
      badge_text:
        nextTag === "meat_new"
          ? prev.badge_text || "Fresh & Tender"
          : nextTag === "farm_new"
            ? prev.badge_text || "Farm Fresh"
            : prev.badge_text,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.image_url?.startsWith("blob:") || formData.video_url?.startsWith("blob:")) {
      alert("Please wait for your image/video upload to finish before saving.");
      return;
    }

    const cleanedGallery = (formData.gallery_urls || []).filter(
      (u) => typeof u === "string" && u.trim().length > 0 && !u.startsWith("blob:")
    );

    setIsLoading(true);

    try {
      const payload = {
        ...formData,
        unit_prices: formData.unit_prices,
        gallery_urls: cleanedGallery,
        id: editingProduct?.id,
      };

      const response = await fetch("/api/productList", {
        method: editingProduct ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save product");
      }

      setIsModalOpen(false);
      setEditingProduct(null);
      fetchData();
    } catch (error: any) {
      console.error("Error saving product:", error);
      alert(error.message || "Error saving product!");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this product?")) {
      try {
        const response = await fetch(`/api/productList?id=${id}`, {
          method: "DELETE",
        });
        if (!response.ok) throw new Error("Failed to delete");
        fetchData();
      } catch {
        alert("Error deleting product!");
      }
    }
  };

  const openModal = (product: Product | null = null) => {
    if (product) {
      setEditingProduct(product);
      const rawUnits = product.unit
        ? product.unit
            .split(",")
            .map((u) => u.trim())
            .filter(Boolean)
        : [];
      const sanitizedUnit = rawUnits.join(", ");

      setFormData({
        name: product.name,
        category_id: product.category_id || categories[0]?.id || "",
        section_tag:
          product.section_tag || (product.vertical === "meat" ? "meat_new" : "running"),
        badge_text: product.badge_text || "",
        unit: sanitizedUnit,
        unit_prices: parseUnitPrices(product.unit_prices),
        price: product.price,
        original_price: product.original_price || 0,
        image_url: product.image_url || "",
        gallery_urls: Array.isArray(product.gallery_urls) ? product.gallery_urls : [],
        video_url: product.video_url || "",
        description: product.description || "",
        is_out_of_stock: product.is_out_of_stock || false,
        is_popular: product.is_popular || false,
      });
      setCustomUnitInput("");
    } else {
      setEditingProduct(null);
      const defaultSection = sectionFilter === "all" ? "farm_new" : sectionFilter;
      const targetVertical = defaultSection === "meat_new" ? "meat" : "farm";
      const matchingCats = categories.filter((c) => (c.vertical || "farm") === targetVertical);

      setFormData({
        name: "",
        category_id: matchingCats[0]?.id || categories[0]?.id || "",
        section_tag: defaultSection,
        badge_text: defaultSection === "meat_new" ? "Fresh & Tender" : defaultSection === "farm_new" ? "Farm Fresh" : "",
        unit: defaultSection === "meat_new" ? "1 kg, 500 g" : "1 litre",
        unit_prices: {},
        price: 0,
        original_price: 0,
        image_url: "",
        gallery_urls: [],
        video_url: "",
        description: "",
        is_out_of_stock: false,
        is_popular: false,
      });
      setCustomUnitInput("");
    }
    setIsModalOpen(true);
  };

  const filteredProducts = useMemo(() => {
    return (Array.isArray(products) ? products : []).filter((p) => {
      const pSection = p.section_tag || (p.vertical === "meat" ? "meat_new" : "running");
      const matchesSection = sectionFilter === "all" || pSection === sectionFilter;
      const matchesSearch =
        (p.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.categories?.name || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchesSection && matchesSearch;
    });
  }, [products, sectionFilter, searchTerm]);

  const anyUploading = uploadingImage || uploadingGallery || uploadingVideo;

  return (
    <div className="p-3.5 sm:p-6 md:p-8">
      <div className="container mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link href="/admin" className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors shadow-sm shrink-0 lg:hidden">
              <FontAwesomeIcon icon={faArrowLeft} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black">Manage Products</h1>
              <p className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mt-0.5">
                Fresh Farm · Fresh Meat · Current Running · Images &amp; Video
              </p>
            </div>
          </div>
          <button
            onClick={() => openModal()}
            className="bg-primary text-black font-black px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl shadow-lg hover:opacity-90 transition-all flex items-center gap-2 active:scale-95 text-xs sm:text-sm"
          >
            <FontAwesomeIcon icon={faPlus} />
            Add Product
          </button>
        </div>

        <div className="bg-white rounded-3xl md:rounded-[2.5rem] shadow-xl border border-gray-100 overflow-hidden">
          <div className="p-4 sm:p-6 md:p-8 border-b flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4">
            <div className="relative w-full lg:w-96">
              <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search products..."
                className="w-full bg-accent/50 border-none rounded-2xl py-3.5 pl-12 pr-4 text-sm outline-none focus:ring-2 ring-primary"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { key: "all", label: `All (${products.length})` },
                { key: "farm_new", label: `Fresh Farm (${products.filter((p) => p.section_tag === "farm_new").length})` },
                { key: "meat_new", label: `Fresh Meat (${products.filter((p) => p.section_tag === "meat_new" || p.vertical === "meat").length})` },
                { key: "running", label: `Current Running (${products.filter((p) => (!p.section_tag || p.section_tag === "running") && p.vertical !== "meat").length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setSectionFilter(tab.key as any)}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                    sectionFilter === tab.key
                      ? "bg-secondary text-white shadow"
                      : "bg-accent/50 text-gray-600 hover:bg-accent"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Product Cards */}
          <div className="md:hidden divide-y divide-gray-100">
            {isLoading ? (
              <div className="py-16 text-center text-gray-400 font-bold text-sm">Loading products...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-16 text-center text-gray-400 font-bold text-sm">No products found.</div>
            ) : (
              filteredProducts.map((product) => {
                const sec = product.section_tag || (product.vertical === "meat" ? "meat_new" : "running");
                return (
                  <div key={product.id} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden shadow-sm shrink-0 bg-accent/20">
                        {product.image_url ? (
                          <Image src={normalizeImageUrl(product.image_url)} alt={product.name} fill className="object-cover" unoptimized />
                        ) : (
                          <FontAwesomeIcon icon={faBox} className="absolute inset-0 m-auto text-gray-300" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-black text-sm text-gray-900 leading-snug break-words">
                            {product.name}
                            {product.is_popular && <FontAwesomeIcon icon={faStar} className="text-yellow-400 text-[10px] ml-1.5" />}
                          </p>
                          <div className="text-right shrink-0">
                            <div className="font-black text-primary text-base leading-none">₹{product.price}</div>
                            {product.original_price && product.original_price > product.price && (
                              <span className="line-through text-[11px] text-gray-400 font-bold">₹{product.original_price}</span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-gray-500 font-semibold mt-1 break-words">{product.unit}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          sec === "meat_new"
                            ? "bg-rose-50 text-rose-700"
                            : sec === "farm_new"
                              ? "bg-emerald-50 text-secondary"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {sec === "meat_new" ? "Fresh Meat" : sec === "farm_new" ? "Fresh Farm" : "Running"}
                      </span>
                      {product.categories?.name && (
                        <span className="bg-secondary/10 text-secondary font-bold text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider">
                          {product.categories.name}
                        </span>
                      )}
                      <span
                        className={`font-black text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          product.is_out_of_stock ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"
                        }`}
                      >
                        {product.is_out_of_stock ? "Out of Stock" : "In Stock"}
                      </span>
                      <span className="bg-gray-100 text-gray-700 font-black text-[10px] px-2.5 py-1 rounded-full">
                        {1 + (product.gallery_urls?.length || 0)} Img
                      </span>
                      {product.video_url && (
                        <span className="bg-emerald-50 text-secondary font-black text-[10px] px-2.5 py-1 rounded-full flex items-center gap-1">
                          <FontAwesomeIcon icon={faVideo} />
                          Video
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => openModal(product)}
                        className="h-9 rounded-xl bg-blue-50 text-blue-700 font-black text-xs flex items-center justify-center gap-1.5"
                      >
                        <FontAwesomeIcon icon={faEdit} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(product.id)}
                        className="h-9 rounded-xl bg-red-50 text-red-600 font-black text-xs flex items-center justify-center gap-1.5"
                      >
                        <FontAwesomeIcon icon={faTrash} />
                        Delete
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
                <tr className="bg-accent/50 text-gray-500 text-xs font-black uppercase tracking-widest">
                  <th className="px-6 py-5">Product</th>
                  <th className="px-6 py-5">Section</th>
                  <th className="px-6 py-5">Category</th>
                  <th className="px-6 py-5">DP Price</th>
                  <th className="px-6 py-5">Media</th>
                  <th className="px-6 py-5">Status</th>
                  <th className="px-6 py-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-20 text-center text-gray-400">Loading products...</td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-20 text-center text-gray-400">No products found.</td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const sec = product.section_tag || (product.vertical === "meat" ? "meat_new" : "running");
                    return (
                      <tr key={product.id} className="border-b last:border-none hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-4">
                            <div className="relative w-12 h-12 rounded-xl overflow-hidden shadow-sm shrink-0 bg-accent/20">
                              {product.image_url ? (
                                <Image src={normalizeImageUrl(product.image_url)} alt={product.name} fill className="object-cover" unoptimized />
                              ) : (
                                <FontAwesomeIcon icon={faBox} className="absolute inset-0 m-auto text-gray-300" />
                              )}
                            </div>
                            <div>
                              <span className="font-bold text-gray-800 flex items-center gap-2">
                                {product.name}
                                {product.is_popular && <FontAwesomeIcon icon={faStar} className="text-yellow-400 text-[10px]" />}
                              </span>
                              <span className="text-xs text-gray-400 font-semibold">{product.unit}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <span
                            className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider ${
                              sec === "meat_new"
                                ? "bg-rose-50 text-rose-700"
                                : sec === "farm_new"
                                  ? "bg-emerald-50 text-secondary"
                                  : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {sec === "meat_new" ? "Fresh Meat" : sec === "farm_new" ? "Fresh Farm" : "Running"}
                          </span>
                        </td>
                        <td className="px-6 py-5">
                          <span className="bg-secondary/10 text-secondary font-bold text-[10px] px-3 py-1 rounded-full uppercase tracking-wider">
                            {product.categories?.name}
                          </span>
                        </td>
                        <td className="px-6 py-5">
                          <div className="font-black text-primary text-lg leading-none">₹{product.price}</div>
                          {product.original_price && product.original_price > product.price && (
                            <span className="line-through text-xs text-gray-400 font-bold">₹{product.original_price}</span>
                          )}
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-1.5 text-[10px] font-black">
                            <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-lg">
                              {1 + (product.gallery_urls?.length || 0)} Img
                            </span>
                            {product.video_url && (
                              <span className="bg-emerald-50 text-secondary px-2 py-1 rounded-lg flex items-center gap-1">
                                <FontAwesomeIcon icon={faVideo} />
                                Video
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          {product.is_out_of_stock ? (
                            <span className="bg-red-100 text-red-600 font-black text-[10px] px-3 py-1 rounded-full uppercase tracking-wider">
                              Out of Stock
                            </span>
                          ) : (
                            <span className="bg-green-100 text-green-600 font-black text-[10px] px-3 py-1 rounded-full uppercase tracking-wider">
                              In Stock
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-5 text-right">
                          <div className="flex justify-end gap-3">
                            <button
                              onClick={() => openModal(product)}
                              className="w-10 h-10 rounded-xl hover:bg-blue-50 hover:text-blue-500 transition-all flex items-center justify-center border border-transparent hover:border-blue-100"
                            >
                              <FontAwesomeIcon icon={faEdit} />
                            </button>
                            <button
                              onClick={() => handleDelete(product.id)}
                              className="w-10 h-10 rounded-xl hover:bg-red-50 hover:text-red-500 transition-all flex items-center justify-center border border-transparent hover:border-red-100"
                            >
                              <FontAwesomeIcon icon={faTrash} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-3xl md:rounded-[3rem] max-w-3xl w-full shadow-2xl animate-in zoom-in-95 duration-200 relative flex flex-col max-h-[90vh]">
            <div className="overflow-y-auto p-4 sm:p-6 md:p-10 scrollbar-hide">
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-6 right-6 w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 hover:text-red-500 transition-all z-20"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
              <h2 className="text-2xl font-black mb-6">{editingProduct ? "Edit Product" : "New Product"}</h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Storefront Section Placement */}
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">
                    Storefront Section (Auto-filters Categories)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { key: "farm_new", title: "Fresh Farm", sub: "Home Sec 1 + Farm Filter", icon: faLeaf },
                      { key: "meat_new", title: "Fresh Meat", sub: "Home Sec 2 + Meat Filter", icon: faDrumstickBite },
                      { key: "running", title: "Current Running", sub: "Home Sec 3 (Existing)", icon: faStar },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handlePlacementChange(opt.key as any)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                          formData.section_tag === opt.key
                            ? opt.key === "meat_new"
                              ? "border-rose-600 bg-rose-50 text-rose-900"
                              : "border-secondary bg-emerald-50 text-secondary"
                            : "border-gray-100 bg-accent/30 text-gray-600 hover:border-gray-200"
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-black">
                          <FontAwesomeIcon icon={opt.icon} />
                          <span>{opt.title}</span>
                        </div>
                        <div className="text-[10px] font-semibold opacity-75 mt-1">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Product Name</label>
                    <input
                      type="text"
                      required
                      className="w-full bg-accent/50 border-none rounded-2xl py-4 px-6 font-bold outline-none focus:ring-4 ring-primary/20"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Category</label>
                    <select
                      className="w-full bg-accent/50 border-none rounded-2xl py-4 px-6 font-bold outline-none focus:ring-4 ring-primary/20 appearance-none"
                      value={formData.category_id}
                      onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    >
                      {modalCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">DP Price (Selling ₹)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      className="w-full bg-accent/50 border-none rounded-2xl py-4 px-6 font-bold outline-none focus:ring-4 ring-primary/20"
                      value={formData.price === 0 ? "" : formData.price}
                      placeholder="0"
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setFormData({ ...formData, price: isNaN(val) ? 0 : val });
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Original Price (MRP ₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="w-full bg-accent/50 border-none rounded-2xl py-4 px-6 font-bold outline-none focus:ring-4 ring-primary/20"
                      value={formData.original_price === 0 ? "" : formData.original_price}
                      placeholder="Leave empty if no discount"
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setFormData({ ...formData, original_price: isNaN(val) ? 0 : val });
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Badge Pill (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g., Farm Fresh, Premium Cut"
                      className="w-full bg-accent/50 border-none rounded-2xl py-4 px-5 font-bold outline-none focus:ring-4 ring-primary/20"
                      value={formData.badge_text}
                      onChange={(e) => setFormData({ ...formData, badge_text: e.target.value })}
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {BADGE_PRESETS.map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setFormData({ ...formData, badge_text: b })}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 hover:bg-emerald-50 hover:text-secondary"
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Units & Custom Weight / Price Ratios */}
                <div className="space-y-3">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">
                    Available Weights / Units (Customer sees strictly what you select here)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {AVAILABLE_UNITS.map((unit) => {
                      const currentUnits = parseAvailableUnits(formData.unit === "" ? "" : formData.unit).filter((u) => formData.unit.trim() !== "");
                      const isChecked = currentUnits.includes(unit);
                      return (
                        <div
                          key={unit}
                          onClick={() => {
                            const updated = isChecked
                              ? currentUnits.filter((u) => u !== unit)
                              : [...currentUnits, unit];
                            updated.sort((a, b) => {
                              const ia = AVAILABLE_UNITS.indexOf(a);
                              const ib = AVAILABLE_UNITS.indexOf(b);
                              if (ia === -1 && ib === -1) return 0;
                              if (ia === -1) return 1;
                              if (ib === -1) return -1;
                              return ia - ib;
                            });
                            setFormData({ ...formData, unit: updated.join(", ") });
                          }}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                            isChecked
                              ? "bg-primary/10 border-primary text-black"
                              : "bg-accent/30 border-transparent text-gray-500 hover:border-accent"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded flex items-center justify-center border-2 ${isChecked ? "bg-primary border-primary text-black" : "border-gray-300"}`}>
                            {isChecked && <FontAwesomeIcon icon={faBox} className="text-[9px]" />}
                          </div>
                          <span className="text-xs font-bold uppercase">{unit}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Manual Custom Weight Input */}
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Custom weight/pack (e.g. 200 g, 1.5 kg, 2 kg, 1 pack)"
                      className="flex-1 bg-accent/40 border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-secondary"
                      value={customUnitInput}
                      onChange={(e) => setCustomUnitInput(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const additions = customUnitInput
                          .split(",")
                          .map((u) => u.trim())
                          .filter(Boolean);
                        if (additions.length === 0) return;
                        const existing = formData.unit
                          ? formData.unit.split(",").map((u) => u.trim()).filter(Boolean)
                          : [];
                        const merged = Array.from(new Set([...existing, ...additions]));
                        setFormData({ ...formData, unit: merged.join(", ") });
                        setCustomUnitInput("");
                      }}
                      className="bg-secondary text-white font-black px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider shrink-0 hover:opacity-90"
                    >
                      + Add Custom Weight
                    </button>
                  </div>

                  {/* Selected Units + Optional Custom Price Override per Weight */}
                  {formData.unit.trim() && (
                    <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-widest text-secondary">
                          Selected Units &amp; Optional Custom Price Ratio
                        </span>
                        <span className="text-[10px] font-bold text-gray-500">
                          Leave ₹ blank to auto-calculate proportionally from DP Price
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {formData.unit
                          .split(",")
                          .map((u) => u.trim())
                          .filter(Boolean)
                          .map((u, idx, arr) => {
                            const autoPrice = computeUnitPrice(formData.price || 0, arr, u, null);
                            const customPriceVal = formData.unit_prices?.[u];
                            return (
                              <div
                                key={u}
                                className="bg-white border border-emerald-200 rounded-xl p-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const remaining = arr.filter((item) => item !== u);
                                      const nextPrices = { ...(formData.unit_prices || {}) };
                                      delete nextPrices[u];
                                      setFormData({
                                        ...formData,
                                        unit: remaining.join(", "),
                                        unit_prices: nextPrices,
                                      });
                                    }}
                                    className="w-5 h-5 rounded-full bg-red-50 text-red-500 hover:bg-red-500 hover:text-white text-[10px] font-black flex items-center justify-center shrink-0"
                                    title={`Remove ${u}`}
                                  >
                                    ×
                                  </button>
                                  <span className="text-xs font-black text-gray-800 truncate">{u}</span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-[10px] font-bold text-gray-400">₹</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    placeholder={String(autoPrice)}
                                    value={customPriceVal || ""}
                                    onChange={(e) => {
                                      const val = parseFloat(e.target.value);
                                      const nextPrices = { ...(formData.unit_prices || {}) };
                                      if (!e.target.value || isNaN(val) || val <= 0) {
                                        delete nextPrices[u];
                                      } else {
                                        nextPrices[u] = val;
                                      }
                                      setFormData({ ...formData, unit_prices: nextPrices });
                                    }}
                                    className="w-20 bg-accent/40 border border-gray-200 rounded-lg px-2 py-1 text-xs font-black text-right outline-none focus:border-secondary"
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 p-4 bg-accent/30 rounded-2xl border-2 border-dashed border-gray-100">
                    <input
                      type="checkbox"
                      id="is_out_of_stock"
                      className="w-5 h-5 accent-secondary cursor-pointer"
                      checked={formData.is_out_of_stock}
                      onChange={(e) => setFormData({ ...formData, is_out_of_stock: e.target.checked })}
                    />
                    <label htmlFor="is_out_of_stock" className="text-xs font-black text-gray-700 cursor-pointer uppercase tracking-tight">
                      Mark as Out of Stock
                    </label>
                  </div>

                  <div className="flex items-center gap-3 p-4 bg-yellow-50/50 rounded-2xl border-2 border-dashed border-yellow-200">
                    <input
                      type="checkbox"
                      id="is_popular"
                      className="w-5 h-5 accent-yellow-400 cursor-pointer"
                      checked={formData.is_popular}
                      onChange={(e) => setFormData({ ...formData, is_popular: e.target.checked })}
                    />
                    <div className="flex items-center gap-2">
                      <FontAwesomeIcon icon={faStar} className={formData.is_popular ? "text-yellow-400" : "text-gray-300"} />
                      <label htmlFor="is_popular" className="text-xs font-black text-gray-700 cursor-pointer uppercase tracking-tight">
                        Featured on Home Page
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Description</label>
                  <textarea
                    className="w-full bg-accent/50 border-none rounded-2xl py-4 px-6 font-bold outline-none focus:ring-4 ring-primary/20 h-24"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>

                {/* Primary Image */}
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Main Product Image</label>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                    <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-accent/50 flex items-center justify-center overflow-hidden border-2 border-dashed border-gray-200 shrink-0 mx-auto sm:mx-0">
                      {formData.image_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={formData.image_url} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <FontAwesomeIcon icon={faImages} className="text-gray-300 text-3xl" />
                      )}
                      {uploadingImage && (
                        <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                          <div className="w-6 h-6 border-2 border-primary border-t-transparent animate-spin rounded-full"></div>
                        </div>
                      )}
                    </div>
                    <label className="flex-1">
                      <div className="bg-accent hover:bg-accent/70 transition-colors py-6 px-6 rounded-2xl text-center cursor-pointer font-bold text-sm flex flex-col items-center gap-2">
                        <FontAwesomeIcon icon={faPlus} />
                        {uploadingImage ? "Uploading..." : "Upload Main Image"}
                      </div>
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                    </label>
                  </div>
                </div>

                {/* Extra Gallery Images */}
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">
                    Extra Gallery Photos (Optional)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {formData.gallery_urls.map((url, idx) => (
                      <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 group">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              gallery_urls: prev.gallery_urls.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center shadow"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <label className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 hover:border-secondary flex flex-col items-center justify-center cursor-pointer text-xs font-bold text-gray-500">
                      <FontAwesomeIcon icon={faPlus} />
                      <span className="text-[10px] mt-1">{uploadingGallery ? "..." : "Add"}</span>
                      <input type="file" multiple className="hidden" accept="image/*" onChange={handleGalleryUpload} disabled={uploadingGallery} />
                    </label>
                  </div>
                </div>

                {/* Product Video Support */}
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">
                    Product Video (MP4 / WebM — Optional)
                  </label>
                  <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 space-y-3">
                    {formData.video_url ? (
                      <div className="space-y-2">
                        <video src={formData.video_url} controls playsInline className="w-full max-h-48 rounded-xl bg-black" />
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-secondary truncate max-w-[75%]">{formData.video_url}</span>
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, video_url: "" })}
                            className="text-red-600 font-black hover:underline"
                          >
                            Remove Video
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                        <label className="flex-1 bg-white hover:bg-gray-50 border border-emerald-200 rounded-xl py-3 px-4 text-center cursor-pointer text-xs font-black text-secondary flex items-center justify-center gap-2">
                          <FontAwesomeIcon icon={faVideo} />
                          {uploadingVideo ? "Uploading Video..." : "Upload Video (.mp4 / .webm)"}
                          <input
                            type="file"
                            className="hidden"
                            accept="video/mp4,video/webm,video/quicktime"
                            onChange={handleVideoUpload}
                            disabled={uploadingVideo}
                          />
                        </label>
                        <input
                          type="url"
                          placeholder="Or paste video URL..."
                          className="flex-1 bg-white border border-gray-200 rounded-xl py-3 px-4 text-xs font-bold outline-none"
                          value={formData.video_url}
                          onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 bg-gray-100 font-bold py-4 rounded-2xl hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading || anyUploading}
                    className="flex-1 bg-primary text-black font-black py-4 rounded-2xl shadow-lg hover:opacity-90 transition-all disabled:opacity-50"
                  >
                    {isLoading ? "Saving..." : "Save Product"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
