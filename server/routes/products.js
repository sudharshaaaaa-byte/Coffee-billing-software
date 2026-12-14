import { Product } from '../models/Product.js';
import { ok, readJsonBody, HttpError } from '../lib/http.js';
import { requireAuth } from '../lib/auth.js';
import { requireObject, str, num, bool, oneOf, objectId, httpUrl, escapeRegex } from '../lib/validate.js';
import { CATEGORIES } from '../../shared/constants.js';

function parseProduct(body, { partial }) {
  requireObject(body);
  const out = {
    name: str(body.name, 'Name', { required: !partial, min: 1, max: 80 }),
    description: str(body.description, 'Description', { max: 500 }),
    price: num(body.price, 'Price', { required: !partial, min: 0.01, max: 100000, decimals: 2 }),
    category: oneOf(body.category, 'Category', CATEGORIES, { required: !partial }),
    image: body.image === '' ? '' : httpUrl(body.image, 'Image URL'),
    stockQuantity: num(body.stockQuantity, 'Stock quantity', { required: !partial, integer: true, min: 0, max: 1_000_000 }),
    availability: bool(body.availability, 'Availability'),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

function duplicateName(err) {
  if (err?.code === 11000) throw new HttpError(409, 'A product with this name already exists');
  throw err;
}

export function registerProductRoutes(router) {
  router.get('/products', requireAuth(), async (req, res) => {
    const filter = {};
    const category = oneOf(req.query.category, 'category', CATEGORIES);
    if (category) filter.category = category;
    const search = str(req.query.search, 'search', { max: 60 });
    if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };
    if (req.query.available === 'true') Object.assign(filter, { availability: true, stockQuantity: { $gt: 0 } });
    ok(res, await Product.find(filter).sort({ category: 1, name: 1 }).lean());
  });

  router.get('/products/:id', requireAuth(), async (req, res) => {
    const product = await Product.findById(objectId(req.params.id, 'product id')).lean();
    if (!product) throw new HttpError(404, 'Product not found');
    ok(res, product);
  });

  router.post('/products', requireAuth('admin'), async (req, res) => {
    const data = parseProduct(await readJsonBody(req), { partial: false });
    const product = await Product.create(data).catch(duplicateName);
    ok(res, product.toObject(), 201);
  });

  router.put('/products/:id', requireAuth('admin'), async (req, res) => {
    const id = objectId(req.params.id, 'product id');
    const data = parseProduct(await readJsonBody(req), { partial: true });
    if (!Object.keys(data).length) throw new HttpError(400, 'Nothing to update');
    const product = await Product.findById(id);
    if (!product) throw new HttpError(404, 'Product not found');
    product.set(data);
    await product.save().catch(duplicateName);
    ok(res, product.toObject());
  });

  router.delete('/products/:id', requireAuth('admin'), async (req, res) => {
    const deleted = await Product.findByIdAndDelete(objectId(req.params.id, 'product id')).lean();
    if (!deleted) throw new HttpError(404, 'Product not found');
    ok(res, { _id: deleted._id, deleted: true }); // past orders keep their own copy of name and price
  });
}
