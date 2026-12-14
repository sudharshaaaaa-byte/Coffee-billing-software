import { Settings, getSettings } from '../models/Settings.js';
import { ok, readJsonBody, HttpError } from '../lib/http.js';
import { requireAuth } from '../lib/auth.js';
import { requireObject, str, num, oneOf, httpUrl } from '../lib/validate.js';

const PUBLIC_FIELDS = 'shopName logo address phone gstin currency taxPercentage receiptFooter timezone updatedAt';

export function registerSettingsRoutes(router) {
  router.get('/settings', requireAuth(), async (req, res) => {
    const s = await getSettings();
    ok(res, Object.fromEntries(PUBLIC_FIELDS.split(' ').map((k) => [k, s[k]])));
  });

  router.put('/settings', requireAuth('admin'), async (req, res) => {
    const body = requireObject(await readJsonBody(req));
    const update = {
      shopName: str(body.shopName, 'Shop name', { min: 1, max: 80 }),
      logo: body.logo === '' ? '' : httpUrl(body.logo, 'Logo URL'),
      address: str(body.address, 'Address', { max: 300 }),
      phone: str(body.phone, 'Phone', { max: 20, pattern: /^[+\d\s-]{7,20}$/, patternMessage: 'Enter a valid phone number' }),
      gstin: str(body.gstin, 'GSTIN', { max: 15, pattern: /^[0-9A-Za-z]{15}$/, patternMessage: 'GSTIN must be 15 letters and digits' }),
      currency: oneOf(body.currency, 'Currency', ['INR']),
      taxPercentage: num(body.taxPercentage, 'GST percentage', { min: 0, max: 28, decimals: 2 }),
      receiptFooter: str(body.receiptFooter, 'Receipt message', { max: 120 }),
    };
    if (body.shopName !== undefined && !update.shopName) throw new HttpError(400, 'Shop name is required');
    const $set = Object.fromEntries(Object.entries(update).filter(([, v]) => v !== undefined));
    if (!Object.keys($set).length) throw new HttpError(400, 'Nothing to update');
    const s = await Settings.findOneAndUpdate({ key: 'shop' }, { $set }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }).lean();
    ok(res, Object.fromEntries(PUBLIC_FIELDS.split(' ').map((k) => [k, s[k]])));
  });
}
