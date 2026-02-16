import Link from "next/link";
import Chatbot from "@/components/Chatbot";
import AnnouncementPopup from "@/components/AnnouncementPopup";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
      {/* Navigation */}
      <nav className="border-b border-white/20 px-6 lg:px-12 xl:px-16 py-4 lg:py-5 xl:py-6 backdrop-blur-sm bg-black/30">
        <div className="flex justify-between items-center">
          <div className="text-2xl lg:text-3xl xl:text-4xl font-serif font-light tracking-wide">
            KOREA RESTAURANT
          </div>
          <div className="text-lg lg:text-xl xl:text-2xl font-serif tracking-wider text-yellow-500">
            KARAOKE
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="px-6 lg:px-12 xl:px-16 py-12 lg:py-16 xl:py-20">
        <div className="w-full">
          <div className="text-center mb-12 lg:mb-20 xl:mb-28">
            <h1 className="text-4xl lg:text-5xl xl:text-6xl font-serif font-light mb-8 lg:mb-12 xl:mb-16 text-glow leading-tight">
              Reserve Your
              <br />
              Karaoke Room
            </h1>
            <Link 
              href="/reserve" 
              className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-12 lg:px-28 xl:px-32 py-6 lg:py-10 xl:py-11 rounded-3xl hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-2xl lg:text-4xl xl:text-5xl inline-block shadow-[0_24px_80px_rgba(234,179,8,0.7)] hover:shadow-[0_30px_100px_rgba(250,204,21,0.9)] transform hover:scale-110"
            >
              Make a Reservation
            </Link>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 xl:gap-10 mb-16 lg:mb-20 xl:mb-24">
            <div className="card text-center hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-yellow-500/10 transition-all duration-300 h-full flex flex-col items-center justify-center">
              <div className="text-5xl lg:text-6xl mb-4 lg:mb-6">🎤</div>
              <h3 className="text-xl lg:text-2xl xl:text-3xl font-serif mb-3 lg:mb-4">Private Rooms</h3>
              <p className="text-sm lg:text-base xl:text-lg text-white/70 leading-relaxed">
                Choose from our small or large rooms for your perfect karaoke experience.
              </p>
            </div>
            <div className="card text-center hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-yellow-500/10 transition-all duration-300 h-full flex flex-col items-center justify-center">
              <div className="text-5xl lg:text-6xl mb-4 lg:mb-6">⏰</div>
              <h3 className="text-xl lg:text-2xl xl:text-3xl font-serif mb-3 lg:mb-4">Opening Hours</h3>
              <p className="text-sm lg:text-base xl:text-lg text-white/70 leading-relaxed">
                Mon-Wed: 11am-8pm<br/>
                Thu: 11am-11pm<br/>
                Fri-Sat: 11am-1am<br/>
                Sun: 5pm-11pm
              </p>
            </div>
            <div className="card text-center hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-yellow-500/10 transition-all duration-300 h-full flex flex-col items-center justify-center">
              <div className="text-5xl lg:text-6xl mb-4 lg:mb-6">✨</div>
              <h3 className="text-xl lg:text-2xl xl:text-3xl font-serif mb-3 lg:mb-4">Easy Booking</h3>
              <p className="text-sm lg:text-base xl:text-lg text-white/70 leading-relaxed">
                Simple online reservation system. 
                Book up to 30 days in advance with instant confirmation.
              </p>
            </div>
          </div>

          {/* Pricing */}
          <div className="text-center mb-16 lg:mb-20 xl:mb-24">
            <h2 className="text-3xl lg:text-4xl xl:text-5xl font-serif font-light mb-8 lg:mb-12 text-glow">Pricing</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 xl:gap-12">
              <Link 
                href="/reserve"
                className="card text-center hover:transform hover:scale-105 hover:border-yellow-500/50 hover:shadow-2xl hover:shadow-yellow-500/20 transition-all duration-300 h-full flex flex-col items-center justify-center py-8 lg:py-10 xl:py-12 cursor-pointer"
              >
                <div className="text-5xl lg:text-6xl mb-6 lg:mb-8">🎵</div>
                <h3 className="text-2xl lg:text-3xl xl:text-4xl font-serif mb-4 lg:mb-6">Small Rooms</h3>
                <div className="text-4xl lg:text-5xl xl:text-6xl font-light mb-4 lg:mb-6 text-yellow-500">
                  $37
                  <span className="text-xl lg:text-2xl xl:text-3xl text-white/60">/hour</span>
                </div>
                <p className="text-base lg:text-lg xl:text-xl text-white/70 mb-2 lg:mb-3">Perfect for groups of 1-8 people</p>
                <p className="text-sm lg:text-base xl:text-lg text-white/50">3 rooms available per hour</p>
                <p className="text-sm lg:text-base xl:text-lg text-yellow-400 mt-4 lg:mt-6">Click to Reserve →</p>
              </Link>
              <Link 
                href="/reserve"
                className="card text-center hover:transform hover:scale-105 hover:border-yellow-500/50 hover:shadow-2xl hover:shadow-yellow-500/20 transition-all duration-300 h-full flex flex-col items-center justify-center py-8 lg:py-10 xl:py-12 cursor-pointer"
              >
                <div className="text-5xl lg:text-6xl mb-6 lg:mb-8">🎶</div>
                <h3 className="text-2xl lg:text-3xl xl:text-4xl font-serif mb-4 lg:mb-6">Large Room</h3>
                <div className="text-4xl lg:text-5xl xl:text-6xl font-light mb-4 lg:mb-6 text-yellow-500">
                  $47
                  <span className="text-xl lg:text-2xl xl:text-3xl text-white/60">/hour</span>
                </div>
                <p className="text-base lg:text-lg xl:text-xl text-white/70 mb-2 lg:mb-3">Ideal for groups of 9-15 people</p>
                <p className="text-sm lg:text-base xl:text-lg text-white/50">1 room available per hour</p>
                <p className="text-sm lg:text-base xl:text-lg text-yellow-400 mt-4 lg:mt-6">Click to Reserve →</p>
              </Link>
            </div>
          </div>

          {/* Contact Info */}
          <div className="text-center border-t border-white/20 pt-12 lg:pt-16 xl:pt-20 pb-8 lg:pb-12">
            <h3 className="text-2xl lg:text-3xl xl:text-4xl font-serif mb-6 lg:mb-8">
              Need Help or Have Questions?
            </h3>
            <p className="text-xl lg:text-2xl xl:text-3xl mb-6 lg:mb-8">
              Call us at <span className="font-mono text-yellow-500">(612) 331-1260</span>
            </p>
            <p className="text-base lg:text-lg xl:text-xl text-white/50">
              🎉 Same-day reservations now available online!
            </p>
          </div>
        </div>
      </main>

      {/* Chatbot */}
      <Chatbot />
      
      {/* Announcement Popup */}
      <AnnouncementPopup />
    </div>
  );
}
