import {
  Bell,
  Boxes,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  ReceiptText,
  ShoppingCart,
  Users
} from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';

const managerNavigation = [
  { to: '/manager/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/manager/company', label: 'Company Settings', icon: Building2 },
  { section: 'Product Management' },
  { to: '/manager/products/new', label: 'Add Product', icon: PackagePlus },
  { to: '/manager/products', label: 'Product List', icon: Boxes },
  { to: '/manager/cashiers', label: 'Cashier Management', icon: Users },
  { to: '/manager/sales', label: 'Bill History', icon: ReceiptText }
];

const cashierNavigation = [
  { to: '/cashier/pos', label: 'New Bill', icon: ShoppingCart },
  { to: '/cashier/sales', label: 'Bill History', icon: ReceiptText }
];

function pageHeading(pathname) {
  if (pathname.includes('/company')) return 'Company Settings';
  if (pathname.includes('/cashiers')) return 'Cashier Management';
  if (pathname.includes('/products/new')) return 'Add Product';
  if (pathname.includes('/products/') && pathname.endsWith('/edit')) return 'Edit Product';
  if (pathname.includes('/products')) return 'Product Management';
  if (pathname.includes('/sales')) return 'Bill History';
  if (pathname.includes('/cashier/pos')) return 'New Bill';
  return 'Dashboard';
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const isManager = user.role === 'MANAGER';
  const navigation = isManager ? managerNavigation : cashierNavigation;
  const heading = pageHeading(location.pathname);

  return (
    <div className={`app-shell ${isManager ? 'manager-app' : 'cashier-app'}`}>
      <aside className="sidebar">
        <NavLink className="brand" to={isManager ? '/manager/dashboard' : '/cashier/pos'}>
          <span className="brand-icon"><ShoppingCart size={19} /></span>
          <span className="brand-copy"><strong>MICS</strong><small>Billing Manager</small></span>
        </NavLink>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            if (item.section) return <div className="nav-caption" key={item.section}>{item.section}</div>;
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
                <Icon size={15} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        {!isManager && <div className="billing-locked-note"><span>◆</span> Billing Only | Prices Locked</div>}
        <button className="logout-button" type="button" onClick={logout}>
          <LogOut size={15} /> Logout
        </button>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <h1>{heading}</h1>
          <div className={`topbar-actions ${isManager ? '' : 'cashier-topbar-actions'}`}>
            {isManager ? (
              <>
                <label className="global-search">
                  <ClipboardList size={14} />
                  <input placeholder="Search bills, products…" aria-label="Search bills and products" />
                </label>
                <button className="icon-button" type="button" aria-label="Notifications"><span className="notification-dot" /><Bell size={16} /></button>
              </>
            ) : (
              <div className="counter-status"><span className="online-pill">● Counter #04 Online</span><time>{new Date().toLocaleString()}</time></div>
            )}
            <div className="profile">
              <span className="avatar">{user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
              <span className="profile-text"><strong>{user.name}</strong><small>{isManager ? 'Store Manager' : `ID: ${user.username}`}</small></span>
            </div>
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  );
}
