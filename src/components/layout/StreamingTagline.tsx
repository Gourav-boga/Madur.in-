"use client";

import { usePathname } from "next/navigation";

const ANNOUNCEMENT_TEXT =
  "100% NATURAL • FARM FRESH • PURE & HEALTHY | QUALITY HOMEMADE PRODUCTS • MADE WITH CARE | PURE HONEY • HOMEMADE GHEE • NATURAL GOODNESS | FRESHNESS YOU CAN TRUST • QUALITY YOU DESERVE";

export default function StreamingTagline() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <div
      className={`block bg-[#174D32] text-white overflow-hidden whitespace-nowrap transition-colors ${
        isHome ? "py-1" : "py-0.5"
      }`}
    >
      <div className="flex items-center">
        <div className="animate-marquee inline-block">
          <span className="px-6 text-xs font-black uppercase tracking-widest text-white shadow-sm">
            {ANNOUNCEMENT_TEXT}
          </span>
          <span className="px-6 text-xs font-black uppercase tracking-widest text-white shadow-sm">
            {ANNOUNCEMENT_TEXT}
          </span>
        </div>
      </div>
    </div>
  );
}
