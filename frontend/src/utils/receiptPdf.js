const money = (value) => `₹${Number(value || 0).toFixed(2)}`;

export async function downloadBillPdf(sale, companyName = 'Mohammad Isaque Computer Solution MICS') {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const left = 16;
  const right = 194;
  let y = 20;

  pdf.setFontSize(18);
  pdf.setFont('helvetica', 'bold');
  const companyLines = pdf.splitTextToSize(companyName, right - left);
  pdf.text(companyLines, left, y);
  y += Math.max(8, companyLines.length * 7);
  pdf.setFontSize(10);
  pdf.setFont('helvetica', 'normal');
  pdf.text('GST BILL', left, y);
  pdf.text(`Invoice: ${sale.invoiceNumber}`, right, y, { align: 'right' });
  y += 6;
  pdf.text(`Date: ${new Date(sale.createdAt).toLocaleString('en-IN')}`, left, y);
  y += 6;
  pdf.text(`Cashier: ${sale.cashier?.name || 'Cashier'}`, left, y);
  if (sale.customerName) {
    y += 6;
    pdf.text(`Customer: ${sale.customerName}${sale.customerMobile ? ` · ${sale.customerMobile}` : ''}`, left, y);
  }

  y += 8;
  pdf.setDrawColor(190);
  pdf.line(left, y, right, y);
  y += 7;
  pdf.setFont('helvetica', 'bold');
  pdf.text('Product', left, y);
  pdf.text('Qty', 111, y, { align: 'right' });
  pdf.text('Price', 143, y, { align: 'right' });
  pdf.text('GST', 164, y, { align: 'right' });
  pdf.text('Total', right, y, { align: 'right' });
  y += 3;
  pdf.line(left, y, right, y);
  y += 7;
  pdf.setFont('helvetica', 'normal');

  for (const item of sale.items || []) {
    if (y > 265) {
      pdf.addPage();
      y = 20;
    }
    const name = pdf.splitTextToSize(item.productName, 82);
    pdf.text(name, left, y);
    pdf.text(String(item.quantity), 111, y, { align: 'right' });
    pdf.text(money(item.unitPrice), 143, y, { align: 'right' });
    pdf.text(`${item.gstPercent}%`, 164, y, { align: 'right' });
    pdf.text(money(item.total), right, y, { align: 'right' });
    y += Math.max(6, name.length * 5);
  }

  y += 2;
  pdf.line(left, y, right, y);
  y += 8;
  const totals = [
    ['Subtotal', money(sale.subtotal)],
    ['Discount', `-${money(sale.discountTotal)}`],
    ['GST', money(sale.taxTotal)],
    ['Final payable', money(sale.grandTotal)],
    ['Payment', sale.paymentMethod],
    ['Amount received', money(sale.amountReceived)],
    ['Change', money(sale.changeDue)]
  ];
  for (const [label, value] of totals) {
    pdf.text(label, left, y);
    pdf.text(value, right, y, { align: 'right' });
    y += 6;
  }
  pdf.save(`${sale.invoiceNumber || 'MICS-bill'}.pdf`);
}
