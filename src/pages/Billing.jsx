import { useEffect, useMemo, useState } from 'react';
import { ShoppingCart, SearchX, RefreshCw } from 'lucide-react';
import SearchInput from '../components/ui/SearchInput.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Toast from '../components/ui/Toast.jsx';
import { Loading, ErrorState } from '../components/ui/States.jsx';
import ProductCard from '../components/billing/ProductCard.jsx';
import CartPanel from '../components/billing/CartPanel.jsx';
import CheckoutModal from '../components/billing/CheckoutModal.jsx';
import HeldOrdersModal from '../components/billing/HeldOrdersModal.jsx';
import ReceiptModal from '../components/receipt/ReceiptModal.jsx';
import { useCart } from '../hooks/useCart.js';
import { useHeldOrders } from '../hooks/useHeldOrders.js';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../hooks/useToast.js';
import { useSettings } from '../context/settings.js';
import { api } from '../lib/api.js';
import { formatINR } from '../lib/format.js';
import { CATEGORIES } from '../../shared/constants.js';

export default function Billing() {
  const { settings } = useSettings();
  const { data: products, error, loading, reload } = useApi('/products');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [orderType, setOrderType] = useState('Dine In');
  const [cartOpen, setCartOpen] = useState(false);
  const { toast, show } = useToast();
  const cart = useCart({ taxPercentage: settings?.taxPercentage ?? 0 });
  const { held, hold, remove: removeHeld } = useHeldOrders();
  const [heldOpen, setHeldOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const { syncProducts } = cart;

  // Keep the cart in step with the latest prices and stock whenever the menu reloads.
  useEffect(() => {
    if (!products) return;
    const removed = syncProducts(products);
    if (removed.length) show(`Removed from cart (no longer available): ${removed.join(', ')}`, 'error');
  }, [products, syncProducts, show]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter((p) => (category === 'All' || p.category === category) && (!q || p.name.toLowerCase().includes(q)));
  }, [products, category, query]);

  const handleAdd = (p) => {
    const err = cart.add(p);
    if (err) show(err, 'error');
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
    show(`Order parked as Hold ${n}`);
  };

  const resume = (entry) => {
    if (cart.lines.length) holdCurrent();
    const dropped = [];
    const lines = [];
    for (const { productId, quantity } of entry.lines) {
      const product = products?.find((p) => p._id === productId);
      if (!product || !product.availability || product.stockQuantity <= 0) {
        dropped.push(product?.name ?? 'a removed product');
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
    show(dropped.length ? `Resumed. Removed unavailable: ${dropped.join(', ')}` : `${entry.label} resumed`);
  };

  // The server recomputes every amount from database prices; the cart total is only a preview.
  const confirmCheckout = async ({ idempotencyKey, payment }) => {
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          idempotencyKey,
          items: cart.lines.map((l) => ({ productId: l.product._id, quantity: l.quantity })),
          discountType: cart.discountType,
          discountValue: cart.discountValue === '' ? 0 : Number(cart.discountValue),
          orderType,
          payment: { method: payment.method, amountReceived: payment.method === 'Cash' ? payment.amountReceived : undefined, reference: payment.reference || undefined },
        },
      });
      cart.clear();
      setCheckoutOpen(false);
      setCartOpen(false);
      setReceipt(order);
      reload();
    } catch (err) {
      if (err.status === 409) reload(); // stock or availability changed: refresh the menu and cart
      throw err;
    }
  };

  const cartPanel = (
    <CartPanel
      cart={cart}
      orderType={orderType}
      setOrderType={setOrderType}
      onHold={holdCurrent}
      onCheckout={() => (settings ? setCheckoutOpen(true) : show('Shop settings are still loading. Try again in a moment', 'error'))}
      heldCount={held.length}
      onShowHeld={() => setHeldOpen(true)}
    />
  );

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="space-y-3 border-b border-cream-200 bg-cream-100 px-4 pt-4 pb-3 lg:px-6">
          <div className="flex items-center gap-2">
            <SearchInput value={query} onChange={setQuery} placeholder="Search products…" className="max-w-md flex-1" />
            <button onClick={reload} disabled={loading} className="grid size-10 place-items-center rounded-lg border border-cream-300 bg-white text-roast-500 hover:text-roast-900 disabled:opacity-50" aria-label="Refresh menu" title="Refresh menu">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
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
          {error && !products ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !products ? (
            <Loading label="Loading menu…" />
          ) : visible.length === 0 ? (
            <EmptyState icon={SearchX} title={products.length ? 'No products found' : 'The menu is empty'} message={products.length ? 'Try another search or category.' : 'Add products on the Products page.'} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {visible.map((p) => (
                <ProductCard key={p._id} product={p} inCart={cart.qtyOf(p._id)} onAdd={handleAdd} />
              ))}
            </div>
          )}
        </div>
      </div>

      <aside className="hidden w-[380px] shrink-0 border-l border-cream-200 bg-white lg:block">{cartPanel}</aside>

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
      <ReceiptModal order={receipt} settings={settings} justPaid onClose={() => setReceipt(null)} onNewOrder={() => setReceipt(null)} />
      <Toast toast={toast} className="bottom-20 lg:bottom-6" />
    </div>
  );
}
