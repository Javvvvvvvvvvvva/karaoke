'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  type: 'bot' | 'user';
  content: string;
}

const FAQ_RESPONSES = {
  pricing: {
    keywords: ['price', 'cost', 'how much', 'pricing', 'rate', 'fee', 'dollar', 'cheap', 'expensive'],
    response: `💰 Here's our pricing:\n\n🏠 Small Room: $37/hour\n   Perfect for 1-8 people\n\n🏢 Large Room: $47/hour\n   Great for 9-15 people\n\n🎉 Planning a big party with 15+ guests? Give us a call at (612) 331-1260 or email mnkoreakaraoke@gmail.com for special arrangements!`
  },
  reservation: {
    keywords: ['reservation', 'reserve', 'book', 'booking', 'how to', 'schedule', 'appointment', 'make'],
    response: `📅 Making a reservation is easy!\n\n1️⃣ Click "Make a Reservation" on our homepage\n2️⃣ Pick your preferred date (book at least 1 day ahead)\n3️⃣ Choose your room size\n4️⃣ Fill in your details and submit\n\n✨ All reservations need approval - we'll confirm via email!\n\n⚠️ Need same-day booking? Call us at (612) 331-1260`
  },
  important: {
    keywords: ['rule', 'policy', 'important', 'notice', 'requirement', 'restriction', 'must', 'cancel', 'age', 'refund'],
    response: `⚠️ Important Things to Know:\n\n🔞 You must be 21+ years old\n📆 Book at least 1 day in advance\n❌ Cancellations need 24 hours notice\n🍜 No outside food or drinks\n🎊 Fridays & Saturdays: 2-hour max\n✅ All bookings require our approval\n\nWe want everyone to have a great time! 🎤`
  },
  rooms: {
    keywords: ['room', 'capacity', 'size', 'space', 'people', 'group', 'fit', 'accommodate'],
    response: `🏠 Our Karaoke Rooms:\n\n🎵 Small Rooms (3 available)\n   • Capacity: 1-8 people\n   • Cozy and perfect for smaller groups!\n\n🎶 Large Room (1 available)\n   • Capacity: 9-15 people\n   • Spacious for bigger celebrations!\n\n🎉 Got more than 15 people?\n   Call us at (612) 331-1260 or email mnkoreakaraoke@gmail.com - we'll make it work!`
  },
  hours: {
    keywords: ['hour', 'time', 'open', 'close', 'when', 'schedule', 'operation', 'available'],
    response: `⏰ Our Opening Hours:\n\n📅 Monday-Wednesday:\n   11:00 AM - 8:00 PM\n\n📅 Thursday:\n   11:00 AM - 11:00 PM\n\n🎉 Friday-Saturday:\n   11:00 AM - 1:00 AM\n\n📅 Sunday:\n   5:00 PM - 11:00 PM\n\n💡 For any questions, call us at (612) 331-1260!`
  },
  food: {
    keywords: ['food', 'eat', 'meal', 'menu', 'dinner', 'lunch', 'drink', 'beverage', 'order', 'restaurant'],
    response: `🍜 Food & Drinks:\n\nYes! You can order food from our restaurant!\n\n✨ We're a full Korean restaurant with a complete menu\n🍺 Full bar available\n🎉 Perfect for combining dinner with karaoke\n\n💡 Ask your server about our menu when you arrive, or call (612) 331-1260 for menu details!`
  }
};

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      type: 'bot',
      content: '👋 Hi there! Welcome to Korea Restaurant Karaoke!\n\nI can help you with:\n\n💰 Pricing & Room Rates\n📅 How to Make a Reservation\n⚠️ Important Rules & Policies\n🏠 Room Sizes & Capacity\n⏰ Opening Hours\n🍜 Food & Drinks\n🎉 Large Party Inquiries (15+ people)\n\nFeel free to click a quick question below or type anything you want to know!'
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const getBotResponse = (userMessage: string): string => {
    const lowerMessage = userMessage.toLowerCase();

    // Check for large party inquiry
    if (lowerMessage.match(/\b(15|16|17|18|19|20|\d{2,})\s*(people|person|guest|pax)/)) {
      return `🎉 Wow, that's a big party!\n\nFor groups of 15+ people, let's chat directly so we can make sure everything's perfect:\n\n📞 Call us: (612) 331-1260\n📧 Email us: mnkoreakaraoke@gmail.com\n\nWe love hosting large groups and can arrange special accommodations!\n\n✨ Can't wait to celebrate with you!`;
    }

    // Check each FAQ category
    for (const [, faq] of Object.entries(FAQ_RESPONSES)) {
      if (faq.keywords.some(keyword => lowerMessage.includes(keyword))) {
        return faq.response;
      }
    }

    // Default response for unrecognized questions
    return `🤔 Hmm, I'm not sure about that one!\n\nI'm here to help with:\n\n💰 Pricing & Rates\n📅 Making Reservations\n⚠️ Rules & Policies\n🏠 Room Information\n⏰ Opening Hours\n🍜 Food & Drinks\n\nFor anything else, our friendly staff would love to help:\n\n📞 Call: (612) 331-1260\n📧 Email: mnkoreakaraoke@gmail.com\n\nWe're here for you! 😊`;
  };

  const handleQuickQuestion = (question: string) => {
    setMessages(prev => [...prev, { type: 'user', content: question }]);
    setIsTyping(true);
    
    setTimeout(() => {
      const response = getBotResponse(question);
      setMessages(prev => [...prev, { type: 'bot', content: response }]);
      setIsTyping(false);
    }, 800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    setMessages(prev => [...prev, { type: 'user', content: input }]);
    setIsTyping(true);
    
    setTimeout(() => {
      const response = getBotResponse(input);
      setMessages(prev => [...prev, { type: 'bot', content: response }]);
      setIsTyping(false);
    }, 800);

    setInput('');
  };

  return (
    <>
      {/* Chat Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 lg:bottom-8 lg:right-8 z-50 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black p-4 lg:p-6 rounded-full shadow-2xl hover:from-yellow-400 hover:to-yellow-500 transition-all transform hover:scale-110 hover:rotate-12 active:scale-95"
        aria-label="Open chat"
      >
        {isOpen ? (
          <svg className="w-6 h-6 lg:w-8 lg:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <div className="relative">
            <svg className="w-6 h-6 lg:w-8 lg:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <span className="absolute -top-1 -right-1 w-3 h-3 lg:w-4 lg:h-4 bg-red-500 rounded-full animate-pulse"></span>
          </div>
        )}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-20 right-6 lg:bottom-24 lg:right-8 z-50 w-[90vw] sm:w-[380px] h-[70vh] sm:h-[550px] bg-gray-900 border border-white/20 rounded-xl shadow-2xl flex flex-col animate-fadeIn">
          {/* Header */}
          <div className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black p-4 rounded-t-xl">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🎤</span>
              <div>
                <h3 className="font-serif text-lg font-semibold">Karaoke Assistant</h3>
                <p className="text-xs opacity-80">We're here to help!</p>
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex gap-2 ${message.type === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
              >
                {message.type === 'bot' && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-yellow-500 to-yellow-600 flex items-center justify-center text-black font-bold text-sm">
                    🎤
                  </div>
                )}
                <div
                  className={`max-w-[75%] p-3 rounded-2xl shadow-lg ${
                    message.type === 'user'
                      ? 'bg-gradient-to-r from-yellow-500 to-yellow-600 text-black rounded-br-none'
                      : 'bg-gray-800 text-white border border-white/20 rounded-bl-none'
                  }`}
                >
                  <p className="text-sm leading-relaxed whitespace-pre-line">{message.content}</p>
                </div>
                {message.type === 'user' && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white font-bold text-sm">
                    👤
                  </div>
                )}
              </div>
            ))}
            
            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex gap-2 justify-start animate-fadeIn">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-yellow-500 to-yellow-600 flex items-center justify-center text-black font-bold text-sm">
                  🎤
                </div>
                <div className="bg-gray-800 text-white border border-white/20 p-3 rounded-2xl rounded-bl-none shadow-lg">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 bg-white/40 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
                    <div className="w-2 h-2 bg-white/40 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
                    <div className="w-2 h-2 bg-white/40 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Questions */}
          {messages.length === 1 && !isTyping && (
            <div className="p-4 border-t border-white/10 space-y-2 animate-fadeIn">
              <p className="text-xs text-white/50 mb-3 font-medium">✨ Quick Questions:</p>
              <button
                onClick={() => handleQuickQuestion('What are your prices?')}
                className="w-full text-left p-3 bg-gray-800 hover:bg-gradient-to-r hover:from-yellow-500/20 hover:to-yellow-600/20 rounded-xl text-sm text-white border border-white/10 hover:border-yellow-500/50 transition-all transform hover:scale-[1.02] hover:shadow-lg"
              >
                <span className="font-semibold">💰 Pricing Information</span>
              </button>
              <button
                onClick={() => handleQuickQuestion('How do I make a reservation?')}
                className="w-full text-left p-3 bg-gray-800 hover:bg-gradient-to-r hover:from-yellow-500/20 hover:to-yellow-600/20 rounded-xl text-sm text-white border border-white/10 hover:border-yellow-500/50 transition-all transform hover:scale-[1.02] hover:shadow-lg"
              >
                <span className="font-semibold">📅 How to Reserve</span>
              </button>
              <button
                onClick={() => handleQuickQuestion('What are the important rules?')}
                className="w-full text-left p-3 bg-gray-800 hover:bg-gradient-to-r hover:from-yellow-500/20 hover:to-yellow-600/20 rounded-xl text-sm text-white border border-white/10 hover:border-yellow-500/50 transition-all transform hover:scale-[1.02] hover:shadow-lg"
              >
                <span className="font-semibold">⚠️ Rules & Policies</span>
              </button>
              <button
                onClick={() => handleQuickQuestion('Tell me about your rooms')}
                className="w-full text-left p-3 bg-gray-800 hover:bg-gradient-to-r hover:from-yellow-500/20 hover:to-yellow-600/20 rounded-xl text-sm text-white border border-white/10 hover:border-yellow-500/50 transition-all transform hover:scale-[1.02] hover:shadow-lg"
              >
                <span className="font-semibold">🏠 Room Options</span>
              </button>
            </div>
          )}

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-white/10 bg-gray-900/50">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask me anything..."
                disabled={isTyping}
                className="flex-1 bg-gray-800 text-white border border-white/20 rounded-xl px-4 py-3 focus:outline-none focus:border-yellow-500 focus:ring-2 focus:ring-yellow-500/20 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <button
                type="submit"
                disabled={isTyping || !input.trim()}
                className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-4 py-3 rounded-xl hover:from-yellow-400 hover:to-yellow-500 transition-all font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

