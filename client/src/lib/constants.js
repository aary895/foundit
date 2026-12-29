export const CATEGORIES = [
  'Bags & Backpacks',
  'Mobile Phones',
  'Wallets & Purses',
  'ID Cards & Documents',
  'Keys',
  'Electronics',
  'Watches & Jewellery',
  'Clothing & Accessories',
  'Books & Stationery',
  'Other',
];

export const AREA_TYPES = [
  'College / University',
  'Office / Corporate',
  'Shopping Mall',
  'Public Transport',
  'Airport / Station',
  'Park / Garden',
  'Tourist Destination',
  'Public Place',
];

export const COLORS = [
  'Black',
  'White',
  'Brown',
  'Blue',
  'Navy',
  'Grey',
  'Silver',
  'Red',
  'Orange',
  'Green',
  'Teal',
  'Yellow',
  'Pink',
  'Purple',
  'Gold',
  'Multicolour',
];

export const PRESET_LOCATIONS = [
  { name: 'MIT-WPU Central Library', address: 'Paud Road, Kothrud, Pune', areaType: 'College / University', lat: 18.5186, lng: 73.8143 },
  { name: 'Phoenix Marketcity Mall', address: 'Viman Nagar, Pune', areaType: 'Shopping Mall', lat: 18.5621, lng: 73.9169 },
  { name: 'Shivajinagar Metro Station', address: 'Shivajinagar, Pune', areaType: 'Public Transport', lat: 18.5314, lng: 73.8446 },
  { name: 'Pune Junction Railway Station', address: 'Station Road, Pune', areaType: 'Airport / Station', lat: 18.5289, lng: 73.8744 },
  { name: 'Pune International Airport', address: 'Lohegaon, Pune', areaType: 'Airport / Station', lat: 18.5822, lng: 73.9197 },
  { name: 'Hinjewadi IT Park Phase 1', address: 'Hinjewadi, Pune', areaType: 'Office / Corporate', lat: 18.5913, lng: 73.7389 },
  { name: 'Empress Botanical Garden', address: 'Camp, Pune', areaType: 'Park / Garden', lat: 18.5126, lng: 73.8902 },
  { name: 'Shaniwar Wada Heritage Fort', address: 'Shaniwar Peth, Pune', areaType: 'Tourist Destination', lat: 18.5195, lng: 73.8553 },
];

export function formatRelativeDate(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
