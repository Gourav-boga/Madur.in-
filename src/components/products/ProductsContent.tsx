"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState, useMemo, useEffect, useRef, useCallback } from "react";
import ProductCard from "@/components/common/ProductCard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faFilter,
  faSearch,
  faBox,
  faArrowRight,
  faCheck,
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import Image from "next/image";

function SafeImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [imgSrc, setImgSrc] = useState(src);
  useEffect(() => setImgSrc(src), [src]);
  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      className={className || "object-cover"}
      onError={() => setImgSrc("/placeholder.png")}
      unoptimized
    />
  );
}

function Content() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const categoryFilter = searchParams.get("category");
  const verticalParam = searchParams.get("vertical"); // 'farm' | 'meat' | null
  const urlSearchTerm = searchParams.get("search") || "";

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(urlSearchTerm);

  const currentCategory = useMemo(
    () =>
      categories.find(
        (c) => c.name.toLowerCase() === categoryFilter?.toLowerCase()
      ),
    [categories, categoryFilter]
  );

  // Default strictly to Fresh Farm ('farm') so Farm and Meat never mix;
  // infer 'meat' only if explicitly requested via ?vertical=meat or a meat ?category= link.
  const activeVertical: "farm" | "meat" =
    verticalParam === "farm" || verticalParam === "meat"
      ? verticalParam
      : currentCategory?.vertical === "meat"
        ? "meat"
        : "farm";

  const normalizeImageUrl = (url: string) => {
    if (!url) return "/placeholder.png";
    if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("/")) return url;
    return `/${url}`;
  };

  useEffect(() => {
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
        setProducts(Array.isArray(prodData) ? prodData : []);
      } catch (err) {
        console.error("Failed to fetch products:", err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, []);

  useEffect(() => {
    setSearchTerm(urlSearchTerm);
  }, [urlSearchTerm]);

  const setVerticalRoute = (nextVertical: "farm" | "meat") => {
    const params = new URLSearchParams();
    params.set("vertical", nextVertical);
    if (searchTerm.trim()) params.set("search", searchTerm.trim());
    router.push(`/products?${params.toString()}`);
  };

  const buildCategoryHref = (catName: string) => {
    const params = new URLSearchParams();
    params.set("vertical", activeVertical);
    params.set("category", catName);
    return `/products?${params.toString()}`;
  };

  const visibleCategories = useMemo(() => {
    return categories.filter((c) => (c.vertical || "farm") === activeVertical);
  }, [categories, activeVertical]);

  const categoryStripRef = useRef<HTMLDivElement | null>(null);
  const [stripScroll, setStripScroll] = useState({
    isScrollable: false,
    canScrollLeft: false,
    canScrollRight: false,
    thumbLeft: 0,
    thumbWidth: 50,
    nearEnd: false,
  });

  const updateCategoryScroll = useCallback(() => {
    const el = categoryStripRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 2) {
      setStripScroll({
        isScrollable: false,
        canScrollLeft: false,
        canScrollRight: false,
        thumbLeft: 0,
        thumbWidth: 100,
        nearEnd: false,
      });
      return;
    }
    const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
    const thumbWidth = Math.max(28, Math.round((el.clientWidth / el.scrollWidth) * 100));
    const thumbLeft = ratio * (100 - thumbWidth);
    setStripScroll({
      isScrollable: true,
      canScrollLeft: el.scrollLeft > 4,
      canScrollRight: el.scrollLeft < maxScroll - 4,
      thumbLeft,
      thumbWidth,
      nearEnd: ratio > 0.85,
    });
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(updateCategoryScroll);
    window.addEventListener("resize", updateCategoryScroll);
    const el = categoryStripRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateCategoryScroll);
      observer.observe(el);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateCategoryScroll);
      observer?.disconnect();
    };
  }, [visibleCategories, activeVertical, isLoading, updateCategoryScroll]);

  const scrollCategoryStrip = (delta: number) => {
    categoryStripRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const filteredProducts = useMemo(() => {
    const cleanSearch = searchTerm.toLowerCase().replace(/\s/g, "");

    return products.filter((product) => {
      const prodCategoryName = product.category_name || product.categories?.name || product.category || "";
      const prodVertical = product.vertical || "farm";

      const matchesVertical = prodVertical === activeVertical;

      const matchesCategory = categoryFilter
        ? prodCategoryName.toLowerCase() === categoryFilter.toLowerCase()
        : true;

      const cleanName = (product.name || "").toLowerCase().replace(/\s/g, "");
      const cleanProductCategory = (prodCategoryName || "").toLowerCase().replace(/\s/g, "");

      const matchesSearch =
        cleanName.includes(cleanSearch) || cleanProductCategory.includes(cleanSearch);

      return matchesVertical && matchesCategory && matchesSearch;
    });
  }, [categoryFilter, searchTerm, products, activeVertical]);

  const pageTitle = categoryFilter
    ? `${categoryFilter} Products`
    : activeVertical === "meat"
      ? "Fresh Meat Products"
      : "Fresh Farm Products";

  return (
    <div className="container pt-3 sm:pt-5 md:pt-8 pb-24 min-h-screen text-[#1B2B22]">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-5 md:mb-8 gap-4">
        <div>
          <h1 className="text-2xl md:text-4xl font-black mb-1.5 flex items-center gap-3">
            {categoryFilter && (currentCategory?.image_url || currentCategory?.image) && (
              <div className="relative w-12 h-12 md:w-16 md:h-16 rounded-xl overflow-hidden shadow-md bg-gray-50 shrink-0">
                <SafeImg
                  src={normalizeImageUrl(currentCategory.image_url || currentCategory.image)}
                  alt={currentCategory.name}
                />
              </div>
            )}
            <span>{pageTitle}</span>
          </h1>
          <p className="text-gray-500 font-bold text-xs md:text-sm uppercase tracking-wide">
            {activeVertical === "meat"
              ? "Hygienic & Tender Fresh Meat Cuts"
              : "100% Natural Fresh Farm Products"}{" "}
            · {filteredProducts.length} items
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:w-80">
            <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={activeVertical === "meat" ? "Search fresh meat cuts..." : "Search fresh farm products..."}
              className="w-full bg-white border border-[#E5DAC3] rounded-xl md:rounded-2xl py-3 md:py-3.5 pl-10 md:pl-12 pr-4 text-xs md:text-sm outline-none focus:ring-2 ring-[#174D32]/25 focus:border-[#174D32] shadow-sm transition-all font-bold text-[#1B2B22]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Highlighted Category Strip (Mobile / Tablet) — Warm Cream & Forest Green with Scroll Cues */}
      <div className="mb-5 md:mb-8 lg:hidden rounded-2xl border border-[#D5C5A3] bg-gradient-to-b from-[#FAF6EE] to-[#F4ECDC] p-3.5 shadow-md space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-4 rounded-full bg-[#174D32]" />
            <span className="text-xs font-black uppercase tracking-wider text-[#174D32]">
              {activeVertical === "meat" ? "Meat Categories" : "Farm Categories"}
            </span>
          </div>

          <Link
            href={`/products?vertical=${activeVertical}`}
            className={`px-3 py-1 rounded-full text-xs font-black transition-all flex items-center gap-1.5 shrink-0 ${
              !categoryFilter
                ? "bg-[#174D32] text-white shadow-sm"
                : "bg-white text-[#174D32] border border-[#D5C5A3]"
            }`}
          >
            {!categoryFilter && <FontAwesomeIcon icon={faCheck} className="text-[10px]" />}
            <span>
              {activeVertical === "meat" ? "All Meat" : "All Farm"} ({visibleCategories.length})
            </span>
          </Link>
        </div>

        <div className="relative">
          {/* Left Fade + Tappable Arrow */}
          <div
            className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#F7F1E5] via-[#F7F1E5]/85 to-transparent z-10 flex items-center justify-start transition-opacity duration-200 ${
              stripScroll.canScrollLeft ? "opacity-100" : "opacity-0"
            }`}
          >
            <button
              type="button"
              onClick={() => scrollCategoryStrip(-180)}
              disabled={!stripScroll.canScrollLeft}
              aria-label="Scroll categories left"
              className={`${
                stripScroll.canScrollLeft ? "pointer-events-auto" : "pointer-events-none"
              } w-7 h-7 rounded-full bg-white border border-[#174D32]/25 text-[#174D32] shadow-md flex items-center justify-center active:scale-95`}
            >
              <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" />
            </button>
          </div>

          <div
            ref={categoryStripRef}
            onScroll={updateCategoryScroll}
            className="flex gap-3.5 overflow-x-auto scrollbar-hide px-1.5 py-1.5 scroll-smooth"
          >
            {visibleCategories.map((cat) => {
              const isActive = categoryFilter?.toLowerCase() === cat.name.toLowerCase();
              return (
                <Link
                  key={cat.id}
                  href={buildCategoryHref(cat.name)}
                  className="shrink-0 flex flex-col items-center w-[72px] text-center group"
                >
                  <div
                    className={`w-16 h-16 rounded-full relative overflow-hidden bg-white shadow-sm transition-all ${
                      isActive
                        ? "border-2 border-[#174D32] ring-4 ring-[#174D32]/20 scale-105"
                        : "border-2 border-white ring-1 ring-[#D5C5A3] group-hover:scale-105"
                    }`}
                  >
                    <SafeImg src={normalizeImageUrl(cat.image_url || cat.image)} alt={cat.name} />
                  </div>
                  <span
                    className={`text-[11px] font-extrabold mt-1.5 leading-tight line-clamp-2 ${
                      isActive ? "text-[#174D32]" : "text-[#1B2B22]"
                    }`}
                  >
                    {cat.name}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Right Fade + Tappable Arrow */}
          <div
            className={`pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#F7F1E5] via-[#F7F1E5]/90 to-transparent z-10 flex items-center justify-end transition-opacity duration-200 ${
              stripScroll.canScrollRight ? "opacity-100" : "opacity-0"
            }`}
          >
            <button
              type="button"
              onClick={() => scrollCategoryStrip(180)}
              disabled={!stripScroll.canScrollRight}
              aria-label="Scroll categories right"
              className={`${
                stripScroll.canScrollRight ? "pointer-events-auto" : "pointer-events-none"
              } w-7 h-7 rounded-full bg-white border border-[#174D32]/25 text-[#174D32] shadow-md flex items-center justify-center active:scale-95`}
            >
              <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
            </button>
          </div>
        </div>

        {/* Live Scroll Progress Bar + Swipe Cue */}
        {stripScroll.isScrollable && (
          <div className="flex items-center justify-between gap-3 px-1 pt-0.5">
            <div className="flex-1 h-1.5 rounded-full bg-[#E5DAC3] relative overflow-hidden">
              <div
                className="absolute top-0 bottom-0 rounded-full bg-[#174D32] transition-[left,width] duration-100"
                style={{
                  left: `${stripScroll.thumbLeft.toFixed(1)}%`,
                  width: `${stripScroll.thumbWidth}%`,
                }}
              />
            </div>
            <span className="text-[11px] font-bold text-[#174D32]/85 shrink-0 tracking-tight">
              {stripScroll.nearEnd ? "← Scroll back" : "Swipe to see all →"}
            </span>
          </div>
        )}
      </div>

      {/* Desktop Sidebar + Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 md:gap-12">
        <div className="hidden lg:block space-y-6 sticky top-32 self-start">
          <div className="rounded-3xl border border-[#E5DAC3] bg-[#FAF6EE] p-5 shadow-sm">
            <h3 className="text-lg font-black mb-4 flex items-center gap-2 text-[#174D32]">
              <FontAwesomeIcon icon={faFilter} className="text-[#174D32]" />
              {activeVertical === "meat" ? "Fresh Meat Categories" : "Fresh Farm Categories"}
            </h3>
            <div className="flex flex-col gap-2">
              <Link
                href={`/products?vertical=${activeVertical}`}
                className={`px-4 py-3 rounded-xl font-bold transition-all ${
                  !categoryFilter
                    ? "bg-[#174D32] text-white shadow-md"
                    : "bg-white hover:bg-[#F2EBDC]/60 text-[#1B2B22] border border-[#E5DAC3]/60"
                }`}
              >
                {activeVertical === "meat" ? "All Fresh Meat" : "All Fresh Farm"}
              </Link>
              {visibleCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={buildCategoryHref(cat.name)}
                  className={`px-4 py-3 rounded-xl font-bold transition-all ${
                    categoryFilter?.toLowerCase() === cat.name.toLowerCase()
                      ? "bg-[#174D32] text-white shadow-md"
                      : "bg-white hover:bg-[#F2EBDC]/60 text-[#1B2B22] border border-[#E5DAC3]/60"
                  }`}
                >
                  {cat.image_url || cat.image ? (
                    <div className="flex items-center gap-3 text-left">
                      <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-gray-100 shrink-0 bg-gray-50">
                        <SafeImg src={normalizeImageUrl(cat.image_url || cat.image)} alt={cat.name} />
                      </div>
                      <span className="text-xs font-black uppercase tracking-tight">{cat.name}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 text-left">
                      <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-300">
                        <FontAwesomeIcon icon={faBox} size="xs" />
                      </div>
                      <span className="text-xs font-black uppercase tracking-tight">{cat.name}</span>
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          {isLoading ? (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 md:gap-8">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-60 md:h-80 bg-gray-100 animate-pulse rounded-2xl md:rounded-[2.5rem]" />
              ))}
            </div>
          ) : filteredProducts.length > 0 ? (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-2.5 md:gap-8">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="py-12 md:py-24 text-center bg-[#FAF6EE] rounded-2xl md:rounded-[3rem] border border-dashed border-[#E5DAC3] px-4">
              <div className="text-4xl md:text-6xl mb-4 opacity-20 text-gray-400">📦</div>
              <h3 className="text-lg md:text-xl font-black mb-2">No products found</h3>
              <p className="text-gray-500 mb-6 text-xs md:text-base">
                {searchTerm.trim()
                  ? `No ${activeVertical === "meat" ? "Fresh Meat" : "Fresh Farm"} products matched "${searchTerm.trim()}".`
                  : `No ${activeVertical === "meat" ? "Fresh Meat" : "Fresh Farm"} products found in this selection.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {(searchTerm.trim() || categoryFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      router.push(`/products?vertical=${activeVertical}`);
                    }}
                    className="bg-[#174D32] text-white font-black px-6 py-3 md:px-8 md:py-4 rounded-xl shadow-lg hover:opacity-90 transition-all text-sm"
                  >
                    {activeVertical === "meat" ? "View All Fresh Meat" : "View All Fresh Farm"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
                  className="bg-white border border-[#E5DAC3] text-[#174D32] font-black px-6 py-3 md:px-8 md:py-4 rounded-xl shadow-sm hover:shadow transition-all text-sm"
                >
                  {searchTerm.trim()
                    ? `Search in ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`
                    : `Switch to ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`}
                </button>
              </div>
            </div>
          )}

          {/* Switch to Other 50% Vertical Banner */}
          <div className="rounded-2xl p-4 md:p-6 border border-[#E5DAC3] bg-[#FAF6EE] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h4 className="text-sm md:text-base font-black text-[#1B2B22]">
                {activeVertical === "meat" ? "Fresh Farm Products" : "Fresh Meat Products"}
              </h4>
              <p className="text-xs text-gray-600 font-semibold">
                Explore the other 50% of MADUR.IN&apos;s fresh catalog
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
              className="bg-white border border-[#E5DAC3] px-4 py-2 rounded-full text-xs font-black text-[#174D32] shadow-sm hover:shadow flex items-center gap-2 shrink-0"
            >
              <span>{activeVertical === "meat" ? "Switch to Farm Products" : "Switch to Fresh Meat"}</span>
              <FontAwesomeIcon icon={faArrowRight} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductsContent() {
  return (
    <Suspense
      fallback={
        <div className="container py-24 min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}
