"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBox, faArrowRight, faLeaf, faDrumstickBite } from "@fortawesome/free-solid-svg-icons";

function CategoryCardImage({ src, alt }: { src: string; alt: string }) {
  const [imgSrc, setImgSrc] = useState(src);
  useEffect(() => setImgSrc(src), [src]);
  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      className="object-cover group-hover:scale-110 transition-transform duration-500"
      sizes="(max-width: 768px) 50vw, 25vw"
      onError={() => setImgSrc("/placeholder.png")}
      unoptimized
    />
  );
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const normalizeImageUrl = (url: string) => {
    if (!url) return "/placeholder.png";
    if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("/")) return url;
    return `/${url}`;
  };

  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await fetch("/api/categoryList", { cache: "no-store" });
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Failed to fetch categories:", err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchCategories();
  }, []);

  const farmCategories = useMemo(
    () => categories.filter((c) => (c.vertical || "farm") === "farm"),
    [categories]
  );

  const meatCategories = useMemo(
    () => categories.filter((c) => c.vertical === "meat"),
    [categories]
  );

  const renderCategoryGrid = (list: any[], vertical: "farm" | "meat") => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
      {list.map((cat) => (
        <Link
          key={cat.id}
          href={`/products?vertical=${vertical}&category=${encodeURIComponent(cat.name)}`}
          className={`group bg-white rounded-2xl border shadow-sm hover:shadow-xl transition-all flex flex-col overflow-hidden text-center active:scale-95 ${
            vertical === "meat" ? "border-rose-100 hover:border-rose-600" : "border-gray-100 hover:border-secondary"
          }`}
        >
          <div className="w-full aspect-[4/3] sm:aspect-square relative overflow-hidden bg-gray-50">
            {cat.image_url || cat.image ? (
              <CategoryCardImage
                src={normalizeImageUrl(cat.image_url || cat.image)}
                alt={cat.name}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gray-100">
                <FontAwesomeIcon icon={faBox} className="text-gray-300 text-3xl" />
              </div>
            )}
          </div>
          <div className="p-3 sm:p-4 flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-black text-gray-800 leading-tight text-left">
              {cat.name}
            </span>
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                vertical === "meat"
                  ? "bg-rose-50 group-hover:bg-rose-700 text-rose-700 group-hover:text-white"
                  : "bg-secondary/10 group-hover:bg-secondary text-secondary group-hover:text-white"
              }`}
            >
              <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
            </div>
          </div>
        </Link>
      ))}
    </div>
  );

  return (
    <div className="container pt-6 md:pt-12 pb-20 md:pb-24 min-h-screen text-black space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-gray-900 tracking-tight">
          Categories
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 font-semibold uppercase tracking-wider mt-1">
          Shop from our Fresh Farm &amp; Fresh Meat Products
        </p>
      </div>

      {/* 50/50 Split Hero Cards */}
      <div className="grid grid-cols-2 gap-3 md:gap-6">
        <Link
          href="/products?vertical=farm"
          className="group bg-[#eef6ee] border border-emerald-200 hover:border-secondary rounded-2xl md:rounded-3xl p-4 md:p-7 flex flex-col justify-between gap-4 shadow-sm hover:shadow-lg transition-all"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-black text-[#1b4d2a] leading-tight">
                Fresh Farm<br />Products
              </h2>
              <p className="text-[11px] md:text-xs font-semibold text-emerald-800 mt-1">
                {farmCategories.length} categories
              </p>
            </div>
            <FontAwesomeIcon icon={faLeaf} className="text-secondary text-xl md:text-2xl" />
          </div>
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-secondary text-white flex items-center justify-center group-hover:translate-x-1 transition-transform">
            <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
          </div>
        </Link>

        <Link
          href="/products?vertical=meat"
          className="group bg-[#fdf0f0] border border-rose-200 hover:border-rose-700 rounded-2xl md:rounded-3xl p-4 md:p-7 flex flex-col justify-between gap-4 shadow-sm hover:shadow-lg transition-all"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-black text-rose-950 leading-tight">
                Fresh Meat<br />Products
              </h2>
              <p className="text-[11px] md:text-xs font-semibold text-rose-700 mt-1">
                {meatCategories.length} categories
              </p>
            </div>
            <FontAwesomeIcon icon={faDrumstickBite} className="text-rose-700 text-xl md:text-2xl" />
          </div>
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-rose-700 text-white flex items-center justify-center group-hover:translate-x-1 transition-transform">
            <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
          </div>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-44 sm:h-56 bg-gray-100 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {/* Fresh Farm Categories (FIRST) */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg md:text-2xl font-black flex items-center gap-2.5 text-gray-900">
                <FontAwesomeIcon icon={faLeaf} className="text-secondary" />
                Fresh Farm Categories
              </h2>
              <Link href="/products?vertical=farm" className="text-xs md:text-sm font-bold text-secondary flex items-center gap-1 hover:underline">
                View All <FontAwesomeIcon icon={faArrowRight} size="xs" />
              </Link>
            </div>
            {farmCategories.length > 0 ? (
              renderCategoryGrid(farmCategories, "farm")
            ) : (
              <div className="p-8 bg-gray-50 rounded-2xl text-center text-sm text-gray-400 font-bold">
                No Fresh Farm categories yet.
              </div>
            )}
          </section>

          {/* Fresh Meat Categories (SECOND) */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg md:text-2xl font-black flex items-center gap-2.5 text-gray-900">
                <FontAwesomeIcon icon={faDrumstickBite} className="text-rose-700" />
                Fresh Meat Categories
              </h2>
              <Link href="/products?vertical=meat" className="text-xs md:text-sm font-bold text-rose-700 flex items-center gap-1 hover:underline">
                View All <FontAwesomeIcon icon={faArrowRight} size="xs" />
              </Link>
            </div>
            {meatCategories.length > 0 ? (
              renderCategoryGrid(meatCategories, "meat")
            ) : (
              <div className="p-8 bg-[#fdf0f0]/60 border border-rose-100 rounded-2xl text-center text-xs md:text-sm text-rose-800 font-bold">
                Fresh Meat categories added in Admin → Categories will appear here automatically.
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
