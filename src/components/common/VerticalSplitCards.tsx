"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCheck } from "@fortawesome/free-solid-svg-icons";

interface VerticalSplitCardsProps {
  /** Active filter on /products ('all' | 'farm' | 'meat'); omit on Home & Categories */
  activeVertical?: "all" | "farm" | "meat";
  /** Optional click handler for filter mode; when omitted, cards navigate via Link */
  onSelectVertical?: (vertical: "farm" | "meat") => void;
}

const CARDS: Array<{
  key: "farm" | "meat";
  badge: string;
  line1: string;
  line2: string;
  description: string;
  image: string;
  href: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
  activeRingClass: string;
  titleColorClass: string;
  descColorClass: string;
  btnBgClass: string;
}> = [
  {
    key: "farm",
    badge: "100% Natural",
    line1: "Fresh Farm",
    line2: "Products",
    description: "Honey, Ghee, Oils, Snacks, Groceries, Vegetables & Fruits",
    image: "/categories/card-fresh-farm.jpg",
    href: "/products?vertical=farm",
    bgClass: "bg-gradient-to-br from-[#E8F5DF] to-[#f4fbef]",
    borderClass: "border-2 border-[#CFE8BE] hover:border-[#1D6D2C]",
    badgeClass: "text-[#1D6D2C] bg-white/90 border border-[#CFE8BE]",
    activeRingClass: "ring-2 ring-[#1D6D2C] border-2 border-[#1D6D2C] shadow-lg",
    titleColorClass: "text-[#14451F]",
    descColorClass: "text-[#285e33]",
    btnBgClass: "bg-[#1D6D2C]",
  },
  {
    key: "meat",
    badge: "Hygienic Cuts",
    line1: "Fresh Meat",
    line2: "Products",
    description: "Chicken, Goat Cuts, Pottelu Cuts & Boneless Only",
    image: "/categories/card-fresh-meat.jpg",
    href: "/products?vertical=meat",
    bgClass: "bg-gradient-to-br from-[#FCE4E4] to-[#fff4f4]",
    borderClass: "border-2 border-[#F7CACA] hover:border-[#B91C1C]",
    badgeClass: "text-[#B91C1C] bg-white/90 border border-[#F7CACA]",
    activeRingClass: "ring-2 ring-[#B91C1C] border-2 border-[#B91C1C] shadow-lg",
    titleColorClass: "text-[#5C1414]",
    descColorClass: "text-[#7f1d1d]",
    btnBgClass: "bg-[#B91C1C]",
  },
];

/**
 * Shared 50/50 split entry cards for Fresh Farm Products and Fresh Meat Products.
 */
export default function VerticalSplitCards({
  activeVertical,
  onSelectVertical,
}: VerticalSplitCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-6">
      {CARDS.map((card) => {
        const isActive = activeVertical === card.key;
        const isDimmed =
          activeVertical && activeVertical !== "all" && activeVertical !== card.key;

        const inner = (
          <div
            className={`group relative overflow-hidden rounded-2xl md:rounded-3xl transition-all duration-300 shadow-sm hover:shadow-xl active:scale-[0.99] p-4 sm:p-6 md:p-8 min-h-[195px] sm:min-h-[225px] md:min-h-[255px] h-full flex flex-col justify-between gap-2 ${card.bgClass} ${
              isActive ? card.activeRingClass : card.borderClass
            } ${isDimmed ? "opacity-75 hover:opacity-100" : ""}`}
          >
            {/* Active Check Badge (when filtering) */}
            {isActive && (
              <span
                className={`absolute top-3 right-3 z-20 w-6 h-6 rounded-full text-white flex items-center justify-center text-[10px] shadow-md ${card.btnBgClass}`}
              >
                <FontAwesomeIcon icon={faCheck} />
              </span>
            )}

            {/* Top Content: Pill Badge + Title + Description */}
            <div className="relative z-10 space-y-1.5 sm:space-y-2">
              <span
                className={`inline-block text-[11px] sm:text-xs font-black px-2.5 py-0.5 rounded-full ${card.badgeClass}`}
              >
                {card.badge}
              </span>

              <h3
                className={`text-lg sm:text-2xl md:text-3xl font-black leading-[1.1] tracking-tight ${card.titleColorClass}`}
              >
                {card.line1}
                <br />
                {card.line2}
              </h3>

              <p
                className={`text-[11px] sm:text-xs md:text-sm font-semibold leading-snug ${card.descColorClass}`}
              >
                {card.description}
              </p>
            </div>

            {/* Bottom Row: Arrow CTA + Real Studio Image */}
            <div className="relative z-10 flex items-end justify-between gap-1 pt-1">
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full ${card.btnBgClass} text-white flex items-center justify-center shadow-md group-hover:translate-x-1 transition-transform shrink-0 mb-0.5`}
              >
                <FontAwesomeIcon icon={faArrowRight} className="text-xs md:text-sm" />
              </div>

              <div
                className="relative w-24 h-20 sm:w-36 sm:h-24 md:w-48 md:h-32 -mr-2 -mb-2 sm:-mr-3 sm:-mb-3 md:-mr-4 md:-mb-4 shrink-0 overflow-hidden pointer-events-none"
                style={{
                  WebkitMaskImage:
                    "radial-gradient(ellipse 92% 88% at 62% 62%, #000 62%, transparent 98%)",
                  maskImage:
                    "radial-gradient(ellipse 92% 88% at 62% 62%, #000 62%, transparent 98%)",
                }}
              >
                <Image
                  src={card.image}
                  alt={`${card.line1} ${card.line2}`}
                  fill
                  className="object-cover object-[88%_72%] group-hover:scale-105 transition-transform duration-500"
                  sizes="(max-width: 640px) 120px, (max-width: 1024px) 180px, 240px"
                  unoptimized
                />
              </div>
            </div>
          </div>
        );

        if (onSelectVertical) {
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onSelectVertical(card.key)}
              className="text-left w-full h-full"
            >
              {inner}
            </button>
          );
        }

        return (
          <Link key={card.key} href={card.href} className="block w-full h-full">
            {inner}
          </Link>
        );
      })}
    </div>
  );
}
