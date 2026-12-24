import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { api, errorMessage } from '../api';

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

function PageError({ children }) {
  return children ? <div className="alert error" role="alert"><AlertCircle size={16} />{children}</div> : null;
}

function LoadingState() {
  return <div className="loading-card">Loading…</div>;
}

export default function ProductForm() {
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
