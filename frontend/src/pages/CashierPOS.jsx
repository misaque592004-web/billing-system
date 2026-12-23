import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Barcode,
  CreditCard,
  Download,
  LockKeyhole,
  Minus,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  Search,
  ShoppingCart,
  Trash2
} from 'lucide-react';
import { api, errorMessage } from '../api';
import { useAuth } from '../auth';
import Receipt from '../components/Receipt';
import { downloadBillPdf } from '../utils/receiptPdf';

const money = (value) => `₹${Number(value || 0).toFixed(2)}`;
const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const currentDate = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

function calculateCart(cart, billDiscountType, billDiscountValue) {
  const lines = cart.map(({ product, quantity }) => {
    const subtotal = roundMoney(product.price * quantity);
    const productDiscount = roundMoney(subtotal * product.discountPercent / 100);
    return {
      product,
      quantity,
      subtotal,
      productDiscount,
      taxableBeforeBillDiscount: roundMoney(subtotal - productDiscount)
    };
  });
  const taxableSubtotal = roundMoney(lines.reduce((sum, line) => sum + line.taxableBeforeBillDiscount, 0));
  const discountValue = Math.max(0, Number(billDiscountValue) || 0);
  const billDiscount = billDiscountType === 'AMOUNT'
    ? roundMoney(Math.min(taxableSubtotal, discountValue))
    : roundMoney(taxableSubtotal * Math.min(100, discountValue) / 100);
  let remainingDiscount = billDiscount;
  let remainingBase = taxableSubtotal;
  const detailedLines = lines.map((line, index) => {
    const lineBillDiscount = index === lines.length - 1 || remainingBase === 0
      ? remainingDiscount
      : roundMoney(remainingDiscount * line.taxableBeforeBillDiscount / remainingBase);
    remainingDiscount = roundMoney(remainingDiscount - lineBillDiscount);
    remainingBase = roundMoney(remainingBase - line.taxableBeforeBillDiscount);
    const taxable = roundMoney(line.taxableBeforeBillDiscount - lineBillDiscount);
    const tax = roundMoney(taxable * line.product.gstPercent / 100);
    return {
      ...line,
      billDiscount: lineBillDiscount,
      discount: roundMoney(line.productDiscount + lineBillDiscount),
      tax,
      total: roundMoney(taxable + tax)
    };
  });

  const subtotal = roundMoney(detailedLines.reduce((sum, line) => sum + line.subtotal, 0));
  const productDiscount = roundMoney(detailedLines.reduce((sum, line) => sum + line.productDiscount, 0));
  const tax = roundMoney(detailedLines.reduce((sum, line) => sum + line.tax, 0));
  const total = roundMoney(detailedLines.reduce((sum, line) => sum + line.total, 0));

  return {
    lines: detailedLines,
    subtotal,
    productDiscount,
    billDiscount,
    discount: roundMoney(productDiscount + billDiscount),
    tax,
    total
  };
}

const quickCodes = ['MICS-1001', 'MICS-1002', 'MICS-1003', 'MICS-1004', 'MICS-1005', 'MICS-1006'];

