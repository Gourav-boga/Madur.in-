"use client";

import React, { useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import QuantityModal from "./QuantityModal";
import ProductDetailModal from "./ProductDetailModal";
import { useCart } from "@/context/CartContext";
import { faEye, faPlay, faCheckCircle } from "@fortawesome/free-solid-svg-icons";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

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

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const router = useRouter();

  const displayImage = normalizeImageUrl(product.image_url || product.image);
  const [imgSrc, setImgSrc] = useState(displayImage);
  const displayCategory = product.category_name || product.categories?.name || product.category || "General";
  const isOutOfStock = product.is_out_of_stock;
  const isMeat = product.vertical === "meat" || product.section_tag === "meat_new";

  React.useEffect(() => {
    setImgSrc(displayImage);
  }, [displayImage]);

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

  const handleAddToCart = (quantity: number, selectedUnit: string, price: number) => {
    if (isOutOfStock) return;
    addToCart({
      ...product,
      quantity,
      selectedUnit,
      price,
      image: displayImage,
      category: displayCategory,
      vertical: isMeat ? "meat" : "farm",
    });
  };

  const gallery = Array.isArray(product.gallery_urls)
    ? product.gallery_urls.map((u) => normalizeImageUrl(u))
    : [];

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className={`group bg-white rounded-xl md:rounded-3xl p-1.5 md:p-3.5 border border-gray-100 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] hover:shadow-[0_20px_50px_-15px_rgba(0,0,0,0.1)] transition-all flex flex-col h-full relative ${isOutOfStock ? "opacity-75 grayscale-[0.5]" : ""}`}
      >
        {/* Product Image */}
        <div
          onClick={() => !isOutOfStock && setIsDetailOpen(true)}
          className="relative aspect-square w-full rounded-lg md:rounded-2xl overflow-hidden bg-accent/50 mb-1.5 md:mb-3.5 border border-gray-50 cursor-pointer"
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

          {product.original_price && product.original_price > product.price && !isOutOfStock && (
            <div className="absolute top-2 left-2 z-10">
              <span className="bg-red-500 text-white font-black px-2 py-1 rounded-lg text-[7px] md:text-[9px] uppercase tracking-tighter shadow-lg">
                {Math.round(((product.original_price - product.price) / product.original_price) * 100)}% OFF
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
              <span className="bg-red-600 text-white font-black px-2 py-1 rounded-md text-[8px] md:text-xs uppercase tracking-widest shadow-xl">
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
        </div>

        {/* Content */}
        <div className="flex-1 px-0.5">
          {product.badge_text && (
            <div className="mb-1">
              <span
                className={`inline-flex items-center gap-1 text-[8px] md:text-[10px] font-black px-2 py-0.5 rounded-full border ${
                  isMeat
                    ? "bg-rose-50 text-rose-800 border-rose-200"
                    : "bg-emerald-50 text-secondary border-emerald-200"
                }`}
              >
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

          <h3 className="text-[10px] md:text-sm font-black leading-tight mb-0.5 md:mb-1.5 transition-colors line-clamp-2 text-[#222222] group-hover:text-secondary">
            {product.name}
          </h3>

          <button
            onClick={() => setIsDetailOpen(true)}
            className="text-[8px] md:text-[10px] font-bold text-secondary hover:underline uppercase tracking-widest mt-1"
          >
            View Details
          </button>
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
        <>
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
          <ProductDetailModal
            isOpen={isDetailOpen}
            onClose={() => setIsDetailOpen(false)}
            onAddToCart={handleAddToCart}
            product={{
              ...product,
              image: displayImage,
              gallery_urls: gallery,
              video_url: product.video_url || undefined,
              unit_prices: product.unit_prices,
              category: displayCategory,
            }}
          />
        </>
      )}
    </>
  );
}
