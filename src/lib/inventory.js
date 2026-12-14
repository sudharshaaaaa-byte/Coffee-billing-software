export const LOW_STOCK_THRESHOLD = 10;

export function stockStatus(p) {
  if (!p.availability || p.stockQuantity <= 0) return 'Unavailable';
  if (p.stockQuantity <= LOW_STOCK_THRESHOLD) return 'Low stock';
  return 'In stock';
}
