import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/errors.js';

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role
  };
}

export async function login(req, res) {
  const identifier = String(req.body.identifier || req.body.email || '').trim().toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const requestedRole = typeof req.body.role === 'string' ? req.body.role.toUpperCase() : '';

  if (!identifier || !password) throw new HttpError(400, 'Enter your email/username and password.');
  if (requestedRole && !['MANAGER', 'CASHIER'].includes(requestedRole)) {
    throw new HttpError(400, 'Choose a valid account role.');
  }

  const user = await prisma.user.findFirst({
    where: {
      active: true,
      OR: [{ email: identifier }, { username: identifier }]
    }
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'The login details are incorrect.');
  }
  if (requestedRole && user.role !== requestedRole) {
    throw new HttpError(403, 'This account does not have the selected role.');
  }

  const token = jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: publicUser(user) });
}

export function currentUser(req, res) {
  res.json({ user: req.user });
}
