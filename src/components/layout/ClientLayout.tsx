"use client";

import { CartProvider } from "@/context/CartContext";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import WhatsAppButton from "@/components/common/WhatsAppButton";
import BottomNavigation from "@/components/layout/BottomNavigation";
import CartToast from "@/components/common/CartToast";
import { usePathname } from "next/navigation";
import { SubscriptionProvider } from "@/context/SubscriptionContext";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isAdmin = pathname?.startsWith("/admin");

  if (isAdmin) {
    return (
      <CartProvider>
        <main className="min-h-screen bg-accent/30">
          {children}
        </main>
      </CartProvider>
    );
  }

  return (
    <CartProvider>
      <SubscriptionProvider>
        <div className="animate-in fade-in duration-300">
          <div className="print:hidden">
            <Navbar />
            <CartToast />
          </div>
          <main className="min-h-screen pb-16 md:pb-0 pt-[116px] sm:pt-[134px] md:pt-[156px] print:min-h-0 print:p-0">
            {children}
          </main>
          <div className="print:hidden">
            <Footer />
            <BottomNavigation />
            <WhatsAppButton />
          </div>
        </div>
      </SubscriptionProvider>
    </CartProvider>
  );
}
