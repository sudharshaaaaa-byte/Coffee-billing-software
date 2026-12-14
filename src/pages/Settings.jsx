import { useState } from 'react';
import { Store, Receipt, UserRound, KeyRound, Lock } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Toast from '../components/ui/Toast.jsx';
import { Loading, ErrorState, InlineError } from '../components/ui/States.jsx';
import { Field, Input, Select, Textarea } from '../components/ui/Field.jsx';
import { useSettings } from '../context/settings.js';
import { useAuth } from '../context/auth.js';
import { useToast } from '../hooks/useToast.js';
import { api } from '../lib/api.js';

function Section({ id, icon: Icon, title, description, children }) {
  return (
    <Card>
      <div id={id} className="grid scroll-mt-20 gap-5 lg:grid-cols-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Icon size={16} className="text-brand-600" /> {title}</h2>
          <p className="mt-1 text-sm text-roast-400">{description}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">{children}</div>
      </div>
    </Card>
  );
}

const SHOP_FIELDS = ['shopName', 'logo', 'address', 'phone', 'gstin', 'currency', 'taxPercentage', 'receiptFooter'];

function validateShop(f) {
  const e = {};
  if (!f.shopName.trim()) e.shopName = 'Shop name is required';
  const gst = Number(f.taxPercentage);
  if (f.taxPercentage === '' || !Number.isFinite(gst) || gst < 0 || gst > 28) e.taxPercentage = 'Enter a GST rate between 0 and 28';
  if (f.phone && !/^[+\d\s-]{7,20}$/.test(f.phone.trim())) e.phone = 'Enter a valid phone number';
  if (f.logo && !/^https?:\/\/\S+$/i.test(f.logo.trim())) e.logo = 'Use a full http(s) image URL';
  if (f.gstin && !/^[0-9A-Za-z]{15}$/.test(f.gstin.trim())) e.gstin = 'GSTIN must be 15 letters and digits';
  return e;
}

const toForm = (settings) => Object.fromEntries(SHOP_FIELDS.map((k) => [k, settings[k] === undefined || settings[k] === null ? '' : String(settings[k])]));

function ShopSettings({ onSaved }) {
  const { settings, setSettings } = useSettings();
  const { isAdmin } = useAuth();
  const [form, setForm] = useState(() => toForm(settings));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = validateShop(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    setServerError(null);
    try {
      const saved = await api('/settings', {
        method: 'PUT',
        body: { ...Object.fromEntries(SHOP_FIELDS.map((k) => [k, form[k].trim()])), taxPercentage: Number(form.taxPercentage) },
      });
      onSaved();
      setSettings(saved); // new updatedAt remounts this form with the saved values
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  };

  const ro = !isAdmin;
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {ro && (
        <p className="flex items-center gap-2 rounded-lg border border-cream-200 bg-white px-4 py-2.5 text-sm text-roast-500">
          <Lock size={15} /> Shop settings can only be changed by an admin.
        </p>
      )}
      <Section icon={Store} title="Shop details" description="Shown on receipts and used by the AI assistant.">
        <Field label="Coffee shop name" error={errors.shopName} className="sm:col-span-2"><Input value={form.shopName} onChange={set('shopName')} disabled={ro} /></Field>
        <Field label="Logo URL" error={errors.logo} hint="Optional. Printed at the top of receipts." className="sm:col-span-2"><Input value={form.logo} onChange={set('logo')} placeholder="https://…" disabled={ro} /></Field>
        <Field label="Address" className="sm:col-span-2"><Textarea value={form.address} onChange={set('address')} rows={2} disabled={ro} /></Field>
        <Field label="Contact number" error={errors.phone}><Input value={form.phone} onChange={set('phone')} disabled={ro} /></Field>
        <Field label="GSTIN" error={errors.gstin} hint="Optional"><Input value={form.gstin} onChange={set('gstin')} placeholder="22AAAAA0000A1Z5" disabled={ro} /></Field>
      </Section>
      <Section icon={Receipt} title="Billing & receipts" description="Tax and receipt options applied to new orders. Existing orders keep the rate they were billed at.">
        <Field label="Currency"><Select value={form.currency} onChange={set('currency')} disabled={ro}><option value="INR">INR (₹)</option></Select></Field>
        <Field label="GST percentage" error={errors.taxPercentage} hint="Applied after discount, split as CGST + SGST"><Input type="number" min="0" max="28" step="0.01" value={form.taxPercentage} onChange={set('taxPercentage')} disabled={ro} /></Field>
        <Field label="Receipt footer message" className="sm:col-span-2"><Input value={form.receiptFooter} onChange={set('receiptFooter')} maxLength={120} disabled={ro} /></Field>
      </Section>
      {isAdmin && (
        <div className="flex flex-col items-end gap-2">
          <InlineError>{serverError}</InlineError>
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save shop settings'}</Button>
        </div>
      )}
    </form>
  );
}

