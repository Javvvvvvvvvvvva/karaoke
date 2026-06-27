"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X } from "lucide-react";

interface FoodMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function FoodMenuModal({ isOpen, onClose }: FoodMenuModalProps) {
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
      aria-labelledby="food-menu-title"
    >
      <div
        className="bg-paper border border-line shadow-xl w-full max-w-3xl max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-line shrink-0">
          <h2
            id="food-menu-title"
            className="font-display italic text-red text-[18px] lg:text-[clamp(18px,1.5vw,28px)]"
          >
            Food menu
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-3 hover:text-ink active:text-ink transition-colors p-2 hover:bg-bg-2 -mr-2"
            aria-label="Close menu"
          >
            <X size={22} />
          </button>
        </div>
        <div className="px-4 sm:px-5 py-1.5 sm:py-2 border-b border-line shrink-0 text-center">
          <p className="font-sans text-ink-3 text-[10px] sm:text-[11px] tracking-[0.18em] uppercase">
            Pinch to zoom for details
          </p>
        </div>
        <div className="flex-1 min-h-0 overflow-auto p-2 sm:p-4">
          <Image
            src="/menulist.png"
            alt="Food menu"
            width={1024}
            height={792}
            className="w-full h-auto border border-line bg-bg"
            sizes="(max-width: 768px) 100vw, 896px"
            quality={90}
            priority
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
