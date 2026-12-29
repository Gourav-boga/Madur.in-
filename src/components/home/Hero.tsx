"use client";

import Link from "next/link";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, EffectFade, Pagination } from "swiper/modules";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faLeaf, faCalendarCheck, faTruckFast } from "@fortawesome/free-solid-svg-icons";
import { useSubscription } from "@/context/SubscriptionContext";

import "swiper/css";
import "swiper/css/effect-fade";
import "swiper/css/pagination";

import { useState, useEffect } from "react";

interface HeroSlide {
  id?: string | number;
  image_url: string;
  title?: string;
  subtitle?: string;
  target_url?: string;
  cta_label?: string;
}

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    image_url: "/hero/banner-fresh-farm.jpg",
    title: "Fresh Farm, Delivered Pure",
    target_url: "/products?vertical=farm",
    cta_label: "Shop Fresh Farm",
  },
  {
    image_url: "/hero/banner-fresh-meat.jpg",
    title: "Fresh Meat, Delivered Fresh",
    target_url: "/products?vertical=meat",
    cta_label: "Shop Fresh Meat",
  },
  {
    image_url: "/hero/hero-1.png",
    title: "Pure Ghee & Wood Pressed Oils",
    target_url: "/products",
    cta_label: "Shop Now",
  },
];

export default function Hero() {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const { openSubscriptionModal } = useSubscription();

  useEffect(() => {
    async function fetchHeroSlides() {
      try {
        const res = await fetch("/api/heroSlides", { cache: "no-store" });
        if (!res.ok) throw new Error("API Failed");
        const data = await res.json();

        if (Array.isArray(data) && data.length > 0) {
          setSlides(data);
        } else {
          setSlides(FALLBACK_SLIDES);
        }
      } catch {
        console.warn("Could not fetch hero slides, using defaults.");
        setSlides(FALLBACK_SLIDES);
      } finally {
        setLoading(false);
      }
    }

    fetchHeroSlides();
  }, []);

  if (loading) {
    return (
      <div className="md:container md:pt-2">
        <div className="w-full h-[200px] md:h-[420px] md:rounded-3xl bg-gray-100 p-4 flex items-center justify-center text-secondary font-black uppercase tracking-[0.4em] text-xs md:text-sm">
          Madur Freshness Loading...
        </div>
      </div>
    );
  }

  return (
    <section className="md:container md:pt-2">
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-6 lg:items-stretch">
        {/* Main 16:9 Hero Carousel (Full-bleed on mobile, crisp framed spotlight on desktop so Store cards stay above the fold) */}
        <div className="lg:col-span-8 relative w-full aspect-[16/9] md:rounded-3xl overflow-hidden bg-gray-100 md:shadow-lg md:border md:border-gray-200/70">
          <Swiper
            modules={[Autoplay, EffectFade, Pagination]}
            effect="fade"
            autoplay={{
              delay: 5000,
              disableOnInteraction: false,
            }}
            pagination={{ clickable: true }}
            loop={slides.length > 1}
            className="w-full h-full hero-swiper"
          >
            {slides.map((slide, index) => {
              const href = slide.target_url || "/products";
              const ctaLabel = slide.cta_label || "Shop Now";

              return (
                <SwiperSlide key={slide.id ?? index} className="relative w-full h-full">
                  <Link href={href} className="block relative w-full h-full cursor-pointer">
                    <Image
                      src={slide.image_url}
                      alt={slide.title || `Hero Banner ${index + 1}`}
                      fill
                      className="object-cover object-center"
                      priority={index === 0}
                      sizes="(max-width: 1024px) 100vw, 800px"
                      unoptimized
                    />
                  </Link>

                  <div className="container absolute inset-0 z-10 h-full flex items-end px-4 sm:px-10 md:px-10 pb-3 sm:pb-6 md:pb-7 pointer-events-none">
                    <div className="pointer-events-auto">
                      <Link
                        href={href}
                        className="group bg-secondary text-white font-black px-3 py-1.5 sm:px-6 sm:py-3 md:px-6 md:py-3 rounded-lg sm:rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.3)] hover:bg-[#174D32] hover:shadow-[0_15px_35px_rgba(0,0,0,0.4)] transition-all flex items-center gap-2 sm:gap-3 w-fit active:scale-95 border border-white/20"
                      >
                        <div className="w-5 h-5 sm:w-8 sm:h-8 bg-white/20 rounded-full flex items-center justify-center text-white group-hover:bg-white group-hover:text-secondary transition-colors">
                          <FontAwesomeIcon icon={faArrowRight} className="text-[8px] sm:text-xs" />
                        </div>
                        <span className="text-[10px] sm:text-sm font-black uppercase tracking-wider md:tracking-widest">
                          {ctaLabel}
                        </span>
                      </Link>
                    </div>
                  </div>
                </SwiperSlide>
              );
            })}
          </Swiper>
        </div>

        {/* Desktop Companion Panel (Balances Hero height cleanly & surfaces Key Offerings above the fold) */}
        <div className="hidden lg:flex lg:col-span-4 flex-col justify-between gap-4">
          <div className="flex-1 rounded-3xl bg-[#174D32] text-white p-6 flex flex-col justify-between shadow-lg relative overflow-hidden">
            <div className="space-y-2 relative z-10">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest bg-white/15 px-3 py-1 rounded-full text-emerald-100">
                <FontAwesomeIcon icon={faLeaf} />
                Daily Subscriptions
              </span>
              <h2 className="text-2xl font-black leading-tight">
                Pure Farm Milk &amp; Staples Every Morning
              </h2>
              <p className="text-xs text-emerald-100/85 font-medium leading-relaxed">
                Subscribe once and get farm-fresh milk delivered directly to your doorstep.
              </p>
            </div>
            <button
              type="button"
              onClick={openSubscriptionModal}
              className="mt-4 w-full bg-[#E9CF6A] hover:bg-[#dfc150] text-black font-black py-3 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-widest cursor-pointer"
            >
              <span>Subscribe Now</span>
              <FontAwesomeIcon icon={faArrowRight} />
            </button>
          </div>

          <div className="rounded-3xl bg-[#fdf0f0] border-2 border-[#EFC7C4] p-5 flex items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#B91C1C]">
                <FontAwesomeIcon icon={faCalendarCheck} />
                <span>Fresh Meat Schedule</span>
              </div>
              <p className="text-sm font-black text-[#5C1414] leading-snug">
                Sundays &amp; Special Days · Morning Deliveries
              </p>
              <p className="text-xs font-semibold text-[#7f1d1d]/80 flex items-center gap-1.5">
                <FontAwesomeIcon icon={faTruckFast} />
                <span>Select community &amp; date at checkout</span>
              </p>
            </div>
            <Link
              href="/products?vertical=meat"
              className="w-10 h-10 rounded-full bg-[#B91C1C] text-white flex items-center justify-center shadow-md hover:scale-105 transition-transform shrink-0"
              aria-label="Browse Fresh Meat"
            >
              <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
