"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState, useMemo, useEffect } from "react";
import ProductCard from "@/components/common/ProductCard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilter, faSearch, faBox, faArrowRight } from "@fortawesome/free-solid-svg-icons";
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

  return (
    <div className="container pt-3 sm:pt-5 md:pt-8 pb-24 min-h-screen text-black">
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
              className="w-full bg-white border border-gray-200 rounded-xl md:rounded-2xl py-3 md:py-3.5 pl-10 md:pl-12 pr-4 text-xs md:text-sm outline-none focus:ring-2 ring-secondary shadow-sm transition-all font-bold"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Highlighted Category Strip (Mobile / Tablet) */}
      <div
        className={`mb-5 md:mb-8 lg:hidden rounded-2xl border-2 p-3.5 shadow-sm space-y-2.5 ${
          activeVertical === "meat"
            ? "bg-gradient-to-br from-[#fdf0f0] to-[#fff8f8] border-rose-200"
            : "bg-gradient-to-br from-[#eef6ee] to-[#f8fcf8] border-emerald-200"
        }`}
      >
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <span
              className={`w-1.5 h-4 rounded-full ${
                activeVertical === "meat" ? "bg-rose-600" : "bg-secondary"
              }`}
            />
            <span
              className={`text-[11px] font-black uppercase tracking-wider ${
                activeVertical === "meat" ? "text-rose-900" : "text-[#14451F]"
              }`}
            >
              {activeVertical === "meat" ? "Fresh Meat Categories" : "Fresh Farm Categories"}
            </span>
          </div>
          <span
            className={`text-[10px] font-extrabold bg-white px-2.5 py-0.5 rounded-full border ${
              activeVertical === "meat"
                ? "text-rose-700 border-rose-200"
                : "text-secondary border-emerald-200"
            }`}
          >
            {visibleCategories.length} categories
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-0.5">
          <Link
            href={`/products?vertical=${activeVertical}`}
            className={`shrink-0 flex flex-col items-center w-20 p-1.5 rounded-xl transition-all text-center ${
              !categoryFilter
                ? activeVertical === "meat"
                  ? "bg-white ring-2 ring-rose-600 shadow-md"
                  : "bg-white ring-2 ring-secondary shadow-md"
                : "bg-white/75 border border-white hover:bg-white"
            }`}
          >
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center text-xs font-black shadow-sm ${
                !categoryFilter
                  ? activeVertical === "meat"
                    ? "bg-rose-600 text-white"
                    : "bg-secondary text-white"
                  : activeVertical === "meat"
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : "bg-emerald-50 text-secondary border border-emerald-200"
              }`}
            >
              ALL
            </div>
            <span
              className={`text-[11px] font-black mt-1.5 leading-tight ${
                !categoryFilter
                  ? activeVertical === "meat"
                    ? "text-rose-700"
                    : "text-secondary"
                  : "text-gray-700"
              }`}
            >
              {activeVertical === "meat" ? "All Meat" : "All Farm"}
            </span>
          </Link>
          {visibleCategories.map((cat) => {
            const isActive = categoryFilter?.toLowerCase() === cat.name.toLowerCase();
            return (
              <Link
                key={cat.id}
                href={buildCategoryHref(cat.name)}
                className={`shrink-0 flex flex-col items-center w-20 p-1.5 rounded-xl transition-all text-center ${
                  isActive
                    ? activeVertical === "meat"
                      ? "bg-white ring-2 ring-rose-600 shadow-md"
                      : "bg-white ring-2 ring-secondary shadow-md"
                    : "bg-white/75 border border-white hover:bg-white"
                }`}
              >
                <div
                  className={`w-14 h-14 rounded-full border-2 relative overflow-hidden bg-white shadow-sm ${
                    isActive
                      ? activeVertical === "meat"
                        ? "border-rose-500"
                        : "border-secondary"
                      : "border-white"
                  }`}
                >
                  <SafeImg src={normalizeImageUrl(cat.image_url || cat.image)} alt={cat.name} />
                </div>
                <span
                  className={`text-[11px] font-extrabold mt-1.5 leading-tight line-clamp-2 ${
                    isActive
                      ? activeVertical === "meat"
                        ? "text-rose-700"
                        : "text-secondary"
                      : "text-gray-800"
                  }`}
                >
                  {cat.name}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Desktop Sidebar + Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 md:gap-12">
        <div className="hidden lg:block space-y-6 sticky top-32 self-start">
          <div
            className={`rounded-3xl border-2 p-5 shadow-sm ${
              activeVertical === "meat"
                ? "bg-gradient-to-br from-[#fdf0f0] to-[#fff8f8] border-rose-200"
                : "bg-gradient-to-br from-[#eef6ee] to-[#f8fcf8] border-emerald-200"
            }`}
          >
            <h3
              className={`text-lg font-black mb-4 flex items-center gap-2 ${
                activeVertical === "meat" ? "text-rose-950" : "text-[#14451F]"
              }`}
            >
              <FontAwesomeIcon
                icon={faFilter}
                className={activeVertical === "meat" ? "text-rose-600" : "text-secondary"}
              />
              {activeVertical === "meat" ? "Fresh Meat Categories" : "Fresh Farm Categories"}
            </h3>
            <div className="flex flex-col gap-2">
              <Link
                href={`/products?vertical=${activeVertical}`}
                className={`px-4 py-3 rounded-xl font-bold transition-all ${
                  !categoryFilter
                    ? activeVertical === "meat"
                      ? "bg-rose-600 text-white shadow-lg"
                      : "bg-secondary text-white shadow-lg"
                    : "bg-white/80 hover:bg-white text-gray-700"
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
                      ? activeVertical === "meat"
                        ? "bg-rose-600 text-white shadow-lg"
                        : "bg-secondary text-white shadow-lg"
                      : "bg-white/80 hover:bg-white text-gray-700"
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
            <div className="py-12 md:py-24 text-center bg-accent/30 rounded-2xl md:rounded-[3rem] border border-dashed border-gray-300 px-4">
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
                    className="bg-primary text-black font-black px-6 py-3 md:px-8 md:py-4 rounded-xl shadow-lg hover:opacity-90 transition-all text-sm"
                  >
                    {activeVertical === "meat" ? "View All Fresh Meat" : "View All Fresh Farm"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
                  className="bg-white border border-gray-200 text-secondary font-black px-6 py-3 md:px-8 md:py-4 rounded-xl shadow-sm hover:shadow transition-all text-sm"
                >
                  {searchTerm.trim()
                    ? `Search in ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`
                    : `Switch to ${activeVertical === "meat" ? "Fresh Farm" : "Fresh Meat"}`}
                </button>
              </div>
            </div>
          )}

          {/* Switch to Other 50% Vertical Banner */}
          <div
            className={`rounded-2xl p-4 md:p-6 border flex flex-col sm:flex-row items-center justify-between gap-3 ${
              activeVertical === "meat"
                ? "bg-[#eef6ee] border-emerald-200"
                : "bg-[#fdf0f0] border-rose-200"
            }`}
          >
            <div>
              <h4 className="text-sm md:text-base font-black text-gray-900">
                {activeVertical === "meat" ? "Fresh Farm Products" : "Fresh Meat Products"}
              </h4>
              <p className="text-xs text-gray-600 font-semibold">
                Explore the other 50% of MADUR.IN&apos;s fresh catalog
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVerticalRoute(activeVertical === "meat" ? "farm" : "meat")}
              className="bg-white border border-gray-200 px-4 py-2 rounded-full text-xs font-black text-secondary shadow-sm hover:shadow flex items-center gap-2 shrink-0"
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
