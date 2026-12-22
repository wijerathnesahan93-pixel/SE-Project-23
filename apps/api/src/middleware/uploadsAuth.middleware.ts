import express from 'express';
import path from 'node:path';
import { requireAuth } from '../middleware/auth.middleware';
import { fileAccessRepository, FileAccessRepository } from '../services/fileAccess.repository';

function runAuthMiddleware(
  req: express.Request,
  res: express.Response,
  authenticate: express.RequestHandler
): Promise<{ ok: boolean; err?: unknown }> {
  return new Promise((resolve) => {
    const onDone = () => {
      cleanup();
      resolve({ ok: false });
    };
    const cleanup = () => {
      res.off('finish', onDone);
      res.off('close', onDone);
    };

    res.once('finish', onDone);
    res.once('close', onDone);

    Promise.resolve(
      authenticate(req, res, (err?: unknown) => {
        cleanup();
        if (err) {
          resolve({ ok: false, err });
        } else {
          resolve({ ok: true });
        }
      })
    ).catch((err) => {
      cleanup();
      resolve({ ok: false, err });
    });
  });
}

function sendForbidden(res: express.Response, message: string): void {
  res.status(403).json({
    success: false,
    error: { code: 'FORBIDDEN', message },
  });
}

/**
 * Factory creating the `/uploads` authorization guard middleware.
 * Subject cover images remain accessible for UI cards; materials & coursework
 * require an authenticated session and object-level database authorization.
 */
export function createUploadsAuthGuard(
  repo: Pick<FileAccessRepository, 'canAccessMaterial' | 'canAccessCoursework'> = fileAccessRepository,
  authenticate: express.RequestHandler = requireAuth
): express.RequestHandler {
  return async (req, res, next) => {
    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_PATH', message: 'Invalid storage path.' },
      });
      return;
    }

    const cleanPath = decodedPath.replace(/^\/+/, '');
    if (cleanPath.includes('..') || cleanPath.includes('\\') || cleanPath.includes('\0')) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_PATH', message: 'Invalid storage path.' },
      });
      return;
    }

    if (cleanPath.startsWith('subjects/')) {
      next();
      return;
    }

    const authResult = await runAuthMiddleware(req, res, authenticate);
    if (authResult.err && !res.headersSent) {
      next(authResult.err);
      return;
    }
    if (!authResult.ok || !req.user) {
      if (!res.headersSent) {
        res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
        });
      }
      return;
    }

    const { id: userId, role } = req.user;
    const fileUrl = `/uploads/${cleanPath}`;

    try {
      if (cleanPath.startsWith('materials/')) {
        const allowed = await repo.canAccessMaterial({
          userId,
          role,
          fileUrl,
          storageKey: cleanPath,
        });
        if (allowed) {
          next();
          return;
        }
        sendForbidden(res, 'You are not authorized to access this learning material.');
        return;
      }

      if (cleanPath.startsWith('coursework/')) {
        const allowed = await repo.canAccessCoursework({
          userId,
          role,
          fileUrl,
          storageKey: cleanPath,
          fileName: path.basename(cleanPath),
        });
        if (allowed) {
          next();
          return;
        }
        sendForbidden(res, 'You are not authorized to access this coursework file.');
        return;
      }

      sendForbidden(res, 'Access to this storage path is restricted.');
    } catch {
      res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to verify file authorization.' },
      });
    }
  };
}

export const uploadsAuthGuard = createUploadsAuthGuard();
