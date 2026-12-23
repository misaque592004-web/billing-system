import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { downloadBillPdf } from '../utils/receiptPdf';

const money = (value) => `₹${Number(value || 0).toFixed(2)}`;

export default function Receipt({ sale, onClose }) {
  const [downloadError, setDownloadError] = useState('');
  if (!sale) return null;

  async function handleDownload() {
    try {
      await downloadBillPdf(sale);
      setDownloadError('');
    } catch (error) {
      console.error('Receipt PDF download failed:', error);
      setDownloadError('PDF download failed. Please try again.');
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
        <header className="modal-header">
          <div><h2 id="receipt-title">Mohammad Isaque Computer Solution MICS</h2><p>GST receipt · {sale.invoiceNumber}</p></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close receipt"><X size={17} /></button>
        </header>
        <div className="receipt-meta">
          <span>{new Date(sale.createdAt).toLocaleString()}</span>
          <span>Cashier: {sale.cashier?.name || 'You'}</span>
        </div>
        {(sale.customerName || sale.customerMobile) && (
          <div className="receipt-customer">
            <strong>{sale.customerName || 'Customer'}</strong>
            {sale.customerMobile && <span>{sale.customerMobile}</span>}
          </div>
        )}
        <div className="receipt-lines">
          {(sale.items || []).map((item) => (
            <div className="receipt-line" key={item.id || `${item.productId}-${item.productCode}`}>
              <div><strong>{item.productName}</strong><small>{item.quantity} × {money(item.unitPrice)} · GST {item.gstPercent}%</small></div>
              <strong>{money(item.total)}</strong>
            </div>
          ))}
        </div>
        <div className="receipt-totals">
          <div><span>Subtotal</span><span>{money(sale.subtotal)}</span></div>
          <div><span>Discount</span><span>-{money(sale.discountTotal)}</span></div>
          <div><span>GST</span><span>{money(sale.taxTotal)}</span></div>
          <div className="receipt-grand-total"><strong>Final payable</strong><strong>{money(sale.grandTotal)}</strong></div>
          <div><span>Payment</span><span>{sale.paymentMethod}</span></div>
          {sale.paymentMethod === 'CASH' && <>
            <div><span>Amount received</span><span>{money(sale.amountReceived)}</span></div>
            <div><span>Change</span><span>{money(sale.changeDue)}</span></div>
          </>}
        </div>
        {downloadError && <div className="alert error" role="alert">{downloadError}</div>}
        <footer className="modal-actions">
          <button className="secondary-button" type="button" onClick={onClose}>Close</button>
          <button className="secondary-button" type="button" onClick={handleDownload}>Download PDF</button>
          <button className="primary-button" type="button" onClick={() => window.print()}><Printer size={15} /> Print Receipt</button>
        </footer>
      </section>
    </div>
  );
}
