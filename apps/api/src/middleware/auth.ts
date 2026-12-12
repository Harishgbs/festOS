import type { NextFunction, Request, Response } from 'express';
import { verifyAuthToken } from '../lib/auth.js';
import { AppError } from '../lib/errors.js';

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userEmail?: string;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const payload = verifyAuthToken(token);
    req.userId = payload.sub;
    req.userEmail = payload.email;
  } catch {
    // Optional auth ignores invalid/expired tokens so public routes stay accessible.
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required'));
    return;
  }
  try {
    const payload = verifyAuthToken(token);
    req.userId = payload.sub;
    req.userEmail = payload.email;
    next();
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'Invalid or expired session token'));
  }
}
