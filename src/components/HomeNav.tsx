"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FoodMenuModal from "@/components/FoodMenuModal";
import HoursModal from "@/components/HoursModal";
import DepositModal from "@/components/DepositModal";

const linkClass =
  "font-sans tracking-[0.1em] uppercase text-ink-2 hover:text-ink transition-colors bg-transparent border-0 p-0 cursor-pointer";

const linkStyle = { fontSize: "clamp(11px, 0.9vw, 20px)" };

export default function HomeNav() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);

  return (
    <>
      {/* Desktop: inline links in nav middle */}
      <div className="hidden md:flex gap-[2.5vw]">
        <button type="button" className={linkClass} style={linkStyle} onClick={() => setHoursOpen(true)}>
          Hours
        </button>
        <button type="button" className={linkClass} style={linkStyle} onClick={() => setMenuOpen(true)}>
          Food menu
        </button>
        <button type="button" className={linkClass} style={linkStyle} onClick={() => router.push("/reserve")}>
          Reserve
        </button>
        <button type="button" className={linkClass} style={linkStyle} onClick={() => setDepositOpen(true)}>
          Deposit
        </button>
      </div>

      <FoodMenuModal isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <HoursModal isOpen={hoursOpen} onClose={() => setHoursOpen(false)} />
      <DepositModal isOpen={depositOpen} onClose={() => setDepositOpen(false)} />
    </>
  );
}
