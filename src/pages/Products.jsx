import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, PackageSearch, Lock } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ProductImage from '../components/ui/ProductImage.jsx';
import Toast from '../components/ui/Toast.jsx';
import { Loading, ErrorState } from '../components/ui/States.jsx';
import { Select, Toggle } from '../components/ui/Field.jsx';
import ProductForm from '../components/ProductForm.jsx';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../hooks/useToast.js';
import { useAuth } from '../context/auth.js';
import { api } from '../lib/api.js';
import { stockStatus } from '../lib/inventory.js';
import { formatINR } from '../lib/format.js';
import { CATEGORIES } from '../../shared/constants.js';

export default function Products() {
  const { isAdmin } = useAuth();
  const { data: products, loading, error, reload, setData } = useApi('/products');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [deleting, setDeleting] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [toggling, setToggling] = useState(null);
  const { toast, show } = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter((p) => (category === 'All' || p.category === category) && (!q || p.name.toLowerCase().includes(q)));
  }, [products, query, category]);

  const sortIn = (list, p) => [...list.filter((x) => x._id !== p._id), p].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  const save = async (data) => {
    const saved = editing === 'new' ? await api('/products', { method: 'POST', body: data }) : await api(`/products/${editing._id}`, { method: 'PUT', body: data });
    setData((list) => sortIn(list ?? [], saved));
    show(editing === 'new' ? `${saved.name} added` : `${saved.name} updated`, 'success');
    setEditing(null);
  };

  const toggleAvailability = async (p, availability) => {
    setToggling(p._id);
    try {
      const saved = await api(`/products/${p._id}`, { method: 'PUT', body: { availability } });
      setData((list) => list.map((x) => (x._id === saved._id ? saved : x)));
    } catch (e) {
      show(e.message, 'error');
    } finally {
      setToggling(null);
    }
  };

  const confirmDelete = async () => {
    setBusyDelete(true);
    try {
      await api(`/products/${deleting._id}`, { method: 'DELETE' });
      setData((list) => list.filter((x) => x._id !== deleting._id));
      show(`${deleting.name} deleted`, 'success');
      setDeleting(null);
    } catch (e) {
      show(e.message, 'error');
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="space-y-4 p-4 lg:p-6">
      {!isAdmin && (
        <p className="flex items-center gap-2 rounded-lg border border-cream-200 bg-white px-4 py-2.5 text-sm text-roast-500">
          <Lock size={15} /> View only. Ask an admin to add or change products.
        </p>
      )}
      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-cream-200 p-4 sm:flex-row sm:items-center">
          <SearchInput value={query} onChange={setQuery} placeholder="Search products…" className="sm:max-w-xs sm:flex-1" />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-48" aria-label="Filter by category">
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          {isAdmin && <Button icon={Plus} onClick={() => setEditing('new')} className="sm:ml-auto">Add product</Button>}
        </div>

        {error && !products ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !products ? (
          <Loading label="Loading products…" />
        ) : filtered.length === 0 ? (
          <EmptyState icon={PackageSearch} title="No products found" message={products.length ? 'Try another search or category.' : 'Add your first product to get started.'} />
        ) : (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-roast-400">
                <tr className="border-b border-cream-200">
                  <th className="px-4 py-2.5 font-medium">Product</th>
                  <th className="hidden px-3 py-2.5 font-medium md:table-cell">Category</th>
                  <th className="px-3 py-2.5 text-right font-medium">Price</th>
                  <th className="px-3 py-2.5 text-right font-medium">Stock</th>
                  <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Status</th>
                  <th className="px-3 py-2.5 font-medium">Available</th>
                  {isAdmin && <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th>}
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
                    <td className="px-3 py-2.5">
                      {isAdmin ? (
                        <span className={toggling === p._id ? 'pointer-events-none opacity-50' : ''}>
                          <Toggle checked={p.availability} onChange={(v) => toggleAvailability(p, v)} label={`${p.name} available`} />
                        </span>
                      ) : (
                        <span className="text-roast-500">{p.availability ? 'Yes' : 'No'}</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setEditing(p)} className="rounded-md p-1.5 text-roast-400 hover:bg-cream-100 hover:text-roast-900" aria-label={`Edit ${p.name}`}><Pencil size={15} /></button>
                          <button onClick={() => setDeleting(p)} className="rounded-md p-1.5 text-roast-400 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button>
                        </div>
                      </td>
                    )}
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
        busy={busyDelete}
        title="Delete product?"
        message={deleting ? `“${deleting.name}” will be removed from the menu. Past orders and receipts keep their records.` : ''}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
      <Toast toast={toast} />
    </div>
  );
}
