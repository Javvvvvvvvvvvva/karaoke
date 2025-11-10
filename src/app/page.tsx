import Link from "next/link";
import Chatbot from "@/components/Chatbot";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
      {/* Navigation */}
      <nav className="border-b border-white/20 px-6 lg:px-16 xl:px-24 py-6 lg:py-8 xl:py-10 backdrop-blur-sm bg-black/30">
        <div className="flex justify-between items-center">
          <div className="text-3xl lg:text-4xl xl:text-5xl font-serif font-light tracking-wide">
            KOREA RESTAURANT
          </div>
          <div className="text-xl lg:text-2xl xl:text-3xl font-serif tracking-wider text-yellow-500">
            KARAOKE
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="px-6 lg:px-12 xl:px-16 2xl:px-20 py-16 lg:py-20 xl:py-24">
        <div className="w-full">
          <div className="text-center mb-16 lg:mb-24 xl:mb-32">
            <h1 className="text-5xl lg:text-7xl xl:text-8xl 2xl:text-9xl font-serif font-light mb-8 lg:mb-12 text-glow leading-tight">
              Reserve Your
              <br />
              Karaoke Room
            </h1>
            <Link 
              href="/reserve" 
              className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-12 lg:px-16 xl:px-20 py-5 lg:py-6 xl:py-7 rounded-xl hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-xl lg:text-2xl xl:text-3xl inline-block shadow-2xl hover:shadow-yellow-500/20 transform hover:scale-105"
            >
              Make a Reservation
            </Link>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-10 xl:gap-16 2xl:gap-24 mb-20 lg:mb-32 xl:mb-40">
            <div className="card text-center hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-yellow-500/10 transition-all duration-300 h-full flex flex-col items-center justify-center">
              <div className="text-6xl lg:text-7xl xl:text-8xl mb-6 lg:mb-8">🎤</div>
              <h3 className="text-2xl lg:text-3xl xl:text-4xl 2xl:text-5xl font-serif mb-4 lg:mb-6">Private Rooms</h3>
              <p className="text-base lg:text-lg xl:text-xl 2xl:text-2xl text-white/70 leading-relaxed">
                Choose from our small or large rooms for your perfect karaoke experience.
              </p>
            </div>
            <div className="card text-center hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-yellow-500/10 transition-all duration-300 h-full flex flex-col items-center justify-center">
              <div className="text-6xl lg:text-7xl xl:text-8xl mb-6 lg:mb-8">⏰</div>
              <h3 className="text-2xl lg:text-3xl xl:text-4xl 2xl:text-5xl font-serif mb-4 lg:mb-6">Opening Hours</h3>
              <p className="text-base lg:text-lg xl:text-xl 2xl:text-2xl text-white/70 leading-relaxed">
                Mon-Wed: 11am-8pm<br/>
                Thu: 11am-11pm<br/>
                Fri-Sat: 11am-1am<br/>
                Sun: 5pm-11pm
              </p>
            </div>
            <div className="card text-center hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-yellow-500/10 transition-all duration-300 h-full flex flex-col items-center justify-center">
              <div className="text-6xl lg:text-7xl xl:text-8xl mb-6 lg:mb-8">✨</div>
              <h3 className="text-2xl lg:text-3xl xl:text-4xl 2xl:text-5xl font-serif mb-4 lg:mb-6">Easy Booking</h3>
              <p className="text-base lg:text-lg xl:text-xl 2xl:text-2xl text-white/70 leading-relaxed">
                Simple online reservation system. 
                Book up to 30 days in advance with instant confirmation.
              </p>
            </div>
          </div>

          {/* Pricing */}
          <div className="text-center mb-20 lg:mb-32 xl:mb-40">
            <h2 className="text-4xl lg:text-6xl xl:text-7xl 2xl:text-8xl font-serif font-light mb-12 lg:mb-16 xl:mb-20 text-glow">Pricing</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 xl:gap-20 2xl:gap-32">
              <div className="card text-center hover:transform hover:scale-105 hover:border-yellow-500/50 hover:shadow-2xl hover:shadow-yellow-500/20 transition-all duration-300 h-full flex flex-col items-center justify-center py-12 lg:py-16 xl:py-20">
                <div className="text-7xl lg:text-8xl xl:text-9xl mb-8 lg:mb-10">🎵</div>
                <h3 className="text-3xl lg:text-4xl xl:text-5xl 2xl:text-6xl font-serif mb-6 lg:mb-8">Small Rooms</h3>
                <div className="text-6xl lg:text-7xl xl:text-8xl 2xl:text-9xl font-light mb-6 lg:mb-8 text-yellow-500">
                  $37
                  <span className="text-3xl lg:text-4xl xl:text-5xl text-white/60">/hour</span>
                </div>
                <p className="text-xl lg:text-2xl xl:text-3xl text-white/70 mb-4 lg:mb-6">Perfect for groups of 1-8 people</p>
                <p className="text-lg lg:text-xl xl:text-2xl text-white/50">3 rooms available per hour</p>
              </div>
              <div className="card text-center hover:transform hover:scale-105 hover:border-yellow-500/50 hover:shadow-2xl hover:shadow-yellow-500/20 transition-all duration-300 h-full flex flex-col items-center justify-center py-12 lg:py-16 xl:py-20">
                <div className="text-7xl lg:text-8xl xl:text-9xl mb-8 lg:mb-10">🎶</div>
                <h3 className="text-3xl lg:text-4xl xl:text-5xl 2xl:text-6xl font-serif mb-6 lg:mb-8">Large Room</h3>
                <div className="text-6xl lg:text-7xl xl:text-8xl 2xl:text-9xl font-light mb-6 lg:mb-8 text-yellow-500">
                  $47
                  <span className="text-3xl lg:text-4xl xl:text-5xl text-white/60">/hour</span>
                </div>
                <p className="text-xl lg:text-2xl xl:text-3xl text-white/70 mb-4 lg:mb-6">Ideal for groups of 9-15 people</p>
                <p className="text-lg lg:text-xl xl:text-2xl text-white/50">1 room available per hour</p>
              </div>
            </div>
          </div>

          {/* Contact Info */}
          <div className="text-center border-t border-white/20 pt-16 lg:pt-24 xl:pt-32 pb-12 lg:pb-16">
            <h3 className="text-3xl lg:text-4xl xl:text-5xl 2xl:text-6xl font-serif mb-8 lg:mb-10">
              Need Help or Have Questions?
            </h3>
            <p className="text-2xl lg:text-3xl xl:text-4xl 2xl:text-5xl mb-8 lg:mb-10">
              Call us at <span className="font-mono text-yellow-500">(612) 331-1260</span>
            </p>
            <p className="text-lg lg:text-xl xl:text-2xl 2xl:text-3xl text-white/50">
              📞 Same-day bookings available by phone only
            </p>
          </div>
        </div>
      </main>

      {/* Chatbot */}
      <Chatbot />
    </div>
  );
}
