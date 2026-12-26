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
  line1: string;
  line2: string;
  href: string;
  image: string;
  bgClass: string;
  borderClass: string;
  activeRingClass: string;
  titleColorClass: string;
  btnBgClass: string;
}> = [
  {
    key: "farm",
    line1: "Fresh Farm",
    line2: "Products",
    href: "/products?vertical=farm",
    image: "/categories/card-fresh-farm.jpg",
    bgClass: "bg-[#E8F5DF]",
    borderClass: "border-[#CFE8BE] hover:border-[#2F6B3F]",
    activeRingClass: "ring-2 ring-[#2F6B3F] border-[#2F6B3F] shadow-lg",
    titleColorClass: "text-[#14451F]",
    btnBgClass: "bg-[#1D6D2C]",
  },
  {
    key: "meat",
    line1: "Fresh Meat",
    line2: "Products",
    href: "/products?vertical=meat",
    image: "/categories/card-fresh-meat.jpg",
    bgClass: "bg-[#FCE4E4]",
    borderClass: "border-[#F7CACA] hover:border-[#B91C1C]",
    activeRingClass: "ring-2 ring-[#B91C1C] border-[#B91C1C] shadow-lg",
    titleColorClass: "text-[#5C1414]",
    btnBgClass: "bg-[#B91C1C]",
  },
];

/**
 * Shared 50/50 illustrated split cards for Fresh Farm Products and Fresh Meat Products.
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
            className={`group relative overflow-hidden rounded-2xl md:rounded-3xl border transition-all duration-300 shadow-sm hover:shadow-xl active:scale-[0.99] min-h-[116px] sm:min-h-[155px] md:min-h-[195px] flex items-center ${card.bgClass} ${
              isActive ? card.activeRingClass : card.borderClass
            } ${isDimmed ? "opacity-75 hover:opacity-100" : ""}`}
          >
            {/* Background Studio Photo */}
            <Image
              src={card.image}
              alt={`${card.line1} ${card.line2}`}
              fill
              className="object-cover object-right group-hover:scale-105 transition-transform duration-500"
              sizes="(max-width: 768px) 50vw, 600px"
              unoptimized
            />

            {/* Soft Left Gradient to ensure crisp text readability on narrow screens */}
            <div
              className={`absolute inset-0 pointer-events-none ${
                card.key === "farm"
                  ? "bg-gradient-to-r from-[#E8F5DF]/95 via-[#E8F5DF]/70 to-transparent"
                  : "bg-gradient-to-r from-[#FCE4E4]/95 via-[#FCE4E4]/70 to-transparent"
              }`}
            />

            {/* Active Check Badge (when filtering on /products) */}
            {isActive && (
              <span
                className={`absolute top-2.5 right-2.5 z-20 w-6 h-6 rounded-full text-white flex items-center justify-center text-[10px] shadow-md ${card.btnBgClass}`}
              >
                <FontAwesomeIcon icon={faCheck} />
              </span>
            )}

            {/* Left Text & Arrow Button */}
            <div className="relative z-10 p-3.5 sm:p-5 md:p-8 flex flex-col justify-between gap-2.5 sm:gap-4 max-w-[65%]">
              <h3
                className={`text-[15px] sm:text-xl md:text-3xl font-black leading-[1.1] tracking-tight ${card.titleColorClass}`}
              >
                {card.line1}
                <br />
                {card.line2}
              </h3>

              <div
                className={`w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 rounded-full ${card.btnBgClass} text-white flex items-center justify-center shadow-md group-hover:translate-x-1 transition-transform`}
              >
                <FontAwesomeIcon icon={faArrowRight} className="text-[11px] sm:text-xs md:text-sm" />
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
              className="text-left w-full"
            >
              {inner}
            </button>
          );
        }

        return (
          <Link key={card.key} href={card.href} className="block w-full">
            {inner}
          </Link>
        );
      })}
    </div>
  );
}
