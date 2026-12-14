const TONES = {
  Pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  'In Progress': 'bg-sky-50 text-sky-700 ring-sky-200',
  Ready: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Completed: 'bg-cream-100 text-roast-700 ring-cream-300',
  Cancelled: 'bg-red-50 text-red-700 ring-red-200',
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Refunded: 'bg-red-50 text-red-700 ring-red-200',
  'In stock': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'Low stock': 'bg-amber-50 text-amber-700 ring-amber-200',
  Unavailable: 'bg-red-50 text-red-700 ring-red-200',
  neutral: 'bg-cream-100 text-roast-500 ring-cream-300',
};

export default function Badge({ children, tone }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone ?? children] ?? TONES.neutral}`}>
      {children}
    </span>
  );
}
