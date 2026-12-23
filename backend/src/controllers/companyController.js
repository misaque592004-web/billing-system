import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/errors.js';

const settingsFields = [
  'companyName',
  'gstNumber',
  'mobileNumber',
  'emailAddress',
  'address',
  'state',
  'pincode'
];

export async function getCompanySettings(req, res) {
  const settings = await prisma.companySettings.findUnique({ where: { id: 1 } });
  if (!settings) throw new HttpError(404, 'Company settings have not been configured.');
  res.json({ settings });
}

export async function updateCompanySettings(req, res) {
  const data = {};
  for (const field of settingsFields) {
    const value = req.body[field];
    if (typeof value !== 'string' || !value.trim()) {
      throw new HttpError(400, `${field} is required.`);
    }
    data[field] = value.trim();
  }

  data.gstNumber = data.gstNumber.toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(data.gstNumber)) {
    throw new HttpError(400, 'Enter a valid 15-character GST number.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.emailAddress)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (!/^[0-9]{6}$/.test(data.pincode)) throw new HttpError(400, 'Pincode must contain 6 digits.');

  if (req.body.logoData !== undefined) {
    if (typeof req.body.logoData !== 'string' || req.body.logoData.length > 2_900_000) {
      throw new HttpError(400, 'Logo data must be a valid image no larger than 2MB.');
    }
    data.logoData = req.body.logoData;
  }

  const settings = await prisma.companySettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...data, logoData: data.logoData || '' },
    update: data
  });

  res.json({ settings });
}
