export function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateLineTotals(product, quantity, billDiscountAmount = 0) {
  const subtotal = roundMoney(product.price * quantity);
  const discountAmount = roundMoney(subtotal * product.discountPercent / 100);
  const taxableAmount = roundMoney(subtotal - discountAmount - billDiscountAmount);
  const taxAmount = roundMoney(taxableAmount * product.gstPercent / 100);

  return {
    subtotal,
    discountAmount,
    billDiscountAmount: roundMoney(billDiscountAmount),
    taxableAmount,
    taxAmount,
    total: roundMoney(taxableAmount + taxAmount)
  };
}

export function calculateBillTotals(lines, billDiscountValue = 0, billDiscountType = 'PERCENT') {
  const products = lines.map(({ product, quantity }) => {
    const line = calculateLineTotals(product, quantity);
    return { product, quantity, ...line, taxableBeforeBillDiscount: line.taxableAmount };
  });
  const taxableSubtotal = roundMoney(products.reduce((sum, line) => sum + line.taxableBeforeBillDiscount, 0));
  const billDiscountAmount = billDiscountType === 'AMOUNT'
    ? roundMoney(Math.min(taxableSubtotal, billDiscountValue))
    : roundMoney(taxableSubtotal * billDiscountValue / 100);

  let remainingDiscount = billDiscountAmount;
  let remainingBase = taxableSubtotal;
  const items = products.map((line, index) => {
    const allocatedDiscount = index === products.length - 1 || remainingBase === 0
      ? remainingDiscount
      : roundMoney(remainingDiscount * line.taxableBeforeBillDiscount / remainingBase);
    remainingDiscount = roundMoney(remainingDiscount - allocatedDiscount);
    remainingBase = roundMoney(remainingBase - line.taxableBeforeBillDiscount);
    const totals = calculateLineTotals(line.product, line.quantity, allocatedDiscount);
    return {
      productId: line.product.id,
      productCode: line.product.code,
      productName: line.product.name,
      unit: line.product.unit,
      quantity: line.quantity,
      unitPrice: line.product.price,
      gstPercent: line.product.gstPercent,
      discountPercent: line.product.discountPercent,
      ...totals
    };
  });

  const subtotal = roundMoney(items.reduce((sum, line) => sum + line.subtotal, 0));
  const productDiscountTotal = roundMoney(items.reduce((sum, line) => sum + line.discountAmount, 0));
  const taxTotal = roundMoney(items.reduce((sum, line) => sum + line.taxAmount, 0));
  const grandTotal = roundMoney(items.reduce((sum, line) => sum + line.total, 0));

  return {
    items,
    subtotal,
    productDiscountTotal,
    billDiscountAmount,
    discountTotal: roundMoney(productDiscountTotal + billDiscountAmount),
    taxTotal,
    grandTotal
  };
}
