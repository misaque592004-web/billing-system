import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { calculateBillTotals, roundMoney } from '../lib/billing.js';
import { HttpError } from '../middleware/errors.js';

function makeInvoiceNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `MICS-${date}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function checkout(req, res) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new HttpError(400, 'Bill details must be sent as a JSON object.');
  }
  if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
    throw new HttpError(400, 'Add at least one product to the bill.');
  }

  const quantities = new Map();
  for (const item of req.body.items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(quantity) || quantity < 1) {
      throw new HttpError(400, 'Each bill item must have a valid product and whole-number quantity.');
    }
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  }

  const paymentMethod = String(req.body.paymentMethod || 'CASH').toUpperCase();
  if (!['CASH', 'CARD', 'UPI', 'SPLIT'].includes(paymentMethod)) {
    throw new HttpError(400, 'Choose Cash, Card, UPI, or Split Payment.');
  }
  const billDiscountType = String(req.body.billDiscountType || 'PERCENT').toUpperCase();
  const billDiscountValue = Number(req.body.billDiscountValue || 0);
  if (!['PERCENT', 'AMOUNT'].includes(billDiscountType) || !Number.isFinite(billDiscountValue) || billDiscountValue < 0) {
    throw new HttpError(400, 'Bill discount must be a valid non-negative amount or percentage.');
  }
  if (billDiscountType === 'PERCENT' && billDiscountValue > 100) {
    throw new HttpError(400, 'Bill discount percentage cannot exceed 100.');
  }
  const customerName = typeof req.body.customerName === 'string' ? req.body.customerName.trim() : '';
  const customerMobile = typeof req.body.customerMobile === 'string' ? req.body.customerMobile.trim() : '';
  const splitPayment = req.body.splitPayment && typeof req.body.splitPayment === 'object' && !Array.isArray(req.body.splitPayment)
    ? req.body.splitPayment
    : {};

  const sale = await prisma.$transaction(async (transaction) => {
    const products = await transaction.product.findMany({
      where: { id: { in: [...quantities.keys()] }, active: true }
    });
    if (products.length !== quantities.size) throw new HttpError(400, 'A product in this bill is unavailable.');

    const saleLines = [];
    for (const product of products) {
      const quantity = quantities.get(product.id);
      if (product.stock < quantity) {
        throw new HttpError(409, `${product.name} has only ${product.stock} ${product.unit} in stock.`);
      }
      saleLines.push({ product, quantity });
    }

    const totals = calculateBillTotals(saleLines, billDiscountValue, billDiscountType);
    let amountReceived = totals.grandTotal;
    let changeDue = 0;
    let paymentDetails = {};

    if (paymentMethod === 'CASH') {
      amountReceived = Number(req.body.amountReceived);
      if (!Number.isFinite(amountReceived) || amountReceived < totals.grandTotal) {
        throw new HttpError(400, 'Cash received must be at least the final payable amount.');
      }
      amountReceived = roundMoney(amountReceived);
      changeDue = roundMoney(amountReceived - totals.grandTotal);
    } else if (paymentMethod === 'SPLIT') {
      paymentDetails = {
        cash: Number(splitPayment.cash || 0),
        upi: Number(splitPayment.upi || 0),
        card: Number(splitPayment.card || 0)
      };
      if (Object.values(paymentDetails).some((amount) => !Number.isFinite(amount) || amount < 0)) {
        throw new HttpError(400, 'Split payment amounts must be valid non-negative values.');
      }
      amountReceived = roundMoney(paymentDetails.cash + paymentDetails.upi + paymentDetails.card);
      if (amountReceived !== totals.grandTotal) {
        throw new HttpError(400, 'Split payment amounts must add up to the final payable amount.');
      }
    }

    for (const product of products) {
      const quantity = quantities.get(product.id);
      const stockUpdate = await transaction.product.updateMany({
        where: { id: product.id, active: true, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } }
      });
      if (stockUpdate.count !== 1) {
        throw new HttpError(409, `${product.name} stock changed during checkout. Refresh the bill and try again.`);
      }
    }

    return transaction.sale.create({
      data: {
        invoiceNumber: makeInvoiceNumber(),
        cashierId: req.user.id,
        customerName,
        customerMobile,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        billDiscountAmount: totals.billDiscountAmount,
        taxTotal: totals.taxTotal,
        grandTotal: totals.grandTotal,
        paymentMethod,
        paymentDetails: JSON.stringify(paymentDetails),
        amountReceived,
        changeDue,
        items: { create: totals.items }
      },
      include: {
        cashier: { select: { id: true, name: true, username: true } },
        items: true
      }
    });
  });

  res.status(201).json({ sale });
}

export async function listSales(req, res) {
  const query = String(req.query.search || '').trim();
  const where = {
    ...(req.user.role === 'CASHIER' ? { cashierId: req.user.id } : {}),
    ...(query ? { invoiceNumber: { contains: query } } : {})
  };
  const sales = await prisma.sale.findMany({
    where,
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: {
      cashier: { select: { id: true, name: true, username: true } },
      _count: { select: { items: true } }
    }
  });
  res.json({ sales });
}

export async function getSale(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Sale ID is invalid.');
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      cashier: { select: { id: true, name: true, username: true } },
      items: true
    }
  });
  if (!sale || (req.user.role === 'CASHIER' && sale.cashierId !== req.user.id)) {
    throw new HttpError(404, 'Sale not found.');
  }
  res.json({ sale });
}
