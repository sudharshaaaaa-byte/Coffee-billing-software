export default function Card({ title, action, className = '', bodyClassName = '', children }) {
  return (
    <section className={`rounded-xl border border-cream-200 bg-white shadow-[0_1px_2px_rgba(43,29,20,0.04)] ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-cream-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-roast-900">{title}</h2>
          {action}
        </header>
      )}
      <div className={bodyClassName || 'p-5'}>{children}</div>
    </section>
  );
}
