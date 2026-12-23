import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { useAuth } from '../auth';
import Receipt from '../components/Receipt';
import { AlertCircle, ArrowLeft, Check, Edit2, Plus, Search, UserPlus } from 'lucide-react';

const money = (value) => `₹${Number(value || 0).toFixed(2)}`;
const dateTime = (value) => new Date(value).toLocaleString();

function PageError({ children }) {
  return children ? <div className="alert error" role="alert"><AlertCircle size={16} />{children}</div> : null;
}

function LoadingState() {
  return <div className="loading-card">Loading…</div>;
}

export function ManagerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/dashboard/summary')
      .then(({ data: response }) => setData(response))
      .catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  if (error) return <PageError>{error}</PageError>;
  if (!data) return <LoadingState />;

  const metrics = [
    { label: 'Sales today', value: money(data.summary.todayRevenue), detail: `${data.summary.todayBills} bills completed` },
    { label: 'Products', value: data.summary.activeProducts, detail: 'Active in catalog' },
    { label: 'Cashiers', value: data.summary.activeCashiers, detail: 'Active team accounts' },
    { label: 'Low stock', value: data.summary.lowStockProducts.length, detail: 'Products with 5 or fewer units' }
  ];

  return (
    <div className="page-stack">
      <div className="page-intro"><div><span className="eyebrow">Store overview</span><h2>Good day, {user.name.split(' ')[0]}</h2><p>Here’s what is happening at your store.</p></div><Link className="primary-button" to="/cashier/pos"><Plus size={15} /> New Sale</Link></div>
      <div className="metric-grid">
        {metrics.map((metric) => <article className="metric-card" key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small>{metric.detail}</small></article>)}
      </div>
      <section className="panel">
        <header className="panel-heading"><div><h3>Recent bills</h3><p>Latest completed transactions</p></div><Link to="/manager/sales" className="text-link">View all</Link></header>
        <SalesTable sales={data.recentSales} />
      </section>
      {data.summary.lowStockProducts.length > 0 && (
        <section className="panel">
          <header className="panel-heading"><div><h3>Low stock alerts</h3><p>Restock these items to keep checkout moving.</p></div><Link to="/manager/products" className="text-link">Manage products</Link></header>
          <div className="compact-list">{data.summary.lowStockProducts.map((product) => <div className="compact-row" key={product.id}><span><strong>{product.name}</strong><small>{product.code}</small></span><span className="stock-warning">{product.stock} {product.unit}</span></div>)}</div>
        </section>
      )}
    </div>
  );
}

