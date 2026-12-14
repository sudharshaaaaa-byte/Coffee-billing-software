// Starter menu and shop details used by scripts/seed.js.

const img = (id) => `https://images.unsplash.com/photo-${id}?w=480&q=70&auto=format&fit=crop`;

export const SEED_PRODUCTS = [
  { name: 'Espresso', category: 'Coffee', price: 120, stockQuantity: 80, availability: true, description: 'A rich, concentrated single shot of our house blend.', image: img('1510591509098-f4fdc6d0ff04') },
  { name: 'Americano', category: 'Coffee', price: 140, stockQuantity: 64, availability: true, description: 'Espresso lengthened with hot water.', image: img('1514432324607-a09d9b4aefdd') },
  { name: 'Cappuccino', category: 'Coffee', price: 160, stockQuantity: 52, availability: true, description: 'Espresso with steamed milk and a deep layer of foam.', image: img('1572442388796-11668a67e53d') },
  { name: 'Latte', category: 'Coffee', price: 170, stockQuantity: 48, availability: true, description: 'Espresso with silky steamed milk and light foam.', image: img('1541167760496-1628856ab772') },
  { name: 'Mocha', category: 'Coffee', price: 180, stockQuantity: 6, availability: true, description: 'Espresso, chocolate and steamed milk, topped with cream.', image: img('1578314675249-a6910f80cc4e') },
  { name: 'Flat White', category: 'Coffee', price: 160, stockQuantity: 30, availability: true, description: 'Double ristretto with velvety microfoam.', image: img('1577968897966-3d4325b36b61') },
  { name: 'Masala Chai', category: 'Hot Beverages', price: 90, stockQuantity: 70, availability: true, description: 'Assam tea brewed with milk and whole spices.', image: img('1561336313-0bd5e0b27ec8') },
  { name: 'Hot Chocolate', category: 'Hot Beverages', price: 150, stockQuantity: 25, availability: true, description: 'Dark chocolate melted into steamed milk.', image: img('1542990253-0d0f5be5f0ed') },
  { name: 'Green Tea', category: 'Hot Beverages', price: 100, stockQuantity: 0, availability: false, description: 'Light, grassy loose-leaf green tea.', image: img('1556679343-c7306c1976bc') },
  { name: 'Cold Coffee', category: 'Cold Drinks', price: 180, stockQuantity: 40, availability: true, description: 'Blended chilled coffee with milk and ice cream.', image: img('1461023058943-07fcbe16d735') },
  { name: 'Iced Latte', category: 'Cold Drinks', price: 170, stockQuantity: 36, availability: true, description: 'Espresso over ice with cold milk.', image: img('1517701604599-bb29b565090c') },
  { name: 'Cold Brew', category: 'Cold Drinks', price: 190, stockQuantity: 8, availability: true, description: 'Slow-steeped for 18 hours, smooth and low in acidity.', image: img('1517959105821-eaf2591984ca') },
  { name: 'Veg Sandwich', category: 'Snacks', price: 160, stockQuantity: 20, availability: true, description: 'Grilled sandwich with fresh vegetables and cheese.', image: img('1528735602780-2552fd46c7af') },
  { name: 'Croissant', category: 'Snacks', price: 100, stockQuantity: 18, availability: true, description: 'Flaky all-butter croissant, baked daily.', image: img('1555507036-ab1f4038808a') },
  { name: 'French Fries', category: 'Snacks', price: 120, stockQuantity: 4, availability: true, description: 'Crisp salted fries.', image: img('1573080496219-bb080dd4f877') },
  { name: 'Chocolate Muffin', category: 'Desserts', price: 120, stockQuantity: 22, availability: true, description: 'Moist double-chocolate muffin.', image: img('1607958996333-41aef7caefaa') },
  { name: 'Cheesecake', category: 'Desserts', price: 150, stockQuantity: 12, availability: true, description: 'Baked New York-style cheesecake.', image: img('1533134242443-d4fd215305ad') },
  { name: 'Brownie', category: 'Desserts', price: 110, stockQuantity: 0, availability: false, description: 'Fudgy walnut brownie.', image: img('1606313564200-e75d5e30476c') },
  { name: 'Breakfast Combo', category: 'Combos', price: 240, stockQuantity: 15, availability: true, description: 'Any regular coffee with a croissant.', image: img('1504754524776-8f4f37790ca0') },
  { name: 'Snack Combo', category: 'Combos', price: 290, stockQuantity: 15, availability: true, description: 'Cold coffee with a veg sandwich.', image: img('1559925393-8be0ec4767c8') },
];

export const SEED_SETTINGS = {
  shopName: 'Brew & Bean Café',
  logo: '',
  address: '12 MG Road, Bengaluru, Karnataka 560001',
  phone: '+91 98765 43210',
  currency: 'INR',
  taxPercentage: 5,
  receiptFooter: 'Thank you! Visit again.',
  gstin: '',
};
