// Temporary sample data for UI development (Phase 1-2). Replaced by API data in Phase 4.

export const CATEGORIES = ['Coffee', 'Hot Beverages', 'Cold Drinks', 'Snacks', 'Desserts', 'Combos'];

const img = (id) => `https://images.unsplash.com/photo-${id}?w=480&q=70&auto=format&fit=crop`;

export const SAMPLE_PRODUCTS = [
  { _id: 'p1', name: 'Espresso', category: 'Coffee', price: 120, stockQuantity: 80, availability: true, description: 'A rich, concentrated single shot of our house blend.', image: img('1510591509098-f4fdc6d0ff04') },
  { _id: 'p2', name: 'Americano', category: 'Coffee', price: 140, stockQuantity: 64, availability: true, description: 'Espresso lengthened with hot water.', image: img('1514432324607-a09d9b4aefdd') },
  { _id: 'p3', name: 'Cappuccino', category: 'Coffee', price: 160, stockQuantity: 52, availability: true, description: 'Espresso with steamed milk and a deep layer of foam.', image: img('1572442388796-11668a67e53d') },
  { _id: 'p4', name: 'Latte', category: 'Coffee', price: 170, stockQuantity: 48, availability: true, description: 'Espresso with silky steamed milk and light foam.', image: img('1541167760496-1628856ab772') },
  { _id: 'p5', name: 'Mocha', category: 'Coffee', price: 180, stockQuantity: 6, availability: true, description: 'Espresso, chocolate and steamed milk, topped with cream.', image: img('1578314675249-a6910f80cc4e') },
  { _id: 'p6', name: 'Flat White', category: 'Coffee', price: 160, stockQuantity: 30, availability: true, description: 'Double ristretto with velvety microfoam.', image: img('1577968897966-3d4325b36b61') },
  { _id: 'p7', name: 'Masala Chai', category: 'Hot Beverages', price: 90, stockQuantity: 70, availability: true, description: 'Assam tea brewed with milk and whole spices.', image: img('1561336313-0bd5e0b27ec8') },
  { _id: 'p8', name: 'Hot Chocolate', category: 'Hot Beverages', price: 150, stockQuantity: 25, availability: true, description: 'Dark chocolate melted into steamed milk.', image: img('1542990253-0d0f5be5f0ed') },
  { _id: 'p9', name: 'Green Tea', category: 'Hot Beverages', price: 100, stockQuantity: 0, availability: false, description: 'Light, grassy loose-leaf green tea.', image: img('1556679343-c7306c1976bc') },
  { _id: 'p10', name: 'Cold Coffee', category: 'Cold Drinks', price: 180, stockQuantity: 40, availability: true, description: 'Blended chilled coffee with milk and ice cream.', image: img('1461023058943-07fcbe16d735') },
  { _id: 'p11', name: 'Iced Latte', category: 'Cold Drinks', price: 170, stockQuantity: 36, availability: true, description: 'Espresso over ice with cold milk.', image: img('1517701604599-bb29b565090c') },
  { _id: 'p12', name: 'Cold Brew', category: 'Cold Drinks', price: 190, stockQuantity: 8, availability: true, description: 'Slow-steeped for 18 hours, smooth and low in acidity.', image: img('1517959105821-eaf2591984ca') },
  { _id: 'p13', name: 'Veg Sandwich', category: 'Snacks', price: 160, stockQuantity: 20, availability: true, description: 'Grilled sandwich with fresh vegetables and cheese.', image: img('1528735602780-2552fd46c7af') },
  { _id: 'p14', name: 'Croissant', category: 'Snacks', price: 100, stockQuantity: 18, availability: true, description: 'Flaky all-butter croissant, baked daily.', image: img('1555507036-ab1f4038808a') },
  { _id: 'p15', name: 'French Fries', category: 'Snacks', price: 120, stockQuantity: 4, availability: true, description: 'Crisp salted fries.', image: img('1573080496219-bb080dd4f877') },
  { _id: 'p16', name: 'Chocolate Muffin', category: 'Desserts', price: 120, stockQuantity: 22, availability: true, description: 'Moist double-chocolate muffin.', image: img('1607958996333-41aef7caefaa') },
  { _id: 'p17', name: 'Cheesecake', category: 'Desserts', price: 150, stockQuantity: 12, availability: true, description: 'Baked New York-style cheesecake.', image: img('1533134242443-d4fd215305ad') },
  { _id: 'p18', name: 'Brownie', category: 'Desserts', price: 110, stockQuantity: 0, availability: false, description: 'Fudgy walnut brownie.', image: img('1606313564200-e75d5e30476c') },
  { _id: 'p19', name: 'Breakfast Combo', category: 'Combos', price: 240, stockQuantity: 15, availability: true, description: 'Any regular coffee with a croissant.', image: img('1504754524776-8f4f37790ca0') },
  { _id: 'p20', name: 'Snack Combo', category: 'Combos', price: 290, stockQuantity: 15, availability: true, description: 'Cold coffee with a veg sandwich.', image: img('1559925393-8be0ec4767c8') },
];

