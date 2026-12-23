import { prisma } from '../lib/prisma.js';

export async function getSummary(req, res) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [activeProducts, activeCashiers, todaySales, recentSales, lowStockProducts] = await Promise.all([
    prisma.product.count({ where: { active: true } }),
    prisma.user.count({ where: { role: 'CASHIER', active: true } }),
    prisma.sale.aggregate({
      where: { createdAt: { gte: startOfDay }, status: 'COMPLETED' },
      _sum: { grandTotal: true },
      _count: { id: true }
    }),
    prisma.sale.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: { cashier: { select: { name: true } }, _count: { select: { items: true } } }
    }),
    prisma.product.findMany({
      where: { active: true, stock: { lte: 5 } },
      take: 5,
      orderBy: { stock: 'asc' },
      select: { id: true, code: true, name: true, stock: true, unit: true }
    })
  ]);

  res.json({
    summary: {
      activeProducts,
      activeCashiers,
      todayRevenue: todaySales._sum.grandTotal || 0,
      todayBills: todaySales._count.id || 0,
      lowStockProducts
    },
    recentSales: recentSales.map((sale) => ({
      id: sale.id,
      invoiceNumber: sale.invoiceNumber,
      cashierName: sale.cashier.name,
      grandTotal: sale.grandTotal,
      itemCount: sale._count.items,
      createdAt: sale.createdAt
    }))
  });
}
