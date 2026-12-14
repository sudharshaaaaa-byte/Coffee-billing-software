import { useState } from 'react';
import { Coffee, CupSoda, Croissant, CakeSlice, Package, Flame } from 'lucide-react';

const ICONS = { Coffee, 'Hot Beverages': Flame, 'Cold Drinks': CupSoda, Snacks: Croissant, Desserts: CakeSlice, Combos: Package };

// Shows the product photo, or a calm category placeholder if there is none or it fails to load.
export default function ProductImage({ src, alt, category, className = '' }) {
  const [failed, setFailed] = useState(false);
  const Icon = ICONS[category] ?? Coffee;
  if (!src || failed) {
    return (
      <div className={`grid place-items-center bg-gradient-to-br from-cream-100 to-cream-200 text-roast-400 ${className}`} aria-label={alt}>
        <Icon size={28} strokeWidth={1.5} />
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}
