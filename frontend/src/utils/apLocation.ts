export interface GeoPoint {
  label: string;
  lat: number;
  lng: number;
}

const AP_PLACES: GeoPoint[] = [
  { label: 'Guntur', lat: 16.3067, lng: 80.4365 },
  { label: 'Anakapalli', lat: 17.6913, lng: 83.0039 },
  { label: 'Vijayawada', lat: 16.5062, lng: 80.648 },
  { label: 'Vuyyuru', lat: 16.3667, lng: 80.85 },
  { label: 'Krishna', lat: 16.1875, lng: 81.1389 },
  { label: 'NTR', lat: 16.5062, lng: 80.648 },
  { label: 'Palnadu', lat: 16.2356, lng: 80.0496 },
  { label: 'Bapatla', lat: 15.9044, lng: 80.4675 },
  { label: 'Tenali', lat: 16.2428, lng: 80.64 },
  { label: 'Ongole', lat: 15.5057, lng: 80.0499 },
  { label: 'Prakasam', lat: 15.5057, lng: 80.0499 },
  { label: 'Nellore', lat: 14.4426, lng: 79.9865 },
  { label: 'East Godavari', lat: 17.0005, lng: 81.804 },
  { label: 'Rajahmundry', lat: 17.0005, lng: 81.804 },
  { label: 'West Godavari', lat: 16.5449, lng: 81.5212 },
  { label: 'Kakinada', lat: 16.9891, lng: 82.2475 },
  { label: 'Konaseema', lat: 16.5787, lng: 82.0061 },
  { label: 'Eluru', lat: 16.7107, lng: 81.0952 },
  { label: 'Visakhapatnam', lat: 17.6868, lng: 83.2185 },
  { label: 'Vizianagaram', lat: 18.1067, lng: 83.3956 },
  { label: 'Srikakulam', lat: 18.2949, lng: 83.8938 },
  { label: 'Anantapur', lat: 14.6819, lng: 77.6006 },
  { label: 'Kurnool', lat: 15.8281, lng: 78.0373 },
  { label: 'Nandyal', lat: 15.4786, lng: 78.4836 },
  { label: 'Kadapa', lat: 14.4673, lng: 78.8242 },
  { label: 'Tirupati', lat: 13.6288, lng: 79.4192 },
  { label: 'Chittoor', lat: 13.2172, lng: 79.1003 },
  { label: 'Madanapalle', lat: 13.5503, lng: 78.5029 },
  { label: 'Duggirala', lat: 16.3268, lng: 80.6309 },
  { label: 'Chilakaluripet', lat: 16.0892, lng: 80.1672 },
];

const AP_PIN_PREFIXES: Record<string, GeoPoint> = {
  '515': { label: 'Anantapur (PIN 515xxx)', lat: 14.6819, lng: 77.6006 },
  '516': { label: 'Kadapa (PIN 516xxx)', lat: 14.4673, lng: 78.8242 },
  '517': { label: 'Tirupati / Chittoor (PIN 517xxx)', lat: 13.6288, lng: 79.4192 },
  '518': { label: 'Kurnool / Nandyal (PIN 518xxx)', lat: 15.8281, lng: 78.0373 },
  '520': { label: 'Vijayawada / NTR (PIN 520xxx)', lat: 16.5062, lng: 80.648 },
  '521': { label: 'Krishna / Vuyyuru (PIN 521xxx)', lat: 16.3667, lng: 80.85 },
  '522': { label: 'Guntur / Palnadu / Bapatla (PIN 522xxx)', lat: 16.3067, lng: 80.4365 },
  '523': { label: 'Prakasam / Ongole (PIN 523xxx)', lat: 15.5057, lng: 80.0499 },
  '524': { label: 'Nellore (PIN 524xxx)', lat: 14.4426, lng: 79.9865 },
  '530': { label: 'Visakhapatnam (PIN 530xxx)', lat: 17.6868, lng: 83.2185 },
  '531': { label: 'Anakapalli (PIN 531xxx)', lat: 17.6913, lng: 83.0039 },
  '532': { label: 'Srikakulam (PIN 532xxx)', lat: 18.2949, lng: 83.8938 },
  '533': { label: 'Kakinada / East Godavari (PIN 533xxx)', lat: 16.9891, lng: 82.2475 },
  '534': { label: 'Eluru / West Godavari (PIN 534xxx)', lat: 16.7107, lng: 81.0952 },
  '535': { label: 'Vizianagaram (PIN 535xxx)', lat: 18.1067, lng: 83.3956 },
};

export const QUICK_AP_DISTRICTS = [
  'Vijayawada',
  'Guntur',
  'Anakapalli',
  'Ongole',
  'Kakinada',
  'Tirupati',
  'Visakhapatnam',
  'Kurnool',
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function resolveListingCoords(listing: {
  village?: string;
  region?: string;
  district?: string;
}): GeoPoint {
  const haystack = `${listing.village || ''} ${listing.region || ''} ${listing.district || ''}`.toLowerCase();
  const matched = AP_PLACES.find((p) => haystack.includes(p.label.toLowerCase()));
  return matched || AP_PLACES[0];
}

export function resolveManualApLocation(rawInput: string): GeoPoint | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (/^\d{6}$/.test(trimmed)) {
    const prefix = trimmed.slice(0, 3);
    const exact = AP_PIN_PREFIXES[prefix];
    if (exact) return { ...exact, label: `PIN ${trimmed} (${exact.label.split(' (')[0]})` };
    if (/^5[1-3]/.test(trimmed)) {
      return { label: `PIN ${trimmed} (Andhra Pradesh)`, lat: 16.3067, lng: 80.4365 };
    }
    return null;
  }

  const lower = trimmed.toLowerCase();
  const place = AP_PLACES.find(
    (p) => lower.includes(p.label.toLowerCase()) || p.label.toLowerCase().includes(lower)
  );
  return place || null;
}
