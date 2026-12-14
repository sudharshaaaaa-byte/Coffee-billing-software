export default function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && (
        <span className="mb-3 grid size-12 place-items-center rounded-full bg-cream-100 text-roast-400">
          <Icon size={22} />
        </span>
      )}
      <p className="text-sm font-medium text-roast-900">{title}</p>
      {message && <p className="mt-1 max-w-xs text-sm text-roast-400">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