export default function CashierPOS() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productCode, setProductCode] = useState('');
  const [quantityToAdd, setQuantityToAdd] = useState(1);
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountReceived, setAmountReceived] = useState('1000');
  const [splitPayment, setSplitPayment] = useState({ cash: '', upi: '', card: '' });
  const [billDiscountType, setBillDiscountType] = useState('PERCENT');
  const [billDiscountValue, setBillDiscountValue] = useState('0');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [lastSale, setLastSale] = useState(null);

  useEffect(() => {
    api.get('/products')
      .then(({ data }) => setProducts(data.products))
      .catch((requestError) => setError(errorMessage(requestError)))
      .finally(() => setLoading(false));
  }, []);

  const totals = useMemo(
    () => calculateCart(cart, billDiscountType, billDiscountValue),
    [cart, billDiscountType, billDiscountValue]
  );
  const changeDue = totals.total > 0 ? roundMoney(Math.max(0, Number(amountReceived || 0) - totals.total)) : 0;
  const splitTotal = roundMoney(Object.values(splitPayment).reduce((sum, value) => sum + (Number(value) || 0), 0));
  const sampleProducts = quickCodes.map((code) => products.find((product) => product.code === code)).filter(Boolean);
  const finalUnitPrice = selectedProduct
    ? roundMoney((selectedProduct.price * (1 - selectedProduct.discountPercent / 100)) * (1 + selectedProduct.gstPercent / 100))
    : 0;

  function lookupProduct(value = productCode) {
    const query = value.trim().toLowerCase();
    if (!query) {
      setError('Enter or scan a product code first.');
      return;
    }
    const product = products.find((item) => item.code.toLowerCase() === query || item.name.toLowerCase() === query);
    if (!product) {
      setSelectedProduct(null);
      setError('No active product matches that code or name.');
      return;
    }
    if (!product.active) {
      setSelectedProduct(null);
      setError('This product is inactive and cannot be added to a bill.');
      return;
    }
    setProductCode(product.code);
    setSelectedProduct(product);
    setQuantityToAdd(1);
    setError('');
    setMessage('');
  }

  function addSelectedProduct() {
    if (!selectedProduct) {
      setError('Search for a product before adding it.');
      return;
    }
    const quantity = Number(quantityToAdd);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setError('Quantity must be a positive whole number.');
      return;
    }
    const inCart = cart.find((item) => item.product.id === selectedProduct.id)?.quantity || 0;
    if (inCart + quantity > selectedProduct.stock) {
      setError(`Only ${selectedProduct.stock} ${selectedProduct.unit} of ${selectedProduct.name} are in stock.`);
      return;
    }
    if (cart.length === 0) setBillNumber('');
    setCart((current) => {
      const existing = current.find((item) => item.product.id === selectedProduct.id);
      return existing
        ? current.map((item) => item.product.id === selectedProduct.id ? { ...item, quantity: item.quantity + quantity } : item)
        : [...current, { product: selectedProduct, quantity }];
    });
    setSelectedProduct(null);
    setProductCode('');
    setQuantityToAdd(1);
    setMessage(`${quantity} ${selectedProduct.unit} added to the bill.`);
    setError('');
  }

  function updateCartQuantity(productId, value) {
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1) return;
    const item = cart.find((entry) => entry.product.id === productId);
    if (item && quantity > item.product.stock) {
      setError(`Only ${item.product.stock} ${item.product.unit} are available.`);
      return;
    }
    setError('');
    setCart((current) => current.map((entry) => entry.product.id === productId ? { ...entry, quantity } : entry));
  }

  async function generateBill() {
    setError('');
    setMessage('');
    if (cart.length === 0) {
      setError('Add at least one product before generating the bill.');
      return;
    }
    if (paymentMethod === 'CASH' && Number(amountReceived) < totals.total) {
      setError('Amount received must be at least the final payable amount.');
      return;
    }
    if (paymentMethod === 'SPLIT' && splitTotal !== totals.total) {
      setError('Split payment amounts must add up to the final payable amount.');
      return;
    }

    setCheckingOut(true);
    try {
      const { data } = await api.post('/sales/checkout', {
        items: cart.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        customerName,
        customerMobile,
        billDiscountType,
        billDiscountValue: Number(billDiscountValue) || 0,
        paymentMethod,
        amountReceived: paymentMethod === 'CASH' ? Number(amountReceived) : totals.total,
        splitPayment
      });
      setLastSale(data.sale);
      setReceipt(data.sale);
      setCart([]);
      setCustomerName('');
      setCustomerMobile('');
      setBillNumber(data.sale.invoiceNumber);
      setSelectedProduct(null);
      setProductCode('');
      setBillDiscountValue('0');
      setAmountReceived('1000');
      setSplitPayment({ cash: '', upi: '', card: '' });
      setMessage(`Bill ${data.sale.invoiceNumber} generated successfully.`);
    } catch (requestError) {
      setError(errorMessage(requestError));
      return;
    } finally {
      setCheckingOut(false);
    }
    try {
      const productsResponse = await api.get('/products');
      setProducts(productsResponse.data.products);
    } catch (requestError) {
      setMessage(`Bill generated, but product stock could not be refreshed: ${errorMessage(requestError)}`);
    }
  }

  async function printLastBill() {
    if (!lastSale) return;
    window.print();
  }

  async function downloadLastBill() {
    if (!lastSale) return;
    try {
      await downloadBillPdf(lastSale);
      setError('');
    } catch (downloadError) {
      setError(`PDF download failed: ${errorMessage(downloadError)}`);
    }
  }

  function clearBill() {
    setCart([]);
    setCustomerName('');
    setCustomerMobile('');
    setBillNumber('');
    setSelectedProduct(null);
    setProductCode('');
    setQuantityToAdd(1);
    setBillDiscountValue('0');
    setAmountReceived('1000');
    setSplitPayment({ cash: '', upi: '', card: '' });
    setLastSale(null);
    setMessage('Current bill cleared.');
    setError('');
  }

  function updateSplitPayment(event) {
    setSplitPayment((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <div className="page-stack cashier-pos-page">
      {(error || message) && <div className={`alert ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{error || message}</div>}

      <div className="cashier-layout">
        <div className="cashier-left-column">
          <section className="panel product-entry-panel">
            <header className="cashier-panel-heading">
              <div><h2>Product Entry</h2><p>Enter or scan SKU code to fetch locked item details</p></div>
              <span className="sync-badge"><span /> DB Synced</span>
            </header>
            <div className="product-entry-body">
              <label className="field-label" htmlFor="productCodeSearch">Product Code / Barcode</label>
              <form className="barcode-search" onSubmit={(event) => { event.preventDefault(); lookupProduct(); }}>
                <span className="barcode-icon"><Barcode size={17} /></span>
                <input id="productCodeSearch" value={productCode} onChange={(event) => setProductCode(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); lookupProduct(); } }} placeholder="Enter or scan product code" autoComplete="off" />
                <button className="secondary-button" type="submit"><Search size={14} /> Search</button>
              </form>
              <div className="quick-scan-row"><span>Quick scan:</span>{sampleProducts.map((product) => <button type="button" key={product.id} onClick={() => lookupProduct(product.code)}>{product.code}</button>)}</div>

              <div className={`product-preview ${selectedProduct ? '' : 'product-preview-empty'}`}>
                <div className="preview-heading"><strong>{selectedProduct ? 'Auto-fetched product details' : 'Product details'}</strong><span><LockKeyhole size={12} /> Read-only</span></div>
                <label className="field"><span>Product Name</span><input readOnly value={selectedProduct?.name || ''} placeholder="Search or scan a product code" /></label>
                <div className="form-grid">
                  <label className="field"><span>Product Price (MRP)</span><input readOnly value={selectedProduct ? money(selectedProduct.price) : ''} placeholder="—" /></label>
                  <label className="field"><span>GST Percentage</span><input readOnly value={selectedProduct ? `${selectedProduct.gstPercent}%` : ''} placeholder="—" /></label>
                  <label className="field"><span>Product Discount</span><input readOnly value={selectedProduct ? `${selectedProduct.discountPercent}% (${money(selectedProduct.price * selectedProduct.discountPercent / 100)})` : ''} placeholder="—" /></label>
                  <label className="field"><span>Final Unit Price</span><input className="final-unit-price" readOnly value={selectedProduct ? money(finalUnitPrice) : ''} placeholder="—" /></label>
                </div>
              </div>

              <div className="entry-footer">
                <div className="quantity-entry"><span>Quantity</span><div className="quantity-stepper">
                  <button type="button" aria-label="Decrease quantity" onClick={() => setQuantityToAdd((value) => Math.max(1, Number(value) - 1))}><Minus size={13} /></button>
                  <input type="number" min="1" max={selectedProduct?.stock || undefined} step="1" value={quantityToAdd} onChange={(event) => setQuantityToAdd(event.target.value)} aria-label="Product quantity" />
                  <button type="button" aria-label="Increase quantity" onClick={() => setQuantityToAdd((value) => Number(value) + 1)}><Plus size={13} /></button>
                </div></div>
                <button className="primary-button add-to-bill" type="button" onClick={addSelectedProduct} disabled={!selectedProduct}><ShoppingCart size={14} /> Add Product</button>
              </div>
            </div>
          </section>

          <section className="panel customer-panel">
            <header className="cashier-panel-heading compact-heading"><div><h2>Customer &amp; Bill Details</h2></div><span className="muted-small">Optional customer info</span></header>
            <div className="customer-body">
              <div className="bill-meta-strip">
                <div><span>Bill Number</span><strong>{billNumber || 'Generated at checkout'}</strong></div>
                <div><span>Bill Date</span><strong>{currentDate()}</strong></div>
                <div><span>Cashier</span><strong>{user.name}</strong></div>
              </div>
              <div className="form-grid">
                <label className="field"><span>Customer Name (Optional)</span><input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Walk-in Customer" /></label>
                <label className="field"><span>Mobile Number (Optional)</span><input type="tel" value={customerMobile} onChange={(event) => setCustomerMobile(event.target.value)} placeholder="10-digit mobile" /></label>
              </div>
            </div>
          </section>
        </div>

        <div className="cashier-right-column">
          <section className="panel bill-items-panel">
            <header className="cashier-panel-heading bill-items-heading">
              <div className="items-title"><h2>Bill Items</h2><span>{cart.length} {cart.length === 1 ? 'Item' : 'Items'}</span></div>
              <small>Rates &amp; GST are manager-locked</small>
            </header>
            <div className="cashier-table-scroll">
              <table className="bill-items-table">
                <thead><tr><th>Code</th><th>Product Name</th><th>Price</th><th>Qty</th><th>Disc.</th><th>GST</th><th>Total</th><th><span className="visually-hidden">Remove</span></th></tr></thead>
                <tbody>
                  {totals.lines.map((line) => (
                    <tr key={line.product.id}>
                      <td className="bill-code">{line.product.code}</td>
                      <td className="bill-product-name">{line.product.name}<small>{line.product.unit}</small></td>
                      <td>{money(line.product.price)}</td>
                      <td><input className="bill-qty-input" type="number" min="1" max={line.product.stock} value={line.quantity} onChange={(event) => updateCartQuantity(line.product.id, event.target.value)} aria-label={`Quantity for ${line.product.name}`} /></td>
                      <td className="discount-cell">{money(line.discount)}<small>{line.product.discountPercent}% item discount</small></td>
                      <td>{line.product.gstPercent}%<small className="tax-subvalue">({money(line.tax)})</small></td>
                      <td className="bill-total-cell">{money(line.total)}</td>
                      <td><button className="remove-button" type="button" onClick={() => setCart((current) => current.filter((item) => item.product.id !== line.product.id))} aria-label={`Remove ${line.product.name}`}><Trash2 size={13} /></button></td>
                    </tr>
                  ))}
                  {cart.length === 0 && <tr><td className="bill-empty-row" colSpan="8">No products added. Search or scan a code to begin this bill.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <div className="summary-payment-grid">
            <section className="panel bill-summary-panel">
              <header className="cashier-panel-heading compact-heading"><h2>Bill Summary</h2></header>
              <div className="summary-body">
                <div><span>Subtotal (MRP)</span><span>{money(totals.subtotal)}</span></div>
                <div><span>Total Product Discount</span><span className="discount-cell">−{money(totals.productDiscount)}</span></div>
                <div><span>GST Amount</span><span>{money(totals.tax)}</span></div>
                <div className="bill-discount-row">
                  <label htmlFor="billDiscountValue">Cashier Bill Discount</label>
                  <div className="discount-control">
                    <div className="discount-type-toggle">
                      <button type="button" className={billDiscountType === 'PERCENT' ? 'selected' : ''} onClick={() => setBillDiscountType('PERCENT')} aria-label="Set percentage bill discount">%</button>
                      <button type="button" className={billDiscountType === 'AMOUNT' ? 'selected' : ''} onClick={() => setBillDiscountType('AMOUNT')} aria-label="Set amount bill discount">₹</button>
                    </div>
                    <input id="billDiscountValue" type="number" min="0" max={billDiscountType === 'PERCENT' ? 100 : undefined} step="0.01" value={billDiscountValue} onChange={(event) => setBillDiscountValue(event.target.value)} aria-label="Cashier bill discount value" />
                    <span className="discount-applied">−{money(totals.billDiscount)}</span>
                  </div>
                </div>
                <div className="final-payable"><span>Final Payable Amount</span><strong>{money(totals.total)}</strong></div>
              </div>
            </section>

            <section className="panel payment-panel">
              <header className="cashier-panel-heading compact-heading"><h2>Payment</h2></header>
              <div className="payment-body">
                <div className="payment-method-grid">
                  <button type="button" className={paymentMethod === 'CASH' ? 'payment-method selected' : 'payment-method'} onClick={() => setPaymentMethod('CASH')}><Banknote size={13} /> Cash</button>
                  <button type="button" className={paymentMethod === 'UPI' ? 'payment-method selected' : 'payment-method'} onClick={() => setPaymentMethod('UPI')}><QrCode size={13} /> UPI</button>
                  <button type="button" className={paymentMethod === 'CARD' ? 'payment-method selected' : 'payment-method'} onClick={() => setPaymentMethod('CARD')}><CreditCard size={13} /> Card</button>
                  <button type="button" className={paymentMethod === 'SPLIT' ? 'payment-method selected' : 'payment-method'} onClick={() => setPaymentMethod('SPLIT')}><ReceiptText size={13} /> Split Payment</button>
                </div>

                {paymentMethod === 'CASH' && <>
                  <label className="field"><span>Amount Received (₹)</span><input type="number" min={totals.total} step="0.01" value={amountReceived} onChange={(event) => setAmountReceived(event.target.value)} /></label>
                  <div className="change-banner"><span>Change to Return</span><strong>{money(changeDue)}</strong></div>
                </>}

                {paymentMethod === 'SPLIT' && <>
                  <div className="split-payments">
                    <label className="field"><span>Cash (₹)</span><input name="cash" type="number" min="0" step="0.01" value={splitPayment.cash} onChange={updateSplitPayment} /></label>
                    <label className="field"><span>UPI (₹)</span><input name="upi" type="number" min="0" step="0.01" value={splitPayment.upi} onChange={updateSplitPayment} /></label>
                    <label className="field"><span>Card (₹)</span><input name="card" type="number" min="0" step="0.01" value={splitPayment.card} onChange={updateSplitPayment} /></label>
                  </div>
                  <div className={splitTotal === totals.total ? 'change-banner' : 'split-warning'}><span>Split total</span><strong>{money(splitTotal)} / {money(totals.total)}</strong></div>
                </>}

                {(paymentMethod === 'UPI' || paymentMethod === 'CARD') && <div className="non-cash-hint"><LockKeyhole size={13} /> Charge {money(totals.total)} by {paymentMethod}.</div>}
              </div>
            </section>
          </div>

          <section className="panel bill-actions-panel">
            <button className="primary-button generate-bill-button" type="button" onClick={generateBill} disabled={checkingOut || cart.length === 0}>{checkingOut ? 'Generating…' : <><ReceiptText size={14} /> Generate Bill</>}</button>
            <button className="secondary-button" type="button" onClick={printLastBill} disabled={!lastSale}><Printer size={13} /> Print Bill</button>
            <button className="secondary-button" type="button" onClick={downloadLastBill} disabled={!lastSale}><Download size={13} /> Download PDF</button>
            <button className="clear-bill-button" type="button" onClick={clearBill} disabled={cart.length === 0}><Trash2 size={13} /> Clear Bill</button>
          </section>
        </div>
      </div>

      {loading && <div className="loading-card">Loading product catalog…</div>}
      {products.length === 0 && !loading && !error && <div className="empty-state">There are no active products available for billing.</div>}
      {receipt && <Receipt sale={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
