import { useEffect, useMemo, useState } from 'react';
import { ShoppingCart, SearchX } from 'lucide-react';
import SearchInput from '../components/ui/SearchInput.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ProductCard from '../components/billing/ProductCard.jsx';
import CartPanel from '../components/billing/CartPanel.jsx';
import CheckoutModal from '../components/billing/CheckoutModal.jsx';
import HeldOrdersModal from '../components/billing/HeldOrdersModal.jsx';
import ReceiptModal from '../components/receipt/ReceiptModal.jsx';
import { useCart } from '../hooks/useCart.js';
import { useHeldOrders } from '../hooks/useHeldOrders.js';
import { createOrderLocal } from '../data/localCheckout.js';
import { CATEGORIES, SAMPLE_PRODUCTS, SAMPLE_SETTINGS } from '../data/sample.js';
import { formatINR } from '../lib/format.js';

export default function Billing() {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [orderType, setOrderType] = useState('Dine In');
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const cart = useCart({ taxPercentage: SAMPLE_SETTINGS.taxPercentage });
  const { held, hold, remove: removeHeld } = useHeldOrders();
  const [heldOpen, setHeldOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [catalogVersion, setCatalogVersion] = useState(0); // bumps after stock changes

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(t);
  }, [notice]);

  const products = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_PRODUCTS.filter((p) => (category === 'All' || p.category === category) && (!q || p.name.toLowerCase().includes(q)));
  }, [category, query, catalogVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAdd = (p) => {
    const err = cart.add(p);
    if (err) setNotice(err);
  };

  const holdCurrent = () => {
    if (!cart.lines.length) return;
    const n = held.reduce((m, h) => Math.max(m, Number(h.label.replace(/\D/g, '')) || 0), 0) + 1;
    hold({
      label: `Hold ${n}`,
      orderType,
      discountType: cart.discountType,
      discountValue: cart.discountValue,
      lines: cart.lines.map((l) => ({ productId: l.product._id, quantity: l.quantity })),
      summary: cart.lines.map((l) => `${l.quantity}× ${l.product.name}`).join(', '),
      total: cart.bill.total,
    });
    cart.clear();
    setCartOpen(false);
    setNotice(`Order parked as Hold ${n}`);
  };

  const resume = (entry) => {
    if (cart.lines.length) holdCurrent();
    const dropped = [];
    const lines = [];
    for (const { productId, quantity } of entry.lines) {
      const product = SAMPLE_PRODUCTS.find((p) => p._id === productId);
      if (!product || !product.availability || product.stockQuantity <= 0) {
        dropped.push(product?.name ?? 'A removed product');
        continue;
      }
      lines.push({ product, quantity: Math.min(quantity, product.stockQuantity) });
    }
    cart.setLines(lines);
    cart.setDiscountType(entry.discountType ?? 'amount');
    cart.setDiscountValue(entry.discountValue ?? '');
    setOrderType(entry.orderType ?? 'Dine In');
    removeHeld(entry.id);
    setHeldOpen(false);
    setNotice(dropped.length ? `Resumed. Removed unavailable: ${dropped.join(', ')}` : `${entry.label} resumed`);
  };

  const confirmCheckout = async ({ idempotencyKey, payment }) => {
    const order = await createOrderLocal({
      idempotencyKey,
      items: cart.lines.map((l) => ({ productId: l.product._id, quantity: l.quantity })),
      discountType: cart.discountType,
      discountValue: cart.discountValue,
      orderType,
      payment,
    });
    cart.clear();
    setCheckoutOpen(false);
    setCartOpen(false);
    setCatalogVersion((v) => v + 1);
    setReceipt(order);
  };

  const cartPanel = (
    <CartPanel
      cart={cart}
      orderType={orderType}
      setOrderType={setOrderType}
      onHold={holdCurrent}
      onCheckout={() => setCheckoutOpen(true)}
      heldCount={held.length}
      onShowHeld={() => setHeldOpen(true)}
    />
  );

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="space-y-3 border-b border-cream-200 bg-cream-100 px-4 pt-4 pb-3 lg:px-6">
          <SearchInput value={query} onChange={setQuery} placeholder="Search products…" className="max-w-md" />
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {['All', ...CATEGORIES].map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`h-9 shrink-0 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  category === c ? 'bg-brand-600 text-white' : 'border border-cream-300 bg-white text-roast-500 hover:text-roast-900'
                }`}
              >
                {c === 'All' ? 'All items' : c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-24 lg:p-6 lg:pb-6">
          {products.length === 0 ? (
            <EmptyState icon={SearchX} title="No products found" message="Try another search or category." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {products.map((p) => (
                <ProductCard key={p._id} product={p} inCart={cart.qtyOf(p._id)} onAdd={handleAdd} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Desktop / tablet landscape cart */}
      <aside className="hidden w-[380px] shrink-0 border-l border-cream-200 bg-white lg:block">{cartPanel}</aside>

      {/* Mobile cart bar + sheet */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-cream-200 bg-white p-3 lg:hidden">
        <button onClick={() => setCartOpen(true)} className="flex h-12 w-full items-center justify-between rounded-lg bg-brand-600 px-4 text-sm font-medium text-white">
          <span className="flex items-center gap-2">
            <ShoppingCart size={17} /> View cart ({cart.bill.itemCount})
          </span>
          <span className="tabular-nums">{formatINR(cart.bill.total)}</span>
        </button>
      </div>
      {cartOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-roast-900/40" onClick={() => setCartOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 h-[88vh] overflow-hidden rounded-t-2xl bg-white shadow-xl">
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-cream-300" />
            {cartPanel}
          </div>
        </div>
      )}

      {checkoutOpen && <CheckoutModal open bill={cart.bill} onClose={() => setCheckoutOpen(false)} onConfirm={confirmCheckout} />}
      <HeldOrdersModal open={heldOpen} held={held} onClose={() => setHeldOpen(false)} onResume={resume} onDiscard={removeHeld} />
      <ReceiptModal order={receipt} settings={SAMPLE_SETTINGS} justPaid onClose={() => setReceipt(null)} onNewOrder={() => setReceipt(null)} />

      {notice && (
        <div role="status" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-roast-900 px-4 py-2.5 text-sm text-white shadow-lg lg:bottom-6">
          {notice}
        </div>
      )}
    </div>
  );
}
