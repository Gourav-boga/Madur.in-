"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState, useMemo, useEffect } from "react";
import ProductCard from "@/components/common/ProductCard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilter, faSearch, faBox, faArrowRight, faTimes } from "@fortawesome/free-solid-svg-icons";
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

  const activeHeadingThumb =
    currentCategory?.image_url ||
    currentCategory?.image ||
    visibleCategories[0]?.image_url ||
    visibleCategories[0]?.image ||
    "";

  return (
    <div className="bg-[#FAF6EE] min-h-screen text-[#1B2B22] pb-24">
      <div className="container pt-3 sm:pt-4 md:pt-8">
        {/* ================= MOBILE & TABLET LAYOUT (Left Vertical Category Rail + Right Single-Column Cards) ================= */}
        <div className="lg:hidden">
          {/* Compact Search Bar */}
          <div className="relative mb-3">
            <FontAwesomeIcon
              icon={faSearch}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-xs"
            />
            <input
              type="text"
              placeholder={
                activeVertical === "meat"
                  ? "Search fresh meat cuts..."
                  : "Search fresh farm products..."
              }
              className="w-full bg-white border border-[#E5DAC3] rounded-2xl py-2.5 pl-10 pr-10 text-xs outline-none focus:ring-2 ring-[#174D32]/25 focus:border-[#174D32] shadow-sm transition-all font-bold text-[#1B2B22] placeholder:text-gray-400"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F2EBDC] text-[#1B2B22] flex items-center justify-center"
              >
                <FontAwesomeIcon icon={faTimes} className="text-[10px]" />
              </button>
            )}
          </div>

          {/* Active Category Title Row */}
          <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full overflow-hidden border border-[#E5DAC3] bg-white shadow-sm shrink-0 relative flex items-center justify-center">
                {activeHeadingThumb ? (
                  <SafeImg
                    src={normalizeImageUrl(activeHeadingThumb)}
                    alt={categoryFilter || pageTitle}
                  />
                ) : (
                  <FontAwesomeIcon icon={faBox} className="text-[#174D32] text-xs" />
                )}
              </div>
              <div className="flex items-baseline gap-1.5 min-w-0">
                <h1 className="text-lg font-black text-[#174D32] leading-tight truncate">
                  {categoryFilter || (activeVertical === "meat" ? "All Meat" : "All Farm")}
                </h1>
                <span className="text-xs font-bold text-gray-500 shrink-0">
                  ({filteredProducts.length})
                </span>
              </div>
            </div>
          </div>

          {/* Split-Pane: Sticky Left Category Rail + Right Product Feed */}
          <div className="flex items-start gap-2.5">
            {/* Left Vertical Category Rail */}
            <aside
              aria-label={activeVertical === "meat" ? "Meat categories" : "Farm categories"}
              className="w-[82px] sm:w-[96px] shrink-0 sticky top-[68px] max-h-[calc(100vh-148px)] overflow-y-auto scrollbar-hide bg-[#F2EBDC] border border-[#E5DAC3]/90 rounded-2xl p-1.5 space-y-1.5"
            >
              {/* "All" Tile */}
              <Link
                href={`/products?vertical=${activeVertical}`}
                className={`w-full flex flex-col items-center p-1.5 rounded-xl transition-all text-center ${
                  !categoryFilter
                    ? "bg-[#174D32] text-white shadow-md"
                    : "bg-transparent text-[#1B2B22] hover:bg-white/70"
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-xl overflow-hidden bg-white shadow-sm border mx-auto ${
                    !categoryFilter ? "border-white" : "border-[#E5DAC3]/80"
                  }`}
                >
                  {visibleCategories.length >= 2 ? (
                    <div className="grid grid-cols-2 grid-rows-2 w-full h-full gap-[1px] bg-[#E5DAC3]/60">
                      {visibleCategories.slice(0, 4).map((c) => (
                        <div key={c.id} className="relative w-full h-full bg-white overflow-hidden">
                          <SafeImg
                            src={normalizeImageUrl(c.image_url || c.image)}
                            alt={c.name}
                          />
                        </div>
                      ))}
                    </div>
                  ) : visibleCategories.length === 1 ? (
                    <div className="relative w-full h-full">
                      <SafeImg
                        src={normalizeImageUrl(
                          visibleCategories[0].image_url || visibleCategories[0].image
                        )}
                        alt={visibleCategories[0].name}
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#174D32]">
                      <FontAwesomeIcon icon={faBox} />
                    </div>
                  )}
                </div>
                <span className="text-[11px] font-extrabold leading-tight mt-1.5 text-center">
                  {activeVertical === "meat" ? "All Meat" : "All Farm"}
                </span>
              </Link>

              {/* Category Tiles */}
              {visibleCategories.map((cat) => {
                const isActive = categoryFilter?.toLowerCase() === cat.name.toLowerCase();
                return (
                  <Link
                    key={cat.id}
                    href={buildCategoryHref(cat.name)}
                    className={`w-full flex flex-col items-center p-1.5 rounded-xl transition-all text-center ${
                      isActive
                        ? "bg-[#174D32] text-white shadow-md"
                        : "bg-transparent text-[#1B2B22] hover:bg-white/70"
                    }`}
                  >
                    <div
                      className={`w-12 h-12 rounded-xl relative overflow-hidden bg-white shadow-sm border ${
                        isActive ? "border-white" : "border-[#E5DAC3]/80"
                      }`}
                    >
                      <SafeImg
                        src={normalizeImageUrl(cat.image_url || cat.image)}
                        alt={cat.name}
                      />
                    </div>
                    <span className="text-[11px] font-extrabold leading-tight mt-1.5 line-clamp-2 break-words">
                      {cat.name}
                    </span>
                  </Link>
                );
              })}
            </aside>

            {/* Right Single-Column Product Feed */}
            <div className="flex-1 min-w-0 space-y-3.5">
              {isLoading ? (
                <>
                  {[...Array(3)].map((_, i) => (
                    <div
                      key={i}
                      className="h-80 bg-white/70 border border-[#E5DAC3]/60 animate-pulse rounded-2xl"
                    />
                  ))}
                </>
              ) : filteredProducts.length > 0 ? (
                filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} variant="mobile-rail" />
                ))
              ) : (
                <div className="bg-white rounded-2xl border border-[#E5DAC3] p-6 text-center space-y-3">
                  <div className="text-3xl opacity-40">📦</div>
                  <h3 className="text-sm font-black text-[#1B2B22]">No products found</h3>
                  <p className="text-xs text-gray-500">
                    {searchTerm.trim()
                      ? `No ${activeVertical === "meat" ? "Fresh Meat" : "Fresh Farm"} products matched "${searchTerm.trim()}".`
                      : `No ${activeVertical === "meat" ? "Fresh Meat" : "Fresh Farm"} products found in this category.`}
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    {(searchTerm.trim() || categoryFilter) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm("");
                          router.push(`/products?vertical=${activeVertical}`);
                        }}
                        className="w-full bg-[#174D32] text-white font-black py-2.5 px-4 rounded-xl text-xs shadow-sm"
                      >
                        {activeVertical === "meat" ? "View All Fresh Meat" : "View All Fresh Farm"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
                      className="w-full bg-[#FAF6EE] border border-[#E5DAC3] text-[#174D32] font-black py-2.5 px-4 rounded-xl text-xs"
                    >
                      {searchTerm.trim()
                        ? `Search in ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`
                        : `Switch to ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`}
                    </button>
                  </div>
                </div>
              )}

              {/* Switch Vertical Card (Mobile) */}
              <div className="bg-white border border-[#E5DAC3] rounded-2xl p-3.5 flex flex-col gap-2.5 shadow-sm">
                <div>
                  <h4 className="text-sm font-black text-[#1B2B22]">
                    {activeVertical === "meat" ? "Fresh Farm Products" : "Fresh Meat Products"}
                  </h4>
                  <p className="text-[11px] text-gray-500 font-semibold">
                    Explore the other 50% of MADUR.IN&apos;s fresh catalog
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
                  className="w-full bg-[#174D32] text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition"
                >
                  <span>
                    {activeVertical === "meat" ? "Switch to Farm Products" : "Switch to Fresh Meat"}
                  </span>
                  <FontAwesomeIcon icon={faArrowRight} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ================= DESKTOP LAYOUT (Clean Warm Cream + Forest Green Sidebar + 3-Col Grid) ================= */}
        <div className="hidden lg:block">
          {/* Header & Search */}
          <div className="flex flex-row justify-between items-center mb-8 gap-4">
            <div>
              <h1 className="text-4xl font-black mb-1.5 flex items-center gap-3 text-[#1B2B22]">
                {categoryFilter && (currentCategory?.image_url || currentCategory?.image) && (
                  <div className="relative w-16 h-16 rounded-2xl overflow-hidden shadow-md bg-white border border-[#E5DAC3] shrink-0">
                    <SafeImg
                      src={normalizeImageUrl(currentCategory.image_url || currentCategory.image)}
                      alt={currentCategory.name}
                    />
                  </div>
                )}
                <span>{pageTitle}</span>
              </h1>
              <p className="text-gray-500 font-bold text-sm uppercase tracking-wide">
                {activeVertical === "meat"
                  ? "Hygienic & Tender Fresh Meat Cuts"
                  : "100% Natural Fresh Farm Products"}{" "}
                · {filteredProducts.length} items
              </p>
            </div>

            <div className="relative w-80">
              <FontAwesomeIcon
                icon={faSearch}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder={
                  activeVertical === "meat"
                    ? "Search fresh meat cuts..."
                    : "Search fresh farm products..."
                }
                className="w-full bg-white border border-[#E5DAC3] rounded-2xl py-3.5 pl-12 pr-4 text-sm outline-none focus:ring-2 ring-[#174D32]/25 focus:border-[#174D32] shadow-sm transition-all font-bold text-[#1B2B22]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-8 xl:gap-10">
            <div className="col-span-1 space-y-6 sticky top-32 self-start">
              <div className="rounded-3xl border border-[#E5DAC3] bg-[#F2EBDC]/75 p-5 shadow-sm">
                <h3 className="text-lg font-black mb-4 flex items-center gap-2 text-[#174D32]">
                  <FontAwesomeIcon icon={faFilter} className="text-[#174D32]" />
                  {activeVertical === "meat" ? "Fresh Meat Categories" : "Fresh Farm Categories"}
                </h3>
                <div className="flex flex-col gap-2">
                  <Link
                    href={`/products?vertical=${activeVertical}`}
                    className={`px-4 py-3 rounded-xl font-bold transition-all text-sm ${
                      !categoryFilter
                        ? "bg-[#174D32] text-white shadow-md"
                        : "bg-white hover:bg-[#FAF6EE] text-[#1B2B22] border border-[#E5DAC3]/60"
                    }`}
                  >
                    {activeVertical === "meat" ? "All Fresh Meat" : "All Fresh Farm"}
                  </Link>
                  {visibleCategories.map((cat) => {
                    const isActive = categoryFilter?.toLowerCase() === cat.name.toLowerCase();
                    return (
                      <Link
                        key={cat.id}
                        href={buildCategoryHref(cat.name)}
                        className={`px-3 py-2.5 rounded-xl font-bold transition-all ${
                          isActive
                            ? "bg-[#174D32] text-white shadow-md"
                            : "bg-white hover:bg-[#FAF6EE] text-[#1B2B22] border border-[#E5DAC3]/60"
                        }`}
                      >
                        <div className="flex items-center gap-3 text-left">
                          {cat.image_url || cat.image ? (
                            <div
                              className={`relative w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-white border ${
                                isActive ? "border-white/80" : "border-[#E5DAC3]"
                              }`}
                            >
                              <SafeImg
                                src={normalizeImageUrl(cat.image_url || cat.image)}
                                alt={cat.name}
                              />
                            </div>
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-[#FAF6EE] flex items-center justify-center text-[#174D32]/50 shrink-0">
                              <FontAwesomeIcon icon={faBox} size="xs" />
                            </div>
                          )}
                          <span className="text-xs font-black uppercase tracking-tight">
                            {cat.name}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="col-span-3 space-y-6">
              {isLoading ? (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-6">
                  {[...Array(6)].map((_, i) => (
                    <div
                      key={i}
                      className="h-80 bg-white/70 border border-[#E5DAC3]/60 animate-pulse rounded-[2rem]"
                    />
                  ))}
                </div>
              ) : filteredProducts.length > 0 ? (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard key={product.id} product={product} variant="grid" />
                  ))}
                </div>
              ) : (
                <div className="py-24 text-center bg-white rounded-[3rem] border border-dashed border-[#E5DAC3] px-4">
                  <div className="text-6xl mb-4 opacity-30">📦</div>
                  <h3 className="text-xl font-black mb-2 text-[#1B2B22]">No products found</h3>
                  <p className="text-gray-500 mb-6 text-base">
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
                        className="bg-[#174D32] text-white font-black px-8 py-4 rounded-xl shadow-md hover:opacity-90 transition-all text-sm"
                      >
                        {activeVertical === "meat" ? "View All Fresh Meat" : "View All Fresh Farm"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
                      className="bg-[#FAF6EE] border border-[#E5DAC3] text-[#174D32] font-black px-8 py-4 rounded-xl shadow-sm hover:bg-[#F2EBDC] transition-all text-sm"
                    >
                      {searchTerm.trim()
                        ? `Search in ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`
                        : `Switch to ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`}
                    </button>
                  </div>
                </div>
              )}

              {/* Switch to Other 50% Vertical Banner */}
              <div className="rounded-2xl p-5 border border-[#E5DAC3] bg-white flex flex-row items-center justify-between gap-4 shadow-sm">
                <div>
                  <h4 className="text-base font-black text-[#1B2B22]">
                    {activeVertical === "meat" ? "Fresh Farm Products" : "Fresh Meat Products"}
                  </h4>
                  <p className="text-xs text-gray-500 font-semibold">
                    Explore the other 50% of MADUR.IN&apos;s fresh catalog
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
                  className="bg-[#174D32] hover:opacity-95 text-white px-5 py-2.5 rounded-full text-xs font-black shadow-sm flex items-center gap-2 shrink-0 transition"
                >
                  <span>
                    {activeVertical === "meat" ? "Switch to Farm Products" : "Switch to Fresh Meat"}
                  </span>
                  <FontAwesomeIcon icon={faArrowRight} />
                </button>
              </div>
            </div>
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
