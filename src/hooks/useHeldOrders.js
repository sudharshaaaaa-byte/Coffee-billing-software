import { useCallback, useEffect, useState } from 'react';

const KEY = 'coffeeshop-pos.held-orders';

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// Held (parked) carts live in this browser only. They store product ids and quantities,
// never prices, so a resumed cart always picks up current prices and stock.
export function useHeldOrders() {
  const [held, setHeld] = useState(read);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(held));
  }, [held]);

  const hold = useCallback((entry) => {
    const record = { id: crypto.randomUUID(), heldAt: new Date().toISOString(), ...entry };
    setHeld((h) => [record, ...h].slice(0, 20));
    return record;
  }, []);

  const remove = useCallback((id) => setHeld((h) => h.filter((x) => x.id !== id)), []);

  return { held, hold, remove };
}
