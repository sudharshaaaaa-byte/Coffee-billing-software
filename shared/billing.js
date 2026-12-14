// Bill math shared by the browser (live preview) and the server (the authoritative total).
// Everything runs in integer paise so rupee amounts never drift with floating point.

export const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);
export const toRupees = (paise) => paise / 100;

// lines: [{ price, quantity }]; discountType 'amount' (₹) or 'percent'.
export function computeBill(lines, { discountType = 'amount', discountValue = 0, taxPercentage = 0 } = {}) {
  const lineTotalsP = lines.map((l) => toPaise(l.price) * l.quantity);
  const subtotalP = lineTotalsP.reduce((s, x) => s + x, 0);
  const value = Math.max(Number(discountValue) || 0, 0);
  let discountP = discountType === 'percent' ? Math.round((subtotalP * Math.min(value, 100)) / 100) : toPaise(value);
  discountP = Math.min(discountP, subtotalP);
  const taxableP = subtotalP - discountP;
  const taxP = Math.round((taxableP * (Number(taxPercentage) || 0)) / 100);
  return {
    lineTotals: lineTotalsP.map(toRupees),
    subtotal: toRupees(subtotalP),
    discount: toRupees(discountP),
    taxPercentage: Number(taxPercentage) || 0,
    taxAmount: toRupees(taxP),
    total: toRupees(taxableP + taxP),
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
  };
}
