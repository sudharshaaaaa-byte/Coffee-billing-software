// Bill preview math, done in integer paise to avoid floating-point drift.
// The backend recomputes everything from database prices at checkout; this is display-only.

const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);
const toRupees = (paise) => paise / 100;

export function computeBill(lines, { discountType = 'amount', discountValue = 0, taxPercentage = 0 } = {}) {
  const subtotalP = lines.reduce((s, l) => s + toPaise(l.price) * l.quantity, 0);
  let discountP =
    discountType === 'percent'
      ? Math.round((subtotalP * Math.min(Math.max(Number(discountValue) || 0, 0), 100)) / 100)
      : toPaise(Math.max(Number(discountValue) || 0, 0));
  discountP = Math.min(discountP, subtotalP);
  const taxableP = subtotalP - discountP;
  const taxP = Math.round((taxableP * (Number(taxPercentage) || 0)) / 100);
  return {
    subtotal: toRupees(subtotalP),
    discount: toRupees(discountP),
    taxPercentage: Number(taxPercentage) || 0,
    taxAmount: toRupees(taxP),
    total: toRupees(taxableP + taxP),
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
  };
}
