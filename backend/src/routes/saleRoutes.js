import { Router } from 'express';
import { checkout, getSale, listSales } from '../controllers/saleController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/checkout', requireRole('MANAGER', 'CASHIER'), checkout);
router.get('/', requireRole('MANAGER', 'CASHIER'), listSales);
router.get('/:id', requireRole('MANAGER', 'CASHIER'), getSale);

export default router;
