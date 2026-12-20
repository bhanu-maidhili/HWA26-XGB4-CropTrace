export type UserRole = 'farmer' | 'buyer' | 'transporter' | 'admin';

export function getRoleDashboardPath(role: UserRole): string {
  switch (role) {
    case 'buyer':
      return '/buyer/dashboard';
    case 'transporter':
      return '/transporter/dashboard';
    case 'admin':
      return '/admin/dashboard';
    default:
      return '/farmer/dashboard';
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'buyer':
      return 'Buyer';
    case 'transporter':
      return 'Aggregator / Transporter';
    case 'admin':
      return 'Admin';
    default:
      return 'Farmer';
  }
}

export type LanguagePreference = 'en' | 'te' | 'hi';

export interface User {
  id: string;
  role: UserRole;
  name: string;
  businessOrVillage: string;
  district: string;
  phone: string;
  email: string;
  avatarUrl?: string;
  language: LanguagePreference;
}

export interface LandDocument {
  id: string;
  name: string;
  type: string;
  uploadedAt: string;
  url?: string;
}

export interface Land {
  id: string;
  name: string;
  surveyNo: string;
  areaAcres: number;
  village: string;
  district: string;
  soilType: string;
  irrigationType: string;
  photos: string[];
  documents: LandDocument[];
  registeredAt: string;
}

export interface CultivationEvent {
  id: string;
  date: string;
  activity: string;
  notes: string;
}

export interface Crop {
  id: string;
  name: string;
  variety: string;
  landId: string;
  sowingDate: string;
  expectedHarvestDate: string;
  status: 'Growing' | 'Flowering' | 'Ready to Harvest' | 'Harvested';
  areaAcres: number;
  records: CultivationEvent[];
}

export interface DiseaseReport {
  id: string;
  cropId: string;
  landId: string;
  cropName: string;
  landName: string;
  imageUrl: string;
  diseaseName: string;
  confidence: number;
  severity: 'Healthy' | 'Moderate' | 'Alert';
  recommendedAction: string;
  preventionSteps?: string[];
  detectedAt: string;
  resolved: boolean;
}

export type QualityGrade = 'Grade A' | 'Grade B' | 'Grade C';

export interface TraceEvent {
  id: string;
  stage: string;
  date: string;
  location: string;
  actor: string;
  notes: string;
  verified: boolean;
}

export interface HarvestBatch {
  id: string;
  cropId: string;
  landId: string;
  cropName: string;
  variety: string;
  quantityKg: number;
  grade: QualityGrade;
  harvestDate: string;
  sowingDate: string;
  photos: string[];
  notes: string;
  moisturePercent?: number;
  timeline: TraceEvent[];
}

export interface MarketReferencePrice {
  id: string;
  cropName: string;
  variety: string;
  mandiName: string;
  pricePerKg: number;
  pricePerQuintal: number;
  weeklyDeltaPerKg: number;
}

export interface ProductListing {
  id: string;
  batchId: string;
  cropName: string;
  variety: string;
  farmerId: string;
  farmerName: string;
  village: string;
  district: string;
  region?: string;
  grade: QualityGrade;
  availableKg: number;
  pricePerKg: number;
  mandiRefPerKg: number;
  status: 'Active' | 'Paused';
  imageUrl: string;
  updatedAt: string;
}

export type RequestStatus = 'Pending' | 'Countered' | 'Accepted' | 'Rejected';

export type PaymentStatus = 'Payment Pending' | 'Paid' | 'Pay on Delivery Scheduled';

export type PaymentMethod = 'Online UPI / NetBanking' | 'Pay on Delivery';

export interface NegotiationEntry {
  id: string;
  actor: 'Buyer' | 'Farmer';
  actorName: string;
  pricePerKg: number;
  quantityKg: number;
  note: string;
  timestamp: string;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentTxnId?: string;
  paidAt?: string;
}

export interface PurchaseRequest {
  id: string;
  listingId: string;
  batchId: string;
  cropName: string;
  variety: string;
  buyerId: string;
  buyerName: string;
  buyerLocation: string;
  farmerName: string;
  quantityKg: number;
  offerPricePerKg: number;
  mandiRefPerKg: number;
  status: RequestStatus;
  createdAt: string;
  history: NegotiationEntry[];
}

export type OrderStatus = 'Confirmed' | 'Packed' | 'In Transit' | 'Delivered';

export interface Order {
  id: string;
  requestId: string;
  batchId: string;
  cropName: string;
  variety: string;
  buyerId: string;
  buyerName: string;
  buyerLocation: string;
  farmerName: string;
  quantityKg: number;
  pricePerKg: number;
  mandiRefPerKg: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentTxnId?: string;
  paidAt?: string;
  orderedAt: string;
  updatedAt: string;
  deliveryAddress: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  type: 'procurement' | 'disease' | 'qr' | 'order' | 'audit';
  targetRole: UserRole;
  link?: string;
}

export interface ActivityLog {
  id: string;
  title: string;
  subtitle: string;
  timestamp: string;
  category: 'qr' | 'procurement' | 'harvest' | 'disease' | 'land';
}

export interface AppDataState {
  farmerProfile: User;
  lands: Land[];
  crops: Crop[];
  diseaseReports: DiseaseReport[];
  batches: HarvestBatch[];
  listings: ProductListing[];
  requests: PurchaseRequest[];
  orders: Order[];
  notifications: NotificationItem[];
  activities: ActivityLog[];
}
