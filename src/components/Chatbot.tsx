'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  type: 'bot' | 'user';
  content: string;
}

const FAQ_RESPONSES = {
  pricing: {
    keywords: ['price', 'cost', 'how much', 'pricing', 'rate', 'fee', 'dollar', 'cheap', 'expensive'],
    response: `Here's our pricing:\n\nSmall Room: $37/hour\nPerfect for 1-8 people\n\nLarge Room: $47/hour\nGreat for 9-15 people\n\nPlanning a big party with 15+ guests? Give us a call at (612) 331-1260 or email mnkoreakaraoke@gmail.com for special arrangements!`
  },
  reservation: {
    keywords: ['reservation', 'reserve', 'book', 'booking', 'how to', 'schedule', 'appointment', 'make'],
    response: `Making a reservation is easy!\n\n1. Click "Reserve" on our homepage\n2. Pick your preferred date (same-day bookings welcome!)\n3. Choose your room size\n4. Fill in your details and submit\n\nAll reservations need approval - we'll confirm via email!\n\nSame-day reservations are now available online!`
  },
  important: {
    keywords: ['rule', 'policy', 'important', 'notice', 'requirement', 'restriction', 'must', 'cancel', 'age', 'refund'],
    response: `Important Things to Know:\n\n· Same-day reservations welcome!\n· Cancellations need 12 hours notice\n· No outside food or drinks\n· Fridays & Saturdays: 2-hour max\n· All bookings require our approval\n\nWe want everyone to have a great time!`
  },
  rooms: {
    keywords: ['room', 'capacity', 'size', 'space', 'people', 'group', 'fit', 'accommodate'],
    response: `Our Karaoke Rooms:\n\nSmall Rooms (3 available)\n· Capacity: 1-8 people\n· Cozy and perfect for smaller groups!\n\nLarge Room (1 available)\n· Capacity: 9-15 people\n· Spacious for bigger celebrations!\n\nGot more than 15 people?\nCall us at (612) 331-1260 or email mnkoreakaraoke@gmail.com - we'll make it work!`
  },
  hours: {
    keywords: ['hour', 'time', 'open', 'close', 'when', 'schedule', 'operation', 'available'],
    response: `Our Opening Hours:\n\nMonday-Wednesday:\n11:00 AM - 8:00 PM\n\nThursday:\n11:00 AM - 11:00 PM\n\nFriday-Saturday:\n11:00 AM - 1:00 AM\n\nSunday:\n5:00 PM - 11:00 PM\n\nFor any questions, call us at (612) 331-1260!`
  },
  food: {
    keywords: ['food', 'eat', 'meal', 'menu', 'dinner', 'lunch', 'drink', 'beverage', 'order', 'restaurant'],
    response: `Food & Drinks:\n\nYes! You can order food from our restaurant!\n\n· We're a full Korean restaurant with a complete menu\n· Soft drinks and non-alcoholic beverages available\n· Perfect for combining dinner with karaoke\n\nAsk your server about our menu when you arrive, or call (612) 331-1260 for menu details!`
  }
};

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      type: 'bot',
      content: 'Hi there! Welcome to Shin\'s Karaoke!\n\nI can help you with:\n\n· Pricing & Room Rates\n· How to Make a Reservation\n· Important Rules & Policies\n· Room Sizes & Capacity\n· Opening Hours\n· Food & Drinks\n· Large Party Inquiries (15+ people)\n\nFeel free to click a quick question below or type anything you want to know!'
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

    if (lowerMessage.match(/\b(15|16|17|18|19|20|\d{2,})\s*(people|person|guest|pax)/)) {
      return `That's a big party!\n\nFor groups of 15+ people, let's chat directly so we can make sure everything's perfect:\n\nCall us: (612) 331-1260\nEmail us: mnkoreakaraoke@gmail.com\n\nWe love hosting large groups and can arrange special accommodations!`;
    }

    for (const [, faq] of Object.entries(FAQ_RESPONSES)) {
      if (faq.keywords.some(keyword => lowerMessage.includes(keyword))) {
        return faq.response;
      }
    }

    return `I'm not sure about that one!\n\nI'm here to help with:\n\n· Pricing & Rates\n· Making Reservations\n· Rules & Policies\n· Room Information\n· Opening Hours\n· Food & Drinks\n\nFor anything else, our friendly staff would love to help:\n\nCall: (612) 331-1260\nEmail: mnkoreakaraoke@gmail.com`;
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
        className="fixed bottom-6 right-6 lg:bottom-8 lg:right-8 z-50 bg-ink text-bg p-4 lg:p-5 shadow-lg hover:bg-red transition-all"
        aria-label="Open chat"
      >
        {isOpen ? (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <div className="relative">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red"></span>
          </div>
        )}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-20 right-6 lg:bottom-24 lg:right-8 z-50 w-[90vw] sm:w-[380px] h-[70vh] sm:h-[550px] bg-bg border border-line shadow-xl flex flex-col animate-fadeIn">
          {/* Header */}
          <div className="bg-ink text-bg p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-red flex items-center justify-center">
              <span className="font-display font-bold text-[18px] text-bg">S</span>
            </div>
            <div>
              <h3 className="font-display text-[18px]">Karaoke Assistant</h3>
              <p className="font-sans text-[12px] text-bg/70">We&apos;re here to help!</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-paper">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex gap-2 ${message.type === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
              >
                {message.type === 'bot' && (
                  <div className="flex-shrink-0 w-8 h-8 bg-red flex items-center justify-center">
                    <span className="font-display font-bold text-[14px] text-bg">S</span>
                  </div>
                )}
                <div
                  className={`max-w-[75%] p-3 ${
                    message.type === 'user'
                      ? 'bg-ink text-bg'
                      : 'bg-bg border border-line text-ink'
                  }`}
                >
                  <p className="font-sans text-[14px] leading-relaxed whitespace-pre-line">{message.content}</p>
                </div>
                {message.type === 'user' && (
                  <div className="flex-shrink-0 w-8 h-8 bg-bg-2 border border-line flex items-center justify-center">
                    <span className="font-sans text-[12px] text-ink-2">You</span>
                  </div>
                )}
              </div>
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex gap-2 justify-start animate-fadeIn">
                <div className="flex-shrink-0 w-8 h-8 bg-red flex items-center justify-center">
                  <span className="font-display font-bold text-[14px] text-bg">S</span>
                </div>
                <div className="bg-bg border border-line p-3">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 bg-ink-3 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
                    <div className="w-2 h-2 bg-ink-3 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
                    <div className="w-2 h-2 bg-ink-3 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Questions */}
          {messages.length === 1 && !isTyping && (
            <div className="p-4 border-t border-line space-y-2 bg-paper animate-fadeIn">
              <p className="font-sans text-[10px] tracking-[0.24em] uppercase text-ink-3 mb-3">Quick Questions</p>
              {[
                { icon: '·', label: 'Pricing Information', question: 'What are your prices?' },
                { icon: '·', label: 'How to Reserve', question: 'How do I make a reservation?' },
                { icon: '·', label: 'Rules & Policies', question: 'What are the important rules?' },
                { icon: '·', label: 'Room Options', question: 'Tell me about your rooms' },
              ].map((item, i) => (
                <button
                  key={i}
                  onClick={() => handleQuickQuestion(item.question)}
                  className="w-full text-left p-3 bg-bg border border-line hover:border-line-2 transition-colors"
                >
                  <span className="font-sans text-[14px] text-ink">
                    <span className="text-red mr-2">{item.icon}</span>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-line bg-bg">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask me anything..."
                disabled={isTyping}
                className="flex-1 bg-paper border border-line text-ink px-4 py-3 font-sans text-[14px] placeholder:text-ink-3 focus:border-ink focus:outline-none transition-colors disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isTyping || !input.trim()}
                className="bg-ink text-bg px-4 py-3 hover:bg-red transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
