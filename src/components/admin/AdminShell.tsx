"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faBars,
  faTimes,
  faHome,
  faShoppingBag,
  faBox,
  faLayerGroup,
  faSync,
  faClipboardList,
  faMapMarkerAlt,
  faCalendarAlt,
  faImages,
  faUsers,
  faQuoteLeft,
  faCog,
  faSignOutAlt,
  faExternalLinkAlt,
  faDrumstickBite,
} from "@fortawesome/free-solid-svg-icons";

interface NavItem {
  label: string;
  href: string;
  icon: IconDefinition;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Operations",
    items: [
      { label: "Dashboard", href: "/admin", icon: faHome },
      { label: "Orders", href: "/admin/orders", icon: faShoppingBag },
      { label: "Products", href: "/admin/products", icon: faBox },
      { label: "Categories", href: "/admin/categories", icon: faLayerGroup },
      { label: "Subscriptions", href: "/admin/subscriptions", icon: faSync },
      { label: "Inventory", href: "/admin/inventory", icon: faClipboardList },
    ],
  },
  {
    title: "Fresh Meat",
    items: [
      { label: "Meat Locations", href: "/admin/locations", icon: faMapMarkerAlt },
      { label: "Meat Delivery Dates", href: "/admin/meat-dates", icon: faCalendarAlt },
    ],
  },
  {
    title: "Storefront & Settings",
    items: [
      { label: "Hero Banners", href: "/admin/hero", icon: faImages },
      { label: "Team Manager", href: "/admin/team", icon: faUsers },
      { label: "Review Board", href: "/admin/reviews", icon: faQuoteLeft },
      { label: "Global Settings", href: "/admin/settings", icon: faCog },
    ],
  },
];

function getActiveTitle(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "") || "/admin";
  if (clean === "/admin") return "Dashboard";
  if (clean.startsWith("/admin/orders/")) return "Order Details";
  if (clean === "/admin/orders") return "Orders";
  if (clean.startsWith("/admin/subscriptions/")) return "Subscriber Account";
  if (clean === "/admin/subscriptions") return "Subscriptions";
  if (clean.startsWith("/admin/products")) return "Products";
  if (clean.startsWith("/admin/categories")) return "Categories";
  if (clean.startsWith("/admin/inventory")) return "Inventory";
  if (clean.startsWith("/admin/locations")) return "Meat Locations";
  if (clean.startsWith("/admin/meat-dates")) return "Meat Delivery Dates";
  if (clean.startsWith("/admin/hero")) return "Hero Banners";
  if (clean.startsWith("/admin/team")) return "Team Manager";
  if (clean.startsWith("/admin/reviews")) return "Review Board";
  if (clean.startsWith("/admin/settings")) return "Global Settings";
  return "Admin Panel";
}

