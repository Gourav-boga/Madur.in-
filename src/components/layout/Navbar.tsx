"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { useCart } from "@/context/CartContext";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { 
  faBars, 
  faSearch, 
  faTimes, 
  faUser, 
  faShoppingCart,
  faChevronLeft,
  faLayerGroup,
  faBox,
  faArrowRight
} from "@fortawesome/free-solid-svg-icons";
import StreamingTagline from "./StreamingTagline";

function normalizeCategoryImageUrl(url?: string | null): string {
  if (!url) return "/placeholder.png";
  if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("/")) return url;
  return `/${url}`;
}

function SafeNavCategoryImage({ src, alt }: { src: string; alt: string }) {
  const [imgSrc, setImgSrc] = useState(src);
  useEffect(() => setImgSrc(src), [src]);
  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      className="object-cover"
      sizes="56px"
      onError={() => setImgSrc("/placeholder.png")}
      unoptimized
    />
  );
}



export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [user, setUser] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === "/";
  const { cartCount } = useCart();

  useEffect(() => {
    const controller = new AbortController();
    
    // Check active session via our API
    async function checkSession() {
      try {
        const res = await fetch("/api/auth/session", { 
          signal: controller.signal,
          cache: "no-store", // Prevent browser from caching redirect loops
          headers: {
            "Accept": "application/json"
          }
        });
        if (!res.ok) throw new Error("Session failed");
        const session = await res.json();
        setUser(session?.user || null);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          setUser(null);
        }
      }
    }
    
    async function fetchCategories() {
      try {
        const res = await fetch("/api/categoryList", {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : []);
      } catch (err: any) {
        if (err.name !== "AbortError") {
          console.error("Failed to fetch categories:", err);
        }
      }
    }

    checkSession();
    fetchCategories();
    
    return () => controller.abort();
  }, [pathname]); // Check on every navigation

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
      setIsMobileMenuOpen(false);
    }
  };

  const farmCategories = useMemo(
    () => categories.filter((c) => (c.vertical || "farm") === "farm"),
    [categories]
  );

  const meatCategories = useMemo(
    () => categories.filter((c) => c.vertical === "meat"),
    [categories]
  );

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 bg-white ${
        isScrolled ? "py-1 shadow-md" : "py-0 shadow-sm"
      }`}
    >
      {/* Horizontal Announcement Bar (Collapses smoothly on scroll) */}
      <div
        className={`transition-all duration-300 ease-in-out overflow-hidden ${
          isScrolled ? "max-h-0 opacity-0 -translate-y-2 pointer-events-none" : "max-h-14 opacity-100 translate-y-0"
        }`}
      >
        <StreamingTagline />
      </div>

      <div className={`container transition-all duration-300 flex items-center justify-between gap-4 relative ${isScrolled ? "py-1" : "py-1 md:py-2"}`}>
        {/* Mobile Left Section (Menu) */}
        <div className="flex items-center md:hidden z-50">
          <button
            className="p-2 text-[#222222]"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            <FontAwesomeIcon icon={isMobileMenuOpen ? faTimes : faBars} className="text-xl" />
          </button>
        </div>

        <div className="flex items-center flex-1 md:flex-initial justify-center md:justify-start">
          {/* Logo - CENTERED ON MOBILE, LEFT ON DESKTOP */}
          <Link 
            href="/" 
            className="flex items-center p-0 m-0 leading-none z-10 transition-transform active:scale-95 -my-5 md:-my-6"
          >
            <Image 
              src="/madur-logo-2026.png" 
              alt="MADUR.IN Logo" 
              width={300}
              height={100}
              sizes="(max-width: 768px) 140px, 300px"
              className={`w-auto object-contain select-none mix-blend-multiply transition-all duration-300 ${
                isScrolled ? "h-24 md:h-28" : "h-28 md:h-36"
              }`}
              priority
              loading="eager"
            />
          </Link>
        </div>

        {/* Desktop Search Bar (Swiggy Style) - HIDDEN ON MOBILE */}
        <form 
          onSubmit={handleSearch}
          className="hidden lg:flex flex-1 max-w-md mx-4 items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm focus-within:bg-white focus-within:border-secondary focus-within:ring-2 focus-within:ring-secondary/15 transition-all"
        >
          <FontAwesomeIcon icon={faSearch} className="text-gray-400 mr-3 text-sm" />
          <input
            type="text"
            placeholder="Search milk, meat, groceries, farm fresh..."
            className="bg-transparent border-none outline-none w-full text-sm font-medium text-[#222222] placeholder:text-gray-400"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </form>

        {/* Desktop Links - HIDDEN ON MOBILE */}
        <div className="hidden md:flex items-center gap-2 lg:gap-3 text-sm text-[#222222]">
          <Link
            href="/"
            className={`px-3 py-1.5 rounded-full transition-colors ${
              pathname === "/" ? "bg-[#eef6ee] text-secondary font-black" : "font-semibold hover:text-secondary hover:bg-gray-50"
            }`}
          >
            Home
          </Link>
          <Link
            href="/products"
            className={`px-3 py-1.5 rounded-full transition-colors ${
              pathname?.startsWith("/products") ? "bg-[#eef6ee] text-secondary font-black" : "font-semibold hover:text-secondary hover:bg-gray-50"
            }`}
          >
            Products
          </Link>
          <Link
            href="/services"
            className={`px-3 py-1.5 rounded-full transition-colors ${
              pathname?.startsWith("/services") ? "bg-[#eef6ee] text-secondary font-black" : "font-semibold hover:text-secondary hover:bg-gray-50"
            }`}
          >
            Services
          </Link>
          <Link
            href="/about"
            className={`px-3 py-1.5 rounded-full transition-colors ${
              pathname?.startsWith("/about") ? "bg-[#eef6ee] text-secondary font-black" : "font-semibold hover:text-secondary hover:bg-gray-50"
            }`}
          >
            About
          </Link>
          <Link
            href="/contact"
            className={`px-3 py-1.5 rounded-full transition-colors ${
              pathname?.startsWith("/contact") ? "bg-[#eef6ee] text-secondary font-black" : "font-semibold hover:text-secondary hover:bg-gray-50"
            }`}
          >
            Contact
          </Link>
        </div>

        {/* Actions - ACCOUNT ON RIGHT ON MOBILE, CART+ACCOUNT ON DESKTOP */}
        <div className="flex items-center gap-4 md:gap-6 z-50">
          
          {user ? (
            <Link href="/account" className="flex items-center gap-2 text-[#222222] hover:text-primary transition-colors">
              <div className="w-8 h-8 md:w-8 md:h-8 rounded-full bg-secondary text-white flex items-center justify-center">
                <FontAwesomeIcon icon={faUser} className="text-sm" />
              </div>
              <span className="hidden md:block text-sm font-black uppercase tracking-widest">Account</span>
            </Link>
          ) : (
            <Link href="/login" className="flex items-center gap-2 text-[#222222] hover:text-primary transition-colors">
              <div className="w-8 h-8 md:w-8 md:h-8 rounded-full bg-secondary text-white flex items-center justify-center">
                <FontAwesomeIcon icon={faUser} className="text-sm" />
              </div>
              <span className="hidden md:block text-sm font-black uppercase tracking-widest">Sign In</span>
            </Link>
          )}

          {/* Cart Icon - HIDDEN ON MOBILE HEADER, MOVED TO MENU */}
          <Link href="/cart" className="hidden md:block relative p-2 transition-colors text-[#222222] hover:text-gray-600">
            <FontAwesomeIcon icon={faShoppingCart} className="text-xl" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-secondary text-secondary-foreground text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>


      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-white text-[#1B2B22] absolute top-full left-0 right-0 shadow-xl border-t border-[#E5DAC3] py-4 px-5 pb-20 flex flex-col gap-3 max-h-[calc(100vh-72px)] overflow-y-auto animate-in slide-in-from-top">
          <Link href="/" onClick={() => setIsMobileMenuOpen(false)} className="py-2 border-b border-[#E5DAC3]/60 font-semibold">Home</Link>
          <Link href="/products?vertical=farm" onClick={() => setIsMobileMenuOpen(false)} className="py-2 border-b border-[#E5DAC3]/60 text-[#174D32] font-black">Fresh Farm</Link>
          <Link href="/products?vertical=meat" onClick={() => setIsMobileMenuOpen(false)} className="py-2 border-b border-[#E5DAC3]/60 text-[#174D32] font-black">Fresh Meat</Link>
          <Link href="/categories" onClick={() => setIsMobileMenuOpen(false)} className="py-2 border-b border-[#E5DAC3]/60 font-bold text-[#1B2B22]">All Categories</Link>

          {/* Fresh Farm Categories */}
          {farmCategories.length > 0 && (
            <div className="rounded-2xl border border-[#E5DAC3] bg-[#FAF6EE] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#174D32] flex items-center gap-2">
                  <span className="w-1 h-3.5 rounded-full bg-[#174D32]" />
                  Fresh Farm Categories
                </p>
                <Link
                  href="/products?vertical=farm"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-[11px] font-bold text-[#174D32] flex items-center gap-1 shrink-0 hover:underline"
                >
                  View All <FontAwesomeIcon icon={faArrowRight} className="text-[9px]" />
                </Link>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {farmCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/products?vertical=farm&category=${encodeURIComponent(cat.name)}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-white border border-[#E5DAC3]/70 shadow-xs active:scale-95 transition-all text-center"
                  >
                    <div className="w-12 h-12 bg-[#FAF6EE] rounded-xl flex items-center justify-center text-[#174D32] relative overflow-hidden border border-[#E5DAC3]/60">
                      {cat.image_url || cat.image ? (
                        <SafeNavCategoryImage
                          src={normalizeCategoryImageUrl(cat.image_url || cat.image)}
                          alt={cat.name}
                        />
                      ) : (
                        <FontAwesomeIcon icon={faBox} size="xs" />
                      )}
                    </div>
                    <span className="text-[10px] font-extrabold leading-tight text-[#1B2B22] line-clamp-2 w-full">
                      {cat.name}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Fresh Meat Categories */}
          {meatCategories.length > 0 && (
            <div className="rounded-2xl border border-[#E5DAC3] bg-[#FAF6EE] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#174D32] flex items-center gap-2">
                  <span className="w-1 h-3.5 rounded-full bg-[#174D32]" />
                  Fresh Meat Categories
                </p>
                <Link
                  href="/products?vertical=meat"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-[11px] font-bold text-[#174D32] flex items-center gap-1 shrink-0 hover:underline"
                >
                  View All <FontAwesomeIcon icon={faArrowRight} className="text-[9px]" />
                </Link>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {meatCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/products?vertical=meat&category=${encodeURIComponent(cat.name)}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-white border border-[#E5DAC3]/70 shadow-xs active:scale-95 transition-all text-center"
                  >
                    <div className="w-12 h-12 bg-[#FAF6EE] rounded-xl flex items-center justify-center text-[#174D32] relative overflow-hidden border border-[#E5DAC3]/60">
                      {cat.image_url || cat.image ? (
                        <SafeNavCategoryImage
                          src={normalizeCategoryImageUrl(cat.image_url || cat.image)}
                          alt={cat.name}
                        />
                      ) : (
                        <FontAwesomeIcon icon={faBox} size="xs" />
                      )}
                    </div>
                    <span className="text-[10px] font-extrabold leading-tight text-[#1B2B22] line-clamp-2 w-full">
                      {cat.name}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <Link href="/services" onClick={() => setIsMobileMenuOpen(false)} className="py-2 border-b border-[#E5DAC3]/60">Services</Link>
          <Link href="/about" onClick={() => setIsMobileMenuOpen(false)} className="py-2 border-b border-[#E5DAC3]/60">About Us</Link>
          <Link href="/contact" onClick={() => setIsMobileMenuOpen(false)} className="py-2 border-b border-[#E5DAC3]/60">Contact</Link>
          <Link 
            href="/cart" 
            onClick={() => setIsMobileMenuOpen(false)} 
            className="py-2 border-b border-[#E5DAC3]/60 flex items-center justify-between"
          >
            <span className="flex items-center gap-3 text-[#174D32] font-black">
              <FontAwesomeIcon icon={faShoppingCart} />
              MY CART
            </span>
            {cartCount > 0 && (
              <span className="bg-[#174D32] text-white text-[10px] font-bold w-6 h-6 flex items-center justify-center rounded-full">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      )}
    </nav>
  );
}
