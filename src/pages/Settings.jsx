import { useState } from 'react';
import { Store, Receipt, UserRound } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { Field, Input, Select, Textarea } from '../components/ui/Field.jsx';
import { SAMPLE_SETTINGS } from '../data/sample.js';

function Section({ icon: Icon, title, description, children }) {
  return (
    <Card>
      <div className="grid gap-5 lg:grid-cols-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Icon size={16} className="text-brand-600" /> {title}</h2>
          <p className="mt-1 text-sm text-roast-400">{description}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">{children}</div>
      </div>
    </Card>
  );
}

export default function Settings() {
  const [form, setForm] = useState({ ...SAMPLE_SETTINGS, userName: 'Admin', userEmail: 'admin@coffeeshop.local' });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => { setSaved(false); setForm((f) => ({ ...f, [k]: e.target.value })); };

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.shopName.trim()) errs.shopName = 'Shop name is required';
    const gst = Number(form.taxPercentage);
    if (form.taxPercentage === '' || !Number.isFinite(gst) || gst < 0 || gst > 28) errs.taxPercentage = 'Enter a GST rate between 0 and 28';
    if (form.phone && !/^[+\d\s-]{7,20}$/.test(form.phone)) errs.phone = 'Enter a valid phone number';
    if (form.logo && !/^https?:\/\/\S+$/i.test(form.logo)) errs.logo = 'Use a full http(s) image URL';
    setErrors(errs);
    if (!Object.keys(errs).length) setSaved(true); // Persisted via API in Phase 4.
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-5xl space-y-5 p-4 lg:p-6" noValidate>
      <Section icon={Store} title="Shop details" description="Shown on receipts and used by the AI assistant.">
        <Field label="Coffee shop name" error={errors.shopName} className="sm:col-span-2"><Input value={form.shopName} onChange={set('shopName')} /></Field>
        <Field label="Logo URL" error={errors.logo} hint="Optional. Printed at the top of receipts." className="sm:col-span-2"><Input value={form.logo} onChange={set('logo')} placeholder="https://…" /></Field>
        <Field label="Address" className="sm:col-span-2"><Textarea value={form.address} onChange={set('address')} rows={2} /></Field>
        <Field label="Contact number" error={errors.phone}><Input value={form.phone} onChange={set('phone')} /></Field>
        <Field label="GSTIN" hint="Optional"><Input value={form.gstin} onChange={set('gstin')} placeholder="22AAAAA0000A1Z5" /></Field>
      </Section>

      <Section icon={Receipt} title="Billing & receipts" description="Tax and receipt options applied at checkout.">
        <Field label="Currency"><Select value={form.currency} onChange={set('currency')}><option value="INR">INR (₹)</option></Select></Field>
        <Field label="GST percentage" error={errors.taxPercentage} hint="Applied after discount"><Input type="number" min="0" max="28" step="0.01" value={form.taxPercentage} onChange={set('taxPercentage')} /></Field>
        <Field label="Receipt footer message" className="sm:col-span-2"><Input value={form.receiptFooter} onChange={set('receiptFooter')} /></Field>
      </Section>

      <Section icon={UserRound} title="User profile" description="Your account on this register.">
        <Field label="Name"><Input value={form.userName} onChange={set('userName')} /></Field>
        <Field label="Email"><Input type="email" value={form.userEmail} onChange={set('userEmail')} /></Field>
        <Field label="Role"><Input value="Admin" disabled /></Field>
      </Section>

      <div className="flex items-center justify-end gap-3">
        {saved && <span className="text-sm text-emerald-700">Changes checked. Saving to the database arrives in Phase 4.</span>}
        <Button type="submit">Save settings</Button>
      </div>
    </form>
  );
}
