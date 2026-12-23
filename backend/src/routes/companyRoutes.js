import { Router } from 'express';
import { getCompanySettings, updateCompanySettings } from '../controllers/companyController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireRole('MANAGER'));
router.get('/', getCompanySettings);
router.put('/', updateCompanySettings);

export default router;
