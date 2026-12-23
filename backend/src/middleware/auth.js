import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { HttpError } from './errors.js';

export async function authenticate(req, res, next) {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    next(new HttpError(401, 'Sign in to continue.'));
    return;
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    next(new HttpError(401, 'Your session is invalid or expired.'));
    return;
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId)) {
    next(new HttpError(401, 'Your session is invalid or expired.'));
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, username: true, email: true, phone: true, role: true, active: true }
  });
  if (!user || !user.active) throw new HttpError(401, 'This account is unavailable.');
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return function (req, res, next) {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new HttpError(403, 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}
