'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, Clock, FileText, CalendarCheck, Award, MessageSquare, AlertCircle } from 'lucide-react';
import { fetchAPI } from '../../lib/api';
import { NotificationItem } from '@lpf/shared';

interface NotificationBellProps {
  userId?: string;
}

export function NotificationBell({ userId = 'student-sahan-001' }: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'ATTENDANCE' | 'ACADEMIC'>('ALL');
  const popoverRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const res = await fetchAPI<{ notifications: NotificationItem[]; unreadCount: number }>(`/notifications?userId=${userId}`);
      if (res.success && res.data) {
        setNotifications(res.data.notifications);
        setUnreadCount(res.data.unreadCount);
      }
    } catch {
      // Fallback in-memory defaults
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 15000);
    return () => clearInterval(interval);
  }, [userId]);

  // Handle clicking outside to close popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await fetchAPI(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await fetchAPI('/notifications/mark-all-read', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (e) {
      console.error(e);
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'ATTENDANCE') return n.type === 'ATTENDANCE';
    if (filter === 'ACADEMIC') return n.type === 'ASSIGNMENT' || n.type === 'RESULT' || n.type === 'REPORT';
    return true;
  });

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'ATTENDANCE':
        return <CalendarCheck size={15} color="#25855A" />;
      case 'ASSIGNMENT':
        return <FileText size={15} color="#7655C9" />;
      case 'RESULT':
        return <Award size={15} color="#C88724" />;
      case 'REPORT':
        return <Award size={15} color="#6673CC" />;
      default:
        return <MessageSquare size={15} color="#777386" />;
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={popoverRef}>
      {/* Bell Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="View notifications"
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '10px',
          border: '1px solid #eae7f0',
          background: isOpen ? '#f0ebfa' : '#fff',
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
          position: 'relative',
          transition: 'all 0.15s ease',
        }}
      >
        <Bell size={18} color={isOpen ? '#7655C9' : '#615b70'} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '6px',
              right: '6px',
              minWidth: '16px',
              height: '16px',
              borderRadius: '8px',
              background: '#D95364',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 800,
              display: 'grid',
              placeItems: 'center',
              padding: '0 3px',
              border: '2px solid #fff',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Card */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: '48px',
            right: 0,
            width: '360px',
            background: '#fff',
            borderRadius: '14px',
            border: '1px solid #eae7f0',
            boxShadow: '0 16px 42px rgba(40, 29, 71, 0.13), 0 3px 10px rgba(40, 29, 71, 0.05)',
            zIndex: 100,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Popover Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              borderBottom: '1px solid #f0edf5',
              background: '#fff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontWeight: 800, fontSize: '13.5px', color: '#282332' }}>Notifications</span>
              {unreadCount > 0 && (
                <span
                  style={{
                    background: '#F0EBFA',
                    color: '#7655C9',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '10px',
                  }}
                >
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#7655C9',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <CheckCheck size={13} />
                <span>Mark all as read</span>
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div
            style={{
              display: 'flex',
              gap: '4px',
              padding: '8px 12px',
              background: '#F7F6FA',
              borderBottom: '1px solid #f0edf5',
            }}
          >
            {(['ALL', 'UNREAD', 'ATTENDANCE', 'ACADEMIC'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  background: filter === tab ? '#fff' : 'transparent',
                  color: filter === tab ? '#7655C9' : '#777386',
                  fontWeight: filter === tab ? 700 : 500,
                  fontSize: '11px',
                  cursor: 'pointer',
                  boxShadow: filter === tab ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                {tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {/* Notifications Scroll List */}
          <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
            {filteredNotifications.length === 0 ? (
              <div style={{ padding: '36px 16px', textAlign: 'center', color: '#9691a5', fontSize: '12px' }}>
                <Clock size={24} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
                <div>No notifications in this category.</div>
              </div>
            ) : (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleMarkAsRead(n.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    padding: '12px 16px',
                    borderBottom: '1px solid #f5f2f8',
                    background: n.isRead ? '#fff' : '#fbf9ff',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                  }}
                >
                  {/* Icon Indicator */}
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: n.isRead ? '#f3f0f7' : '#F0EBFA',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {getIcon(n.type)}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                      <strong
                        style={{
                          fontSize: '12px',
                          color: '#282332',
                          fontWeight: n.isRead ? 600 : 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {n.title}
                      </strong>
                      {!n.isRead && (
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            background: '#7655C9',
                            flexShrink: 0,
                          }}
                        />
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: '#777386',
                        marginTop: '3px',
                        lineHeight: 1.45,
                      }}
                    >
                      {n.message}
                    </div>
                    <div style={{ fontSize: '9.5px', color: '#9691a5', marginTop: '5px' }}>
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} •{' '}
                      {new Date(n.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
