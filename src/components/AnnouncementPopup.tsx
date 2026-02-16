'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Announcement } from '@/types/database';

export default function AnnouncementPopup() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchAnnouncements();
    
    // Load dismissed announcements from sessionStorage (cleared on page refresh)
    const saved = sessionStorage.getItem('dismissedAnnouncements');
    if (saved) {
      try {
        setDismissedIds(JSON.parse(saved));
      } catch (e) {
        console.error('Error parsing dismissed announcements:', e);
      }
    }
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const response = await fetch('/api/announcements');
      const data = await response.json();
      if (data.announcements) {
        setAnnouncements(data.announcements);
      }
    } catch (error) {
      console.error('Error fetching announcements:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDismiss = (id: string) => {
    const newDismissed = [...dismissedIds, id];
    setDismissedIds(newDismissed);
    sessionStorage.setItem('dismissedAnnouncements', JSON.stringify(newDismissed));
  };

  if (isLoading) {
    return null;
  }

  // Filter out dismissed announcements
  const visibleAnnouncements = announcements.filter(
    (announcement) => !dismissedIds.includes(announcement.id)
  );

  if (visibleAnnouncements.length === 0) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-gradient-to-br from-gray-900 via-black to-gray-800 border-2 border-yellow-500/50 rounded-2xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 relative">
        {visibleAnnouncements.map((announcement, index) => (
          <div key={announcement.id} className={index > 0 ? 'mt-6 pt-6 border-t border-white/20' : ''}>
            <div className="flex items-start justify-between mb-4">
              <h3 className="text-2xl sm:text-3xl font-serif text-yellow-400">
                {announcement.title}
              </h3>
              <button
                onClick={() => handleDismiss(announcement.id)}
                className="text-white/60 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-lg"
                aria-label="Close announcement"
              >
                <X size={24} />
              </button>
            </div>
            <div className="text-white/90 text-base sm:text-lg leading-relaxed whitespace-pre-line">
              {announcement.message}
            </div>
          </div>
        ))}
        <div className="mt-6 pt-6 border-t border-white/20">
          <button
            onClick={() => visibleAnnouncements.forEach(a => handleDismiss(a.id))}
            className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-semibold py-3 px-6 rounded-lg transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

