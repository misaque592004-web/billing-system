import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import AppLayout from './components/AppLayout';
import CashierPOS from './pages/CashierPOS';
import LoginPage from './pages/LoginPage';
import ProductForm from './pages/ProductForm';
import {
  CashierManagement,
  CompanySettings,
  ManagerDashboard,
  ProductList,
  SalesHistory
} from './pages/ManagerPages';

function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading your workspace…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role === 'MANAGER' ? '/manager/dashboard' : '/cashier/pos'} replace />;
  return <Outlet />;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading your workspace…</div>;
  return <Navigate to={user ? (user.role === 'MANAGER' ? '/manager/dashboard' : '/cashier/pos') : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute roles={['MANAGER']} />}>
        <Route element={<AppLayout />}>
          <Route path="/manager/dashboard" element={<ManagerDashboard />} />
          <Route path="/manager/products" element={<ProductList />} />
          <Route path="/manager/products/new" element={<ProductForm />} />
          <Route path="/manager/products/:id/edit" element={<ProductForm />} />
          <Route path="/manager/cashiers" element={<CashierManagement />} />
          <Route path="/manager/company" element={<CompanySettings />} />
          <Route path="/manager/sales" element={<SalesHistory />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['MANAGER', 'CASHIER']} />}>
        <Route element={<AppLayout />}>
          <Route path="/cashier/pos" element={<CashierPOS />} />
          <Route path="/cashier/sales" element={<SalesHistory />} />
        </Route>
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
