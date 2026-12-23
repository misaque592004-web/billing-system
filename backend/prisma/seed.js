import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';
import { calculateLineTotals, roundMoney } from '../src/lib/billing.js';

async function main() {
  const managerPasswordHash = await bcrypt.hash('Manager123!', 10);
  const cashierPasswordHash = await bcrypt.hash('Cashier123!', 10);

  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();
  await prisma.companySettings.deleteMany();

  const manager = await prisma.user.create({
    data: {
      name: 'MICS Manager',
      username: 'manager',
      email: 'manager@example.com',
      phone: '+91 90000 10001',
      passwordHash: managerPasswordHash,
      role: 'MANAGER'
    }
  });

  const cashierData = [
    { name: 'Rohan Deshmukh', username: 'rohan.pos01', email: 'cashier@example.com', phone: '+91 98221 11408' },
    { name: 'Sneha Patil', username: 'sneha.pos02', email: 'sneha@example.com', phone: '+91 97654 22890' },
    { name: 'Amit Joshi', username: 'amit.pos03', email: 'amit@example.com', phone: '+91 99210 78341' },
    { name: 'Vikram Sawant', username: 'vikram.pos04', email: 'vikram@example.com', phone: '+91 98812 50912' }
  ];
  const cashiers = [];
  for (const cashier of cashierData) {
    cashiers.push(await prisma.user.create({
      data: { ...cashier, passwordHash: cashierPasswordHash, role: 'CASHIER' }
    }));
  }

  const productData = [
    { code: 'MICS-1001', name: 'Logitech M185 Wireless Mouse', category: 'Computer Accessories', unit: 'Piece', price: 799, gstPercent: 18, discountPercent: 0, stock: 40, description: 'Wireless optical mouse with USB receiver.' },
    { code: 'MICS-1002', name: 'Dell USB Keyboard', category: 'Computer Accessories', unit: 'Piece', price: 999, gstPercent: 18, discountPercent: 2, stock: 28, description: 'Full-size wired USB keyboard.' },
    { code: 'MICS-1003', name: 'Kingston 16GB DDR4 RAM', category: 'Computer Hardware', unit: 'Piece', price: 3299, gstPercent: 18, discountPercent: 0, stock: 36, description: '16GB DDR4 desktop memory module.' },
    { code: 'MICS-1004', name: 'TP-Link Wi-Fi 6 Router', category: 'Networking', unit: 'Piece', price: 4299, gstPercent: 18, discountPercent: 0, stock: 16, description: 'Dual-band Wi-Fi 6 wireless router.' },
    { code: 'MICS-1005', name: 'Samsung 1TB NVMe SSD', category: 'Storage', unit: 'Piece', price: 6499, gstPercent: 18, discountPercent: 5, stock: 4, description: '1TB M.2 NVMe solid-state drive.' },
    { code: 'MICS-1006', name: 'Zebronics 650W Power Supply', category: 'Computer Hardware', unit: 'Piece', price: 4299, gstPercent: 18, discountPercent: 0, stock: 12, description: '650W power supply for desktop computers.' }
  ];
  const products = [];
  for (const product of productData) {
    products.push(await prisma.product.create({ data: product }));
  }

  await prisma.companySettings.create({
    data: {
      id: 1,
      companyName: 'Mohammad Isaque Computer Solution MICS',
      gstNumber: '27AABCM1234F1Z5',
      mobileNumber: '+91 90000 12345',
      emailAddress: 'billing@mics.example',
      address: 'Store address, Pune, Maharashtra',
      state: 'Maharashtra',
      pincode: '411001'
    }
  });

  const demoSales = [
    { daysAgo: 0, invoiceNumber: 'MICS-DEMO-1001', items: [{ productIndex: 0, quantity: 2 }, { productIndex: 2, quantity: 1 }] },
    { daysAgo: 1, invoiceNumber: 'MICS-DEMO-1002', items: [{ productIndex: 1, quantity: 1 }, { productIndex: 3, quantity: 3 }] },
    { daysAgo: 2, invoiceNumber: 'MICS-DEMO-1003', items: [{ productIndex: 4, quantity: 1 }, { productIndex: 5, quantity: 2 }] }
  ];

  for (const demoSale of demoSales) {
    const items = demoSale.items.map(({ productIndex, quantity }) => {
      const product = products[productIndex];
      const totals = calculateLineTotals(product, quantity);
      return {
        productId: product.id,
        productCode: product.code,
        productName: product.name,
        unit: product.unit,
        quantity,
        unitPrice: product.price,
        gstPercent: product.gstPercent,
        discountPercent: product.discountPercent,
        ...totals
      };
    });
    const sum = (key) => roundMoney(items.reduce((total, item) => total + item[key], 0));
    const createdAt = new Date(Date.now() - demoSale.daysAgo * 24 * 60 * 60 * 1000);

    await prisma.sale.create({
      data: {
        invoiceNumber: demoSale.invoiceNumber,
        cashierId: cashiers[0].id,
        subtotal: sum('subtotal'),
        discountTotal: sum('discountAmount'),
        taxTotal: sum('taxAmount'),
        grandTotal: sum('total'),
        createdAt,
        items: { create: items }
      }
    });
  }

  console.log(`Seeded ${products.length} products, ${cashiers.length + 1} users, and 3 demo bills.`);
  console.log(`Manager: ${manager.email} / Manager123!`);
  console.log(`Cashier: ${cashiers[0].email} / Cashier123!`);
}

main()
  .catch((error) => {
    console.error('Database seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
