"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X } from "lucide-react";

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function DepositModal({ isOpen, onClose }: DepositModalProps) {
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
      aria-labelledby="deposit-title"
    >
      <div
        className="bg-paper border border-line shadow-xl w-full max-w-3xl max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-line shrink-0">
          <h2
            id="deposit-title"
            className="font-display italic text-red text-[18px] lg:text-[clamp(18px,1.5vw,28px)]"
          >
            Deposit
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-3 hover:text-ink active:text-ink transition-colors p-2 hover:bg-bg-2 -mr-2"
            aria-label="Close deposit info"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
          <p className="font-sans text-ink-2 text-center mb-4 sm:mb-6 text-[13px] lg:text-[clamp(12px,0.85vw,16px)]">
            Please send your deposit to one of the accounts below.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div className="flex flex-col items-center border border-line bg-bg p-3 sm:p-4">
              <div className="font-sans tracking-[0.24em] uppercase text-ink-2 mb-2 sm:mb-3 text-[11px] lg:text-[clamp(10px,0.7vw,13px)]">
                Zelle
              </div>
              <Image
                src="/deposit-zelle.png"
                alt="Zelle deposit QR code"
                width={650}
                height={1000}
                className="w-full h-auto max-w-[220px] sm:max-w-[260px]"
                sizes="(max-width: 640px) 70vw, 280px"
              />
            </div>

            <div className="flex flex-col items-center border border-line bg-bg p-3 sm:p-4">
              <div className="font-sans tracking-[0.24em] uppercase text-ink-2 mb-2 sm:mb-3 text-[11px] lg:text-[clamp(10px,0.7vw,13px)]">
                Venmo
              </div>
              <Image
                src="/deposit-venmo.png"
                alt="Venmo deposit QR code"
                width={680}
                height={960}
                className="w-full h-auto max-w-[220px] sm:max-w-[260px]"
                sizes="(max-width: 640px) 70vw, 280px"
              />
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-line bg-bg/60 shrink-0">
          <p className="font-sans text-ink-2 leading-[1.5] text-[11px] lg:text-[clamp(11px,0.8vw,14px)]">
            <span className="text-red font-medium">Important:</span> Deposits
            sent to any account other than the two shown above cannot be
            refunded by the karaoke. Please double-check the recipient before
            sending.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
