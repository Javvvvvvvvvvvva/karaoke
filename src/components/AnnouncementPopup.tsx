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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
      <div className="bg-paper border border-line shadow-xl max-w-2xl w-full p-6 sm:p-8 relative">
        {visibleAnnouncements.map((announcement, index) => (
          <div key={announcement.id} className={index > 0 ? 'mt-6 pt-6 border-t border-line' : ''}>
            <div className="flex items-start justify-between mb-4">
              <h3 className="font-display italic text-[24px] sm:text-[28px] text-red">
                {announcement.title}
              </h3>
              <button
                onClick={() => handleDismiss(announcement.id)}
                className="text-ink-3 hover:text-ink transition-colors p-2 hover:bg-bg-2"
                aria-label="Close announcement"
              >
                <X size={24} />
              </button>
            </div>
            <div className="font-sans text-[14px] sm:text-[16px] text-ink-2 leading-relaxed whitespace-pre-line">
              {announcement.message}
            </div>
          </div>
        ))}
        <div className="mt-6 pt-6 border-t border-line">
          <button
            onClick={() => visibleAnnouncements.forEach(a => handleDismiss(a.id))}
            className="w-full bg-ink text-bg py-4 font-display italic text-[17px] hover:bg-red transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
