import { useCallback, useMemo, useState } from 'react';
import { computeBill } from '../../shared/billing.js';

export function useCart({ taxPercentage }) {
  const [lines, setLines] = useState([]); // { product, quantity }
  const [discountType, setDiscountType] = useState('amount');
  const [discountValue, setDiscountValue] = useState('');

  const qtyOf = useCallback((id) => lines.find((l) => l.product._id === id)?.quantity ?? 0, [lines]);

  // Returns an error message if the product cannot be added, otherwise null.
  const add = useCallback(
    (product) => {
      if (!product.availability || product.stockQuantity <= 0) return `${product.name} is unavailable`;
      if (qtyOf(product._id) >= product.stockQuantity) return `Only ${product.stockQuantity} ${product.name} in stock`;
      setLines((prev) => {
        const found = prev.find((l) => l.product._id === product._id);
        return found
          ? prev.map((l) => (l === found ? { ...l, quantity: l.quantity + 1 } : l))
          : [...prev, { product, quantity: 1 }];
      });
      return null;
    },
    [qtyOf],
  );

  const setQuantity = useCallback((id, quantity) => {
    setLines((prev) =>
      prev
        .map((l) => (l.product._id === id ? { ...l, quantity: Math.min(Math.max(quantity, 0), l.product.stockQuantity) } : l))
        .filter((l) => l.quantity > 0),
    );
  }, []);

  const remove = useCallback((id) => setLines((prev) => prev.filter((l) => l.product._id !== id)), []);
  const clear = useCallback(() => {
    setLines([]);
    setDiscountValue('');
  }, []);

  const bill = useMemo(
    () => computeBill(lines.map((l) => ({ price: l.product.price, quantity: l.quantity })), { discountType, discountValue, taxPercentage }),
    [lines, discountType, discountValue, taxPercentage],
  );

  return { lines, add, setQuantity, remove, clear, qtyOf, bill, discountType, setDiscountType, discountValue, setDiscountValue, setLines };
}
