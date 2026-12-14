export const CATEGORIES = ['Coffee', 'Hot Beverages', 'Cold Drinks', 'Snacks', 'Desserts', 'Combos'];
export const ORDER_STATUSES = ['Pending', 'In Progress', 'Ready', 'Completed', 'Cancelled'];
export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card'];
export const PAYMENT_STATUSES = ['Paid', 'Refunded'];
export const ORDER_TYPES = ['Dine In', 'Takeaway'];
export const ROLES = ['admin', 'cashier'];
export const LOW_STOCK_THRESHOLD = 10;

// Allowed order status changes. Completed and Cancelled are final.
export const STATUS_TRANSITIONS = {
  Pending: ['In Progress', 'Ready', 'Completed', 'Cancelled'],
  'In Progress': ['Ready', 'Completed', 'Cancelled'],
  Ready: ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};
