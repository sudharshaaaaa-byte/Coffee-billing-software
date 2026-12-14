import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, PackageSearch } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import { stockStatus } from '../lib/inventory.js';
import SearchInput from '../components/ui/SearchInput.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ProductImage from '../components/ui/ProductImage.jsx';
import { Select, Toggle } from '../components/ui/Field.jsx';
import ProductForm from '../components/ProductForm.jsx';
import { CATEGORIES, SAMPLE_PRODUCTS } from '../data/sample.js';
import { formatINR } from '../lib/format.js';

export default function Products() {
  const [products, setProducts] = useState(SAMPLE_PRODUCTS);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [deleting, setDeleting] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => (category === 'All' || p.category === category) && (!q || p.name.toLowerCase().includes(q)));
  }, [products, query, category]);

  const save = (data) => {
    if (editing === 'new') setProducts((prev) => [{ ...data, _id: `tmp-${crypto.randomUUID()}` }, ...prev]);
    else setProducts((prev) => prev.map((p) => (p._id === editing._id ? { ...p, ...data } : p)));
    setEditing(null);
  };

  const toggleAvailability = (id, availability) => setProducts((prev) => prev.map((p) => (p._id === id ? { ...p, availability } : p)));

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-cream-200 p-4 sm:flex-row sm:items-center">
          <SearchInput value={query} onChange={setQuery} placeholder="Search products…" className="sm:max-w-xs sm:flex-1" />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-48" aria-label="Filter by category">
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Button icon={Plus} onClick={() => setEditing('new')} className="sm:ml-auto">Add product</Button>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={PackageSearch} title="No products found" message="Try another search, or add a new product." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-roast-400">
                <tr className="border-b border-cream-200">
                  <th className="px-4 py-2.5 font-medium">Product</th>
                  <th className="hidden px-3 py-2.5 font-medium md:table-cell">Category</th>
                  <th className="px-3 py-2.5 text-right font-medium">Price</th>
                  <th className="px-3 py-2.5 text-right font-medium">Stock</th>
                  <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Status</th>
                  <th className="px-3 py-2.5 font-medium">Available</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p._id} className="border-b border-cream-100 last:border-0 hover:bg-cream-50">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <ProductImage src={p.image} alt={p.name} category={p.category} className="size-11 shrink-0 rounded-lg" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{p.name}</p>
                          <p className="max-w-64 truncate text-xs text-roast-400">{p.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-3 py-2.5 text-roast-500 md:table-cell">{p.category}</td>
                    <td className="px-3 py-2.5 text-right font-medium whitespace-nowrap tabular-nums">{formatINR(p.price)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.stockQuantity}</td>
                    <td className="hidden px-3 py-2.5 sm:table-cell"><Badge>{stockStatus(p)}</Badge></td>
                    <td className="px-3 py-2.5"><Toggle checked={p.availability} onChange={(v) => toggleAvailability(p._id, v)} label={`${p.name} available`} /></td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setEditing(p)} className="rounded-md p-1.5 text-roast-400 hover:bg-cream-100 hover:text-roast-900" aria-label={`Edit ${p.name}`}><Pencil size={15} /></button>
                        <button onClick={() => setDeleting(p)} className="rounded-md p-1.5 text-roast-400 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <ProductForm key={editing === 'new' ? 'new' : editing._id} open initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSave={save} />}
      <ConfirmDialog
        open={!!deleting}
        title="Delete product?"
        message={deleting ? `“${deleting.name}” will be removed from the menu. Past orders keep their records.` : ''}
        onCancel={() => setDeleting(null)}
        onConfirm={() => { setProducts((prev) => prev.filter((p) => p._id !== deleting._id)); setDeleting(null); }}
      />
    </div>
  );
}
