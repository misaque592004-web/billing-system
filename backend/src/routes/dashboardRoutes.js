import { Router } from 'express';
import { getSummary } from '../controllers/dashboardController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireRole('MANAGER'));
router.get('/summary', getSummary);

export default router;
