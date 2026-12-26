"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState, useMemo, useEffect } from "react";
import ProductCard from "@/components/common/ProductCard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilter, faSearch, faBox, faLeaf, faDrumstickBite, faArrowRight, faCheck } from "@fortawesome/free-solid-svg-icons";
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

  const activeVertical: "all" | "farm" | "meat" =
    verticalParam === "farm" || verticalParam === "meat" ? verticalParam : "all";

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(urlSearchTerm);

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

  const setVerticalRoute = (nextVertical: "all" | "farm" | "meat") => {
    const params = new URLSearchParams();
    if (nextVertical !== "all") params.set("vertical", nextVertical);
    if (searchTerm.trim()) params.set("search", searchTerm.trim());
    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : "/products");
  };

  const buildCategoryHref = (catName: string) => {
    const params = new URLSearchParams();
    if (activeVertical !== "all") params.set("vertical", activeVertical);
    params.set("category", catName);
    return `/products?${params.toString()}`;
  };

  const visibleCategories = useMemo(() => {
    if (activeVertical === "all") return categories;
    return categories.filter((c) => (c.vertical || "farm") === activeVertical);
  }, [categories, activeVertical]);

  const filteredProducts = useMemo(() => {
    const cleanSearch = searchTerm.toLowerCase().replace(/\s/g, "");

    return products.filter((product) => {
      const prodCategoryName = product.category_name || product.categories?.name || product.category || "";
      const prodVertical = product.vertical || "farm";

      const matchesVertical =
        activeVertical === "all" ? true : prodVertical === activeVertical;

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

  const currentCategory = categories.find(
    (c) => c.name.toLowerCase() === categoryFilter?.toLowerCase()
  );

  const pageTitle = categoryFilter
    ? `${categoryFilter} Products`
    : activeVertical === "farm"
      ? "Fresh Farm Products"
      : activeVertical === "meat"
        ? "Fresh Meat Products"
        : "All Products";

  return (
    <div className="container pt-16 md:pt-32 pb-16 md:pb-24 min-h-screen text-black">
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
            Shop from our Fresh Farm &amp; Fresh Meat Products · {filteredProducts.length} items
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:w-80">
            <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search farm fresh, meat, groceries..."
              className="w-full bg-white border border-gray-200 rounded-xl md:rounded-2xl py-3 md:py-3.5 pl-10 md:pl-12 pr-4 text-xs md:text-sm outline-none focus:ring-2 ring-secondary shadow-sm transition-all font-bold"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Equal 50/50 Vertical Switcher (Fresh Farm | Fresh Meat) */}
      <div className="mb-5 md:mb-8 space-y-3">
        <div className="grid grid-cols-2 gap-2.5 md:gap-4">
          <button
            type="button"
            onClick={() => setVerticalRoute(activeVertical === "farm" ? "all" : "farm")}
            className={`p-3 md:p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-2 ${
              activeVertical === "farm"
                ? "bg-secondary text-white border-secondary shadow-lg"
                : "bg-white text-gray-800 border-gray-200 hover:border-secondary/50"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 md:w-10 md:h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  activeVertical === "farm" ? "bg-white/20 text-white" : "bg-[#eef6ee] text-secondary"
                }`}
              >
                <FontAwesomeIcon icon={faLeaf} />
              </div>
              <div className="min-w-0">
                <div className="text-xs md:text-base font-black leading-tight truncate">Fresh Farm Products</div>
                <div className={`text-[10px] md:text-xs font-semibold ${activeVertical === "farm" ? "text-white/80" : "text-gray-500"}`}>
                  50% Natural &amp; Dairy
                </div>
              </div>
            </div>
            {activeVertical === "farm" && (
              <span className="w-6 h-6 rounded-full bg-white text-secondary flex items-center justify-center text-xs shrink-0">
                <FontAwesomeIcon icon={faCheck} />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setVerticalRoute(activeVertical === "meat" ? "all" : "meat")}
            className={`p-3 md:p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-2 ${
              activeVertical === "meat"
                ? "bg-rose-700 text-white border-rose-700 shadow-lg"
                : "bg-white text-gray-800 border-gray-200 hover:border-rose-300"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 md:w-10 md:h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  activeVertical === "meat" ? "bg-white/20 text-white" : "bg-[#fdf0f0] text-rose-700"
                }`}
              >
                <FontAwesomeIcon icon={faDrumstickBite} />
              </div>
              <div className="min-w-0">
                <div className="text-xs md:text-base font-black leading-tight truncate">Fresh Meat Products</div>
                <div className={`text-[10px] md:text-xs font-semibold ${activeVertical === "meat" ? "text-white/80" : "text-gray-500"}`}>
                  50% Hygienic Cuts
                </div>
              </div>
            </div>
            {activeVertical === "meat" && (
              <span className="w-6 h-6 rounded-full bg-white text-rose-700 flex items-center justify-center text-xs shrink-0">
                <FontAwesomeIcon icon={faCheck} />
              </span>
            )}
          </button>
        </div>

        {/* Mobile Category Strip */}
        <div className="flex lg:hidden gap-3 overflow-x-auto scrollbar-hide pb-1">
          <Link
            href={activeVertical === "all" ? "/products" : `/products?vertical=${activeVertical}`}
            className={`shrink-0 flex flex-col items-center w-14 text-center ${
              !categoryFilter ? "text-secondary" : "text-gray-600"
            }`}
          >
            <div
              className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-[10px] font-black ${
                !categoryFilter ? "border-secondary bg-[#eef6ee]" : "border-gray-200 bg-white"
              }`}
            >
              ALL
            </div>
            <span className="text-[10px] font-bold mt-1">All</span>
          </Link>
          {visibleCategories.map((cat) => {
            const isActive = categoryFilter?.toLowerCase() === cat.name.toLowerCase();
            return (
              <Link
                key={cat.id}
                href={buildCategoryHref(cat.name)}
                className="shrink-0 flex flex-col items-center w-16 text-center"
              >
                <div
                  className={`w-12 h-12 rounded-full border-2 relative overflow-hidden bg-gray-50 ${
                    isActive ? "border-secondary ring-2 ring-secondary/20" : "border-gray-200"
                  }`}
                >
                  <SafeImg src={normalizeImageUrl(cat.image_url || cat.image)} alt={cat.name} />
                </div>
                <span className={`text-[10px] font-bold mt-1 leading-tight line-clamp-2 ${isActive ? "text-secondary underline" : "text-gray-700"}`}>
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
          <div>
            <h3 className="text-lg font-black mb-4 flex items-center gap-2">
              <FontAwesomeIcon icon={faFilter} className="text-secondary" />
              Categories
            </h3>
            <div className="flex flex-col gap-2">
              <Link
                href={activeVertical === "all" ? "/products" : `/products?vertical=${activeVertical}`}
                className={`px-4 py-3 rounded-xl font-bold transition-all ${
                  !categoryFilter ? "bg-primary text-black shadow-lg" : "hover:bg-accent text-gray-500"
                }`}
              >
                {activeVertical === "farm"
                  ? "All Fresh Farm"
                  : activeVertical === "meat"
                    ? "All Fresh Meat"
                    : "All Products"}
              </Link>
              {visibleCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={buildCategoryHref(cat.name)}
                  className={`px-4 py-3 rounded-xl font-bold transition-all ${
                    categoryFilter?.toLowerCase() === cat.name.toLowerCase()
                      ? "bg-secondary text-white shadow-lg"
                      : "hover:bg-accent text-gray-600"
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
                Try switching between Fresh Farm and Fresh Meat, or clearing your filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  router.push("/products");
                }}
                className="bg-primary text-black font-black px-6 py-3 md:px-8 md:py-4 rounded-xl shadow-lg hover:opacity-90 transition-all text-sm"
              >
                Show All Products
              </button>
            </div>
          )}

          {/* Switch to Other 50% Vertical Banner */}
          {activeVertical !== "all" && (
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
          )}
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
