"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import FoodMenuModal from "@/components/FoodMenuModal";
import HoursModal from "@/components/HoursModal";
import DepositModal from "@/components/DepositModal";

export default function MobileHome() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [foodOpen, setFoodOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);

  const closeDrawer = () => setMenuOpen(false);

  return (
    <div className="mobile-home lg:hidden min-h-[100dvh]">
      {/* Hero — full screen, scroll down for content */}
      <section className="relative h-[100dvh] min-h-[500px] w-full overflow-hidden">
        <Image
          src="/hero-mobile.png"
          alt="Private karaoke room at Shin's Karaoke"
          fill
          priority
          className="object-cover object-center"
          sizes="100vw"
          quality={90}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/35 to-black/75" />

        <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <Image
              src="/korea-logo.png"
              alt=""
              width={40}
              height={40}
              className="w-9 h-9 rounded-full object-cover ring-1 ring-white/30"
            />
            <span className="font-display font-medium text-white text-[15px] tracking-wide truncate">
              Shin&apos;s Karaoke
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="text-white p-2 -mr-2"
            aria-label="Open menu"
          >
            <Menu size={26} strokeWidth={1.5} />
          </button>
        </header>

        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-8 text-center">
          <p className="font-sans text-white/80 tracking-[0.35em] uppercase text-[10px] mb-4">
            Private Karaoke
          </p>
          <h1 className="font-display font-medium text-white text-[36px] leading-[1.05] tracking-[-0.02em] mb-8">
            Private karaoke
            <br />
            <span className="italic text-white/95">for long nights</span>
          </h1>
          <Link
            href="/reserve"
            className="bg-red text-white font-display italic text-[17px] px-10 py-4 tracking-wide hover:bg-red-2 active:bg-red-2 transition-colors"
          >
            Reserve a room
          </Link>
        </div>

        <div className="absolute bottom-6 left-0 right-0 z-10 flex flex-col items-center gap-2 text-white/70">
          <span className="font-sans text-[10px] tracking-[0.3em] uppercase">Scroll</span>
          <span className="block w-px h-8 bg-white/50 animate-pulse" aria-hidden />
        </div>
      </section>

      {/* Fade from hero into dark content */}
      <div className="h-10 -mt-10 relative z-[1] bg-gradient-to-b from-black/90 via-[var(--m-bg)] to-[var(--m-bg)]" aria-hidden />

      <div>
        {/* Quick actions */}
        <section className="border-b m-border px-5 py-6">
          <div className="grid grid-cols-3 gap-px bg-[var(--m-line)]">
            <button
              type="button"
              onClick={() => setHoursOpen(true)}
              className="m-btn py-4 font-sans text-[11px] tracking-[0.2em] uppercase transition-colors"
            >
              Hours
            </button>
            <button
              type="button"
              onClick={() => setFoodOpen(true)}
              className="m-btn py-4 font-sans text-[11px] tracking-[0.2em] uppercase transition-colors"
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => setDepositOpen(true)}
              className="m-btn py-4 font-sans text-[11px] tracking-[0.2em] uppercase transition-colors"
            >
              Deposit
            </button>
          </div>
        </section>

        {/* About */}
        <section className="border-b m-border px-5 py-10">
          <h2 className="font-display font-medium text-[28px] mb-4" style={{ color: "var(--m-ink)" }}>
            About <em className="font-normal italic">us</em>
          </h2>
          <p className="font-sans text-[14px] leading-[1.65] mb-4" style={{ color: "var(--m-ink-2)" }}>
            Four private karaoke rooms above Korea restaurant in Minneapolis. Perfect for birthdays, after-work crews, and nights out with friends.
          </p>
          <p className="font-sans text-[14px] leading-[1.65]" style={{ color: "var(--m-ink)" }}>
            Open daily · $37–$47 per hour · Reserve up to 60 days ahead.
          </p>
        </section>

        {/* Rooms */}
        <section className="border-b m-border">
          <div className="m-row block px-5 py-8 border-b m-border transition-colors">
            <div className="flex justify-between items-end mb-3">
              <span className="font-display font-bold text-red text-[48px] leading-none">Small</span>
              <span className="font-display italic text-[16px]" style={{ color: "var(--m-ink-2)" }}>
                1–8 guests
              </span>
            </div>
            <div className="font-display text-[32px] mb-2" style={{ color: "var(--m-ink)" }}>
              $37<span style={{ color: "var(--m-ink-2)" }} className="text-[18px]">/hr</span>
            </div>
            <p className="font-sans text-[13px]" style={{ color: "var(--m-ink-2)" }}>
              Rooms 2, 3, 4 · 3 available
            </p>
          </div>
          <div className="m-row block px-5 py-8 transition-colors">
            <div className="flex justify-between items-end mb-3">
              <span className="font-display font-bold text-red text-[48px] leading-none">Large</span>
              <span className="font-display italic text-[16px]" style={{ color: "var(--m-ink-2)" }}>
                9–15 guests
              </span>
            </div>
            <div className="font-display text-[32px] mb-2" style={{ color: "var(--m-ink)" }}>
              $47<span style={{ color: "var(--m-ink-2)" }} className="text-[18px]">/hr</span>
            </div>
            <p className="font-sans text-[13px]" style={{ color: "var(--m-ink-2)" }}>
              Room 1 · 1 available
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="m-surface border-b m-border px-5 py-10 text-center">
          <p className="font-sans text-red tracking-[0.3em] uppercase text-[10px] mb-2">Reservations</p>
          <h2 className="font-display font-medium text-[26px] mb-6" style={{ color: "var(--m-ink)" }}>
            <em className="font-normal">Reserve</em> a room
          </h2>
          <Link
            href="/reserve"
            className="inline-block bg-red text-white font-display italic text-[16px] px-8 py-4 hover:bg-red-2 active:bg-red-2 transition-colors"
          >
            Begin reservation →
          </Link>
        </section>

        {/* Footer */}
        <footer className="px-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
          <p className="font-sans text-[12px] mb-2" style={{ color: "var(--m-ink-2)" }}>
            211 SE Oak St, Minneapolis, MN 55414
          </p>
          <a
            href="tel:+16123311260"
            className="font-display text-[18px] hover:text-red active:text-red transition-colors"
            style={{ color: "var(--m-ink)" }}
          >
            (612) 331-1260
          </a>
          <p className="font-sans text-[11px] mt-6" style={{ color: "var(--m-ink-3)" }}>
            © 2024 Shin&apos;s Karaoke. All rights reserved.
          </p>
        </footer>
      </div>

      {/* Drawer menu — dark to match */}
      {menuOpen && (
        <div className="fixed inset-0 z-[100]">
          <button
            type="button"
            className="absolute inset-0 bg-black/70"
            onClick={closeDrawer}
            aria-label="Close menu"
          />
          <nav
            className="absolute top-0 right-0 bottom-0 w-[min(280px,85vw)] border-l m-border flex flex-col p-6 pt-[max(1.5rem,env(safe-area-inset-top))]"
            style={{ backgroundColor: "var(--m-surface)" }}
          >
            <div className="flex justify-between items-center mb-8">
              <span className="font-display italic text-red text-[22px]">Menu</span>
              <button type="button" onClick={closeDrawer} className="p-2" style={{ color: "var(--m-ink-3)" }} aria-label="Close">
                <X size={24} />
              </button>
            </div>
            <ul className="flex flex-col gap-1 font-sans text-[15px] tracking-[0.12em] uppercase">
              {[
                { label: "Reserve", action: () => { closeDrawer(); router.push("/reserve"); } },
                { label: "Hours", action: () => { closeDrawer(); setHoursOpen(true); } },
                { label: "Food menu", action: () => { closeDrawer(); setFoodOpen(true); } },
                { label: "Deposit", action: () => { closeDrawer(); setDepositOpen(true); } },
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={item.action}
                    className="m-row w-full text-left py-4 border-b m-border transition-colors"
                    style={{ color: "var(--m-ink-2)" }}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
              <li>
                <a
                  href="tel:+16123311260"
                  className="block py-4 text-red border-b m-border"
                  onClick={closeDrawer}
                >
                  Call (612) 331-1260
                </a>
              </li>
            </ul>
          </nav>
        </div>
      )}

      <HoursModal isOpen={hoursOpen} onClose={() => setHoursOpen(false)} />
      <FoodMenuModal isOpen={foodOpen} onClose={() => setFoodOpen(false)} />
      <DepositModal isOpen={depositOpen} onClose={() => setDepositOpen(false)} />
    </div>
  );
}
