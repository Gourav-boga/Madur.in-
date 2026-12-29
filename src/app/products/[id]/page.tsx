"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faCheckCircle,
  faInfoCircle,
  faMinus,
  faPlay,
  faPlus,
  faShieldAlt,
  faShoppingCart,
  faBolt,
} from "@fortawesome/free-solid-svg-icons";
import { useCart } from "@/context/CartContext";
import ProductCard, { Product } from "@/components/common/ProductCard";
import { computeUnitPrice, parseAvailableUnits, parseUnitPrices } from "@/lib/productUnits";

function normalizeMediaUrl(url?: string | null): string {
  if (!url) return "/placeholder.png";
  if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("/")) return url;
  return `/${url}`;
}

function renderRichLine(raw: string): React.ReactNode {
  const cleaned = raw.replace(/^\s*(?:[•.-]|\*(?!\*))\s*/, "").trim();
  const segments = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
      return (
        <strong key={idx} className="font-black text-gray-900">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{seg}</React.Fragment>;
  });
}

type MediaItem = { type: "image" | "video"; src: string };

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { addToCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});
  const [videoFailed, setVideoFailed] = useState(false);

  const [selectedUnit, setSelectedUnit] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<"cart" | "buy" | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProduct() {
      setIsLoading(true);
      setNotFound(false);
      setSelectedIndex(0);
      setBrokenImages({});
      setVideoFailed(false);
      setQuantity(1);
      setAddedFeedback(false);

      try {
        const res = await fetch(`/api/productList?id=${encodeURIComponent(resolvedParams.id)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) {
            setProduct(null);
            setNotFound(true);
          }
          return;
        }
        const data = await res.json();
        if (!data || data.error) {
          if (active) {
            setProduct(null);
            setNotFound(true);
          }
          return;
        }
        if (active) {
          setProduct(data);
          const v = data.vertical === "meat" || data.section_tag === "meat_new" ? "meat" : "farm";
          fetch(`/api/productList?vertical=${v}&limit=6`, { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : []))
            .then((rows) => {
              if (!active || !Array.isArray(rows)) return;
              const others = rows
                .filter((p: any) => String(p.id) !== String(data.id))
                .slice(0, 4);
              setRelated(others);
            })
            .catch(() => {});
        }
      } catch {
        if (active) {
          setProduct(null);
          setNotFound(true);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadProduct();
    return () => {
      active = false;
    };
  }, [resolvedParams.id]);

  const units = useMemo(() => parseAvailableUnits(product?.unit), [product?.unit]);
  const unitPrices = useMemo(() => parseUnitPrices(product?.unit_prices), [product?.unit_prices]);

  useEffect(() => {
    setSelectedUnit(units[0] || "1 unit");
  }, [product?.id, units]);

  const mediaItems = useMemo<MediaItem[]>(() => {
    if (!product) return [];
    const list: MediaItem[] = [];
    const mainImg = normalizeMediaUrl(product.image_url || product.image);
    if (mainImg) list.push({ type: "image", src: mainImg });
    if (Array.isArray(product.gallery_urls)) {
      product.gallery_urls.forEach((raw) => {
        const u = normalizeMediaUrl(raw);
        if (u && u !== mainImg) list.push({ type: "image", src: u });
      });
    }
    if (product.video_url) {
      list.push({ type: "video", src: normalizeMediaUrl(product.video_url) });
    }
    return list;
  }, [product]);

  if (isLoading) {
    return (
      <div className="bg-[#FAF6EE] min-h-screen py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto animate-pulse space-y-6">
          <div className="h-6 w-40 bg-[#E8DFCE] rounded-full" />
          <div className="bg-white rounded-3xl border border-[#E8DFCE] overflow-hidden grid grid-cols-1 lg:grid-cols-2">
            <div className="aspect-square bg-[#F3ECE0]" />
            <div className="p-8 space-y-5">
              <div className="h-5 w-28 bg-[#E8DFCE] rounded-full" />
              <div className="h-10 w-3/4 bg-[#E8DFCE] rounded-xl" />
              <div className="h-8 w-32 bg-[#E8DFCE] rounded-xl" />
              <div className="h-24 w-full bg-[#F3ECE0] rounded-2xl" />
              <div className="h-12 w-full bg-[#E8DFCE] rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="bg-[#FAF6EE] min-h-[70vh] flex flex-col items-center justify-center px-4 text-center">
        <div className="bg-white rounded-3xl border border-[#E8DFCE] p-8 sm:p-12 max-w-md w-full shadow-sm space-y-4">
          <h1 className="text-2xl font-black text-gray-900">Product Not Found</h1>
          <p className="text-sm font-semibold text-gray-500">
            This product may have been updated or removed.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center justify-center gap-2 bg-[#174D32] text-white font-black px-6 py-3.5 rounded-2xl text-xs uppercase tracking-wider hover:opacity-90"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const isMeat = product.vertical === "meat" || product.section_tag === "meat_new";
  const backHref = isMeat ? "/products?vertical=meat" : "/products?vertical=farm";
  const backLabel = isMeat ? "Back to Fresh Meat" : "Back to Fresh Farm";
  const displayCategory =
    product.category_name || product.categories?.name || product.category || "General";
  const displayImage = normalizeMediaUrl(product.image_url || product.image);
  const isOutOfStock = Boolean(product.is_out_of_stock);

  const activeUnit = units.includes(selectedUnit) ? selectedUnit : units[0] || "1 unit";
  const unitPrice = computeUnitPrice(product.price, units, activeUnit, unitPrices);
  const totalPrice = unitPrice * quantity;
  const activeMedia = mediaItems[selectedIndex] || { type: "image", src: displayImage };

  const discountPct =
    product.original_price && product.original_price > product.price
      ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
      : 0;

  const descriptionLines = (
    product.description ||
    "Fresh from our farm to your kitchen.\nWe ensure the highest quality and purity in every harvest."
  )
    .split("\n")
    .filter((line) => line.trim() !== "");

  const handleAction = async (mode: "cart" | "buy") => {
    if (isOutOfStock || submittingAction) return;
    setSubmittingAction(mode);
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await res.json();
      if (!session) {
        router.push(`/login?redirect=${encodeURIComponent(`/products/${product.id}`)}`);
        return;
      }

      addToCart({
        ...product,
        quantity,
        selectedUnit: activeUnit,
        price: unitPrice,
        image: displayImage,
        category: displayCategory,
        vertical: isMeat ? "meat" : "farm",
      });

      if (mode === "buy") {
        router.push("/checkout");
        return;
      }

      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 2000);
    } catch {
      router.push("/login");
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <div className="bg-[#FAF6EE] min-h-screen py-5 sm:py-8 md:py-10 px-3 sm:px-6 text-[#1F2A22]">
      <div className="max-w-6xl mx-auto space-y-8 md:space-y-10">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 bg-white border border-[#E8DFCE] text-[#174D32] font-black text-xs sm:text-sm px-4 py-2.5 rounded-2xl shadow-sm hover:bg-[#F3ECE0] transition-colors"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
            <span>{backLabel}</span>
          </Link>

          <Link
            href="/cart"
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-gray-600 hover:text-[#174D32]"
          >
            <FontAwesomeIcon icon={faShoppingCart} />
            <span>View Cart</span>
          </Link>
        </div>

        {/* Main Product Showcase Card */}
        <div className="bg-white rounded-3xl border border-[#E8DFCE] shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-2">
          {/* Left: Media Gallery & Video */}
          <div className="bg-[#F3ECE0]/60 flex flex-col border-b lg:border-b-0 lg:border-r border-[#E8DFCE]">
            <div className="relative aspect-square w-full overflow-hidden">
              {activeMedia.type === "video" ? (
                videoFailed ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 text-white p-6 text-center gap-2">
                    <FontAwesomeIcon icon={faPlay} className="text-3xl opacity-50" />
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
                    className="w-full h-full object-contain bg-black"
                  />
                )
              ) : (
                <Image
                  src={brokenImages[selectedIndex] ? "/placeholder.png" : activeMedia.src}
                  alt={product.name}
                  fill
                  priority
                  onError={() => setBrokenImages((prev) => ({ ...prev, [selectedIndex]: true }))}
                  className="object-contain p-4 sm:p-6"
                  unoptimized
                />
              )}

              {discountPct > 0 && !isOutOfStock && (
                <span className="absolute top-4 left-4 bg-[#174D32] text-white font-black px-3 py-1.5 rounded-xl text-[11px] uppercase tracking-wider shadow-md">
                  {discountPct}% OFF
                </span>
              )}

              {isOutOfStock && (
                <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                  <span className="bg-gray-900 text-white font-black px-5 py-2.5 rounded-xl text-sm uppercase tracking-widest shadow-xl">
                    Out of Stock
                  </span>
                </div>
              )}
            </div>

            {mediaItems.length > 1 && (
              <div className="flex items-center gap-2.5 p-3.5 sm:p-4 bg-white border-t border-[#E8DFCE] overflow-x-auto">
                {mediaItems.map((item, idx) => (
                  <button
                    key={`${item.type}-${idx}`}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                      selectedIndex === idx
                        ? "border-[#174D32] ring-2 ring-[#174D32]/20"
                        : "border-gray-200 opacity-75 hover:opacity-100"
                    }`}
                  >
                    {item.type === "video" ? (
                      <div className="w-full h-full bg-gray-900 text-white flex flex-col items-center justify-center gap-1">
                        <FontAwesomeIcon icon={faPlay} className="text-sm" />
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

          {/* Right: Product Info, Weight Selector, Quantity, Buy CTAs */}
          <div className="p-5 sm:p-8 lg:p-10 flex flex-col gap-5 sm:gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-[#174D32]/10 text-[#174D32] text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
                  {displayCategory}
                </span>
                {product.badge_text && (
                  <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-[#174D32] border border-emerald-200 text-[10px] font-black px-3 py-1 rounded-full">
                    <FontAwesomeIcon icon={faCheckCircle} className="text-[10px]" />
                    {product.badge_text}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight">
                {product.name}
              </h1>

              {/* Dynamic Price Display */}
              <div className="flex flex-wrap items-baseline gap-3 pt-1">
                <span className="text-3xl sm:text-4xl font-black text-[#174D32]">
                  ₹{Math.floor(unitPrice)}
                </span>
                <span className="text-xs font-bold text-gray-500">per {activeUnit}</span>
                {product.original_price && product.original_price > product.price && (
                  <>
                    <span className="text-lg text-gray-400 line-through font-bold">
                      ₹{Math.floor(product.original_price)}
                    </span>
                    <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      Save ₹{Math.floor(product.original_price - product.price)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Weight / Pack Selector (strictly Admin-configured units) */}
            <div className="space-y-2.5 pt-2 border-t border-[#E8DFCE]">
              <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest block">
                Choose Weight / Pack
              </label>
              <div className="flex flex-wrap gap-2.5">
                {units.map((u) => {
                  const uPrice = computeUnitPrice(product.price, units, u, unitPrices);
                  const selected = activeUnit === u;
                  return (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setSelectedUnit(u)}
                      className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black border-2 transition-all cursor-pointer ${
                        selected
                          ? "border-[#174D32] bg-[#174D32] text-white shadow-sm"
                          : "border-[#E8DFCE] bg-[#FAF6EE] text-gray-700 hover:border-[#174D32]/40"
                      }`}
                    >
                      <span>{u}</span>
                      {units.length > 1 && (
                        <span className={`ml-1.5 text-[11px] ${selected ? "opacity-90" : "text-gray-500"}`}>
                          · ₹{uPrice}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity Stepper */}
            <div className="flex items-center justify-between gap-4 bg-[#FAF6EE] rounded-2xl p-3.5 border border-[#E8DFCE]">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Quantity</p>
                <p className="text-xs font-bold text-gray-700 mt-0.5">
                  Subtotal: <span className="font-black text-[#174D32]">₹{Math.floor(totalPrice)}</span>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => (q > 1 ? q - 1 : 1))}
                  className="w-10 h-10 rounded-xl bg-white border border-[#E8DFCE] text-gray-800 flex items-center justify-center hover:bg-gray-50 active:scale-95 transition-all cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <FontAwesomeIcon icon={faMinus} />
                </button>
                <span className="text-xl font-black text-gray-900 w-8 text-center">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-10 h-10 rounded-xl bg-[#174D32] text-white flex items-center justify-center hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <FontAwesomeIcon icon={faPlus} />
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isOutOfStock || submittingAction !== null}
                onClick={() => handleAction("cart")}
                className={`py-4 px-6 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all border-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  addedFeedback
                    ? "bg-emerald-50 border-[#174D32] text-[#174D32]"
                    : "bg-white border-[#174D32] text-[#174D32] hover:bg-emerald-50"
                }`}
              >
                <FontAwesomeIcon icon={addedFeedback ? faCheckCircle : faShoppingCart} />
                <span>
                  {isOutOfStock
                    ? "Out of Stock"
                    : addedFeedback
                      ? "Added to Cart!"
                      : `Add to Cart · ₹${Math.floor(totalPrice)}`}
                </span>
              </button>

              <button
                type="button"
                disabled={isOutOfStock || submittingAction !== null}
                onClick={() => handleAction("buy")}
                className="bg-[#174D32] text-white font-black py-4 px-6 rounded-2xl shadow-md hover:opacity-90 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-xs uppercase tracking-widest cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FontAwesomeIcon icon={faBolt} />
                <span>{submittingAction === "buy" ? "Redirecting..." : "Buy Now"}</span>
              </button>
            </div>

            {/* Clean Formatted Product Description */}
            <div className="bg-[#FAF6EE] rounded-2xl p-5 border border-[#E8DFCE] space-y-3">
              <h2 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-[#174D32]">
                <FontAwesomeIcon icon={faInfoCircle} />
                Product Details
              </h2>
              <ul className="space-y-2.5">
                {descriptionLines.map((line, index) => (
                  <li
                    key={index}
                    className="flex gap-3 text-gray-700 font-semibold leading-relaxed text-sm"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#174D32] mt-2 shrink-0" />
                    <span className="break-words">{renderRichLine(line)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-bold text-gray-500">
              <FontAwesomeIcon icon={faShieldAlt} className="text-[#174D32]" />
              <span>Freshly packed &amp; quality checked by Madur.in</span>
            </div>
          </div>
        </div>

        {/* Related Products from Same Vertical */}
        {related.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                More {isMeat ? "Fresh Meat" : "Fresh Farm"} Products
              </h2>
              <Link
                href={backHref}
                className="text-xs font-black text-[#174D32] hover:underline uppercase tracking-wider"
              >
                View All
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
