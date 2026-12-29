"use client";

import React, { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTimes, faShoppingCart, faInfoCircle, faPlay } from "@fortawesome/free-solid-svg-icons";
import { computeUnitPrice, parseAvailableUnits, parseUnitPrices } from "@/lib/productUnits";

interface ProductDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: {
    id: string;
    name: string;
    description: string;
    price: number;
    original_price?: number;
    unit: string;
    unit_prices?: Record<string, number> | string | null;
    image: string;
    gallery_urls?: string[];
    video_url?: string;
    category: string;
    badge_text?: string | null;
  };
  onAddToCart: (quantity: number, unit: string, price: number) => void;
}

type MediaItem = { type: "image" | "video"; src: string };

export default function ProductDetailModal({ isOpen, onClose, product, onAddToCart }: ProductDetailModalProps) {
  const mediaItems = useMemo<MediaItem[]>(() => {
    if (!product) return [];
    const list: MediaItem[] = [];
    if (product.image) list.push({ type: "image", src: product.image });
    if (Array.isArray(product.gallery_urls)) {
      product.gallery_urls.forEach((url) => {
        if (url && url !== product.image) {
          list.push({ type: "image", src: url });
        }
      });
    }
    if (product.video_url) {
      list.push({ type: "video", src: product.video_url });
    }
    return list;
  }, [product]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});
  const [videoFailed, setVideoFailed] = useState(false);

  const units = useMemo(() => parseAvailableUnits(product?.unit), [product?.unit]);
  const unitPrices = useMemo(() => parseUnitPrices(product?.unit_prices), [product?.unit_prices]);
  const [selectedUnit, setSelectedUnit] = useState<string>(units[0] || "1 unit");

  useEffect(() => {
    setSelectedIndex(0);
    setBrokenImages({});
    setVideoFailed(false);
    setSelectedUnit(units[0] || "1 unit");
  }, [product?.id, isOpen, units]);

  if (!product) return null;

  const activeUnit = units.includes(selectedUnit) ? selectedUnit : units[0] || "1 unit";
  const displayPrice = computeUnitPrice(product.price, units, activeUnit, unitPrices);

  const activeMedia = mediaItems[selectedIndex] || { type: "image", src: product.image };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-[110]"
          />
          <div className="fixed inset-0 flex items-center justify-center z-[111] p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 30 }}
              className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl pointer-events-auto overflow-hidden flex flex-col md:flex-row max-h-[90vh]"
            >
              {/* Media Section (Main Photo + Gallery + Video) */}
              <div className="w-full md:w-1/2 bg-accent/30 flex flex-col">
                <div className="relative w-full h-64 sm:h-80 md:flex-1">
                  {activeMedia.type === "video" ? (
                    videoFailed ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 text-white p-6 text-center gap-2">
                        <FontAwesomeIcon icon={faPlay} className="text-2xl opacity-50" />
                        <p className="text-xs font-bold opacity-80">Video unavailable right now.</p>
                      </div>
                    ) : (
                      <video
                        key={activeMedia.src}
                        src={activeMedia.src}
                        controls
                        playsInline
                        preload="metadata"
                        onError={() => setVideoFailed(true)}
                        className="w-full h-full object-contain bg-black p-2"
                      />
                    )
                  ) : (
                    <Image
                      src={brokenImages[selectedIndex] ? "/placeholder.png" : (activeMedia.src || "/placeholder.png")}
                      alt={product.name}
                      fill
                      onError={() => setBrokenImages((prev) => ({ ...prev, [selectedIndex]: true }))}
                      className="object-contain p-4"
                      unoptimized
                    />
                  )}
                  <button
                    onClick={onClose}
                    className="absolute top-6 left-6 w-10 h-10 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center text-gray-500 hover:bg-white hover:text-red-500 transition-all z-10 md:hidden"
                  >
                    <FontAwesomeIcon icon={faTimes} />
                  </button>
                </div>

                {mediaItems.length > 1 && (
                  <div className="flex items-center gap-2 p-3 bg-white/80 border-t border-gray-100 overflow-x-auto">
                    {mediaItems.map((item, idx) => (
                      <button
                        key={`${item.type}-${idx}`}
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                          selectedIndex === idx
                            ? "border-secondary ring-2 ring-secondary/20"
                            : "border-gray-200 opacity-75 hover:opacity-100"
                        }`}
                      >
                        {item.type === "video" ? (
                          <div className="w-full h-full bg-gray-900 text-white flex flex-col items-center justify-center gap-0.5">
                            <FontAwesomeIcon icon={faPlay} className="text-xs" />
                            <span className="text-[9px] font-black uppercase">Video</span>
                          </div>
                        ) : (
                          <Image
                            src={brokenImages[idx] ? "/placeholder.png" : item.src}
                            alt={`${product.name} ${idx + 1}`}
                            fill
                            onError={() => setBrokenImages((prev) => ({ ...prev, [idx]: true }))}
                            className="object-cover"
                            unoptimized
                          />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Content Section */}
              <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col relative overflow-y-auto">
                <button
                  onClick={onClose}
                  className="absolute top-8 right-8 w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all z-10 hidden md:flex"
                >
                  <FontAwesomeIcon icon={faTimes} />
                </button>

                <div className="mb-6">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="bg-secondary/10 text-secondary text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full inline-block">
                      {product.category}
                    </span>
                    {product.badge_text && (
                      <span className="bg-emerald-50 text-secondary border border-emerald-200 text-[10px] font-black px-3 py-1 rounded-full inline-block">
                        ✓ {product.badge_text}
                      </span>
                    )}
                  </div>
                  <h2 className="text-3xl font-black text-gray-800 leading-tight">
                    {product.name}
                  </h2>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {units.map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setSelectedUnit(u)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-all ${
                          activeUnit === u
                            ? "border-secondary bg-emerald-50 text-secondary"
                            : "border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200"
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 mb-8">
                  <span className="text-4xl font-black text-primary">₹{Math.floor(displayPrice)}</span>
                  {product.original_price && product.original_price > product.price && (
                    <div className="flex flex-col">
                      <span className="text-lg text-gray-300 line-through font-bold">₹{Math.floor(product.original_price)}</span>
                      <span className="text-red-500 text-[10px] font-black uppercase">
                        Save ₹{Math.floor(product.original_price - product.price)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <h4 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-400 mb-4">
                    <FontAwesomeIcon icon={faInfoCircle} className="text-secondary" />
                    Product Description
                  </h4>
                  <div className="bg-accent/30 rounded-3xl p-6 border border-gray-50 mb-8 min-h-[120px]">
                    <ul className="space-y-3">
                      {(product.description || "Fresh from our farm to your kitchen.\nWe ensure the highest quality and purity in every harvest.")
                        .split("\n")
                        .filter((line) => line.trim() !== "")
                        .map((line, index) => (
                          <li key={index} className="flex gap-3 text-gray-700 font-bold leading-relaxed text-sm">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary mt-1.5 shrink-0" />
                            <span>{line.replace(/^\s*[•.-]\s*/, "").trim()}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-auto pt-6 border-t border-gray-100 flex gap-4">
                  <button
                    onClick={() => {
                      onClose();
                      onAddToCart(1, activeUnit, displayPrice);
                    }}
                    className="flex-1 bg-secondary text-white font-black py-5 rounded-2xl shadow-xl hover:opacity-90 transition-all active:scale-95 flex items-center justify-center gap-3 text-xs uppercase tracking-widest"
                  >
                    <FontAwesomeIcon icon={faShoppingCart} />
                    Buy Now
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
