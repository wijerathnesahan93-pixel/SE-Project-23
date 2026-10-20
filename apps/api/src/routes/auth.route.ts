import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { USER_ROLES, UserRole, APIResponse, User } from '@lpf/shared';
import { requireAuth, AuthenticatedUser } from '../middleware/auth.middleware';

export const authRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'lpf_super_secret_jwt_key_2026_change_in_production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// In-memory seed accounts (backed by PostgreSQL in full persistence)
interface StoredUser extends User {
  passwordHash: string;
}

const DEMO_USERS: StoredUser[] = [
  {
    id: 'usr_admin_01',
    email: 'admin@lpf.lk',
    firstName: 'Admin',
    lastName: 'User',
    role: USER_ROLES.ADMIN,
    isActive: true,
    passwordHash: bcrypt.hashSync('Admin@123', 10),
    createdAt: new Date().toISOString(),
  },
  {
    id: 'usr_teacher_01',
    email: 'teacher@lpf.lk',
    firstName: 'Kamal',
    lastName: 'Perera',
    role: USER_ROLES.TEACHER,
    isActive: true,
    passwordHash: bcrypt.hashSync('Teacher@123', 10),
    createdAt: new Date().toISOString(),
  },
  {
    id: 'usr_student_01',
    email: 'student@lpf.lk',
    firstName: 'Sahan',
    lastName: 'Navoda',
    role: USER_ROLES.STUDENT,
    isActive: true,
    passwordHash: bcrypt.hashSync('Student@123', 10),
    createdAt: new Date().toISOString(),
  },
  {
    id: 'usr_parent_01',
    email: 'parent@lpf.lk',
    firstName: 'Sunil',
    lastName: 'Navoda',
    role: USER_ROLES.PARENT,
    isActive: true,
    passwordHash: bcrypt.hashSync('Parent@123', 10),
    createdAt: new Date().toISOString(),
  },
];

// POST /api/v1/auth/login (US-001, US-004, US-005)
authRouter.post('/login', async (req: Request, res: Response<APIResponse>): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please provide both email and password.',
        },
      });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = DEMO_USERS.find((u) => u.email.toLowerCase() === cleanEmail);

    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email address or password.',
        },
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_DEACTIVATED',
          message: 'Your account has been deactivated. Please contact an Administrator.',
        },
      });
      return;
    }

    const isMatch = bcrypt.compareSync(String(password), user.passwordHash);
    if (!isMatch) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email address or password.',
        },
      });
      return;
    }

    // Generate JWT payload with role
    const payload: AuthenticatedUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'An error occurred during authentication.',
        details: error.message,
      },
    });
  }
});

// GET /api/v1/auth/me (Returns authenticated user profile)
authRouter.get('/me', requireAuth, (req: Request, res: Response<APIResponse>): void => {
  res.json({
    success: true,
    data: {
      user: req.user,
    },
  });
});
