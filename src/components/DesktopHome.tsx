import Link from "next/link";
import Image from "next/image";
import HomeNav from "@/components/HomeNav";

export default function DesktopHome() {
  return (
    <div className="hidden lg:flex min-h-0 h-full bg-bg text-ink flex-col overflow-hidden p-[1.5vh] px-[1.5vw]">
      <nav className="border-b border-line px-[2vw] py-[1.2vh] shrink-0 z-10 bg-bg">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-[1vw] min-w-0">
            <Image
              src="/korea-logo.png"
              alt="Korea Restaurant Karaoke"
              width={230}
              height={230}
              className="flex-shrink-0 rounded-full object-cover"
              style={{ width: "clamp(32px, 2.5vw, 56px)", height: "clamp(32px, 2.5vw, 56px)" }}
              priority
            />
            <div className="min-w-0">
              <span className="font-display font-medium tracking-wide block truncate" style={{ fontSize: "clamp(14px, 1.1vw, 28px)" }}>
                Shin&apos;s Karaoke
              </span>
              <div className="font-sans text-ink-3 tracking-wide text-[clamp(8px,0.6vw,14px)]">
                211 SE Oak St, Minneapolis, MN 55414
              </div>
            </div>
          </Link>
          <HomeNav />
          <a
            href="tel:+16123311260"
            className="text-right shrink-0 font-display tabular-nums hover:text-red transition-colors"
            style={{ fontSize: "clamp(14px, 1.1vw, 28px)" }}
          >
            (612) 331-1260
          </a>
        </div>
      </nav>

      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        <section className="border-b border-line px-[2vw] py-[1.1vh] shrink-0">
          <div className="relative w-full border border-line bg-paper overflow-hidden">
            <Image
              src="/mobile-room-banner.png"
              alt="Karaoke room interior"
              width={1024}
              height={398}
              className="w-full h-auto object-contain"
              sizes="100vw"
              priority
            />
            <div className="absolute inset-0 bg-black/28" />
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
              <p className="font-sans text-white/80 tracking-[0.35em] uppercase text-[clamp(10px,0.7vw,14px)] mb-3">
                Private Karaoke
              </p>
              <h1 className="font-display font-medium text-white leading-[1.06] tracking-[-0.02em] text-[clamp(42px,4.8vw,90px)]">
                Private karaoke
                <br />
                <span className="italic text-white/95">for long nights</span>
              </h1>
            </div>
            <Link
              href="/reserve"
              className="absolute left-1/2 -translate-x-1/2 bottom-[3%] font-display italic inline-flex items-center border border-line bg-paper/90 text-ink backdrop-blur-[1px] hover:bg-paper hover:border-line-2 hover:text-red transition-colors text-[clamp(15px,1.05vw,22px)] px-[clamp(22px,1.8vw,40px)] py-[clamp(9px,0.85vh,14px)] shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
            >
              Make a reservation
            </Link>
          </div>
        </section>

        <div className="border-b border-line py-[1vh] w-full overflow-hidden px-[2vw] grid place-items-center bg-paper/40">
          <div className="font-sans tracking-[0.16em] uppercase text-ink-2 inline-flex items-center gap-[2.2vw] whitespace-nowrap text-[clamp(10px,0.72vw,16px)]">
            <span className="shrink-0">Open daily · 11am — 1am</span>
            <span className="text-red shrink-0">•</span>
            <span className="shrink-0">Four private rooms</span>
            <span className="text-red shrink-0">•</span>
            <span className="shrink-0">$37 — $47 per hour</span>
            <span className="text-red shrink-0">•</span>
            <span className="shrink-0">Reserve up to 60 days ahead</span>
            <span className="text-red shrink-0">•</span>
            <span className="shrink-0">Food ordering available</span>
          </div>
        </div>

        <section id="hours" className="border-b border-line scroll-mt-2 shrink-0 flex-[1.1_1_0] min-h-[11vh]">
          <div className="grid grid-cols-4 h-full">
            {[
              { num: "04", label: "Private Rooms", desc: "Three small rooms and one large room." },
              { num: "7d", label: "Open Every Day", desc: "Monday through Sunday, all week long." },
              { num: "70k", label: "Songs Catalogued", desc: "In four languages. Updated monthly." },
              { num: "60d", label: "Reserve Ahead", desc: "Book up to 60 days in advance." },
            ].map((fact, i) => (
              <div key={i} className={`px-[1.5vw] py-[1.8vh] flex flex-col justify-between ${i < 3 ? "border-r border-line" : ""}`}>
                <div className="flex justify-between items-start mb-[1.1vh]">
                  <span className="font-display font-medium leading-none italic text-[clamp(32px,3.5vw,80px)]">{fact.num}</span>
                  <span className="font-sans text-ink-3 text-[clamp(9px,0.6vw,14px)]">{["I", "II", "III", "IV"][i]}</span>
                </div>
                <div className="border-t border-line pt-[1.1vh]">
                  <div className="font-sans tracking-[0.22em] uppercase text-ink-2 mb-[0.6vh] text-[clamp(10px,0.65vw,14px)]">{fact.label}</div>
                  <p className="font-sans text-ink-2 leading-[1.45] text-[clamp(12px,0.8vw,18px)]">{fact.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="rooms" className="border-b border-line scroll-mt-2 shrink-0 flex-[3.6_1_0] min-h-[36vh]">
          <div className="grid grid-cols-2 h-full">
            <div className="bg-bg px-[1.5vw] pt-[0.8vh] pb-[0.9vh] border-r border-line hover:bg-bg-2 transition-colors flex flex-col h-full min-h-0 overflow-hidden">
              <div className="relative mb-[1.5vh]">
                <div className="flex justify-between items-end relative z-10">
                  <span className="font-display font-bold text-red leading-[1.05] text-[clamp(48px,5vw,120px)]">Small</span>
                  <div className="text-right pb-[0.5vh]">
                    <div className="font-sans tracking-[0.24em] uppercase text-ink-3 mb-[0.5vh] text-[clamp(9px,0.6vw,14px)]">Room 2, 3, 4</div>
                    <div className="font-display italic text-[clamp(18px,1.5vw,36px)]">Small Room</div>
                  </div>
                </div>
                <div className="absolute left-0 right-0 bottom-0 border-t border-line z-0" />
              </div>
              <div className="pt-[1vh] mb-[1vh]">
                <div className="font-display font-medium text-[clamp(32px,3vw,72px)]">
                  $37<span className="text-ink-2 text-[clamp(16px,1.4vw,34px)]">/hr</span>
                </div>
              </div>
              <p className="font-sans text-ink-2 leading-[1.5] mb-[1vh] text-[clamp(12px,0.85vw,20px)]">
                Perfect for intimate gatherings. Cozy atmosphere with premium sound system and extensive song selection.
              </p>
              <div className="grid grid-cols-2 gap-[1vw] border-t border-line pt-[1vh] mt-auto">
                <div>
                  <div className="font-sans tracking-[0.24em] uppercase text-ink-3 mb-[0.3vh] text-[clamp(9px,0.6vw,14px)]">Capacity</div>
                  <div className="font-display text-[clamp(16px,1.1vw,26px)]">1-8 guests</div>
                </div>
                <div>
                  <div className="font-sans tracking-[0.24em] uppercase text-ink-3 mb-[0.3vh] text-[clamp(9px,0.6vw,14px)]">Available</div>
                  <div className="font-display text-[clamp(16px,1.1vw,26px)]">3 rooms</div>
                </div>
              </div>
              <div className="mt-[0.6vh] font-sans text-ink-2 text-[clamp(12px,0.75vw,16px)]">Select room in reservation form</div>
            </div>

            <div className="bg-bg px-[1.5vw] pt-[0.8vh] pb-[0.9vh] hover:bg-bg-2 transition-colors flex flex-col h-full min-h-0 overflow-hidden">
              <div className="relative mb-[1.5vh]">
                <div className="flex justify-between items-end relative z-10">
                  <span className="font-display font-bold text-red leading-[1.05] text-[clamp(48px,5vw,120px)]">Large</span>
                  <div className="text-right pb-[0.5vh]">
                    <div className="font-sans tracking-[0.24em] uppercase text-ink-3 mb-[0.5vh] text-[clamp(9px,0.6vw,14px)]">Room 1</div>
                    <div className="font-display italic text-[clamp(18px,1.5vw,36px)]">Large Room</div>
                  </div>
                </div>
                <div className="absolute left-0 right-0 bottom-0 border-t border-line z-0" />
              </div>
              <div className="pt-[1vh] mb-[1vh]">
                <div className="font-display font-medium text-[clamp(32px,3vw,72px)]">
                  $47<span className="text-ink-2 text-[clamp(16px,1.4vw,34px)]">/hr</span>
                </div>
              </div>
              <p className="font-sans text-ink-2 leading-[1.5] mb-[1vh] text-[clamp(12px,0.85vw,20px)]">
                Ideal for larger celebrations. Spacious room with premium acoustics, comfortable seating, and party-ready setup.
              </p>
              <div className="grid grid-cols-2 gap-[1vw] border-t border-line pt-[1vh] mt-auto">
                <div>
                  <div className="font-sans tracking-[0.24em] uppercase text-ink-3 mb-[0.3vh] text-[clamp(9px,0.6vw,14px)]">Capacity</div>
                  <div className="font-display text-[clamp(16px,1.1vw,26px)]">9-15 guests</div>
                </div>
                <div>
                  <div className="font-sans tracking-[0.24em] uppercase text-ink-3 mb-[0.3vh] text-[clamp(9px,0.6vw,14px)]">Available</div>
                  <div className="font-display text-[clamp(16px,1.1vw,26px)]">1 room</div>
                </div>
              </div>
              <div className="mt-[0.6vh] font-sans text-ink-2 text-[clamp(12px,0.75vw,16px)]">Select room in reservation form</div>
            </div>
          </div>
        </section>

        <footer className="px-[2vw] py-[0.4vh] shrink-0">
          <div className="flex flex-row justify-between items-center gap-[0.3vh] text-ink-2">
            <div className="font-sans text-[clamp(10px,0.65vw,14px)]">© 2024 Shin&apos;s Karaoke. All rights reserved.</div>
            <div className="font-display tabular-nums text-[clamp(12px,0.85vw,20px)]">(612) 331-1260</div>
          </div>
        </footer>
      </main>
    </div>
  );
}
