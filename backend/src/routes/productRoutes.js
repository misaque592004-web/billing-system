import { Router } from 'express';
import { createProduct, getProduct, listProducts, setProductActive, updateProduct } from '../controllers/productController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', listProducts);
router.get('/:id', getProduct);
router.post('/', requireRole('MANAGER'), createProduct);
router.patch('/:id', requireRole('MANAGER'), updateProduct);
router.patch('/:id/active', requireRole('MANAGER'), setProductActive);

export default router;
