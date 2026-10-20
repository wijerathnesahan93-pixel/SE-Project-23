import { Router, Request, Response } from 'express';
import { query } from '../db';
import { APIResponse, NotificationItem } from '@lpf/shared';

export const notificationsRouter = Router();

// In-memory demo notifications store
let mockNotifications: NotificationItem[] = [
  {
    id: 'notif-1',
    userId: 'student-sahan-001',
    title: 'New Assignment Published',
    message: 'Physics - Unit 03 Newton Laws MCQ practice is now active.',
    type: 'ASSIGNMENT',
    isRead: false,
    linkUrl: '/student',
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(), // 12m ago
  },
  {
    id: 'notif-2',
    userId: 'student-sahan-001',
    title: 'Attendance Recorded',
    message: 'Present via RFID (Gate 01 Reader) at 07:42 AM.',
    type: 'ATTENDANCE',
    isRead: false,
    linkUrl: '/student',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2h ago
  },
  {
    id: 'notif-3',
    userId: 'student-sahan-001',
    title: 'Term 1 Academic Report Released',
    message: 'Official Term 1 report card is now available for download.',
    type: 'REPORT',
    isRead: true,
    linkUrl: '/parent',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1d ago
  },
  {
    id: 'notif-4',
    userId: 'student-sahan-001',
    title: 'Topic Score Update',
    message: 'Chemical Bonding score updated to 42.0% (Weak Category).',
    type: 'RESULT',
    isRead: true,
    linkUrl: '/student/ai-assistant?prompt=Help%20me%20revise%20my%20weak%20topics%20in%20Chemistry',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString(), // 1.5d ago
  },
];

/**
 * US-091 & US-092: Get notifications list and unread count
 * GET /api/v1/notifications
 */
notificationsRouter.get('/', async (req: Request, res: Response<APIResponse<{ notifications: NotificationItem[]; unreadCount: number }>>) => {
  const userId = (req.query.userId as string) || 'student-sahan-001';

  try {
    let notifications: NotificationItem[] = [];
    try {
      const dbRes = await query(
        `SELECT id, user_id AS "userId", title, message, type, is_read AS "isRead", link_url AS "linkUrl", created_at AS "createdAt"
         FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC LIMIT 20`,
        [userId]
      );
      notifications = dbRes.rows;
    } catch {
      notifications = mockNotifications;
    }

    if (notifications.length === 0) {
      notifications = mockNotifications;
    }

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.status(200).json({
      success: true,
      data: {
        notifications,
        unreadCount,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: { code: 'NOTIFICATIONS_FETCH_ERROR', message: err.message },
    });
  }
});

/**
 * US-093: Mark single notification as read
 * PATCH /api/v1/notifications/:id/read
 */
notificationsRouter.patch('/:id/read', async (req: Request, res: Response<APIResponse<{ updatedId: string }>>) => {
  const { id } = req.params;

  try {
    await query(`UPDATE notifications SET is_read = TRUE WHERE id = $1`, [id]);
  } catch {
    const item = mockNotifications.find((n) => n.id === id);
    if (item) {
      item.isRead = true;
    }
  }

  res.status(200).json({
    success: true,
    data: { updatedId: id },
  });
});

/**
 * US-094: Mark all notifications as read
 * POST /api/v1/notifications/mark-all-read
 */
notificationsRouter.post('/mark-all-read', async (req: Request, res: Response<APIResponse<{ count: number }>>) => {
  const userId = (req.body.userId as string) || 'student-sahan-001';

  try {
    await query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [userId]);
  } catch {
    mockNotifications.forEach((n) => {
      n.isRead = true;
    });
  }

  res.status(200).json({
    success: true,
    data: { count: mockNotifications.length },
  });
});
