// Builds an 80 mm thermal-style receipt PDF from a real order and the shop settings.
// jsPDF and the fonts are loaded on demand so they don't weigh down the first page load.
import { formatINR, formatDate, formatTime } from './format.js';

const WIDTH = 80; // mm
const M = 5; // side margin
const INNER = WIDTH - M * 2;
const BRAND = [234, 106, 18];
const INK = [43, 29, 20];
const MUTED = [125, 100, 80];

let fontCache = null;
async function loadFonts() {
  if (!fontCache) {
    fontCache = Promise.all(
      ['Regular', 'Bold'].map(async (w) => {
        const res = await fetch(`/fonts/NotoSans-${w}.ttf`);
        if (!res.ok) throw new Error('Could not load receipt font');
        const bytes = new Uint8Array(await res.arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return [w, btoa(bin)];
      }),
    ).catch((e) => {
      fontCache = null;
      throw e;
    });
  }
  return fontCache;
}

// Loads a logo URL into a PNG data URL. Returns null if missing or blocked by CORS.
function loadLogo(url) {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const size = 160;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(c.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function draw(doc, order, settings, logo) {
  let y = M + 2;
  const center = WIDTH / 2;
  const right = WIDTH - M;
  const color = (c) => doc.setTextColor(...c);
  const font = (weight, size) => {
    doc.setFont('NotoSans', weight);
    doc.setFontSize(size);
  };
  const dashed = () => {
    doc.setDrawColor(200, 186, 170);
    doc.setLineDashPattern([0.8, 0.8], 0);
    doc.line(M, y, right, y);
    doc.setLineDashPattern([], 0);
    y += 4;
  };
  const pair = (label, value, opts = {}) => {
    font(opts.bold ? 'bold' : 'normal', opts.size ?? 8);
    color(opts.color ?? (opts.bold ? INK : MUTED));
    doc.text(label, M, y);
    color(opts.valueColor ?? INK);
    doc.text(value, right, y, { align: 'right' });
    y += opts.gap ?? 4.2;
  };

  // Header: logo (or brand mark), shop name and details
  if (logo) {
    doc.addImage(logo, 'PNG', center - 7, y, 14, 14);
  } else {
    doc.setFillColor(...BRAND);
    doc.roundedRect(center - 6, y, 12, 12, 2.5, 2.5, 'F');
    font('bold', 11);
    doc.setTextColor(255, 255, 255);
    const initials = (settings.shopName || 'C').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'C';
    doc.text(initials, center, y + 7.9, { align: 'center' });
  }
  y += logo ? 18 : 16.5;
  font('bold', 12);
  color(INK);
  doc.text(settings.shopName || 'Coffee Shop', center, y, { align: 'center' });
  y += 4.6;
  font('normal', 7.5);
  color(MUTED);
  if (settings.address) {
    for (const line of doc.splitTextToSize(settings.address, INNER - 6)) {
      doc.text(line, center, y, { align: 'center' });
      y += 3.4;
    }
  }
  if (settings.phone) {
    doc.text(`Phone: ${settings.phone}`, center, y, { align: 'center' });
    y += 3.4;
  }
  if (settings.gstin) {
    doc.text(`GSTIN: ${settings.gstin}`, center, y, { align: 'center' });
    y += 3.4;
  }
  y += 1.6;
  dashed();

  font('bold', 9);
  color(INK);
  doc.text('TAX INVOICE', center, y, { align: 'center' });
  y += 5;
  pair('Invoice', order.orderNumber, { gap: 3.8 });
  pair('Date', `${formatDate(order.createdAt)}, ${formatTime(order.createdAt)}`, { gap: 3.8 });
  if (order.orderType) pair('Order type', order.orderType, { gap: 3.8 });
  if (order.createdBy?.name) pair('Cashier', order.createdBy.name, { gap: 3.8 });
  y += 0.6;
  dashed();

  // Items table
  const colQty = M + INNER * 0.56;
  const colRate = M + INNER * 0.77;
  font('bold', 7.5);
  color(MUTED);
  doc.text('ITEM', M, y);
  doc.text('QTY', colQty, y, { align: 'right' });
  doc.text('RATE', colRate, y, { align: 'right' });
  doc.text('AMOUNT', right, y, { align: 'right' });
  y += 4;
  for (const item of order.items) {
    font('normal', 8);
    color(INK);
    const nameLines = doc.splitTextToSize(item.name, INNER * 0.46);
    doc.text(nameLines[0], M, y);
    doc.text(String(item.quantity), colQty, y, { align: 'right' });
    color(MUTED);
    doc.text(formatINR(item.unitPrice).replace('.00', ''), colRate, y, { align: 'right' });
    color(INK);
    doc.text(formatINR(item.lineTotal), right, y, { align: 'right' });
    for (const extra of nameLines.slice(1)) {
      y += 3.4;
      doc.text(extra, M, y);
    }
    y += 4.4;
  }
  y += 0.2;
  dashed();

  // Totals
  pair('Subtotal', formatINR(order.subtotal));
  if (order.discount > 0) pair('Discount', `− ${formatINR(order.discount)}`, { valueColor: [4, 120, 87] });
  const half = order.taxPercentage / 2;
  const halfAmt = Math.round(order.taxAmount * 50) / 100;
  pair(`CGST (${half}%)`, formatINR(halfAmt));
  pair(`SGST (${half}%)`, formatINR(Math.round((order.taxAmount - halfAmt) * 100) / 100));
  y += 0.4;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.3);
  doc.line(M, y - 1.6, right, y - 1.6);
  y += 3;
  pair('TOTAL', formatINR(order.total), { bold: true, size: 11, gap: 6 });
  dashed();

  // Payment
  pair('Payment method', order.paymentMethod);
  pair('Payment status', order.paymentStatus, { valueColor: order.paymentStatus === 'Paid' ? [4, 120, 87] : INK });
  if (order.paymentMethod === 'Cash' && order.amountReceived) {
    pair('Cash received', formatINR(order.amountReceived));
    pair('Change returned', formatINR(order.changeDue ?? 0));
  }
  if (order.paymentReference) pair('Reference', order.paymentReference);
  y += 1;
  dashed();

  font('bold', 9);
  color(INK);
  doc.text(settings.receiptFooter || 'Thank you! Visit again.', center, y + 1, { align: 'center' });
  y += 5;
  font('normal', 6.5);
  color(MUTED);
  doc.text('This is a computer-generated invoice.', center, y, { align: 'center' });
  return y + M;
}

export async function createReceiptPdf(order, settings) {
  const [{ jsPDF }, fonts, logo] = await Promise.all([import('jspdf'), loadFonts(), loadLogo(settings.logo)]);
  const make = (height) => {
    const doc = new jsPDF({ unit: 'mm', format: [WIDTH, height], compress: true });
    for (const [w, data] of fonts) {
      doc.addFileToVFS(`NotoSans-${w}.ttf`, data);
      doc.addFont(`NotoSans-${w}.ttf`, 'NotoSans', w === 'Bold' ? 'bold' : 'normal');
    }
    doc.setProperties({ title: `Receipt ${order.orderNumber}`, subject: 'Tax invoice', creator: settings.shopName || 'CoffeeShop POS' });
    return doc;
  };
  // Measure on a tall page first, then draw onto a page that fits the content exactly.
  const height = draw(make(1000), order, settings, logo);
  const doc = make(Math.max(height, 100));
  draw(doc, order, settings, logo);
  return doc;
}

export async function downloadReceiptPdf(order, settings) {
  const doc = await createReceiptPdf(order, settings);
  doc.save(`Receipt-${order.orderNumber}.pdf`);
}
