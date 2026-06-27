import type { Metadata } from "next";
import { Bodoni_Moda, Geist, Noto_Serif_KR } from "next/font/google";
import { Toaster } from "react-hot-toast";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const display = Bodoni_Moda({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-display",
});

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const kr = Noto_Serif_KR({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-kr",
});

export const metadata: Metadata = {
  title: "Korea Restaurant - Karaoke Reservations",
  description: "Reserve your karaoke room at Korea Restaurant. Book online for the best karaoke experience.",
  keywords: "karaoke, korean restaurant, reservations, singing, entertainment",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${display.variable} ${sans.variable} ${kr.variable} antialiased min-h-screen bg-bg text-ink`}
      >
        {children}
        <Analytics />
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#faf7ee',
              color: '#1c1a17',
              border: '1px solid #cec7b8',
              borderRadius: '0',
              padding: '16px 20px',
              fontSize: '16px',
              boxShadow: '0 10px 40px rgba(0, 0, 0, 0.1)',
            },
            success: {
              iconTheme: {
                primary: '#b43a2c',
                secondary: '#faf7ee',
              },
              style: {
                background: '#faf7ee',
                border: '1px solid #b43a2c',
              },
            },
            error: {
              iconTheme: {
                primary: '#ef4444',
                secondary: '#faf7ee',
              },
              style: {
                background: '#faf7ee',
                border: '1px solid #ef4444',
              },
            },
          }}
        />
      </body>
    </html>
  );
}
