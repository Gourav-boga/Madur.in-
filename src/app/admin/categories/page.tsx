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
  faLeaf,
  faDrumstickBite,
} from "@fortawesome/free-solid-svg-icons";

interface Category {
  id: string;
  name: string;
  image_url: string;
  vertical?: "farm" | "meat";
  display_order?: number;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [verticalFilter, setVerticalFilter] = useState<"all" | "farm" | "meat">("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    image_url: string;
    vertical: "farm" | "meat";
    display_order: number;
  }>({
    name: "",
    image_url: "",
    vertical: "farm",
    display_order: 0,
  });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  async function fetchCategories() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/categoryList", { cache: "no-store" });
      const data = await res.json();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching categories:", err);
    } finally {
      setIsLoading(false);
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!e.target.files || e.target.files.length === 0) return;

      const file = e.target.files[0];
      const localPreview = URL.createObjectURL(file);
      setFormData((prev) => ({ ...prev, image_url: localPreview }));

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
      console.error("Error uploading image:", error);
      alert("Error uploading image!");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const payload = {
        ...formData,
        id: editingCategory?.id,
      };

      const response = await fetch("/api/categoryList", {
        method: editingCategory ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to save category");
      }

      setIsModalOpen(false);
      setEditingCategory(null);
      setFormData({ name: "", image_url: "", vertical: "farm", display_order: 0 });
      fetchCategories();
    } catch (error: any) {
      console.error("Error saving category:", error);
      alert(`Error saving category: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure? This will affect products in this category.")) {
      try {
        const response = await fetch(`/api/categoryList?id=${id}`, {
          method: "DELETE",
        });
        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          if (err.error && err.error.includes("foreign key")) {
            alert("Cannot delete this category because it still has products. Please reassign or delete the products first.");
          } else {
            alert(err.error || "Error deleting category!");
          }
          return;
        }
        fetchCategories();
      } catch {
        alert("Error deleting category! Make sure no products are assigned to it.");
      }
    }
  };

  const openModal = (category: Category | null = null) => {
    if (category) {
      setEditingCategory(category);
      setFormData({
        name: category.name,
        image_url: category.image_url || "",
        vertical: category.vertical === "meat" ? "meat" : "farm",
        display_order: Number(category.display_order || 0),
      });
    } else {
      setEditingCategory(null);
      setFormData({
        name: "",
        image_url: "",
        vertical: verticalFilter === "meat" ? "meat" : "farm",
        display_order: 0,
      });
    }
    setIsModalOpen(true);
  };

  const filteredCategories = useMemo(() => {
    return (Array.isArray(categories) ? categories : []).filter((c) => {
      const catVertical = c.vertical === "meat" ? "meat" : "farm";
      const matchesVertical = verticalFilter === "all" || catVertical === verticalFilter;
      const matchesSearch = (c.name || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchesVertical && matchesSearch;
    });
  }, [categories, verticalFilter, searchTerm]);

  return (
    <div className="p-3.5 sm:p-6 md:p-8">
      <div className="container mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link href="/admin" className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors shadow-sm shrink-0 lg:hidden">
              <FontAwesomeIcon icon={faArrowLeft} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black">Manage Categories</h1>
              <p className="text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mt-0.5">
                50/50 Vertical Assignment: Fresh Farm vs Fresh Meat
              </p>
            </div>
          </div>
          <button
            onClick={() => openModal()}
            className="bg-primary text-black font-black px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl shadow-lg hover:opacity-90 transition-all flex items-center gap-2 active:scale-95 text-xs sm:text-sm"
          >
            <FontAwesomeIcon icon={faPlus} />
            Add Category
          </button>
        </div>

        <div className="bg-white rounded-3xl md:rounded-[2.5rem] shadow-xl border border-gray-100 overflow-hidden">
          <div className="p-4 sm:p-6 md:p-8 border-b flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
            <div className="relative w-full md:w-80">
              <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search categories..."
                className="w-full bg-accent/50 border-none rounded-2xl py-3.5 pl-12 pr-4 text-sm outline-none focus:ring-2 ring-primary"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { key: "all", label: `All (${categories.length})` },
                { key: "farm", label: `Fresh Farm (${categories.filter((c) => (c.vertical || "farm") === "farm").length})` },
                { key: "meat", label: `Fresh Meat (${categories.filter((c) => c.vertical === "meat").length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setVerticalFilter(tab.key as "all" | "farm" | "meat")}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                    verticalFilter === tab.key
                      ? "bg-secondary text-white shadow"
                      : "bg-accent/50 text-gray-600 hover:bg-accent"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Category Cards */}
          <div className="md:hidden divide-y divide-gray-100">
            {isLoading ? (
              <div className="py-16 text-center text-gray-400 font-bold text-sm">Loading categories...</div>
            ) : filteredCategories.length === 0 ? (
              <div className="py-16 text-center text-gray-400 font-bold text-sm">No categories match your filter.</div>
            ) : (
              filteredCategories.map((category) => {
                const isMeat = category.vertical === "meat";
                return (
                  <div key={category.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden shadow-inner bg-accent/20 shrink-0">
                        {category.image_url ? (
                          <Image src={category.image_url} alt={category.name} fill className="object-cover" unoptimized />
                        ) : (
                          <FontAwesomeIcon icon={faImages} className="absolute inset-0 m-auto text-gray-300 text-xl" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-sm text-gray-900 truncate">{category.name}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                              isMeat ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-secondary"
                            }`}
                          >
                            <FontAwesomeIcon icon={isMeat ? faDrumstickBite : faLeaf} className="text-[9px]" />
                            {isMeat ? "Fresh Meat" : "Fresh Farm"}
                          </span>
                          <span className="text-[10px] font-bold text-gray-400">
                            Order #{category.display_order ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openModal(category)}
                        className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center"
                        aria-label={`Edit ${category.name}`}
                      >
                        <FontAwesomeIcon icon={faEdit} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(category.id)}
                        className="w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center"
                        aria-label={`Delete ${category.name}`}
                      >
                        <FontAwesomeIcon icon={faTrash} />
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
                <tr className="bg-accent/50 text-gray-500 text-xs font-black uppercase tracking-widest text-center">
                  <th className="px-6 py-5">Image</th>
                  <th className="px-6 py-5">Name</th>
                  <th className="px-6 py-5">Vertical</th>
                  <th className="px-6 py-5">Order</th>
                  <th className="px-6 py-5">Actions</th>
                </tr>
              </thead>
              <tbody className="text-center font-bold">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-20 text-gray-400">Loading categories...</td>
                  </tr>
                ) : filteredCategories.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-20 text-gray-400">No categories match your filter.</td>
                  </tr>
                ) : (
                  filteredCategories.map((category) => {
                    const isMeat = category.vertical === "meat";
                    return (
                      <tr key={category.id} className="border-b last:border-none hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-5">
                          <div className="relative w-16 h-16 mx-auto rounded-2xl overflow-hidden shadow-inner bg-accent/20">
                            {category.image_url ? (
                              <Image src={category.image_url} alt={category.name} fill className="object-cover" unoptimized />
                            ) : (
                              <FontAwesomeIcon icon={faImages} className="absolute inset-0 m-auto text-gray-300 text-2xl" />
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-5 text-gray-800">{category.name}</td>
                        <td className="px-6 py-5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black ${
                              isMeat ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-secondary"
                            }`}
                          >
                            <FontAwesomeIcon icon={isMeat ? faDrumstickBite : faLeaf} className="text-[10px]" />
                            {isMeat ? "Fresh Meat" : "Fresh Farm"}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-gray-500 text-xs">{category.display_order ?? 0}</td>
                        <td className="px-6 py-5">
                          <div className="flex justify-center gap-3">
                            <button
                              onClick={() => openModal(category)}
                              className="w-10 h-10 rounded-xl hover:bg-blue-50 hover:text-blue-500 transition-all flex items-center justify-center border border-transparent hover:border-blue-100"
                            >
                              <FontAwesomeIcon icon={faEdit} />
                            </button>
                            <button
                              onClick={() => handleDelete(category.id)}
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

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-3xl md:rounded-[3rem] p-5 sm:p-8 md:p-10 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-black mb-6">{editingCategory ? "Edit Category" : "New Category"}</h2>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">
                  Vertical (50/50 Storefront Section)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, vertical: "farm" })}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 ${
                      formData.vertical === "farm"
                        ? "border-secondary bg-emerald-50 text-secondary"
                        : "border-gray-100 bg-accent/30 text-gray-500"
                    }`}
                  >
                    <FontAwesomeIcon icon={faLeaf} />
                    <span className="text-xs font-black">Fresh Farm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, vertical: "meat" })}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 ${
                      formData.vertical === "meat"
                        ? "border-rose-700 bg-rose-50 text-rose-800"
                        : "border-gray-100 bg-accent/30 text-gray-500"
                    }`}
                  >
                    <FontAwesomeIcon icon={faDrumstickBite} />
                    <span className="text-xs font-black">Fresh Meat</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Category Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Chicken, Goat, Milk & Dairy"
                    className="w-full bg-accent/50 border-none rounded-2xl py-4 px-5 font-bold outline-none focus:ring-4 ring-primary/20 transition-all"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Order</label>
                  <input
                    type="number"
                    className="w-full bg-accent/50 border-none rounded-2xl py-4 px-5 font-bold outline-none focus:ring-4 ring-primary/20 transition-all"
                    value={formData.display_order}
                    onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value, 10) || 0 })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Category Image</label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                  <div className="relative w-24 h-24 rounded-2xl bg-accent/50 flex items-center justify-center overflow-hidden border-2 border-dashed border-gray-200 shrink-0 mx-auto sm:mx-0">
                    {formData.image_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={formData.image_url} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <FontAwesomeIcon icon={faImages} className="text-gray-300 text-2xl" />
                    )}
                    {uploading && (
                      <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                        <div className="w-5 h-5 border-2 border-primary border-t-transparent animate-spin rounded-full"></div>
                      </div>
                    )}
                  </div>
                  <label className="flex-1">
                    <div className="bg-accent hover:bg-accent/70 transition-colors py-4 px-6 rounded-2xl text-center cursor-pointer font-bold text-sm">
                      {uploading ? "Uploading..." : "Click to Upload"}
                    </div>
                    <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                  </label>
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
                  disabled={isLoading || uploading}
                  className="flex-1 bg-primary text-black font-black py-4 rounded-2xl shadow-lg hover:opacity-90 transition-all disabled:opacity-50"
                >
                  {isLoading ? "Saving..." : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