export const ORDER_STATUSES = ['Pending', 'In Progress', 'Ready', 'Completed', 'Cancelled'];
export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card'];

export const SAMPLE_SETTINGS = {
  shopName: 'Brew & Bean Café',
  logo: '',
  address: '12 MG Road, Bengaluru, Karnataka 560001',
  phone: '+91 98765 43210',
  currency: 'INR',
  taxPercentage: 5,
  receiptFooter: 'Thank you! Visit again.',
  gstin: '',
};

// Deterministic pseudo-random sample orders across the last 30 days.
function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const SELLABLE = SAMPLE_PRODUCTS.filter((p) => p.availability);

function buildOrders() {
  const rand = seeded(42);
  const orders = [];
  const now = new Date();
  let n = 1000;
  for (let day = 29; day >= 0; day--) {
    const count = 4 + Math.floor(rand() * 6);
    for (let k = 0; k < count; k++) {
      const date = new Date(now);
      date.setDate(now.getDate() - day);
      date.setHours(8 + Math.floor(rand() * 12), Math.floor(rand() * 60), 0, 0);
      if (date > now) date.setTime(now.getTime() - (count - k) * 600_000);
      const lines = 1 + Math.floor(rand() * 3);
      const items = [];
      for (let l = 0; l < lines; l++) {
        const p = SELLABLE[Math.floor(rand() * SELLABLE.length)];
        if (items.some((i) => i.productId === p._id)) continue;
        const quantity = 1 + Math.floor(rand() * 2);
        items.push({ productId: p._id, name: p.name, unitPrice: p.price, quantity, lineTotal: p.price * quantity });
      }
      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
      const discount = rand() < 0.2 ? 20 : 0;
      const taxAmount = Math.round((subtotal - discount) * 0.05 * 100) / 100;
      const isToday = day === 0;
      const r = rand();
      const orderStatus = isToday
        ? ['Pending', 'In Progress', 'Ready', 'Completed', 'Completed', 'Completed'][Math.floor(r * 6)]
        : r < 0.06 ? 'Cancelled' : 'Completed';
      orders.push({
        _id: `o${orders.length + 1}`,
        items,
        subtotal,
        discount,
        taxPercentage: 5,
        taxAmount,
        total: Math.round((subtotal - discount + taxAmount) * 100) / 100,
        paymentMethod: PAYMENT_METHODS[Math.floor(rand() * 3)],
        paymentStatus: orderStatus === 'Cancelled' ? 'Refunded' : 'Paid',
        orderStatus,
        createdBy: rand() < 0.5 ? 'Asha (Cashier)' : 'Admin',
        createdAt: date.toISOString(),
      });
    }
  }
  orders.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  orders.forEach((o) => {
    const d = new Date(o.createdAt);
    o.orderNumber = `INV-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-${++n}`;
  });
  return orders.reverse();
}

export const SAMPLE_ORDERS = buildOrders();
