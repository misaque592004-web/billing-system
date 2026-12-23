import { Router } from 'express';
import { createCashier, listCashiers, updateCashier } from '../controllers/userController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireRole('MANAGER'));
router.get('/', listCashiers);
router.post('/', createCashier);
router.patch('/:id', updateCashier);

export default router;
