import { Plus } from 'lucide-react';
import ProductImage from '../ui/ProductImage.jsx';
import { stockStatus } from '../../lib/inventory.js';
import { formatINR } from '../../lib/format.js';

export default function ProductCard({ product, inCart, onAdd }) {
  const status = stockStatus(product);
  const unavailable = status === 'Unavailable';
  return (
    <button
      type="button"
      onClick={() => onAdd(product)}
      disabled={unavailable}
      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white text-left transition ${
        inCart ? 'border-brand-500 ring-2 ring-brand-100' : 'border-cream-200 hover:border-cream-300 hover:shadow-sm'
      } disabled:cursor-not-allowed`}
    >
      <div className="relative">
        <ProductImage src={product.image} alt={product.name} category={product.category} className={`aspect-[4/3] w-full ${unavailable ? 'opacity-40 grayscale' : ''}`} />
        {inCart > 0 && (
          <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white shadow">{inCart}</span>
        )}
        {status !== 'In stock' && (
          <span className={`absolute bottom-2 left-2 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${unavailable ? 'bg-roast-900/80 text-white' : 'bg-amber-100 text-amber-800'}`}>
            {unavailable ? 'Unavailable' : `Only ${product.stockQuantity} left`}
          </span>
        )}
      </div>
      <div className="flex flex-1 items-end justify-between gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-roast-900">{product.name}</p>
          <p className="text-sm font-semibold text-roast-700 tabular-nums">{formatINR(product.price)}</p>
        </div>
        {!unavailable && (
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-cream-100 text-roast-500 transition-colors group-hover:bg-brand-600 group-hover:text-white">
            <Plus size={15} />
          </span>
        )}
      </div>
    </button>
  );
}
