"use client";

import React, { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import QuantityModal from "./QuantityModal";
import { useCart } from "@/context/CartContext";
import {
  faEye,
  faPlay,
  faCheckCircle,
  faChevronLeft,
  faChevronRight,
  faMinus,
  faPlus,
  faCheck,
} from "@fortawesome/free-solid-svg-icons";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { computeUnitPrice, parseAvailableUnits, parseUnitPrices } from "@/lib/productUnits";

export interface Product {
  id: string;
  name: string;
  category: string;
  category_name?: string;
  vertical?: "farm" | "meat";
  section_tag?: "farm_new" | "meat_new" | "running";
  badge_text?: string | null;
  unit: string;
  price: number;
  original_price?: number;
  image: string;
  image_url?: string;
  unit_prices?: Record<string, number> | string | null;
  gallery_urls?: string[];
  video_url?: string | null;
  description: string;
  is_out_of_stock?: boolean;
  categories?: { name: string };
}

function normalizeImageUrl(url?: string | null): string {
  if (!url) return "/placeholder.png";
  if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("/")) return url;
  return `/${url}`;
}

export default function ProductCard({
  product,
  variant = "grid",
}: {
  product: Product;
  variant?: "grid" | "mobile-rail";
}) {
  const { addToCart } = useCart();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const router = useRouter();

  const displayImage = normalizeImageUrl(product.image_url || product.image);
  const [imgSrc, setImgSrc] = useState(displayImage);
  const displayCategory = product.category_name || product.categories?.name || product.category || "General";
  const isOutOfStock = product.is_out_of_stock;
  const isMeat = product.vertical === "meat" || product.section_tag === "meat_new";

  useEffect(() => {
    setImgSrc(displayImage);
  }, [displayImage]);

  const units = useMemo(() => parseAvailableUnits(product.unit), [product.unit]);
  const unitPrices = useMemo(() => parseUnitPrices(product.unit_prices), [product.unit_prices]);

  const [selectedUnit, setSelectedUnit] = useState<string>(units[0] || "1 unit");
  const [qty, setQty] = useState<number>(1);
  const [activeImgIdx, setActiveImgIdx] = useState<number>(0);
  const [justAdded, setJustAdded] = useState<boolean>(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(false);

  useEffect(() => {
    setSelectedUnit(units[0] || "1 unit");
  }, [product.id, units]);

  useEffect(() => {
    setActiveImgIdx(0);
  }, [product.id, displayImage]);

  const gallery = useMemo(
    () =>
      Array.isArray(product.gallery_urls)
        ? product.gallery_urls.map((u) => normalizeImageUrl(u)).filter(Boolean)
        : [],
    [product.gallery_urls]
  );

  const allImages = useMemo(() => {
    const out: string[] = [];
    for (const url of [displayImage, ...gallery]) {
      if (url && !out.includes(url)) out.push(url);
    }
    return out.length > 0 ? out : ["/placeholder.png"];
  }, [displayImage, gallery]);

  const activeUnit = units.includes(selectedUnit) ? selectedUnit : units[0] || "1 unit";
  const currentUnitPrice = computeUnitPrice(product.price, units, activeUnit, unitPrices);
  const totalPrice = Math.floor(currentUnitPrice * qty);
  const descriptionSnippet = (product.description || "").replace(/\*\*/g, "").trim();

  const handleOpenModal = async () => {
    if (isOutOfStock) return;

    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await res.json();
      if (!session) {
        const currentPath = window.location.pathname + window.location.search;
        router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
        return;
      }
    } catch {
      router.push("/login");
      return;
    }

    setIsModalOpen(true);
  };

  const handleAddToCart = (quantity: number, chosenUnit: string, price: number) => {
    if (isOutOfStock) return;
    addToCart({
      ...product,
      quantity,
      selectedUnit: chosenUnit,
      price,
      image: displayImage,
      category: displayCategory,
      vertical: isMeat ? "meat" : "farm",
    });
  };

  const handleInlineAdd = async () => {
    if (isOutOfStock || isCheckingAuth) return;
    setIsCheckingAuth(true);
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await res.json();
      if (!session) {
        const currentPath = window.location.pathname + window.location.search;
        router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
        return;
      }
      handleAddToCart(qty, activeUnit, currentUnitPrice);
      setJustAdded(true);
      setQty(1);
      window.setTimeout(() => setJustAdded(false), 1400);
    } catch {
      router.push("/login");
    } finally {
      setIsCheckingAuth(false);
    }
  };

  const detailHref = `/products/${encodeURIComponent(String(product.id))}`;
  const discountPercent =
    product.original_price && product.original_price > product.price
      ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
      : 0;

  if (variant === "mobile-rail") {
    const safeImgIdx = activeImgIdx < allImages.length ? activeImgIdx : 0;
    const currentImg = safeImgIdx === 0 ? imgSrc : allImages[safeImgIdx];

    return (
      <div
        className={`bg-white rounded-2xl border border-[#E5DAC3]/80 shadow-sm overflow-hidden flex flex-col ${
          isOutOfStock ? "opacity-75 grayscale-[0.4]" : ""
        }`}
      >
        {/* Image with optional gallery carousel */}
        <div className="relative aspect-[4/3] w-full bg-[#FAF6EE] overflow-hidden">
          <Link href={detailHref} className="block relative w-full h-full">
            <Image
              src={currentImg || "/placeholder.png"}
              alt={product.name || "Product"}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 72vw, 33vw"
              onError={() => setImgSrc("/placeholder.png")}
              unoptimized
            />
          </Link>

          {allImages.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveImgIdx((prev) => (prev - 1 + allImages.length) % allImages.length);
                }}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center backdrop-blur-sm z-10"
              >
                <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveImgIdx((prev) => (prev + 1) % allImages.length);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center backdrop-blur-sm z-10"
              >
                <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
              </button>
              <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
                {safeImgIdx + 1}/{allImages.length}
              </span>
            </>
          )}

          {discountPercent > 0 && !isOutOfStock && (
            <div className="absolute top-2.5 left-2.5 z-10">
              <span className="bg-[#174D32] text-[#F7D774] font-black px-2 py-0.5 rounded-lg text-[10px] uppercase tracking-tight shadow">
                {discountPercent}% OFF
              </span>
            </div>
          )}

          {product.video_url && !isOutOfStock && (
            <div className="absolute top-2.5 right-2.5 z-10">
              <span className="bg-black/70 backdrop-blur-sm text-white font-black px-2 py-0.5 rounded-lg text-[10px] uppercase tracking-wider shadow flex items-center gap-1">
                <FontAwesomeIcon icon={faPlay} className="text-[8px]" />
                Video
              </span>
            </div>
          )}

          {isOutOfStock && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-10">
              <span className="bg-[#1B2B22]/90 text-white font-black px-3 py-1 rounded-lg text-xs uppercase tracking-widest shadow-xl">
                Out of Stock
              </span>
            </div>
          )}
        </div>

        {/* Details & Inline Weight/Qty Selection */}
        <div className="p-3 space-y-2.5 flex-1 flex flex-col">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {product.badge_text ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border bg-[#EEF6EE] text-[#174D32] border-[#CFE3D4]">
                <FontAwesomeIcon icon={faCheckCircle} className="text-[9px]" />
                {product.badge_text}
              </span>
            ) : (
              <span />
            )}
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500 truncate max-w-[48%]">
              {displayCategory}
            </span>
          </div>

          <div>
            <Link href={detailHref} className="block">
              <h3 className="text-[15px] font-black text-[#1B2B22] leading-snug line-clamp-2 hover:text-[#174D32] transition-colors">
                {product.name}
              </h3>
            </Link>
            {descriptionSnippet && (
              <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed mt-1">
                {descriptionSnippet}
              </p>
            )}
            <Link
              href={detailHref}
              className="inline-block text-xs font-extrabold text-[#174D32] hover:underline mt-1"
            >
              Read more
            </Link>
          </div>

          {/* Price */}
          <div className="pt-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Selected ({activeUnit})
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-lg font-black leading-tight ${
                  isOutOfStock ? "text-gray-400" : "text-[#174D32]"
                }`}
              >
                ₹{Math.floor(currentUnitPrice)}
              </span>
              {activeUnit === units[0] &&
                product.original_price &&
                product.original_price > currentUnitPrice && (
                  <span className="text-xs text-gray-400 line-through font-bold">
                    ₹{Math.floor(product.original_price)}
                  </span>
                )}
            </div>
          </div>

          {/* Strictly Admin-configured Weight / Pack Pills */}
          <div className="space-y-1">
            <div className="flex flex-wrap gap-1.5">
              {units.map((u) => {
                const isSelected = activeUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setSelectedUnit(u)}
                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                      isSelected
                        ? "bg-[#E6F2EA] border-[#174D32] text-[#174D32] shadow-xs"
                        : "bg-[#F5EFE2] border-[#E5DAC3] text-[#1B2B22]"
                    }`}
                  >
                    {u}
                  </button>
                );
              })}
            </div>
            {units.length > 1 && (
              <p className="text-[11px] font-semibold text-gray-500">
                {activeUnit} · ₹{Math.floor(currentUnitPrice)}
              </p>
            )}
          </div>

          {/* Qty Stepper */}
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-xs font-bold text-gray-600">Qty</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((prev) => (prev > 1 ? prev - 1 : 1))}
                disabled={isOutOfStock}
                className="w-8 h-8 rounded-full border border-[#D8CCB4] bg-[#FAF6EE] text-[#1B2B22] flex items-center justify-center active:scale-95 disabled:opacity-40"
              >
                <FontAwesomeIcon icon={faMinus} className="text-[10px]" />
              </button>
              <span className="text-sm font-black w-5 text-center text-[#1B2B22]">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((prev) => prev + 1)}
                disabled={isOutOfStock}
                className="w-8 h-8 rounded-full border border-[#D8CCB4] bg-[#FAF6EE] text-[#1B2B22] flex items-center justify-center active:scale-95 disabled:opacity-40"
              >
                <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
              </button>
            </div>
          </div>

          {/* Direct Add to Cart Bar */}
          <button
            type="button"
            onClick={handleInlineAdd}
            disabled={isOutOfStock || isCheckingAuth}
            className={`w-full rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs font-black transition-all mt-auto ${
              isOutOfStock
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : justAdded
                  ? "bg-[#1E6B45] text-white shadow-sm"
                  : "bg-[#174D32] hover:opacity-95 text-white shadow-sm active:scale-[0.98]"
            }`}
          >
            {isOutOfStock ? (
              <span className="w-full text-center uppercase tracking-wider">Out of Stock</span>
            ) : (
              <>
                <span className="flex items-center gap-1.5">
                  {justAdded && <FontAwesomeIcon icon={faCheck} className="text-[11px]" />}
                  {justAdded ? "Added to Cart" : isCheckingAuth ? "Adding..." : "Add to Cart"}
                </span>
                <span>₹{totalPrice}</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className={`group bg-white rounded-xl md:rounded-3xl p-1.5 md:p-3.5 border border-gray-100 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] hover:shadow-[0_20px_50px_-15px_rgba(0,0,0,0.1)] transition-all flex flex-col h-full relative ${isOutOfStock ? "opacity-75 grayscale-[0.5]" : ""}`}
      >
        {/* Product Image -> Full Product Detail Page */}
        <Link
          href={detailHref}
          className="block relative aspect-square w-full rounded-lg md:rounded-2xl overflow-hidden bg-accent/50 mb-1.5 md:mb-3.5 border border-gray-50 cursor-pointer"
        >
          {imgSrc ? (
            <Image
              src={imgSrc}
              alt={product.name || "Product"}
              fill
              className={`object-cover transition-transform duration-700 ${!isOutOfStock ? "group-hover:scale-110" : ""}`}
              sizes="(max-width: 768px) 50vw, 25vw"
              onError={() => setImgSrc("/placeholder.png")}
              unoptimized
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-100 italic text-gray-400 text-[8px]">
              No Image
            </div>
          )}

          {discountPercent > 0 && !isOutOfStock && (
            <div className="absolute top-2 left-2 z-10">
              <span className="bg-[#174D32] text-[#F7D774] font-black px-2 py-1 rounded-lg text-[7px] md:text-[9px] uppercase tracking-tighter shadow-lg">
                {discountPercent}% OFF
              </span>
            </div>
          )}

          {product.video_url && !isOutOfStock && (
            <div className="absolute top-2 right-2 z-10">
              <span className="bg-black/75 backdrop-blur-sm text-white font-black px-2 py-1 rounded-lg text-[7px] md:text-[9px] uppercase tracking-wider shadow-lg flex items-center gap-1">
                <FontAwesomeIcon icon={faPlay} className="text-[7px]" />
                Video
              </span>
            </div>
          )}

          {isOutOfStock && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-10">
              <span className="bg-[#1B2B22]/90 text-white font-black px-2 py-1 rounded-md text-[8px] md:text-xs uppercase tracking-widest shadow-xl">
                Out of Stock
              </span>
            </div>
          )}

          {!isOutOfStock && (
            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10">
              <div className="w-10 h-10 md:w-14 md:h-14 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-secondary scale-50 group-hover:scale-100 transition-transform duration-300 shadow-xl">
                <FontAwesomeIcon icon={faEye} className="text-sm md:text-xl" />
              </div>
            </div>
          )}
        </Link>

        {/* Content */}
        <div className="flex-1 px-0.5">
          {product.badge_text && (
            <div className="mb-1">
              <span className="inline-flex items-center gap-1 text-[8px] md:text-[10px] font-black px-2 py-0.5 rounded-full border bg-[#EEF6EE] text-[#174D32] border-[#CFE3D4]">
                <FontAwesomeIcon icon={faCheckCircle} className="text-[8px]" />
                {product.badge_text}
              </span>
            </div>
          )}

          <div className="flex justify-between items-start mb-1 md:mb-2 gap-1">
            <span className="bg-secondary/10 text-secondary text-[7px] md:text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-full truncate">
              {displayCategory}
            </span>
            <span className="text-gray-400 font-bold text-[8px] md:text-[10px] shrink-0">
              {(product.unit || "")
                .split(",")
                .map((u) => u.trim())
                .filter((u) => u && !u.toLowerCase().includes("1000grms"))
                .join(", ")}
            </span>
          </div>

          <Link href={detailHref} className="block">
            <h3 className="text-[10px] md:text-sm font-black leading-tight mb-0.5 md:mb-1.5 transition-colors line-clamp-2 text-[#222222] group-hover:text-secondary">
              {product.name}
            </h3>
          </Link>

          <Link
            href={detailHref}
            className="inline-block text-[8px] md:text-[10px] font-bold text-secondary hover:underline uppercase tracking-widest mt-1"
          >
            View Details
          </Link>
        </div>

        {/* Footer */}
        <div className="pt-1.5 md:pt-3 px-0.5 border-t border-gray-50 flex items-center justify-between mt-auto">
          <div className="flex flex-col">
            <span className="hidden md:block text-[8px] font-bold text-gray-400 uppercase tracking-widest leading-none mb-1">
              {product.original_price ? "Special Price" : "Price"}
            </span>
            <div className="flex items-center gap-1.5">
              <span className={`text-[12px] md:text-lg font-black leading-none ${isOutOfStock ? "text-gray-400" : "text-[#222222]"}`}>
                ₹{Math.floor(product.price)}
              </span>
              {product.original_price && product.original_price > product.price && (
                <span className="text-[8px] md:text-xs text-gray-400 line-through font-bold">
                  ₹{Math.floor(product.original_price)}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={handleOpenModal}
            disabled={isOutOfStock}
            className={`font-black px-2 py-1.5 md:px-3 md:py-1.5 rounded-lg md:rounded-xl flex items-center gap-1 transition-all text-[8px] md:text-[9px] uppercase tracking-widest ${
              isOutOfStock
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : "bg-secondary hover:opacity-90 text-white active:scale-95"
            }`}
          >
            {isOutOfStock ? (
              "SOLD"
            ) : (
              <>
                Add <span className="text-[10px] md:text-xs">＋</span>
              </>
            )}
          </button>
        </div>
      </motion.div>

      {!isOutOfStock && (
        <QuantityModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onConfirm={handleAddToCart}
          product={{
            ...product,
            image: displayImage,
            category: displayCategory,
          }}
        />
      )}
    </>
  );
}
