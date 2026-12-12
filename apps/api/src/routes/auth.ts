import { loginUserSchema, registerUserSchema } from '@festos/shared';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { hashPassword, signAuthToken, verifyPassword } from '../lib/auth.js';
import { AppError } from '../lib/errors.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { parseWithSchema } from '../middleware/validate.js';
import { toUserPublic } from '../services/mappers.js';

export function createAuthRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(registerUserSchema, req.body);
      const existing = await prisma.user.findUnique({ where: { email: input.email } });
      if (existing) {
        throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
      }

      const passwordHash = await hashPassword(input.password);
      const user = await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          organizationName: input.organizationName ?? null,
        },
      });

      const token = signAuthToken({ sub: user.id, email: user.email });
      res.status(201).json({ user: toUserPublic(user), token });
    }),
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(loginUserSchema, req.body);
      const user = await prisma.user.findUnique({ where: { email: input.email } });
      if (!user) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const valid = await verifyPassword(input.password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const token = signAuthToken({ sub: user.id, email: user.email });
      res.json({ user: toUserPublic(user), token });
    }),
  );

  router.get(
    '/me',
    requireAuth,
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const user = await prisma.user.findUnique({ where: { id: req.userId } });
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Account not found');
      }
      res.json({ user: toUserPublic(user) });
    }),
  );

  return router;
}
