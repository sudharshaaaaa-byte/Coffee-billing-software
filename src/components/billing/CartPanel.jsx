import { Minus, Plus, Trash2, ShoppingCart, PauseCircle } from 'lucide-react';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { formatINR } from '../../lib/format.js';

function Row({ label, value, tone = '' }) {
  return (
    <div className={`flex justify-between text-sm ${tone}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

export default function CartPanel({ cart, orderType, setOrderType, onHold, onCheckout, heldCount = 0, onShowHeld }) {
  const { lines, setQuantity, remove, clear, bill, discountType, setDiscountType, discountValue, setDiscountValue } = cart;
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-cream-200 px-4 py-3.5">
        <h2 className="font-semibold">
          Cart <span className="text-roast-400">({bill.itemCount})</span>
        </h2>
        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg bg-cream-100 p-0.5 text-xs font-medium">
            {['Dine In', 'Takeaway'].map((t) => (
              <button key={t} onClick={() => setOrderType(t)} className={`rounded-md px-2.5 py-1 ${orderType === t ? 'bg-white text-roast-900 shadow-sm' : 'text-roast-500'}`}>
                {t}
              </button>
            ))}
          </div>
          {lines.length > 0 && (
            <button onClick={clear} className="rounded-md p-1.5 text-roast-400 hover:bg-cream-100 hover:text-red-600" aria-label="Clear cart" title="Clear cart">
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4">
        {lines.length === 0 ? (
          <EmptyState icon={ShoppingCart} title="Cart is empty" message="Tap a product to add it to the order." />
        ) : (
          <ul className="divide-y divide-cream-100">
            {lines.map(({ product, quantity }) => (
              <li key={product._id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{product.name}</p>
                  <p className="text-xs text-roast-400 tabular-nums">{formatINR(product.price)} each</p>
                </div>
                <div className="flex items-center rounded-lg border border-cream-300">
                  <button onClick={() => setQuantity(product._id, quantity - 1)} className="grid size-7 place-items-center text-roast-500 hover:text-roast-900" aria-label={`Decrease ${product.name}`}>
                    <Minus size={13} />
                  </button>
                  <span className="w-7 text-center text-sm font-medium tabular-nums">{quantity}</span>
                  <button
                    onClick={() => setQuantity(product._id, quantity + 1)}
                    disabled={quantity >= product.stockQuantity}
                    className="grid size-7 place-items-center text-roast-500 hover:text-roast-900 disabled:opacity-30"
                    aria-label={`Increase ${product.name}`}
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <span className="w-20 text-right text-sm font-medium tabular-nums">{formatINR(product.price * quantity)}</span>
                <button onClick={() => remove(product._id)} className="text-roast-400 hover:text-red-600" aria-label={`Remove ${product.name}`}>
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t border-cream-200 bg-cream-50 px-4 py-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-roast-500">Discount</span>
          <div className="ml-auto flex rounded-lg bg-white p-0.5 text-xs font-medium ring-1 ring-cream-300">
            {[['amount', '₹'], ['percent', '%']].map(([v, l]) => (
              <button key={v} onClick={() => setDiscountType(v)} className={`rounded-md px-2 py-1 ${discountType === v ? 'bg-roast-700 text-white' : 'text-roast-500'}`}>
                {l}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="0"
            max={discountType === 'percent' ? 100 : undefined}
            inputMode="decimal"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder="0"
            className="h-8 w-20 rounded-lg border border-cream-300 bg-white px-2 text-right text-sm tabular-nums focus:border-brand-500 focus:outline-none"
            aria-label="Discount value"
          />
        </div>
        <div className="space-y-1.5 text-roast-500">
          <Row label="Subtotal" value={formatINR(bill.subtotal)} />
          <Row label="Discount" value={`− ${formatINR(bill.discount)}`} tone={bill.discount > 0 ? 'text-emerald-700' : ''} />
          <Row label={`GST (${bill.taxPercentage}%)`} value={formatINR(bill.taxAmount)} />
        </div>
        <div className="flex items-baseline justify-between border-t border-dashed border-cream-300 pt-3">
          <span className="font-semibold">Total</span>
          <span className="text-xl font-bold tabular-nums">{formatINR(bill.total)}</span>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2 pt-1">
          <Button variant="outline" size="lg" icon={PauseCircle} onClick={onHold} disabled={!lines.length}>
            Hold
          </Button>
          <Button size="lg" onClick={onCheckout} disabled={!lines.length}>
            Checkout · {formatINR(bill.total)}
          </Button>
        </div>
        {heldCount > 0 && (
          <button onClick={onShowHeld} className="w-full text-center text-xs font-medium text-brand-700 hover:underline">
            {heldCount} order{heldCount > 1 ? 's' : ''} on hold
          </button>
        )}
      </div>
    </div>
  );
}
