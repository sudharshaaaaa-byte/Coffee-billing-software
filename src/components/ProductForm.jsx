import { useState } from 'react';
import Modal from './ui/Modal.jsx';
import Button from './ui/Button.jsx';
import ProductImage from './ui/ProductImage.jsx';
import { Field, Input, Select, Textarea, Toggle } from './ui/Field.jsx';
import { CATEGORIES } from '../../shared/constants.js';
import { InlineError } from './ui/States.jsx';
import { validateProduct } from '../lib/validation.js';

const EMPTY = { name: '', description: '', price: '', category: CATEGORIES[0], image: '', stockQuantity: '', availability: true };


export default function ProductForm({ open, initial, onClose, onSave }) {
  const [form, setForm] = useState(() => (initial ? { ...EMPTY, ...initial, price: String(initial.price), stockQuantity: String(initial.stockQuantity) } : EMPTY));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const errs = validateProduct(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    setServerError(null);
    try {
      await onSave({
        name: form.name.trim(),
        description: form.description.trim(),
        image: form.image.trim(),
        category: form.category,
        availability: form.availability,
        price: Number(form.price),
        stockQuantity: Number(form.stockQuantity),
      });
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit product' : 'Add product'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="product-form" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save changes' : 'Add product'}</Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="space-y-4" noValidate>
        <InlineError>{serverError}</InlineError>
        <div className="flex gap-4">
          <ProductImage src={form.image} alt="Preview" category={form.category} className="size-20 shrink-0 rounded-lg" />
          <Field label="Image URL" error={errors.image} hint="Paste a link to the product photo" className="flex-1">
            <Input value={form.image} onChange={set('image')} placeholder="https://…" />
          </Field>
        </div>
        <Field label="Name" error={errors.name}>
          <Input value={form.name} onChange={set('name')} placeholder="e.g. Cappuccino" autoFocus />
        </Field>
        <Field label="Description">
          <Textarea value={form.description} onChange={set('description')} placeholder="Short description shown to staff and the AI assistant" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)" error={errors.price}>
            <Input type="number" min="0" step="0.01" inputMode="decimal" value={form.price} onChange={set('price')} />
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={set('category')}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Stock quantity" error={errors.stockQuantity}>
            <Input type="number" min="0" step="1" inputMode="numeric" value={form.stockQuantity} onChange={set('stockQuantity')} />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-roast-700">Available for sale</span>
            <div className="flex h-10 items-center gap-2">
              <Toggle checked={form.availability} onChange={set('availability')} label="Available for sale" />
              <span className="text-sm text-roast-500">{form.availability ? 'Available' : 'Hidden from billing'}</span>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
