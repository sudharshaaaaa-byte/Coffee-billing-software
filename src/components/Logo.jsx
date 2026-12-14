import { Coffee } from 'lucide-react';

export default function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white">
        <Coffee size={19} strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-bold tracking-tight text-roast-900">CoffeeShop</span>
          <span className="block text-[11px] font-medium tracking-wide text-roast-400 uppercase">Point of Sale</span>
        </span>
      )}
    </div>
  );
}
