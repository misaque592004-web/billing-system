import cors from 'cors';
import express from 'express';
import { authenticate } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import authRoutes from './routes/authRoutes.js';
import companyRoutes from './routes/companyRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import productRoutes from './routes/productRoutes.js';
import saleRoutes from './routes/saleRoutes.js';
import userRoutes from './routes/userRoutes.js';

const app = express();
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '3mb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'mics-billing-api' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', authenticate, userRoutes);
app.use('/api/products', authenticate, productRoutes);
app.use('/api/company', authenticate, companyRoutes);
app.use('/api/dashboard', authenticate, dashboardRoutes);
app.use('/api/sales', authenticate, saleRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