function isRouteActive(pathname: string, href: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/admin";
  if (href === "/admin") return clean === "/admin";
  return clean === href || clean.startsWith(`${href}/`);
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/admin";
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const handleLogout = () => {
    sessionStorage.removeItem("isAdminAuthenticated");
    localStorage.removeItem("isAdminAuthenticated");
    router.push("/admin/login");
  };

  const pageTitle = getActiveTitle(pathname);

  const renderNavContent = (onNavigate?: () => void) => (
    <>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all ${
                      active
                        ? "bg-[#174D32] text-white shadow-sm"
                        : "text-gray-700 hover:bg-emerald-50 hover:text-[#174D32]"
                    }`}
                  >
                    <FontAwesomeIcon
                      icon={item.icon}
                      className={`w-4 text-center shrink-0 ${
                        active ? "text-white" : "text-gray-400"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-gray-100 space-y-1.5 shrink-0">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-100 transition-all"
        >
          <FontAwesomeIcon icon={faExternalLinkAlt} className="w-4 text-center text-gray-400" />
          <span>View Storefront</span>
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 transition-all cursor-pointer"
        >
          <FontAwesomeIcon icon={faSignOutAlt} className="w-4 text-center" />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  const isMeatActive =
    isRouteActive(pathname, "/admin/meat-dates") ||
    isRouteActive(pathname, "/admin/locations");

  return (
    <div className="min-h-screen bg-accent/30 flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Persistent Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 sticky top-0 h-screen bg-white border-r border-gray-200/80 z-30 no-print print:hidden">
        <div className="px-5 py-5 border-b border-gray-100 shrink-0">
          <Link href="/admin" className="block">
            <span className="text-2xl font-black tracking-tight text-[#174D32]">MADUR.IN</span>
            <span className="block text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 mt-0.5">
              Admin Portal
            </span>
          </Link>
        </div>
        {renderNavContent()}
      </aside>

      {/* Mobile & Tablet Sticky Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-gray-200 px-3 flex items-center justify-between gap-2 no-print print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open admin menu"
            className="w-10 h-10 rounded-xl bg-gray-100 text-gray-800 hover:bg-gray-200 flex items-center justify-center shrink-0 transition-colors"
          >
            <FontAwesomeIcon icon={faBars} />
          </button>
          <span className="font-black text-base text-gray-900 truncate">{pageTitle}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3 rounded-xl bg-emerald-50 text-[#174D32] text-xs font-black flex items-center gap-1.5 hover:bg-emerald-100 transition-colors"
          >
            <FontAwesomeIcon icon={faExternalLinkAlt} className="text-[10px]" />
            <span>Store</span>
          </a>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print print:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl flex flex-col z-10">
            <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
              <Link href="/admin" onClick={() => setDrawerOpen(false)} className="block">
                <span className="text-xl font-black tracking-tight text-[#174D32]">MADUR.IN</span>
                <span className="block text-[9px] font-black uppercase tracking-[0.22em] text-gray-400">
                  Admin Portal
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close admin menu"
                className="w-9 h-9 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 flex items-center justify-center"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
            {renderNavContent(() => setDrawerOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 pb-24 lg:pb-8">{children}</div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Admin quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-gray-200 px-1 py-1.5 grid grid-cols-5 gap-0.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] no-print print:hidden"
      >
        <Link
          href="/admin"
          className={`flex flex-col items-center justify-center gap-1 py-1 rounded-xl text-[10px] font-black transition-colors ${
            isRouteActive(pathname, "/admin") ? "text-[#174D32] bg-emerald-50" : "text-gray-500"
          }`}
        >
          <FontAwesomeIcon icon={faHome} className="text-sm" />
          <span>Home</span>
        </Link>

        <Link
          href="/admin/orders"
          className={`flex flex-col items-center justify-center gap-1 py-1 rounded-xl text-[10px] font-black transition-colors ${
            isRouteActive(pathname, "/admin/orders") ? "text-[#174D32] bg-emerald-50" : "text-gray-500"
          }`}
        >
          <FontAwesomeIcon icon={faShoppingBag} className="text-sm" />
          <span>Orders</span>
        </Link>

        <Link
          href="/admin/products"
          className={`flex flex-col items-center justify-center gap-1 py-1 rounded-xl text-[10px] font-black transition-colors ${
            isRouteActive(pathname, "/admin/products") ? "text-[#174D32] bg-emerald-50" : "text-gray-500"
          }`}
        >
          <FontAwesomeIcon icon={faBox} className="text-sm" />
          <span>Products</span>
        </Link>

        <Link
          href="/admin/meat-dates"
          className={`flex flex-col items-center justify-center gap-1 py-1 rounded-xl text-[10px] font-black transition-colors ${
            isMeatActive ? "text-[#174D32] bg-emerald-50" : "text-gray-500"
          }`}
        >
          <FontAwesomeIcon icon={faDrumstickBite} className="text-sm" />
          <span>Meat</span>
        </Link>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className={`flex flex-col items-center justify-center gap-1 py-1 rounded-xl text-[10px] font-black transition-colors ${
            drawerOpen ? "text-[#174D32] bg-emerald-50" : "text-gray-500"
          }`}
        >
          <FontAwesomeIcon icon={faBars} className="text-sm" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
