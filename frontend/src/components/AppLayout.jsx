import { useEffect, useState } from 'react';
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
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { api, errorMessage } from '../api';
import Receipt from './Receipt';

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
  const navigate = useNavigate();
  const isManager = user.role === 'MANAGER';
  const navigation = isManager ? managerNavigation : cashierNavigation;
  const heading = pageHeading(location.pathname);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationData, setNotificationData] = useState(null);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    const query = searchTerm.trim();
    if (!isManager || query.length < 2) {
      setSearchResults(null);
      setSearchLoading(false);
      setSearchError('');
      return undefined;
    }

    setSearchResults(null);
    let cancelled = false;
    const timeout = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError('');
      try {
        const [productResponse, saleResponse] = await Promise.all([
          api.get('/products', { params: { search: query, status: 'active' } }),
          api.get('/sales', { params: { search: query } })
        ]);
        if (!cancelled) {
          setSearchResults({
            products: productResponse.data.products.slice(0, 5),
            sales: saleResponse.data.sales.slice(0, 5)
          });
        }
      } catch (requestError) {
        if (!cancelled) setSearchError(errorMessage(requestError));
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [isManager, searchTerm]);

  useEffect(() => {
    setSearchTerm('');
    setSearchResults(null);
    setNotificationOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notificationOpen || !isManager) return undefined;
    let cancelled = false;
    setNotificationLoading(true);
    setNotificationError('');
    api.get('/dashboard/summary')
      .then(({ data }) => {
        if (!cancelled) setNotificationData(data);
      })
      .catch((requestError) => {
        if (!cancelled) setNotificationError(errorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setNotificationLoading(false);
      });
    return () => { cancelled = true; };
  }, [notificationOpen, isManager]);

  async function openSale(saleId) {
    try {
      const { data } = await api.get(`/sales/${saleId}`);
      setReceipt(data.sale);
      setSearchTerm('');
      setSearchResults(null);
      setSearchError('');
    } catch (requestError) {
      setSearchError(errorMessage(requestError));
    }
  }

  function openProduct(productId) {
    setSearchTerm('');
    setSearchResults(null);
    navigate(`/manager/products/${productId}/edit`);
  }

  function openLowStockProduct(productId) {
    setNotificationOpen(false);
    navigate(`/manager/products/${productId}/edit`);
  }

  return (
    <div className={`app-shell ${isManager ? 'manager-app' : 'cashier-app'}`}>
      <aside className="sidebar">
        <NavLink className="brand" to={isManager ? '/manager/dashboard' : '/cashier/pos'}>
          <span className="brand-icon"><ShoppingCart size={19} /></span>
          <span className="brand-copy"><strong>MICS</strong><small>Computer &amp; Electronics</small></span>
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
                <div className="global-search-menu">
                  <label className="global-search">
                    <ClipboardList size={14} />
                    <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search bills, products…" aria-label="Search bills and products" />
                  </label>
                  {searchTerm.trim().length > 1 && (
                    <div className="global-search-popover" role="region" aria-label="Search results">
                      {searchLoading && <div className="popover-message">Searching products and bills…</div>}
                      {searchError && <div className="popover-error" role="alert">{searchError}</div>}
                      {!searchLoading && searchResults && (
                        <>
                          <div className="search-result-group">
                            <strong>Products</strong>
                            {searchResults.products.length ? searchResults.products.map((product) => (
                              <button type="button" key={product.id} onClick={() => openProduct(product.id)}>
                                <span>{product.name}<small>{product.code}</small></span><span>Product</span>
                              </button>
                            )) : <small className="popover-empty">No matching products</small>}
                          </div>
                          <div className="search-result-group">
                            <strong>Bills</strong>
                            {searchResults.sales.length ? searchResults.sales.map((sale) => (
                              <button type="button" key={sale.id} onClick={() => openSale(sale.id)}>
                                <span>{sale.invoiceNumber}<small>{new Date(sale.createdAt).toLocaleDateString()}</small></span><span>Bill</span>
                              </button>
                            )) : <small className="popover-empty">No matching bills</small>}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
                <div className="notification-menu">
                  <button className="icon-button" type="button" aria-label="Notifications" aria-expanded={notificationOpen} onClick={() => setNotificationOpen((open) => !open)}>
                    {notificationData?.summary?.lowStockProducts?.length > 0 && <span className="notification-dot" />}
                    <Bell size={16} />
                  </button>
                  {notificationOpen && (
                    <section className="notification-popover" role="dialog" aria-label="Store notifications">
                      <header><strong>Notifications</strong><button type="button" onClick={() => setNotificationOpen(false)} aria-label="Close notifications">×</button></header>
                      {notificationLoading && <div className="popover-message">Loading alerts…</div>}
                      {notificationError && <div className="popover-error" role="alert">{notificationError}</div>}
                      {!notificationLoading && notificationData && (
                        <>
                          <p>Low stock alerts</p>
                          {notificationData.summary.lowStockProducts.length ? notificationData.summary.lowStockProducts.map((product) => (
                            <button className="low-stock-alert" type="button" key={product.id} onClick={() => openLowStockProduct(product.id)}>
                              <span><strong>{product.name}</strong><small>{product.code}</small></span><b>{product.stock} {product.unit}</b>
                            </button>
                          )) : <div className="popover-empty">No low-stock alerts.</div>}
                          <button className="notification-view-all" type="button" onClick={() => { setNotificationOpen(false); navigate('/manager/products'); }}>View product list</button>
                        </>
                      )}
                    </section>
                  )}
                </div>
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
      <Receipt sale={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
