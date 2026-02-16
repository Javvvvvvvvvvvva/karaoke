'use client';

import { useState, useEffect } from 'react';
import { Announcement, BlockedDate } from '@/types/database';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { Lock, LogOut, Plus, Edit, Trash2, Calendar, Bell, X, Check, AlertCircle, GripVertical, Clock } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Sortable Announcement Item Component
function SortableAnnouncementItem({ announcement, onEdit, onDelete }: { announcement: Announcement; onEdit: (a: Announcement) => void; onDelete: (id: string) => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: announcement.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-gradient-to-br from-gray-900/90 to-black/90 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6 hover:border-yellow-500/30 transition-all shadow-lg"
    >
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1 flex items-start gap-3">
          <button
            {...attributes}
            {...listeners}
            className="mt-1 cursor-grab active:cursor-grabbing text-gray-500 hover:text-yellow-500 transition-colors p-1"
            aria-label="Drag to reorder"
          >
            <GripVertical className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h3 className="text-xl font-semibold text-yellow-400">{announcement.title}</h3>
              <span className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 ${announcement.is_active ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-gray-700/50 text-gray-400 border border-gray-600/50'}`}>
                {announcement.is_active ? <Check className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                {announcement.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="text-gray-400 text-sm flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {announcement.start_date && announcement.end_date
                ? `${announcement.start_date} ~ ${announcement.end_date}`
                : announcement.start_date
                ? `From ${announcement.start_date}`
                : announcement.end_date
                ? `Until ${announcement.end_date}`
                : 'No date restriction'}
            </p>
          </div>
        </div>
        <div className="flex gap-2 ml-4">
          <button
            onClick={() => onEdit(announcement)}
            className="flex items-center gap-1.5 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/50 text-blue-400 px-3 py-1.5 rounded-lg text-sm font-medium transition-all hover:scale-105"
          >
            <Edit className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            onClick={() => onDelete(announcement.id)}
            className="flex items-center gap-1.5 bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-400 px-3 py-1.5 rounded-lg text-sm font-medium transition-all hover:scale-105"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>
      <p className="text-white/80 whitespace-pre-line leading-relaxed">{announcement.message}</p>
    </div>
  );
}

export default function NoticesManagementPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Announcement form state
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    message: '',
    is_active: true,
    start_date: '',
    end_date: '',
  });

  // Blocked date form state
  const [showBlockedDateForm, setShowBlockedDateForm] = useState(false);
  const [blockedDateForm, setBlockedDateForm] = useState({
    date: '',
    reason: '',
  });

  // Timezone fix state
  const [fixingTimezone, setFixingTimezone] = useState(false);
  const [timezoneFixResult, setTimezoneFixResult] = useState<any>(null);
  const [rollingBackTimezone, setRollingBackTimezone] = useState(false);
  const [rollbackResult, setRollbackResult] = useState<any>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await fetch('/api/admin/check-auth');
      const data = await response.json();
      setIsAuthenticated(data.authenticated);
      if (data.authenticated) {
        fetchData();
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error checking auth:', error);
      setIsAuthenticated(false);
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
        credentials: 'include', // 쿠키 포함
      });

      const data = await response.json();

      if (response.ok) {
        setIsAuthenticated(true);
        setPassword('');
        fetchData();
        toast.success('로그인 성공');
      } else {
        toast.error(data.error || '비밀번호가 올바르지 않습니다.');
      }
    } catch (error) {
      console.error('Error logging in:', error);
      toast.error('로그인 중 오류가 발생했습니다.');
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth', {
        method: 'DELETE',
        credentials: 'include', // 쿠키 포함
      });
      setIsAuthenticated(false);
      setAnnouncements([]);
      setBlockedDates([]);
      toast.success('로그아웃되었습니다.');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = announcements.findIndex(a => a.id === active.id);
      const newIndex = announcements.findIndex(a => a.id === over.id);

      const newAnnouncements = arrayMove(announcements, oldIndex, newIndex);
      setAnnouncements(newAnnouncements);

      // Save new order to database
      try {
        const response = await fetch('/api/announcements/reorder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            announcements: newAnnouncements.map((a, index) => ({
              id: a.id,
              display_order: index,
            })),
          }),
          credentials: 'include',
        });

        if (!response.ok) {
          if (response.status === 401) {
            setIsAuthenticated(false);
            toast.error('Session expired. Please log in again.');
            return;
          }
          throw new Error('Failed to save order');
        }

        toast.success('Order updated successfully');
      } catch (error: any) {
        console.error('Error reordering announcements:', error);
        toast.error('Failed to save order');
        // Revert to original order
        fetchData();
      }
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // First check if still authenticated
      const authCheck = await fetch('/api/admin/check-auth', {
        credentials: 'include',
      });
      const authData = await authCheck.json();
      
      if (!authData.authenticated) {
        setIsAuthenticated(false);
        setLoading(false);
        toast.error('Session expired. Please log in again.');
        return;
      }

      const [announcementsRes, blockedDatesRes] = await Promise.all([
        fetch('/api/announcements', { credentials: 'include' }),
        fetch('/api/blocked-dates', { credentials: 'include' }),
      ]);

      // Check for 401 errors
      if (announcementsRes.status === 401 || blockedDatesRes.status === 401) {
        setIsAuthenticated(false);
        setLoading(false);
        toast.error('Session expired. Please log in again.');
        return;
      }

      const announcementsData = await announcementsRes.json();
      const blockedDatesData = await blockedDatesRes.json();

      // For admin, we need to get all announcements (not just active ones)
      const allAnnouncementsRes = await fetch('/api/announcements/all', {
        credentials: 'include',
      });
      
      if (allAnnouncementsRes.status === 401) {
        setIsAuthenticated(false);
        setLoading(false);
        toast.error('Session expired. Please log in again.');
        return;
      }

      const allAnnouncementsData = await allAnnouncementsRes.json().catch(() => ({ announcements: [] }));

      // Sort by display_order, then by created_at
      const sortedAnnouncements = (allAnnouncementsData.announcements || announcementsData.announcements || [])
        .sort((a: Announcement, b: Announcement) => {
          const orderA = a.display_order ?? 999999;
          const orderB = b.display_order ?? 999999;
          if (orderA !== orderB) {
            return orderA - orderB;
          }
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

      setAnnouncements(sortedAnnouncements);
      setBlockedDates(blockedDatesData.blockedDates || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingAnnouncement 
        ? '/api/announcements'
        : '/api/announcements';
      
      const method = editingAnnouncement ? 'PUT' : 'POST';
      const body = editingAnnouncement
        ? { ...announcementForm, id: editingAnnouncement.id }
        : announcementForm;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'include', // 쿠키 포함
      });

      if (!response.ok) {
        // Handle 401 Unauthorized
        if (response.status === 401) {
          setIsAuthenticated(false);
          toast.error('Session expired. Please log in again.');
          return;
        }
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || errorData.details || `Failed to save announcement: ${response.status}`);
      }

      toast.success(editingAnnouncement ? 'Announcement updated successfully' : 'Announcement created successfully');
      setShowAnnouncementForm(false);
      setEditingAnnouncement(null);
      setAnnouncementForm({
        title: '',
        message: '',
        is_active: true,
        start_date: '',
        end_date: '',
      });
      fetchData();
    } catch (error: any) {
      console.error('Error saving announcement:', error);
      toast.error(error.message || 'Failed to save announcement');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm('이 공지사항을 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/announcements?id=${id}`, {
        method: 'DELETE',
        credentials: 'include', // 쿠키 포함
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `Failed to delete announcement: ${response.status}`);
      }

      toast.success('공지사항이 삭제되었습니다.');
      fetchData();
    } catch (error: any) {
      console.error('Error deleting announcement:', error);
      toast.error(error.message || '공지사항 삭제 중 오류가 발생했습니다.');
    }
  };

  const handleBlockedDateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/blocked-dates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(blockedDateForm),
        credentials: 'include', // 쿠키 포함
      });

      if (!response.ok) {
        // Handle 401 Unauthorized
        if (response.status === 401) {
          setIsAuthenticated(false);
          toast.error('Session expired. Please log in again.');
          return;
        }
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        // Handle duplicate date error (409)
        if (response.status === 409) {
          toast.error(errorData.error || 'This date is already blocked');
          return;
        }
        throw new Error(errorData.error || errorData.details || `Failed to save blocked date: ${response.status}`);
      }

      toast.success('Blocked date added successfully');
      setShowBlockedDateForm(false);
      setBlockedDateForm({ date: '', reason: '' });
      fetchData();
    } catch (error: any) {
      console.error('Error saving blocked date:', error);
      toast.error(error.message || 'Failed to save blocked date');
    }
  };

  const handleDeleteBlockedDate = async (id: string) => {
    if (!confirm('이 블록된 날짜를 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/blocked-dates?id=${id}`, {
        method: 'DELETE',
        credentials: 'include', // 쿠키 포함
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `Failed to delete blocked date: ${response.status}`);
      }

      toast.success('블록된 날짜가 삭제되었습니다.');
      fetchData();
    } catch (error: any) {
      console.error('Error deleting blocked date:', error);
      toast.error(error.message || '블록된 날짜 삭제 중 오류가 발생했습니다.');
    }
  };

  const startEditAnnouncement = (announcement: Announcement) => {
    setEditingAnnouncement(announcement);
    setAnnouncementForm({
      title: announcement.title,
      message: announcement.message,
      is_active: announcement.is_active,
      start_date: announcement.start_date || '',
      end_date: announcement.end_date || '',
    });
    setShowAnnouncementForm(true);
  };

  const handleFixTimezone = async (dryRun: boolean = true) => {
    if (!dryRun && !confirm('Are you sure you want to update all reservation times? This cannot be undone.')) {
      return;
    }

    setFixingTimezone(true);
    setTimezoneFixResult(null);
    setRollbackResult(null); // 롤백 결과 초기화

    try {
      const response = await fetch('/api/reservations/fix-timezone', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ dryRun, limit: 1000 }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || errorData.details || `Failed to fix timezone: ${response.status}`);
      }

      const result = await response.json();
      setTimezoneFixResult(result);

      if (dryRun) {
        toast.success(`Dry run completed. ${result.changed} reservations would be updated.`);
      } else {
        toast.success(`Successfully fixed ${result.changed} reservations. Backup data saved for rollback.`);
      }
    } catch (error: any) {
      console.error('Error fixing timezone:', error);
      toast.error(error.message || 'Failed to fix timezone');
    } finally {
      setFixingTimezone(false);
    }
  };

  const handleRollbackTimezone = async (dryRun: boolean = true) => {
    if (!timezoneFixResult || !timezoneFixResult.reservations) {
      toast.error('No backup data available. Please run fix-timezone first.');
      return;
    }

    if (!dryRun && !confirm('Are you sure you want to rollback all reservation times to their previous values?')) {
      return;
    }

    setRollingBackTimezone(true);
    setRollbackResult(null);

    try {
      // 변경된 예약만 롤백 (old_start_time이 있는 것들)
      const backupData = timezoneFixResult.reservations
        .filter((r: any) => r.changed && r.old_start_time && r.old_end_time)
        .map((r: any) => ({
          id: r.id,
          old_start_time: r.old_start_time,
          old_end_time: r.old_end_time,
        }));

      if (backupData.length === 0) {
        toast.error('No reservations to rollback.');
        setRollingBackTimezone(false);
        return;
      }

      const response = await fetch('/api/reservations/rollback-timezone', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ backupData, dryRun }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || errorData.details || `Failed to rollback: ${response.status}`);
      }

      const result = await response.json();
      setRollbackResult(result);

      if (dryRun) {
        toast.success(`Dry run completed. ${result.changed} reservations would be rolled back.`);
      } else {
        toast.success(`Successfully rolled back ${result.successful} reservations.`);
        setTimezoneFixResult(null); // 롤백 후 백업 데이터 초기화
      }
    } catch (error: any) {
      console.error('Error rolling back timezone:', error);
      toast.error(error.message || 'Failed to rollback timezone');
    } finally {
      setRollingBackTimezone(false);
    }
  };

  if (loading || isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white flex items-center justify-center p-6">
        <div className="bg-gradient-to-br from-gray-900/95 to-black/95 backdrop-blur-sm border border-yellow-500/30 rounded-2xl p-8 sm:p-10 max-w-md w-full shadow-2xl shadow-yellow-500/10">
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-2xl flex items-center justify-center shadow-lg shadow-yellow-500/30">
              <Lock className="w-8 h-8 text-black" />
            </div>
          </div>
          <h1 className="text-3xl lg:text-4xl font-serif mb-2 text-yellow-400 text-center font-light">Admin Access</h1>
          <p className="text-gray-400 text-sm text-center mb-8">Enter your password to continue</p>
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-300">Password</label>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all"
                  placeholder="Enter your password"
                  required
                  autoFocus
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-black font-semibold py-3.5 px-6 rounded-xl transition-all transform hover:scale-[1.02] shadow-lg shadow-yellow-500/20"
            >
              Sign In
            </button>
          </form>
          <p className="text-gray-500 text-xs mt-6 text-center">
            Authorized personnel only
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
      {/* Header */}
      <div className="border-b border-white/10 bg-black/30 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl lg:text-4xl font-serif text-yellow-400 font-light mb-1">Admin Dashboard</h1>
              <p className="text-gray-400 text-sm">Manage announcements and blocked dates</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-400 px-4 py-2.5 rounded-xl font-medium text-sm transition-all hover:scale-105"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6 lg:p-12">

        {/* Announcements Section */}
        <div className="mb-12">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center">
                <Bell className="w-5 h-5 text-yellow-400" />
              </div>
              <h2 className="text-2xl lg:text-3xl font-serif font-light">Announcements</h2>
            </div>
            <button
              onClick={() => {
                setShowAnnouncementForm(true);
                setEditingAnnouncement(null);
                setAnnouncementForm({
                  title: '',
                  message: '',
                  is_active: true,
                  start_date: '',
                  end_date: '',
                });
              }}
              className="flex items-center gap-2 bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-black px-5 py-2.5 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-lg shadow-yellow-500/20"
            >
              <Plus className="w-4 h-4" />
              New Announcement
            </button>
          </div>

          {showAnnouncementForm && (
            <div className="bg-gradient-to-br from-gray-900/90 to-black/90 backdrop-blur-sm border border-yellow-500/30 rounded-2xl p-6 lg:p-8 mb-6 shadow-xl">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl lg:text-2xl font-serif text-yellow-400 font-light">
                  {editingAnnouncement ? 'Edit Announcement' : 'New Announcement'}
                </h3>
                <button
                  onClick={() => {
                    setShowAnnouncementForm(false);
                    setEditingAnnouncement(null);
                  }}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAnnouncementSubmit} className="space-y-5">
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-300">Title</label>
                  <input
                    type="text"
                    value={announcementForm.title}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                    className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all"
                    placeholder="Enter announcement title"
                    required
                  />
                </div>
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-300">Message</label>
                  <textarea
                    value={announcementForm.message}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
                    className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all h-32 resize-none"
                    placeholder="Enter announcement message"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-2 text-sm font-medium text-gray-300">Start Date (Optional)</label>
                    <input
                      type="date"
                      value={announcementForm.start_date}
                      onChange={(e) => setAnnouncementForm({ ...announcementForm, start_date: e.target.value })}
                      className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block mb-2 text-sm font-medium text-gray-300">End Date (Optional)</label>
                    <input
                      type="date"
                      value={announcementForm.end_date}
                      onChange={(e) => setAnnouncementForm({ ...announcementForm, end_date: e.target.value })}
                      className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-gray-800/30 rounded-xl border border-gray-700/30">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={announcementForm.is_active}
                      onChange={(e) => setAnnouncementForm({ ...announcementForm, is_active: e.target.checked })}
                      className="w-5 h-5 rounded border-gray-600 bg-gray-700 text-yellow-500 focus:ring-yellow-500/50"
                    />
                    <span className="text-gray-300">Active</span>
                  </label>
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-black px-6 py-3 rounded-xl font-semibold transition-all transform hover:scale-[1.02] shadow-lg shadow-yellow-500/20"
                  >
                    {editingAnnouncement ? 'Update' : 'Create'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAnnouncementForm(false);
                      setEditingAnnouncement(null);
                    }}
                    className="px-6 py-3 bg-gray-700/50 hover:bg-gray-700 border border-gray-600/50 text-white rounded-xl font-semibold transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {announcements.length === 0 ? (
            <div className="text-center py-12 bg-gray-900/30 rounded-2xl border border-gray-700/30">
              <Bell className="w-12 h-12 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400">No announcements yet</p>
            </div>
          ) : announcements.length > 1 ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={announcements.map(a => a.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-4">
                  {announcements.map((announcement) => (
                    <SortableAnnouncementItem
                      key={announcement.id}
                      announcement={announcement}
                      onEdit={startEditAnnouncement}
                      onDelete={handleDeleteAnnouncement}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className="space-y-4">
              {announcements.map((announcement) => (
                <SortableAnnouncementItem
                  key={announcement.id}
                  announcement={announcement}
                  onEdit={startEditAnnouncement}
                  onDelete={handleDeleteAnnouncement}
                />
              ))}
            </div>
          )}
        </div>

        {/* Blocked Dates Section */}
        <div>
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
                <Calendar className="w-5 h-5 text-red-400" />
              </div>
              <h2 className="text-2xl lg:text-3xl font-serif font-light">Blocked Dates</h2>
            </div>
            <button
              onClick={() => {
                setShowBlockedDateForm(true);
                setBlockedDateForm({ date: '', reason: '' });
              }}
              className="flex items-center gap-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-400 hover:to-red-500 text-white px-5 py-2.5 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-lg shadow-red-500/20"
            >
              <Plus className="w-4 h-4" />
              Block Date
            </button>
          </div>

          {showBlockedDateForm && (
            <div className="bg-gradient-to-br from-gray-900/90 to-black/90 backdrop-blur-sm border border-red-500/30 rounded-2xl p-6 lg:p-8 mb-6 shadow-xl">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl lg:text-2xl font-serif text-red-400 font-light">Block Date</h3>
                <button
                  onClick={() => setShowBlockedDateForm(false)}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleBlockedDateSubmit} className="space-y-5">
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-300">Date</label>
                  <input
                    type="date"
                    value={blockedDateForm.date}
                    onChange={(e) => setBlockedDateForm({ ...blockedDateForm, date: e.target.value })}
                    className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-300">Reason (Optional)</label>
                  <input
                    type="text"
                    value={blockedDateForm.reason}
                    onChange={(e) => setBlockedDateForm({ ...blockedDateForm, reason: e.target.value })}
                    className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all"
                    placeholder="e.g., Christmas, New Year's Day"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-400 hover:to-red-500 text-white px-6 py-3 rounded-xl font-semibold transition-all transform hover:scale-[1.02] shadow-lg shadow-red-500/20"
                  >
                    Block Date
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBlockedDateForm(false)}
                    className="px-6 py-3 bg-gray-700/50 hover:bg-gray-700 border border-gray-600/50 text-white rounded-xl font-semibold transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-4">
            {blockedDates.map((blockedDate) => (
              <div key={blockedDate.id} className="bg-gradient-to-br from-gray-900/90 to-black/90 backdrop-blur-sm border border-red-500/30 rounded-2xl p-6 flex justify-between items-center hover:border-red-500/50 transition-all shadow-lg">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-red-500/20 rounded-xl flex items-center justify-center border border-red-500/30">
                    <Calendar className="w-6 h-6 text-red-400" />
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-red-400">{blockedDate.date}</p>
                    {blockedDate.reason && (
                      <p className="text-gray-400 text-sm mt-1">{blockedDate.reason}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteBlockedDate(blockedDate.id)}
                  className="flex items-center gap-2 bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-400 px-4 py-2 rounded-xl font-medium transition-all hover:scale-105"
                >
                  <Trash2 className="w-4 h-4" />
                  Remove
                </button>
              </div>
            ))}
            {blockedDates.length === 0 && (
              <div className="text-center py-12 bg-gray-900/30 rounded-2xl border border-gray-700/30">
                <Calendar className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                <p className="text-gray-400">No blocked dates</p>
              </div>
            )}
          </div>
        </div>

        {/* Timezone Fix Section */}
        <div className="mb-12">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
                <Clock className="w-5 h-5 text-blue-400" />
              </div>
              <h2 className="text-2xl lg:text-3xl font-serif font-light">Fix Timezone</h2>
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-900/90 to-black/90 backdrop-blur-sm border border-blue-500/30 rounded-2xl p-6 lg:p-8 shadow-xl">
            <div className="mb-6">
              <h3 className="text-xl lg:text-2xl font-serif text-blue-400 font-light mb-3">Fix Reservation Times</h3>
              <p className="text-gray-400 text-sm mb-4">
                Some reservations may have incorrect timezone offsets. This tool will fix them by recalculating the correct CST/CDT offset for each reservation.
              </p>
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 mb-6">
                <p className="text-yellow-400 text-sm font-medium mb-2">⚠️ Important:</p>
                <ul className="text-yellow-300/80 text-sm space-y-1 list-disc list-inside">
                  <li>Always run a dry run first to preview changes</li>
                  <li>This will update all reservation times in the database</li>
                  <li>Changes cannot be undone automatically</li>
                </ul>
              </div>
            </div>

            <div className="flex gap-3 flex-wrap">
              <button
                onClick={() => handleFixTimezone(true)}
                disabled={fixingTimezone}
                className="flex items-center gap-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/50 text-blue-400 px-5 py-2.5 rounded-xl font-semibold transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Clock className="w-4 h-4" />
                {fixingTimezone ? 'Checking...' : 'Dry Run (Preview)'}
              </button>
              <button
                onClick={() => handleFixTimezone(false)}
                disabled={fixingTimezone || !timezoneFixResult}
                className="flex items-center gap-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-white px-5 py-2.5 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-lg shadow-green-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4" />
                {fixingTimezone ? 'Fixing...' : 'Apply Fixes'}
              </button>
            </div>

            {timezoneFixResult && (
              <div className="mt-6 bg-gray-800/50 border border-gray-700/50 rounded-xl p-5">
                <h4 className="text-lg font-semibold text-white mb-3">Results:</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Reservations:</span>
                    <span className="text-white font-medium">{timezoneFixResult.total}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Reservations to Fix:</span>
                    <span className="text-yellow-400 font-medium">{timezoneFixResult.changed}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Status:</span>
                    <span className={timezoneFixResult.dryRun ? 'text-blue-400 font-medium' : 'text-green-400 font-medium'}>
                      {timezoneFixResult.dryRun ? 'Dry Run (No changes made)' : 'Fixed'}
                    </span>
                  </div>
                </div>
                {timezoneFixResult.changed > 0 && (
                  <div className="mt-4 max-h-60 overflow-y-auto">
                    <p className="text-xs text-gray-400 mb-2">Changed Reservations (first 10):</p>
                    <div className="space-y-1">
                      {timezoneFixResult.reservations
                        .filter((r: any) => r.changed)
                        .slice(0, 10)
                        .map((r: any) => (
                          <div key={r.id} className="text-xs bg-gray-900/50 p-2 rounded border border-gray-700/30">
                            <div className="text-gray-300">ID: {r.id.substring(0, 8)}...</div>
                            <div className="text-red-400">Old: {r.old_start_time}</div>
                            <div className="text-green-400">New: {r.new_start_time}</div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
                {!timezoneFixResult.dryRun && timezoneFixResult.changed > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-700/50">
                    <p className="text-xs text-gray-400 mb-3">Backup data saved. You can rollback if needed.</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleRollbackTimezone(true)}
                        disabled={rollingBackTimezone}
                        className="flex items-center gap-2 bg-orange-600/20 hover:bg-orange-600/30 border border-orange-500/50 text-orange-400 px-4 py-2 rounded-xl font-semibold text-sm transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Preview Rollback
                      </button>
                      <button
                        onClick={() => handleRollbackTimezone(false)}
                        disabled={rollingBackTimezone}
                        className="flex items-center gap-2 bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-400 px-4 py-2 rounded-xl font-semibold text-sm transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Rollback
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {rollbackResult && (
              <div className="mt-6 bg-gray-800/50 border border-orange-500/50 rounded-xl p-5">
                <h4 className="text-lg font-semibold text-white mb-3">Rollback Results:</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Reservations:</span>
                    <span className="text-white font-medium">{rollbackResult.total}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Reservations Rolled Back:</span>
                    <span className="text-orange-400 font-medium">{rollbackResult.successful}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Status:</span>
                    <span className={rollbackResult.dryRun ? 'text-blue-400 font-medium' : 'text-green-400 font-medium'}>
                      {rollbackResult.dryRun ? 'Dry Run (No changes made)' : 'Rolled Back'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

