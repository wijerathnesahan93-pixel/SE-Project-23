'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import { getStoredUser } from '../lib/auth';

export interface LinkedChild {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  studentCode: string;
  academicGroupId: string;
  className: string;
  levelName: string;
  cambridgeStage: string;
  rfidCardUid: string;
  isActive: boolean;
  enrolledSubjectsCount: number;
}

export interface ParentNotification {
  id: string;
  title: string;
  message: string;
  type: 'ASSIGNMENT' | 'RESULT' | 'ATTENDANCE' | 'REPORT' | 'ANNOUNCEMENT';
  linkUrl: string;
  isRead: boolean;
  createdAt: string;
}

interface ParentContextType {
  children: LinkedChild[];
  selectedChild: LinkedChild | null;
  selectedChildId: string;
  setSelectedChildId: (id: string) => void;
  isLoadingChildren: boolean;
  notifications: ParentNotification[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  refreshChildren: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  toggleMobileOpen: () => void;
}

const ParentContext = createContext<ParentContextType | undefined>(undefined);

export function ParentProvider({ children }: { children: React.ReactNode }) {
  const [linkedChildren, setLinkedChildren] = useState<LinkedChild[]>([]);
  const [selectedChildId, setSelectedChildIdState] = useState<string>('');
  const [isLoadingChildren, setIsLoadingChildren] = useState<boolean>(true);
  const [notifications, setNotifications] = useState<ParentNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  const toggleMobileOpen = useCallback(() => {
    setMobileOpen(prev => !prev);
  }, []);

  const setSelectedChildId = useCallback((id: string) => {
    setSelectedChildIdState(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem('lpf_parent_selected_child_id', id);
    }
  }, []);

  const fetchChildren = useCallback(async () => {
    try {
      setIsLoadingChildren(true);
      const res = await apiRequest<{ total: number; children: LinkedChild[] }>('/parent/children');
      if (res.success && res.data && res.data.children.length > 0) {
        const list = res.data.children;
        setLinkedChildren(list);

        // Retrieve persisted child ID or default to first child
        const savedChildId = typeof window !== 'undefined' ? localStorage.getItem('lpf_parent_selected_child_id') : null;
        const exists = list.find(c => c.id === savedChildId);
        if (exists) {
          setSelectedChildIdState(exists.id);
        } else {
          setSelectedChildIdState(list[0].id);
          if (typeof window !== 'undefined') {
            localStorage.setItem('lpf_parent_selected_child_id', list[0].id);
          }
        }
      } else {
        setLinkedChildren([]);
        setSelectedChildIdState('');
      }
    } catch (err) {
      console.error('[ParentContext] Error fetching linked children:', err);
    } finally {
      setIsLoadingChildren(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await apiRequest<{ unreadCount: number; notifications: ParentNotification[] }>('/parent/notifications');
      if (res.success && res.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (err) {
      console.error('[ParentContext] Error fetching notifications:', err);
    }
  }, []);

  const markNotificationAsRead = useCallback(async (id: string) => {
    try {
      const res = await apiRequest('/parent/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ notificationId: id }),
      });
      if (res.success) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error('[ParentContext] Error marking notification as read:', err);
    }
  }, []);

  const markAllNotificationsAsRead = useCallback(async () => {
    try {
      const res = await apiRequest('/parent/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ markAll: true }),
      });
      if (res.success) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch (err) {
      console.error('[ParentContext] Error marking all notifications as read:', err);
    }
  }, []);

  useEffect(() => {
    fetchChildren();
    fetchNotifications();
  }, [fetchChildren, fetchNotifications]);

  const selectedChild = linkedChildren.find(c => c.id === selectedChildId) || linkedChildren[0] || null;

  return (
    <ParentContext.Provider
      value={{
        children: linkedChildren,
        selectedChild,
        selectedChildId,
        setSelectedChildId,
        isLoadingChildren,
        notifications,
        unreadNotificationsCount: unreadCount,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        refreshChildren: fetchChildren,
        refreshNotifications: fetchNotifications,
        mobileOpen,
        setMobileOpen,
        toggleMobileOpen,
      }}
    >
      {children}
    </ParentContext.Provider>
  );
}

export function useParentContext() {
  const context = useContext(ParentContext);
  if (!context) {
    throw new Error('useParentContext must be used within a ParentProvider');
  }
  return context;
}
