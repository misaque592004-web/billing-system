import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/errors.js';

const publicFields = {
  id: true,
  name: true,
  username: true,
  email: true,
  phone: true,
  role: true,
  active: true,
  createdAt: true
};

export async function listCashiers(req, res) {
  const query = String(req.query.search || '').trim();
  const status = String(req.query.status || 'all').toLowerCase();
  if (!['all', 'active', 'inactive'].includes(status)) {
    throw new HttpError(400, 'Status must be all, active, or inactive.');
  }

  const cashiers = await prisma.user.findMany({
    where: {
      role: 'CASHIER',
      ...(status === 'all' ? {} : { active: status === 'active' }),
      ...(query
        ? {
            OR: [
              { name: { contains: query } },
              { username: { contains: query } },
              { email: { contains: query } }
            ]
          }
        : {})
    },
    select: publicFields,
    orderBy: { name: 'asc' }
  });

  res.json({ cashiers });
}

export async function createCashier(req, res) {
  const name = String(req.body.name || '').trim();
  const username = String(req.body.username || '').trim().toLowerCase();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!name || !username || !email || !password) {
    throw new HttpError(400, 'Name, username, email, and password are required.');
  }
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');

  const cashier = await prisma.user.create({
    data: {
      name,
      username,
      email,
      phone,
      role: 'CASHIER',
      passwordHash: await bcrypt.hash(password, 10)
    },
    select: publicFields
  });

  res.status(201).json({ cashier });
}

export async function updateCashier(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Cashier ID is invalid.');

  const current = await prisma.user.findFirst({ where: { id, role: 'CASHIER' } });
  if (!current) throw new HttpError(404, 'Cashier not found.');

  const data = {};
  for (const key of ['name', 'username', 'email', 'phone']) {
    if (req.body[key] !== undefined) {
      if (typeof req.body[key] !== 'string' || !req.body[key].trim()) {
        throw new HttpError(400, `${key} must be a non-empty string.`);
      }
      data[key] = req.body[key].trim();
    }
  }
  if (data.username) data.username = data.username.toLowerCase();
  if (data.email) {
    data.email = data.email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      throw new HttpError(400, 'Enter a valid email address.');
    }
  }
  if (req.body.active !== undefined) {
    if (typeof req.body.active !== 'boolean') throw new HttpError(400, 'Active must be true or false.');
    data.active = req.body.active;
  }
  if (req.body.password !== undefined && req.body.password !== '') {
    if (typeof req.body.password !== 'string' || req.body.password.length < 8) {
      throw new HttpError(400, 'Password must be at least 8 characters.');
    }
    data.passwordHash = await bcrypt.hash(req.body.password, 10);
  }
  if (Object.keys(data).length === 0) throw new HttpError(400, 'Provide at least one field to update.');

  const cashier = await prisma.user.update({ where: { id }, data, select: publicFields });
  res.json({ cashier });
}
