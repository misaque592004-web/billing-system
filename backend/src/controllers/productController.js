import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/errors.js';

const categories = ['Computer Hardware', 'Computer Accessories', 'Electronics', 'Networking', 'Storage', 'Other'];

function readProduct(body, partial = false) {
  const data = {};
  const stringFields = ['code', 'name', 'category', 'unit', 'description'];
  for (const field of stringFields) {
    if (body[field] === undefined && partial) continue;
    if (field === 'description' && body[field] === undefined) {
      data.description = '';
      continue;
    }
    if (typeof body[field] !== 'string' || (field !== 'description' && !body[field].trim())) {
      throw new HttpError(400, `${field} is required.`);
    }
    data[field] = field === 'code' ? body[field].trim().toUpperCase() : body[field].trim();
  }

  for (const field of ['price', 'gstPercent', 'discountPercent', 'stock']) {
    if (body[field] === undefined && partial) continue;
    const fallback = field === 'price' ? undefined : 0;
    const value = body[field] === undefined ? fallback : Number(body[field]);
    if (!Number.isFinite(value)) throw new HttpError(400, `${field} must be a valid number.`);
    if (field === 'stock' && (!Number.isInteger(value) || value < 0)) {
      throw new HttpError(400, 'Stock must be a non-negative whole number.');
    }
    if (field !== 'stock' && value < 0) throw new HttpError(400, `${field} cannot be negative.`);
    if (['gstPercent', 'discountPercent'].includes(field) && value > 100) {
      throw new HttpError(400, `${field} cannot exceed 100.`);
    }
    if (field === 'price' && value <= 0) throw new HttpError(400, 'Price must be greater than zero.');
    data[field] = value;
  }

  if (data.category && !categories.includes(data.category)) {
    throw new HttpError(400, 'Choose a valid product category.');
  }
  return data;
}

export async function listProducts(req, res) {
  const query = String(req.query.search || '').trim();
  const category = String(req.query.category || 'all');
  const status = req.user.role === 'MANAGER' ? String(req.query.status || 'active') : 'active';

  if (!['all', 'active', 'inactive'].includes(status)) {
    throw new HttpError(400, 'Status must be all, active, or inactive.');
  }

  const products = await prisma.product.findMany({
    where: {
      ...(status === 'all' ? {} : { active: status === 'active' }),
      ...(category === 'all' ? {} : { category }),
      ...(query
        ? {
            OR: [
              { code: { contains: query } },
              { name: { contains: query } },
              { category: { contains: query } }
            ]
          }
        : {})
    },
    orderBy: { name: 'asc' }
  });

  res.json({ products });
}

export async function getProduct(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Product ID is invalid.');
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw new HttpError(404, 'Product not found.');
  res.json({ product });
}

export async function createProduct(req, res) {
  const data = readProduct(req.body);
  const product = await prisma.product.create({ data });
  res.status(201).json({ product });
}

export async function updateProduct(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Product ID is invalid.');
  const data = readProduct(req.body, true);
  if (Object.keys(data).length === 0) throw new HttpError(400, 'Provide at least one field to update.');

  const product = await prisma.product.update({ where: { id }, data });
  res.json({ product });
}

export async function setProductActive(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Product ID is invalid.');
  if (typeof req.body.active !== 'boolean') throw new HttpError(400, 'Active must be true or false.');

  const product = await prisma.product.update({
    where: { id },
    data: { active: req.body.active }
  });
  res.json({ product });
}
