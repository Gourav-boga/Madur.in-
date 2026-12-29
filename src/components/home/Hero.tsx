"use client";

import Link from "next/link";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, EffectFade, Pagination } from "swiper/modules";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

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
      <div className="w-full aspect-[16/9] bg-gray-100 flex items-center justify-center text-secondary font-black uppercase tracking-[0.4em] text-xs md:text-sm">
        Madur Freshness Loading...
      </div>
    );
  }

  return (
    <section className="relative w-full aspect-[16/9] overflow-hidden bg-gray-100">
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
          const hasBakedInCta = /banner-fresh-(farm|meat)/i.test(slide.image_url || "");

          return (
            <SwiperSlide key={slide.id ?? index} className="relative w-full h-full">
              <Link href={href} className="block relative w-full h-full cursor-pointer">
                <Image
                  src={slide.image_url}
                  alt={slide.title || `Hero Banner ${index + 1}`}
                  fill
                  className="object-cover object-center"
                  priority={index === 0}
                  sizes="100vw"
                  unoptimized
                />
              </Link>

              {!hasBakedInCta && (
                <div className="container absolute inset-0 z-10 h-full flex items-end px-4 sm:px-12 md:px-20 pb-3 sm:pb-6 md:pb-8 lg:pb-10 pointer-events-none">
                  <div className="pointer-events-auto">
                    <Link
                      href={href}
                      className="group bg-secondary text-white font-black px-3 py-1.5 sm:px-7 sm:py-3.5 md:px-8 md:py-4 rounded-lg sm:rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.3)] hover:bg-[#174D32] hover:shadow-[0_15px_35px_rgba(0,0,0,0.4)] transition-all flex items-center gap-2 sm:gap-4 w-fit active:scale-95 border border-white/20"
                    >
                      <div className="w-5 h-5 sm:w-8 sm:h-8 md:w-10 md:h-10 bg-white/20 rounded-full flex items-center justify-center text-white group-hover:bg-white group-hover:text-secondary transition-colors">
                        <FontAwesomeIcon icon={faArrowRight} className="text-[8px] sm:text-xs md:text-sm" />
                      </div>
                      <span className="text-[10px] sm:text-sm md:text-base font-black uppercase tracking-wider md:tracking-widest">
                        {ctaLabel}
                      </span>
                    </Link>
                  </div>
                </div>
              )}
            </SwiperSlide>
          );
        })}
      </Swiper>
    </section>
  );
}
