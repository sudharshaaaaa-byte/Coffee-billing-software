const base =
  'w-full rounded-lg border border-cream-300 bg-white px-3 text-sm text-roast-900 placeholder:text-roast-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-cream-100';

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="mb-1.5 block text-xs font-medium text-roast-700">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span> : hint && <span className="mt-1 block text-xs text-roast-400">{hint}</span>}
    </label>
  );
}

export const Input = ({ className = '', ...p }) => <input className={`${base} h-10 ${className}`} {...p} />;
export const Select = ({ className = '', children, ...p }) => (
  <select className={`${base} h-10 pr-8 ${className}`} {...p}>{children}</select>
);
export const Textarea = ({ className = '', ...p }) => <textarea className={`${base} py-2 ${className}`} rows={3} {...p} />;

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-brand-600' : 'bg-cream-300'}`}
    >
      <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5.5' : 'translate-x-0.5'}`} />
    </button>
  );
}