function SalesTable({ sales, onView }) {
  if (!sales?.length) return <div className="empty-state">No bills yet. Completed sales will appear here.</div>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Bill Number</th><th>Cashier</th><th>Items</th><th>Total</th><th>Date</th>{onView && <th />}</tr></thead>
        <tbody>
          {sales.map((sale) => (
            <tr key={sale.id}>
              <td className="mono">{sale.invoiceNumber}</td><td>{sale.cashier?.name || sale.cashierName}</td>
              <td>{sale._count?.items ?? sale.items?.length ?? 0}</td><td className="price-cell">{money(sale.grandTotal)}</td>
              <td>{dateTime(sale.createdAt)}</td>
              {onView && <td><button className="small-button" type="button" onClick={() => onView(sale.id)}>View receipt</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProductList() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadProducts() {
    setLoading(true);
    try {
      const { data } = await api.get('/products', { params: { search, status } });
      setProducts(data.products);
      setError('');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadProducts(); }, [search, status]);

  async function toggleActive(product) {
    try {
      await api.patch(`/products/${product.id}/active`, { active: !product.active });
      await loadProducts();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <div className="page-stack">
      <div className="page-intro"><div><span className="eyebrow">Inventory</span><h2>Product Management</h2><p>Manage your catalog, prices, tax, and stock levels.</p></div><button className="primary-button" type="button" onClick={() => navigate('/manager/products/new')}><Plus size={15} /> Add Product</button></div>
      <section className="panel">
        <div className="filter-toolbar">
          <label className="search-field"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code, product, category…" /></label>
          <select className="select-control" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter product status"><option value="all">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        </div>
        <PageError>{error}</PageError>
        {loading ? <LoadingState /> : products.length ? (
          <div className="table-scroll"><table className="data-table">
            <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>GST</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{products.map((product) => <tr key={product.id}>
              <td><strong>{product.name}</strong><small className="table-subtitle">{product.code} · {product.unit}</small></td>
              <td>{product.category}</td><td className="price-cell">{money(product.price)}</td>
              <td className={product.stock <= 5 ? 'stock-warning' : ''}>{product.stock}</td><td>{product.gstPercent}%</td>
              <td><span className={`status-pill ${product.active ? 'active' : 'inactive'}`}>{product.active ? 'Active' : 'Inactive'}</span></td>
              <td><div className="row-actions"><button className="small-button" type="button" onClick={() => navigate(`/manager/products/${product.id}/edit`)}><Edit2 size={13} /> Edit</button><button className={`small-button ${product.active ? 'danger' : 'success'}`} type="button" onClick={() => toggleActive(product)}>{product.active ? 'Deactivate' : 'Activate'}</button></div></td>
            </tr>)}</tbody>
          </table></div>
        ) : <div className="empty-state">No products match your filters.</div>}
        <footer className="panel-footer">Showing {products.length} products</footer>
      </section>
    </div>
  );
}

const initialProduct = {
  code: '',
  name: '',
  category: 'Computer Hardware',
  unit: 'Piece',
  price: '',
  gstPercent: 5,
  discountPercent: 0,
  stock: 0,
  description: ''
};

export function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(initialProduct);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get(`/products/${id}`)
      .then(({ data }) => setProduct(data.product))
      .catch((requestError) => setError(errorMessage(requestError)))
      .finally(() => setLoading(false));
  }, [id]);

  function updateField(event) {
    setProduct((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const payload = {
      ...product,
      price: Number(product.price),
      gstPercent: Number(product.gstPercent),
      discountPercent: Number(product.discountPercent),
      stock: Number(product.stock)
    };
    try {
      if (id) await api.patch(`/products/${id}`, payload);
      else await api.post('/products', payload);
      navigate('/manager/products');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState />;

  return (
    <div className="narrow-page">
      <Link className="back-link" to="/manager/products"><ArrowLeft size={14} /> Back to Product List</Link>
      <section className="panel form-panel">
        <header className="panel-heading"><div><h2>{id ? 'Edit Product' : 'Product Details'}</h2><p>Enter pricing, tax, and stock details for counter billing.</p></div></header>
        <form onSubmit={handleSubmit}>
          <div className="form-body">
            <div className="info-banner"><AlertCircle size={15} /><span>The <strong>Product Code</strong> must be unique. Cashiers use this code to add items to a bill.</span></div>
            <PageError>{error}</PageError>
            <div className="form-grid">
              <label className="field"><span>Product Code (Unique)</span><input name="code" value={product.code} onChange={updateField} placeholder="E.g. MICS-1007" required /></label>
              <label className="field"><span>Product Name</span><input name="name" value={product.name} onChange={updateField} placeholder="e.g. 1TB NVMe SSD" required /></label>
              <label className="field"><span>Category</span><select name="category" value={product.category} onChange={updateField}>{['Computer Hardware', 'Computer Accessories', 'Electronics', 'Networking', 'Storage', 'Other'].map((value) => <option key={value}>{value}</option>)}</select></label>
              <label className="field"><span>Unit</span><select name="unit" value={product.unit} onChange={updateField}>{['Piece', 'Set', 'Pair', 'Pack', 'Meter', 'Box'].map((value) => <option key={value}>{value}</option>)}</select></label>
              <label className="field"><span>Selling Price (₹)</span><input name="price" type="number" min="0.01" step="0.01" value={product.price} onChange={updateField} required /></label>
              <label className="field"><span>GST Percentage</span><select name="gstPercent" value={product.gstPercent} onChange={updateField}>{[0, 5, 12, 18, 28].map((value) => <option key={value} value={value}>{value}%</option>)}</select></label>
              <label className="field"><span>Product Discount (%)</span><input name="discountPercent" type="number" min="0" max="100" step="0.01" value={product.discountPercent} onChange={updateField} /></label>
              <label className="field"><span>Stock Quantity</span><input name="stock" type="number" min="0" step="1" value={product.stock} onChange={updateField} required /></label>
              <label className="field full-width"><span>Product Description (Optional)</span><textarea name="description" value={product.description} onChange={updateField} rows="3" placeholder="Optional brand or pack notes for billing reference…" /></label>
            </div>
          </div>
          <footer className="form-footer"><Link className="secondary-button" to="/manager/products">Cancel</Link><button className="primary-button" type="submit" disabled={submitting}>{submitting ? 'Saving…' : id ? 'Save Changes' : 'Save Product'}</button></footer>
        </form>
      </section>
    </div>
  );
}

const emptyCashier = { name: '', username: '', email: '', phone: '', password: '' };

export function CashierManagement() {
  const [cashiers, setCashiers] = useState([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ...emptyCashier });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  async function loadCashiers() {
    setLoading(true);
    try {
      const { data } = await api.get('/users', { params: { search: query, status } });
      setCashiers(data.cashiers);
      setError('');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadCashiers(); }, [query, status]);

  function openForm(cashier = null) {
    setEditing(cashier);
    setForm(cashier ? { ...cashier, password: '' } : { ...emptyCashier });
    setError('');
    setModalOpen(true);
  }

  async function saveCashier(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = { ...form };
    if (editing && !payload.password) delete payload.password;
    try {
      if (editing) await api.patch(`/users/${editing.id}`, payload);
      else await api.post('/users', payload);
      setModalOpen(false);
      await loadCashiers();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function toggleCashier(cashier) {
    try {
      await api.patch(`/users/${cashier.id}`, { active: !cashier.active });
      await loadCashiers();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <div className="page-stack">
      <div className="filter-panel">
        <label className="search-field"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search cashier name or username…" /></label>
        <select className="select-control" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter cashier status"><option value="all">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        <button className="primary-button push-right" type="button" onClick={() => openForm()}><UserPlus size={15} /> Add Cashier</button>
      </div>
      <PageError>{error}</PageError>
      <section className="panel table-panel">
        {loading ? <LoadingState /> : cashiers.length ? (
          <div className="table-scroll"><table className="data-table">
            <thead><tr><th>Cashier Name</th><th>Username</th><th>Email</th><th>Mobile Number</th><th>Account Status</th><th>Actions</th></tr></thead>
            <tbody>{cashiers.map((cashier) => <tr key={cashier.id}>
              <td><strong>{cashier.name}</strong></td><td className="mono">{cashier.username}</td><td>{cashier.email}</td><td>{cashier.phone || '—'}</td>
              <td><span className={`status-pill ${cashier.active ? 'active' : 'inactive'}`}>{cashier.active ? 'Active' : 'Inactive'}</span></td>
              <td><div className="row-actions"><button className="small-button" type="button" onClick={() => openForm(cashier)}>Edit Cashier</button><button className={`small-button ${cashier.active ? 'danger' : 'success'}`} type="button" onClick={() => toggleCashier(cashier)}>{cashier.active ? 'Deactivate' : 'Activate'}</button></div></td>
            </tr>)}</tbody>
          </table></div>
        ) : <div className="empty-state">No cashier accounts match your search.</div>}
        <footer className="panel-footer">Showing {cashiers.length} of {cashiers.length} cashiers</footer>
      </section>

      {modalOpen ? (
        <div className="modal-backdrop" role="presentation">
          <form className="form-modal" onSubmit={saveCashier} role="dialog" aria-modal="true" aria-labelledby="cashier-form-title">
            <header className="modal-header"><div><h2 id="cashier-form-title">{editing ? 'Edit Cashier' : 'Add Cashier'}</h2><p>Cashiers can sign in with their email or username.</p></div><button className="icon-button" type="button" onClick={() => setModalOpen(false)} aria-label="Close">×</button></header>
            <PageError>{error}</PageError>
            <div className="modal-grid">
              <label className="field"><span>Full Name</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
              <label className="field"><span>Username</span><input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} required /></label>
              <label className="field full-width"><span>Email Address</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
              <label className="field full-width"><span>Mobile Number</span><input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
              <label className="field full-width"><span>{editing ? 'New Password (optional)' : 'Password'}</span><input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength="8" required={!editing} autoComplete="new-password" /></label>
            </div>
            <footer className="form-footer"><button className="secondary-button" type="button" onClick={() => setModalOpen(false)}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Cashier'}</button></footer>
          </form>
        </div>
      ) : null}
    </div>
  );
}

const companyDefaults = {
  companyName: 'Mohammad Isaque Computer Solution MICS',
  gstNumber: '27AABCM1234F1Z5',
  mobileNumber: '+91 90000 12345',
  emailAddress: 'billing@mics.example',
  address: 'Store address, Pune, Maharashtra',
  state: 'Maharashtra',
  pincode: '411001',
  logoData: ''
};

export function CompanySettings() {
  const [settings, setSettings] = useState(companyDefaults);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/company')
      .then(({ data }) => setSettings({ ...companyDefaults, ...data.settings }))
      .catch((requestError) => setError(errorMessage(requestError)))
      .finally(() => setLoading(false));
  }, []);

  function update(event) {
    setSettings((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function uploadLogo(event) {
    const file = event.target.files[0];
    if (!file) return;
    const isImage = ['image/png', 'image/svg+xml'].includes(file.type);
    if (!isImage || file.size > 2 * 1024 * 1024) {
      setError(!isImage ? 'Choose a PNG or SVG image.' : 'Logo must be 2MB or smaller.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result !== 'string') {
        setError('The selected logo could not be previewed.');
        return;
      }
      setSettings((current) => ({ ...current, logoData: reader.result }));
      setError('');
    });
    reader.addEventListener('error', () => setError('The selected logo could not be read.'));
    reader.readAsDataURL(file);
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const { data } = await api.put('/company', settings);
      setSettings({ ...companyDefaults, ...data.settings });
      setMessage('Company settings saved.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  function loadTestData() {
    setSettings({
      ...companyDefaults,
      companyName: 'Mohammad Isaque Computer Solution MICS',
      mobileNumber: '+91 90000 00000',
      emailAddress: 'test@mics.example',
      address: '123 Test Road, Pune, Maharashtra'
    });
    setMessage('Test data loaded. Save Changes to store it.');
    setError('');
  }

  if (loading) return <LoadingState />;

  return (
    <div className="narrow-page settings-page">
      <section className="panel form-panel">
        <header className="panel-heading"><div><h2>Company Profile &amp; Receipt Header</h2><p>This information is printed on customer bills and GST invoices.</p></div></header>
        <form onSubmit={save}>
          <div className="form-body">
            <PageError>{error}</PageError>
            {message && <div className="alert success"><Check size={15} />{message}</div>}
            <div className="logo-upload-row">
              <div className="company-logo-preview">{settings.logoData ? <img src={settings.logoData} alt="Company logo" /> : <span>MICS</span>}</div>
              <div><label className="field-label" htmlFor="logoUpload">Company Logo</label><div className="upload-row"><input className="file-input" id="logoUpload" type="file" accept="image/png,image/svg+xml" onChange={uploadLogo} /><label className="secondary-button upload-label" htmlFor="logoUpload">Upload New Logo</label><span className="muted-small">PNG or SVG, max 2MB</span></div></div>
            </div>
            <div className="form-grid">
              <label className="field"><span>Company Name</span><input name="companyName" value={settings.companyName} onChange={update} required /></label>
              <label className="field"><span>GST Number</span><input name="gstNumber" value={settings.gstNumber} onChange={update} maxLength="15" pattern="[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z]Z[0-9A-Za-z]" required /></label>
              <label className="field"><span>Mobile Number</span><input name="mobileNumber" type="tel" value={settings.mobileNumber} onChange={update} required /></label>
              <label className="field"><span>Email Address</span><input name="emailAddress" type="email" value={settings.emailAddress} onChange={update} required /></label>
              <label className="field full-width"><span>Address</span><textarea name="address" value={settings.address} onChange={update} rows="3" required /></label>
              <label className="field"><span>State</span><select name="state" value={settings.state} onChange={update}>{['Maharashtra', 'Andhra Pradesh', 'Delhi', 'Gujarat', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal', 'Other'].map((state) => <option key={state}>{state}</option>)}</select></label>
              <label className="field"><span>Pincode</span><input name="pincode" value={settings.pincode} onChange={update} inputMode="numeric" pattern="[0-9]{6}" maxLength="6" required /></label>
            </div>
          </div>
          <footer className="form-footer settings-footer"><button className="secondary-button" type="button" onClick={loadTestData}>Load Test Data</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button></footer>
        </form>
      </section>
    </div>
  );
}

export function SalesHistory() {
  const { user } = useAuth();
  const [sales, setSales] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState(null);

  async function loadSales() {
    setLoading(true);
    try {
      const { data } = await api.get('/sales', { params: { search } });
      setSales(data.sales);
      setError('');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadSales(); }, [search]);

  async function viewReceipt(id) {
    try {
      const { data } = await api.get(`/sales/${id}`);
      setReceipt(data.sale);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <div className="page-stack">
      <div className="page-intro"><div><span className="eyebrow">{user.role === 'MANAGER' ? 'Store records' : 'Your transactions'}</span><h2>{user.role === 'MANAGER' ? 'Bill History' : 'My Bills'}</h2><p>Review completed sales and print customer receipts.</p></div></div>
      <section className="panel">
        <div className="filter-toolbar"><label className="search-field"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search invoice number…" /></label></div>
        <PageError>{error}</PageError>
        {loading ? <LoadingState /> : <SalesTable sales={sales} onView={viewReceipt} />}
        <footer className="panel-footer">Showing {sales.length} bills (maximum 100)</footer>
      </section>
      <Receipt sale={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