function ProfileSettings() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [msg, setMsg] = useState({ profile: null, password: null });
  const [err, setErr] = useState({ profile: null, password: null });
  const [busy, setBusy] = useState(null);

  const saveName = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setErr((x) => ({ ...x, profile: 'Name is required' }));
    setBusy('profile');
    setErr((x) => ({ ...x, profile: null }));
    try {
      setUser(await api('/auth/me', { method: 'PATCH', body: { name: name.trim() } }));
      setMsg((m) => ({ ...m, profile: 'Name updated' }));
    } catch (e2) {
      setErr((x) => ({ ...x, profile: e2.message }));
    } finally {
      setBusy(null);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setMsg((m) => ({ ...m, password: null }));
    if (pw.next.length < 8) return setErr((x) => ({ ...x, password: 'New password must be at least 8 characters' }));
    if (pw.next !== pw.confirm) return setErr((x) => ({ ...x, password: 'The new passwords do not match' }));
    setBusy('password');
    setErr((x) => ({ ...x, password: null }));
    try {
      await api('/auth/me', { method: 'PATCH', body: { currentPassword: pw.current, newPassword: pw.next } });
      setPw({ current: '', next: '', confirm: '' });
      setMsg((m) => ({ ...m, password: 'Password changed' }));
    } catch (e2) {
      setErr((x) => ({ ...x, password: e2.message }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <form onSubmit={saveName} noValidate>
        <Section id="profile" icon={UserRound} title="My profile" description="Your name appears on receipts as the cashier.">
          <Field label="Name"><Input value={name} onChange={(e) => { setName(e.target.value); setMsg((m) => ({ ...m, profile: null })); }} maxLength={60} /></Field>
          <Field label="Email"><Input value={user.email} disabled /></Field>
          <Field label="Role"><Input value={user.role === 'admin' ? 'Admin' : 'Cashier'} disabled /></Field>
          <div className="flex items-end justify-end gap-3 sm:col-span-2">
            {msg.profile && <span className="text-sm text-emerald-700">{msg.profile}</span>}
            {err.profile && <span className="text-sm text-red-600">{err.profile}</span>}
            <Button type="submit" variant="secondary" disabled={busy === 'profile' || name.trim() === user.name}>{busy === 'profile' ? 'Saving…' : 'Save name'}</Button>
          </div>
        </Section>
      </form>
      <form onSubmit={savePassword} noValidate>
        <Section icon={KeyRound} title="Change password" description="Use at least 8 characters.">
          <Field label="Current password" className="sm:col-span-2"><Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} /></Field>
          <Field label="New password"><Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} /></Field>
          <Field label="Confirm new password"><Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} /></Field>
          <div className="flex items-end justify-end gap-3 sm:col-span-2">
            {msg.password && <span className="text-sm text-emerald-700">{msg.password}</span>}
            {err.password && <span className="text-sm text-red-600">{err.password}</span>}
            <Button type="submit" variant="secondary" disabled={busy === 'password' || !pw.current || !pw.next}>{busy === 'password' ? 'Saving…' : 'Change password'}</Button>
          </div>
        </Section>
      </form>
    </>
  );
}

export default function Settings() {
  const { settings, error, reload } = useSettings();
  const { toast, show } = useToast();
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 lg:p-6">
      {settings ? (
        <ShopSettings key={settings.updatedAt} onSaved={() => show('Settings saved', 'success')} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Loading label="Loading settings…" />
      )}
      <ProfileSettings />
      <Toast toast={toast} />
    </div>
  );
}
