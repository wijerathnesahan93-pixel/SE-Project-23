'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { fetchAPI } from '../lib/api';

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
  childrenError: string | null;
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
  const [childrenError, setChildrenError] = useState<string | null>(null);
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
      setChildrenError(null);
      const res = await fetchAPI<{ total: number; children: LinkedChild[] }>('/parent/children');
      if (res.success && res.data) {
        const list = res.data.children || [];
        setLinkedChildren(list);

        if (list.length > 0) {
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
          setSelectedChildIdState('');
        }
      } else {
        setChildrenError(res.error?.message || 'Failed to load linked students.');
        setLinkedChildren([]);
        setSelectedChildIdState('');
      }
    } catch (err) {
      console.error('[ParentContext] Error fetching linked children:', err);
      setChildrenError(err instanceof Error ? err.message : 'Network error loading linked students.');
    } finally {
      setIsLoadingChildren(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetchAPI<{ unreadCount: number; notifications: ParentNotification[] }>('/parent/notifications');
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
      const res = await fetchAPI('/parent/notifications/read', {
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
      const res = await fetchAPI('/parent/notifications/read', {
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

  const selectedChild = useMemo(
    () => linkedChildren.find(c => c.id === selectedChildId) || linkedChildren[0] || null,
    [linkedChildren, selectedChildId]
  );

  const contextValue = useMemo<ParentContextType>(
    () => ({
      children: linkedChildren,
      selectedChild,
      selectedChildId,
      setSelectedChildId,
      isLoadingChildren,
      childrenError,
      notifications,
      unreadNotificationsCount: unreadCount,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      refreshChildren: fetchChildren,
      refreshNotifications: fetchNotifications,
      mobileOpen,
      setMobileOpen,
      toggleMobileOpen,
    }),
    [
      linkedChildren,
      selectedChild,
      selectedChildId,
      setSelectedChildId,
      isLoadingChildren,
      childrenError,
      notifications,
      unreadCount,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      fetchChildren,
      fetchNotifications,
      mobileOpen,
      toggleMobileOpen,
    ]
  );

  return (
    <ParentContext.Provider value={contextValue}>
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
