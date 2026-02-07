// expiry.js
const EXPIRY_DAYS = {
  tomato: 5,
  onion: 14,
  potato: 20,
  milk: 3,
  bread: 4,
  carrot: 10,
};

export function estimateExpiry(item) {
  const days = EXPIRY_DAYS[item.toLowerCase()] || 7;
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
}
