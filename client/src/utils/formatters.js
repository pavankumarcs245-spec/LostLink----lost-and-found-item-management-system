import { API_BASE_URL } from '../api/client';

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats numbers in authentic Indian Rupee format (e.g., ₹1,299 or ₹1,25,000).
 */
export const formatINR = (amount) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return '₹0';
  return Number.isInteger(num) ? inrWholeFormatter.format(num) : inrDecimalFormatter.format(num);
};

export const CATEGORY_FALLBACK_IMAGES = {
  Stationery: '/images/products/notebooks.jpg',
  Books: '/images/products/textbook.jpg',
  Electronics: '/images/products/calculator.jpg',
  Bags: '/images/products/backpack.jpg',
  Clothing: '/images/products/hoodie.jpg',
  Accessories: '/images/products/watch.jpg',
  'ID & Keys': '/images/products/wallet.jpg',
  'Sports Gear': '/images/products/badminton.jpg',
  Other: '/images/products/bottle.jpg',
};

const KEYWORD_PRODUCT_IMAGES = [
  [/calculator|casio/i, '/images/products/calculator.jpg'],
  [/mouse|logitech/i, '/images/products/mouse.jpg'],
  [/headphone|sony|rockerz/i, '/images/products/headphones.jpg'],
  [/earbud|airdopes|tws/i, '/images/products/earbuds.jpg'],
  [/usb|hub|adapter|card reader/i, '/images/products/usbhub.jpg'],
  [/power\s*bank/i, '/images/products/powerbank.jpg'],
  [/badminton|racket|yonex|shuttle/i, '/images/products/badminton.jpg'],
  [/geometry|drafting|compass|staedtler/i, '/images/products/geometry.jpg'],
  [/notebook|muji|classmate|spiral/i, '/images/products/notebooks.jpg'],
  [/lab manual|pen case|pen pouch/i, '/images/products/labmanual.jpg'],
  [/pen|parker|cello/i, '/images/products/pens.jpg'],
  [/clean code/i, '/images/products/cleancode.jpg'],
  [/algorithm|clrs|book|textbook/i, '/images/products/textbook.jpg'],
  [/sleeve/i, '/images/products/sleeve.jpg'],
  [/backpack|wildcraft|bag/i, '/images/products/backpack.jpg'],
  [/hoodie|jacket/i, '/images/products/hoodie.jpg'],
  [/kurta|shirt/i, '/images/products/kurta.jpg'],
  [/flask|bottle|milton|hydro/i, '/images/products/bottle.jpg'],
  [/watch|fastrack/i, '/images/products/watch.jpg'],
  [/wallet|cardholder|key/i, '/images/products/wallet.jpg'],
];

export const getCategoryFallback = (category, title = '') => {
  if (title) {
    for (const [pattern, imgPath] of KEYWORD_PRODUCT_IMAGES) {
      if (pattern.test(title)) {
        return imgPath;
      }
    }
  }
  return CATEGORY_FALLBACK_IMAGES[category] || CATEGORY_FALLBACK_IMAGES.Other;
};

export const resolveAssetUrl = (imagePath) => {
  if (!imagePath) return '';
  if (
    imagePath.startsWith('http://') ||
    imagePath.startsWith('https://') ||
    imagePath.startsWith('blob:') ||
    imagePath.startsWith('data:')
  ) {
    return imagePath;
  }
  if (imagePath.startsWith('/images/')) {
    return imagePath;
  }
  return `${API_BASE_URL}${imagePath}`;
};
