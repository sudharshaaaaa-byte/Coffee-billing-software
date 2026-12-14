export default function StatCard({ label, value, hint, icon: Icon }) {
  return (
    <div className="rounded-xl border border-cream-200 bg-white p-5 shadow-[0_1px_2px_rgba(43,29,20,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-roast-500">{label}</p>
        {Icon && (
          <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Icon size={18} />
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-roast-900 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-roast-400">{hint}</p>}
    </div>
  );
}
