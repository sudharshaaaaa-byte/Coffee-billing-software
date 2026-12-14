// Client-side form checks for fast feedback. The API validates again in Phase 3.

export function validateProduct(f) {
  const e = {};
  if (!f.name.trim()) e.name = 'Name is required';
  else if (f.name.trim().length > 80) e.name = 'Keep the name under 80 characters';
  const price = Number(f.price);
  if (f.price === '' || !Number.isFinite(price) || price <= 0) e.price = 'Enter a price greater than 0';
  else if (Math.round(price * 100) !== price * 100) e.price = 'At most 2 decimal places';
  const stock = Number(f.stockQuantity);
  if (f.stockQuantity === '' || !Number.isInteger(stock) || stock < 0) e.stockQuantity = 'Enter a whole number, 0 or more';
  if (f.image && !/^https?:\/\/\S+$/i.test(f.image.trim())) e.image = 'Use a full http(s) image URL';
  return e;
}
