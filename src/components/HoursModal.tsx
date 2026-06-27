"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface HoursModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const hours = [
  { day: "Mon – Wed", time: "11:00 AM – 8:00 PM" },
  { day: "Thu", time: "11:00 AM – 11:00 PM" },
  { day: "Fri – Sat", time: "11:00 AM – 1:00 AM" },
  { day: "Sun", time: "5:00 PM – 11:00 PM" },
];

export default function HoursModal({ isOpen, onClose }: HoursModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-ink/60 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hours-title"
    >
      <div
        className="bg-paper border border-line shadow-xl w-full max-w-md max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-line shrink-0">
          <h2
            id="hours-title"
            className="font-display italic text-red text-[18px] lg:text-[clamp(18px,1.5vw,28px)]"
          >
            Opening Hours
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-3 hover:text-ink active:text-ink transition-colors p-2 hover:bg-bg-2 -mr-2"
            aria-label="Close hours"
          >
            <X size={22} />
          </button>
        </div>

        <div className="px-4 sm:px-5 py-3 sm:py-5 overflow-y-auto">
          <ul className="divide-y divide-line">
            {hours.map((row) => (
              <li
                key={row.day}
                className="flex items-baseline justify-between gap-3 py-2.5 sm:py-3"
              >
                <span className="font-sans tracking-[0.18em] uppercase text-ink-2 text-[11px] lg:text-[clamp(11px,0.75vw,14px)]">
                  {row.day}
                </span>
                <span className="font-display tabular-nums text-ink text-[15px] lg:text-[clamp(15px,1vw,20px)]">
                  {row.time}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-line bg-bg/60 shrink-0">
          <p className="font-sans text-ink-2 leading-[1.5] text-[11px] lg:text-[clamp(11px,0.8vw,14px)]">
            <span className="text-red font-medium">Please note:</span> Food
            service is not available on Sundays.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
