'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Send, Plus, X } from 'lucide-react';
import { BroadcastAudience, NotificationSummaryDto } from '@lpf/shared';
import { fetchAPI } from '@/lib/api';

interface NotificationBellProps {
  allowBroadcast?: boolean;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ allowBroadcast = false }) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationSummaryDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showCompose, setShowCompose] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<BroadcastAudience>('ALL');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetchAPI<{ unreadCount: number; notifications: NotificationSummaryDto[] }>(
        '/notifications',
        { cache: 'no-store' }
      );
      if (res.success && res.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (err) {
      console.warn('[NotificationBell] Failed to load notifications:', err);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const intervalId = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void loadNotifications();
      }
    }, 60_000);
    return () => clearInterval(intervalId);
  }, [loadNotifications]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleMarkRead = async (notificationId?: string, markAll = false) => {
    try {
      const res = await fetchAPI('/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ notificationId, markAll }),
      });
      if (!res.success) return;
      if (markAll) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      } else if (notificationId) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.warn('[NotificationBell] Failed to mark notification as read:', err);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setSending(true);
    setStatusMsg(null);
    try {
      const res = await fetchAPI<{ message: string }>('/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title, message, audience, type: 'ANNOUNCEMENT' }),
      });
      if (res.success) {
        setStatusMsg({ text: res.data?.message || 'Announcement sent.', type: 'success' });
        setTitle('');
        setMessage('');
        setShowCompose(false);
        loadNotifications();
      } else {
        setStatusMsg({ text: res.error?.message || 'Failed to send announcement.', type: 'error' });
      }
    } catch (err) {
      console.error('[NotificationBell] Network error sending announcement:', err);
      setStatusMsg({ text: 'Network error sending announcement.', type: 'error' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        className="relative w-9 h-9 rounded-xl border border-[#EAE7F0] bg-white text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] flex items-center justify-center transition-colors cursor-pointer"
        title="Notifications"
        aria-label="Notifications"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-[#EAE7F0] z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EAE7F0] flex items-center justify-between bg-[#FAF9FD]">
            <div>
              <span className="text-xs font-bold text-[#24212D]">Notifications</span>
              {unreadCount > 0 && (
                <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F0EBFA] text-[#7655C9]">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {allowBroadcast && (
                <button
                  type="button"
                  onClick={() => setShowCompose((v) => !v)}
                  className="text-[11px] font-bold text-[#7655C9] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {showCompose ? <X size={12} /> : <Plus size={12} />}
                  <span>{showCompose ? 'Close' : 'Announce'}</span>
                </button>
              )}
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(undefined, true)}
                  className="text-[11px] font-semibold text-gray-500 hover:text-[#7655C9] flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck size={13} />
                  <span>Mark all</span>
                </button>
              )}
            </div>
          </div>

          {statusMsg && (
            <div
              className={`px-4 py-2 text-[11px] font-semibold border-b ${
                statusMsg.type === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-100'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {allowBroadcast && showCompose && (
            <form onSubmit={handleBroadcast} className="p-3.5 bg-[#FAF9FD] border-b border-[#EAE7F0] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#24212D]">Broadcast Academy Notice</span>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as BroadcastAudience)}
                  className="text-[11px] font-semibold border border-[#EAE7F0] rounded-lg px-2 py-1 bg-white text-[#24212D]"
                >
                  <option value="ALL">All Portals</option>
                  <option value="STUDENTS">Students Only</option>
                  <option value="TEACHERS">Teachers Only</option>
                  <option value="PARENTS">Parents Only</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Announcement title..."
                className="w-full px-2.5 py-1.5 text-xs border border-[#EAE7F0] rounded-lg bg-white outline-none focus:border-[#7655C9]"
              />
              <textarea
                required
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write announcement message..."
                className="w-full px-2.5 py-1.5 text-xs border border-[#EAE7F0] rounded-lg bg-white outline-none focus:border-[#7655C9] resize-none"
              />
              <button
                type="submit"
                disabled={sending}
                className="w-full py-1.5 rounded-lg bg-[#7655C9] hover:bg-[#6344B5] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send size={12} />
                <span>{sending ? 'Sending...' : 'Send Notification'}</span>
              </button>
            </form>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F0EDF5]">
            {notifications.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-gray-400">
                No notifications yet.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!item.isRead) void handleMarkRead(item.id, false);
                    if (item.linkUrl && item.linkUrl.startsWith('/') && !item.linkUrl.startsWith('//')) {
                      setOpen(false);
                      router.push(item.linkUrl);
                    }
                  }}
                  className={`px-4 py-3 text-left transition-colors cursor-pointer hover:bg-gray-50 ${
                    !item.isRead ? 'bg-[#F8F5FF]/70' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#24212D] line-clamp-1">
                      {item.title}
                    </span>
                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#7655C9] shrink-0 mt-1" />
                    )}
                  </div>
                  <p className="text-[11px] text-gray-600 mt-0.5 line-clamp-2">{item.message}</p>
                  <span className="text-[10px] text-gray-400 mt-1 block">
                    {new Date(item.createdAt).toLocaleString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
