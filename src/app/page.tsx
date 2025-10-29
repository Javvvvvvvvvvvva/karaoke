import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
      {/* Navigation */}
      <nav className="border-b border-white/20 px-6 lg:px-12 py-6 lg:py-8">
        <div className="flex justify-between items-center">
          <div className="text-2xl lg:text-3xl xl:text-4xl font-serif font-light">
            KOREA RESTAURANT
          </div>
          <div className="text-lg lg:text-xl xl:text-2xl font-serif">
            KARAOKE
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="px-6 lg:px-12 py-16 lg:py-20">
        <div className="text-center mb-20 lg:mb-28">
          <h1 className="text-4xl lg:text-6xl xl:text-7xl font-serif font-light mb-12 lg:mb-16 text-glow leading-tight">
            Reserve Your
            <br />
            Karaoke Room
          </h1>
          <p className="text-lg lg:text-2xl xl:text-3xl font-light mb-16 lg:mb-20 text-white/80 leading-relaxed max-w-4xl mx-auto text-center px-4">
            Experience the ultimate karaoke night at Korea Restaurant. 
            Book your private room and sing your heart out with friends and family.
          </p>
          <Link 
            href="/reserve" 
            className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-10 lg:px-12 py-4 lg:py-5 rounded-lg hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold text-lg lg:text-xl inline-block shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            Make a Reservation
          </Link>
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10 mb-24 lg:mb-32">
          <div className="card text-center hover:transform hover:scale-105 transition-all duration-300">
            <h3 className="text-xl lg:text-2xl xl:text-3xl font-serif mb-4 lg:mb-6">Private Rooms</h3>
            <p className="text-base lg:text-lg xl:text-xl text-white/70 leading-relaxed">
              Choose from our small rooms (up to 8 people) or large room (up to 15 people) 
              for your perfect karaoke experience.
            </p>
          </div>
          <div className="card text-center hover:transform hover:scale-105 transition-all duration-300">
            <h3 className="text-xl lg:text-2xl xl:text-3xl font-serif mb-4 lg:mb-6">Flexible Hours</h3>
            <p className="text-base lg:text-lg xl:text-xl text-white/70 leading-relaxed">
              Open daily with extended hours on weekends. 
              Book sessions from 30 minutes to 2 hours.
            </p>
          </div>
          <div className="card text-center hover:transform hover:scale-105 transition-all duration-300">
            <h3 className="text-xl lg:text-2xl xl:text-3xl font-serif mb-4 lg:mb-6">Easy Booking</h3>
            <p className="text-base lg:text-lg xl:text-xl text-white/70 leading-relaxed">
              Simple online reservation system. 
              Book up to 30 days in advance with instant confirmation.
            </p>
          </div>
        </div>

        {/* Pricing */}
        <div className="text-center mb-24 lg:mb-32">
          <h2 className="text-3xl lg:text-4xl xl:text-5xl font-serif font-light mb-12 lg:mb-16">Pricing</h2>
          <div className="flex flex-col lg:flex-row justify-center items-center gap-8 lg:gap-12 max-w-5xl mx-auto">
            <div className="card text-center hover:transform hover:scale-105 transition-all duration-300 w-full max-w-sm">
              <h3 className="text-2xl lg:text-3xl xl:text-4xl font-serif mb-4 lg:mb-6">Small Rooms</h3>
              <div className="text-4xl lg:text-5xl xl:text-6xl font-light mb-4 lg:mb-6">$37<span className="text-lg lg:text-xl">/hour</span></div>
              <p className="text-base lg:text-lg xl:text-xl text-white/70">Perfect for groups of 2-8 people</p>
            </div>
            <div className="card text-center hover:transform hover:scale-105 transition-all duration-300 w-full max-w-sm">
              <h3 className="text-2xl lg:text-3xl xl:text-4xl font-serif mb-4 lg:mb-6">Large Room</h3>
              <div className="text-4xl lg:text-5xl xl:text-6xl font-light mb-4 lg:mb-6">$47<span className="text-lg lg:text-xl">/hour</span></div>
              <p className="text-base lg:text-lg xl:text-xl text-white/70">Ideal for groups of 5-15 people</p>
            </div>
          </div>
        </div>

        {/* Contact Info */}
        <div className="text-center border-t border-white/20 pt-16 lg:pt-20">
          <p className="text-base lg:text-lg xl:text-xl text-white/60 mb-4 lg:mb-6">
            Need help or have questions?
          </p>
          <p className="text-lg lg:text-xl xl:text-2xl">
            Call us at <span className="font-mono">(612) 331-1260</span>
          </p>
          <p className="text-sm lg:text-base xl:text-lg text-white/50 mt-3 lg:mt-4">
            Same-day bookings available by phone only
          </p>
        </div>
      </main>
    </div>
  );
}
