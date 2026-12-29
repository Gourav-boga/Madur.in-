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
  badge?: string;
  line1: string;
  line2: string;
  description: string;
  image: string;
  href: string;
  bgClass: string;
  fadeFromClass: string;
  borderClass: string;
  badgeClass: string;
  activeRingClass: string;
  titleColorClass: string;
  descColorClass: string;
  btnBgClass: string;
}> = [
  {
    key: "farm",
    line1: "Fresh Farm",
    line2: "Products",
    description: "Honey, Ghee, Oils, Snacks, Groceries, Vegetables & Fruits",
    image: "/categories/card-fresh-farm.jpg",
    href: "/products?vertical=farm",
    bgClass: "bg-[#DCEAD0]",
    fadeFromClass: "from-[#DCEAD0]",
    borderClass: "border-2 border-[#C5DDB3] hover:border-[#1D6D2C]",
    badgeClass: "text-[#1D6D2C] bg-white/90 border border-[#C5DDB3]",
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
    bgClass: "bg-[#F7DCDA]",
    fadeFromClass: "from-[#F7DCDA]",
    borderClass: "border-2 border-[#EFC7C4] hover:border-[#B91C1C]",
    badgeClass: "text-[#B91C1C] bg-white/90 border border-[#EFC7C4]",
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
            className={`group relative overflow-hidden rounded-2xl md:rounded-3xl transition-all duration-300 shadow-sm hover:shadow-xl md:hover:-translate-y-0.5 active:scale-[0.99] p-4 sm:p-6 md:p-6 lg:p-7 min-h-[225px] sm:min-h-[250px] md:min-h-[200px] lg:min-h-[220px] h-full flex flex-col justify-between ${card.bgClass} ${
              isActive ? card.activeRingClass : card.borderClass
            } ${isDimmed ? "opacity-75 hover:opacity-100" : ""}`}
          >
            {/* Photo Layer: bottom strip on mobile, full-height right showcase on desktop */}
            <div className="vertical-card-photo-mask absolute inset-x-0 bottom-0 h-[135px] sm:h-[160px] md:inset-x-auto md:inset-y-0 md:right-0 md:w-[54%] lg:w-[52%] md:h-full pointer-events-none">
              <Image
                src={card.image}
                alt={`${card.line1} ${card.line2}`}
                fill
                className="object-cover object-right-bottom md:object-[82%_52%] group-hover:scale-105 transition-transform duration-500"
                sizes="(max-width: 640px) 220px, (max-width: 1024px) 360px, 420px"
                unoptimized
              />
              <div
                className={`md:hidden absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r ${card.fadeFromClass} via-transparent to-transparent opacity-70`}
              />
            </div>

            {/* Active Check Badge (when filtering) */}
            {isActive && (
              <span
                className={`absolute top-3 right-3 z-20 w-6 h-6 rounded-full text-white flex items-center justify-center text-[10px] shadow-md ${card.btnBgClass}`}
              >
                <FontAwesomeIcon icon={faCheck} />
              </span>
            )}

            {/* Content Column: full width top on mobile, crisp left 54% column on desktop */}
            <div className="relative z-10 space-y-1.5 sm:space-y-2 pb-24 sm:pb-24 md:pb-0 md:max-w-[55%]">
              {(card.badge || true) && (
                <div className="min-h-[22px] md:min-h-[24px] flex items-center">
                  {card.badge ? (
                    <span
                      className={`inline-block text-[11px] sm:text-xs font-black px-2.5 py-0.5 rounded-full ${card.badgeClass}`}
                    >
                      {card.badge}
                    </span>
                  ) : null}
                </div>
              )}

              <h3
                className={`text-lg sm:text-2xl md:text-[26px] lg:text-3xl font-black leading-[1.1] tracking-tight ${card.titleColorClass}`}
              >
                {card.line1}
                <br />
                {card.line2}
              </h3>

              <p
                className={`text-[11px] sm:text-xs md:text-sm font-semibold leading-snug max-w-[95%] ${card.descColorClass}`}
              >
                {card.description}
              </p>
            </div>

            {/* Arrow CTA (bottom-left) */}
            <div className="relative z-10 flex items-center gap-3 md:mt-5">
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full ${card.btnBgClass} text-white flex items-center justify-center shadow-md group-hover:translate-x-1 transition-transform shrink-0`}
              >
                <FontAwesomeIcon icon={faArrowRight} className="text-xs md:text-sm" />
              </div>
              <span
                className={`hidden md:inline-block text-xs font-black uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity ${card.titleColorClass}`}
              >
                Browse Now
              </span>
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
