import { INITIAL_APP_DATA } from '../data/mockData';
import {
  ActivityLog,
  AppDataState,
  Crop,
  CultivationEvent,
  DiseaseReport,
  HarvestBatch,
  Land,
  LandDocument,
  NegotiationEntry,
  NotificationItem,
  Order,
  OrderStatus,
  ProductListing,
  PurchaseRequest,
  QualityGrade,
  RequestStatus,
  TraceEvent,
  User,
} from '../data/types';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { computeLineTotal, createId, formatINR, getBatchTraceUrl } from '../utils/format';
import type { BatchHandover } from '../utils/hashChain';
import { imageSourceToDataUrl } from '../utils/imageCompress';
import type { DiseasePrediction } from './farmService';
import { handoverService } from './handoverService';

const MEDIA_BUCKET = 'croptrace-media';

interface PublicProfileRow {
  id: string;
  full_name: string;
  role: 'farmer' | 'buyer';
  village: string | null;
  district: string | null;
  state: string | null;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mime: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid base64 data URL.');
  }
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  return { blob: new Blob([bytes], { type: mime }), ext, mime };
}

export async function uploadMediaToStorage(
  userId: string,
  folder: string,
  source: string | File
): Promise<string> {
  if (!isSupabaseConfigured) {
    return typeof source === 'string' ? source : '';
  }

  if (typeof source === 'string') {
    if (!source.startsWith('data:')) {
      return source;
    }
    const { blob, ext, mime } = dataUrlToBlob(source);
    const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, {
      contentType: mime,
      upsert: false,
    });
    if (error) throw new Error(error.message);
    return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  const safeExt = source.name.split('.').pop()?.toLowerCase() || 'bin';
  const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, source, {
    contentType: source.type || 'application/octet-stream',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

async function uploadPhotoList(userId: string, folder: string, photos: string[]): Promise<string[]> {
  return Promise.all(
    photos.map((p) => (p.startsWith('data:') ? uploadMediaToStorage(userId, folder, p) : Promise.resolve(p)))
  );
}

function mapLandRow(row: Record<string, unknown>): Land {
  const photos = Array.isArray(row.photos) ? (row.photos as string[]) : [];
  const documents = Array.isArray(row.documents) ? (row.documents as LandDocument[]) : [];
  return {
    id: String(row.id),
    name: String(row.name || ''),
    surveyNo: String(row.survey_number || ''),
    areaAcres: Number(row.area_acres || 0),
    village: String(row.village || row.location || ''),
    district: String(row.district || ''),
    soilType: String(row.soil_type || ''),
    irrigationType: String(row.irrigation_type || ''),
    photos,
    documents,
    registeredAt: String(row.created_at || new Date().toISOString()).slice(0, 10),
  };
}

function mapCropRow(row: Record<string, unknown>): Crop {
  const records = Array.isArray(row.records) ? (row.records as CultivationEvent[]) : [];
  return {
    id: String(row.id),
    name: String(row.crop_name || ''),
    variety: String(row.variety || ''),
    landId: String(row.land_id || ''),
    sowingDate: String(row.sowing_date || ''),
    expectedHarvestDate: String(row.expected_harvest_date || ''),
    status: (row.status as Crop['status']) || 'Growing',
    areaAcres: Number(row.area_acres || 1),
    records,
  };
}

function mapBatchRow(row: Record<string, unknown>): HarvestBatch {
  const photos = Array.isArray(row.photos) ? (row.photos as string[]) : [];
  const timeline = Array.isArray(row.timeline) ? (row.timeline as TraceEvent[]) : [];
  return {
    id: String(row.batch_id),
    cropId: String(row.crop_id || ''),
    landId: String(row.land_id || ''),
    cropName: String(row.crop_name || ''),
    variety: String(row.variety || ''),
    quantityKg: Number(row.quantity_kg || 0),
    grade: (row.quality_grade as QualityGrade) || 'Grade A',
    harvestDate: String(row.harvest_date || ''),
    sowingDate: String(row.sowing_date || row.harvest_date || ''),
    photos,
    notes: String(row.notes || ''),
    moisturePercent: row.moisture_percent != null ? Number(row.moisture_percent) : undefined,
    timeline,
  };
}

function mapDiseaseRow(row: Record<string, unknown>): DiseaseReport {
  return {
    id: String(row.id),
    cropId: String(row.crop_id || ''),
    landId: String(row.land_id || ''),
    cropName: String(row.crop_name || ''),
    landName: String(row.land_name || ''),
    imageUrl: String(row.image_url || '/images/chilli-leaf.jpg'),
    diseaseName: String(row.disease_name || ''),
    confidence: Number(row.confidence || 0),
    severity: (row.severity as DiseaseReport['severity']) || 'Moderate',
    recommendedAction: String(row.treatment_advice || ''),
    detectedAt: String(row.created_at || new Date().toISOString()).slice(0, 10),
    resolved: Boolean(row.resolved),
  };
}

function mapDbRequestStatus(dbStatus: string): RequestStatus {
  if (dbStatus === 'countered') return 'Countered';
  if (dbStatus === 'accepted' || dbStatus === 'completed') return 'Accepted';
  if (dbStatus === 'rejected') return 'Rejected';
  return 'Pending';
}

function mapOrderRowToRequestAndOrder(
  row: Record<string, unknown>,
  profileMap: Map<string, PublicProfileRow>,
  batchMap: Map<string, HarvestBatch>
): { request: PurchaseRequest; order: Order | null } {
  const batchId = String(row.batch_id || '');
  const batch = batchMap.get(batchId);
  const buyerProfile = profileMap.get(String(row.buyer_id || ''));
  const farmerProfile = profileMap.get(String(row.farmer_id || ''));
  const quantityKg = Number(row.quantity_kg || 0);
  const offeredPrice = Number(row.offered_price || 0);
  const mandiRef = Number(row.mandi_ref_per_kg || 0);
  const buyerName = buyerProfile?.full_name || 'Buyer';
  const buyerLocation =
    String(row.delivery_address || '') ||
    [buyerProfile?.village, buyerProfile?.district].filter(Boolean).join(', ') ||
    'Andhra Pradesh';
  const farmerName = farmerProfile?.full_name || 'Farmer';
  const history = Array.isArray(row.negotiation_history)
    ? (row.negotiation_history as NegotiationEntry[])
    : [];

  const dbStatus = String(row.status || 'pending');
  const request: PurchaseRequest = {
    id: String(row.id),
    listingId: String(row.listing_id || ''),
    batchId,
    cropName: batch?.cropName || 'Produce Lot',
    variety: batch?.variety || '',
    buyerId: String(row.buyer_id || ''),
    buyerName,
    buyerLocation,
    farmerName,
    quantityKg,
    offerPricePerKg: offeredPrice,
    mandiRefPerKg: mandiRef,
    status: mapDbRequestStatus(dbStatus),
    createdAt: String(row.created_at || new Date().toISOString()).slice(0, 10),
    history,
  };

  let order: Order | null = null;
  if (dbStatus === 'accepted' || dbStatus === 'completed') {
    const fulfillment = (row.fulfillment_status as OrderStatus) || (dbStatus === 'completed' ? 'Delivered' : 'Confirmed');
    const latestPaymentEntry = [...history].reverse().find((h) => Boolean(h.paymentStatus));
    order = {
      id: String(row.id),
      requestId: String(row.id),
      batchId,
      cropName: request.cropName,
      variety: request.variety,
      buyerId: request.buyerId,
      buyerName,
      buyerLocation,
      farmerName,
      quantityKg,
      pricePerKg: offeredPrice,
      mandiRefPerKg: mandiRef,
      totalAmount: computeLineTotal(quantityKg, offeredPrice),
      status: fulfillment,
      paymentStatus: latestPaymentEntry?.paymentStatus ?? 'Payment Pending',
      paymentMethod: latestPaymentEntry?.paymentMethod,
      paymentTxnId: latestPaymentEntry?.paymentTxnId,
      paidAt: latestPaymentEntry?.paidAt,
      orderedAt: String(row.created_at || new Date().toISOString()).slice(0, 10),
      updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()).slice(0, 10),
      deliveryAddress: buyerLocation,
    };
  }

  return { request, order };
}

export interface PublicTraceResult {
  batch: HarvestBatch;
  land?: Land;
  farmerName: string;
  farmerVillage: string;
  farmerDistrict: string;
  listingPricePerKg?: number;
  mandiRefPerKg?: number;
  diseaseReports: DiseaseReport[];
}

export interface PickupQueueItem {
  orderId: string;
  batchId: string;
  cropName: string;
  variety: string;
  quantityKg: number;
  pricePerKg: number;
  farmerName: string;
  farmerLocation: string;
  buyerName: string;
  deliveryHub: string;
  status: 'Ready for Pickup' | 'In Transit' | 'Delivered';
  stagesDone: {
    aggregator: boolean;
    transporter: boolean;
    retailer: boolean;
  };
  orderedAt: string;
}

export function buildPickupQueueItems(
  orders: Order[],
  listings: ProductListing[] = INITIAL_APP_DATA.listings,
  lands: Land[] = INITIAL_APP_DATA.lands,
  handovers: BatchHandover[] = []
): PickupQueueItem[] {
  const stagesByBatch = new Map<string, Set<string>>();
  for (const ho of handovers) {
    const key = ho.batch_id.toUpperCase();
    const set = stagesByBatch.get(key) ?? new Set<string>();
    set.add(ho.stage);
    stagesByBatch.set(key, set);
  }

  return orders.map((order) => {
    const batchKey = order.batchId.toUpperCase();
    const stages = stagesByBatch.get(batchKey) ?? new Set<string>();
    const stagesDone = {
      aggregator: stages.has('aggregator'),
      transporter: stages.has('transporter'),
      retailer: stages.has('retailer'),
    };
    let status: PickupQueueItem['status'] = 'Ready for Pickup';
    if (order.status === 'Delivered') {
      status = 'Delivered';
    } else if (order.status === 'In Transit' || stagesDone.transporter) {
      status = 'In Transit';
    }

    const listingMatch = listings.find((l) => l.batchId.toUpperCase() === batchKey);
    const defaultLoc = listingMatch
      ? `${listingMatch.village}, ${listingMatch.district}`
      : lands[0]
        ? `${lands[0].village}, ${lands[0].district}`
        : 'Anakapalli, Andhra Pradesh';

    return {
      orderId: order.id,
      batchId: order.batchId,
      cropName: order.cropName,
      variety: order.variety,
      quantityKg: order.quantityKg,
      pricePerKg: order.pricePerKg,
      farmerName: order.farmerName,
      farmerLocation: defaultLoc,
      buyerName: order.buyerName,
      deliveryHub: order.deliveryAddress || order.buyerLocation,
      status,
      stagesDone,
      orderedAt: order.orderedAt,
    };
  });
}

export const supabaseDataService = {
  async loadWorkspace(user: User): Promise<AppDataState> {
    const isFarmer = user.role === 'farmer';
    const isTransporter = user.role === 'transporter';

    const [
      landsRes,
      cropsRes,
      batchesRes,
      listingsRes,
      ordersRes,
      diseasesRes,
      profilesRes,
    ] = await Promise.all([
      isFarmer
        ? supabase.from('lands').select('*').eq('farmer_id', user.id).order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as Record<string, unknown>[], error: null }),
      isFarmer
        ? supabase.from('crops').select('*').eq('farmer_id', user.id).order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as Record<string, unknown>[], error: null }),
      isFarmer
        ? supabase.from('harvest_batches').select('*').eq('farmer_id', user.id).order('created_at', { ascending: false })
        : supabase.from('harvest_batches').select('*').order('created_at', { ascending: false }).limit(50),
      isFarmer
        ? supabase.from('marketplace_listings').select('*').eq('farmer_id', user.id).order('created_at', { ascending: false })
        : supabase.from('marketplace_listings').select('*').eq('status', 'active').order('created_at', { ascending: false }),
      isFarmer
        ? supabase.from('orders').select('*').eq('farmer_id', user.id).order('created_at', { ascending: false })
        : isTransporter
          ? supabase
              .from('orders')
              .select('*')
              .in('status', ['accepted', 'confirmed', 'paid', 'packed', 'completed'])
              .order('created_at', { ascending: false })
          : supabase.from('orders').select('*').eq('buyer_id', user.id).order('created_at', { ascending: false }),
      isFarmer
        ? supabase.from('disease_reports').select('*').eq('farmer_id', user.id).order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as Record<string, unknown>[], error: null }),
      supabase.from('public_profiles').select('id, full_name, role, village, district, state'),
    ]);

    const firstError =
      landsRes.error ||
      cropsRes.error ||
      batchesRes.error ||
      listingsRes.error ||
      (isTransporter ? null : ordersRes.error) ||
      diseasesRes.error;
    if (firstError) {
      throw new Error(firstError.message);
    }

    const profileMap = new Map<string, PublicProfileRow>();
    for (const p of (profilesRes.data || []) as PublicProfileRow[]) {
      profileMap.set(p.id, p);
    }

    const lands = ((landsRes.data || []) as Record<string, unknown>[]).map(mapLandRow);
    const crops = ((cropsRes.data || []) as Record<string, unknown>[]).map(mapCropRow);
    const batches = ((batchesRes.data || []) as Record<string, unknown>[]).map(mapBatchRow);
    const batchMap = new Map(batches.map((b) => [b.id, b]));
    const diseaseReports = ((diseasesRes.data || []) as Record<string, unknown>[]).map(mapDiseaseRow);

    const listings: ProductListing[] = ((listingsRes.data || []) as Record<string, unknown>[]).map((row) => {
      const batch = batchMap.get(String(row.batch_id));
      const farmer = profileMap.get(String(row.farmer_id));
      const district = farmer?.district || user.district || 'Guntur District, Andhra Pradesh';
      return {
        id: String(row.id),
        batchId: String(row.batch_id),
        cropName: batch?.cropName || 'Produce Lot',
        variety: batch?.variety || '',
        farmerId: String(row.farmer_id),
        farmerName: farmer?.full_name || user.name,
        village: farmer?.village || user.businessOrVillage || 'Anakapalli',
        district: district.replace(', Andhra Pradesh', ''),
        region: district.replace(' District, Andhra Pradesh', '').replace(' District', ''),
        grade: batch?.grade || 'Grade A',
        availableKg: Number(row.available_kg || 0),
        pricePerKg: Number(row.price_per_kg || 0),
        mandiRefPerKg: Number(row.mandi_ref_per_kg || 0),
        status: String(row.status) === 'active' ? 'Active' : 'Paused',
        imageUrl: String(row.image_url || batch?.photos[0] || ''),
        updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()).slice(0, 10),
      };
    });

    const requests: PurchaseRequest[] = [];
    const orders: Order[] = [];
    for (const row of (ordersRes.data || []) as Record<string, unknown>[]) {
      const mapped = mapOrderRowToRequestAndOrder(row, profileMap, batchMap);
      requests.push(mapped.request);
      if (mapped.order) orders.push(mapped.order);
    }
    if (isTransporter && orders.length === 0) {
      orders.push(...INITIAL_APP_DATA.orders);
    }

    const activities: ActivityLog[] = [
      ...batches.slice(0, 3).map((b) => ({
        id: `ACT-B-${b.id}`,
        title: `Harvest batch ${b.id} logged`,
        subtitle: `${b.quantityKg} kg ${b.grade} ${b.cropName}`,
        timestamp: b.harvestDate,
        category: 'harvest' as const,
      })),
      ...requests.slice(0, 3).map((r) => ({
        id: `ACT-R-${r.id}`,
        title: `${r.status} offer from ${r.buyerName}`,
        subtitle: `${r.cropName} • ${r.quantityKg} kg × ₹${r.offerPricePerKg}/kg`,
        timestamp: r.createdAt,
        category: 'procurement' as const,
      })),
    ];

    const isBuyer = user.role === 'buyer';
    const isAdmin = user.role === 'admin';
    const notifications: NotificationItem[] = [];

    if (isFarmer) {
      notifications.push(
        ...requests
          .filter((r) => r.status === 'Pending' || r.status === 'Countered')
          .map((r) => ({
            id: `NTF-REQ-${r.id}`,
            title: `Purchase Request (${r.batchId})`,
            description: `${r.buyerName} — ${r.quantityKg} kg ${r.cropName} @ ₹${r.offerPricePerKg}/kg.`,
            timestamp: r.createdAt,
            read: false,
            type: 'procurement' as const,
            targetRole: 'farmer' as const,
            link: '/farmer/procurement',
          })),
        ...diseaseReports
          .filter((d) => !d.resolved && d.severity !== 'Healthy')
          .map((d) => ({
            id: `NTF-DR-${d.id}`,
            title: `${d.diseaseName} Detected`,
            description: `${d.cropName} (${d.confidence}% confidence)`,
            timestamp: d.detectedAt,
            read: false,
            type: 'disease' as const,
            targetRole: 'farmer' as const,
            link: '/farmer/disease-detect#history',
          }))
      );
    } else if (isBuyer) {
      notifications.push(
        ...requests
          .filter((r) => r.status === 'Countered')
          .map((r) => ({
            id: `NTF-REQ-${r.id}`,
            title: `Counter-Offer Received (${r.batchId})`,
            description: `${r.buyerName} — ${r.farmerName} countered @ ₹${r.offerPricePerKg}/kg.`,
            timestamp: r.createdAt,
            read: false,
            type: 'procurement' as const,
            targetRole: 'buyer' as const,
            link: '/buyer/requests',
          })),
        ...orders
          .filter((o) => (o.paymentStatus ?? 'Payment Pending') === 'Payment Pending')
          .map((o) => ({
            id: `NTF-PAY-${o.id}`,
            title: `Order Confirmed — Payment Reminder`,
            description: `${o.buyerName} — ${o.cropName} (${formatINR(o.totalAmount)}) ready in Orders & Billing.`,
            timestamp: o.orderedAt,
            read: false,
            type: 'order' as const,
            targetRole: 'buyer' as const,
            link: '/buyer/orders',
          }))
      );
    } else if (isTransporter) {
      notifications.push(
        ...orders
          .filter((o) => o.status === 'Confirmed' || o.status === 'Packed')
          .map((o) => ({
            id: `NTF-TR-${o.id}`,
            title: `Pickup Ready: Batch ${o.batchId}`,
            description: `${o.quantityKg} kg ${o.cropName} from ${o.farmerName} → ${o.buyerName}.`,
            timestamp: o.orderedAt,
            read: false,
            type: 'order' as const,
            targetRole: 'transporter' as const,
            link: '/transporter/pickups',
          }))
      );
    } else if (isAdmin) {
      notifications.push({
        id: 'NTF-ADM-INTEGRITY',
        title: 'Integrity Audit Available',
        description: 'Review SHA-256 batch hash chains and audit logs.',
        timestamp: 'Today',
        read: false,
        type: 'audit' as const,
        targetRole: 'admin' as const,
        link: '/admin/integrity',
      });
    }

    return {
      farmerProfile: user,
      lands,
      crops,
      diseaseReports,
      batches,
      listings,
      requests,
      orders,
      notifications,
      activities,
    };
  },

  async createLand(
    userId: string,
    input: Omit<Land, 'id' | 'registeredAt'>,
    documentUrl = ''
  ): Promise<Land> {
    const photos = await uploadPhotoList(userId, 'lands', input.photos);
    const { data, error } = await supabase
      .from('lands')
      .insert({
        farmer_id: userId,
        name: input.name,
        survey_number: input.surveyNo,
        area_acres: input.areaAcres,
        location: `${input.village}, ${input.district}`,
        village: input.village,
        district: input.district,
        soil_type: input.soilType,
        irrigation_type: input.irrigationType,
        document_url: documentUrl,
        photos,
        documents: input.documents,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to register land plot.');
    return mapLandRow(data as Record<string, unknown>);
  },

  async updateLand(userId: string, landId: string, patch: Partial<Land>): Promise<Land> {
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.surveyNo !== undefined) dbPatch.survey_number = patch.surveyNo;
    if (patch.areaAcres !== undefined) dbPatch.area_acres = patch.areaAcres;
    if (patch.village !== undefined) dbPatch.village = patch.village;
    if (patch.district !== undefined) dbPatch.district = patch.district;
    if (patch.village !== undefined || patch.district !== undefined) {
      dbPatch.location = [patch.village, patch.district].filter(Boolean).join(', ');
    }
    if (patch.soilType !== undefined) dbPatch.soil_type = patch.soilType;
    if (patch.irrigationType !== undefined) dbPatch.irrigation_type = patch.irrigationType;
    if (patch.photos !== undefined) dbPatch.photos = await uploadPhotoList(userId, 'lands', patch.photos);
    if (patch.documents !== undefined) dbPatch.documents = patch.documents;

    const { data, error } = await supabase
      .from('lands')
      .update(dbPatch)
      .eq('id', landId)
      .eq('farmer_id', userId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to update land plot.');
    return mapLandRow(data as Record<string, unknown>);
  },

  async createCrop(userId: string, input: Omit<Crop, 'id' | 'records'>): Promise<Crop> {
    const initialRecords: CultivationEvent[] = [
      {
        id: createId('CEV'),
        date: input.sowingDate,
        activity: 'Sowing & Crop Registration',
        notes: `${input.variety} registered on ${input.areaAcres} Acres.`,
      },
    ];
    const { data, error } = await supabase
      .from('crops')
      .insert({
        farmer_id: userId,
        land_id: input.landId,
        crop_name: input.name,
        variety: input.variety,
        sowing_date: input.sowingDate,
        expected_harvest_date: input.expectedHarvestDate,
        status: input.status,
        area_acres: input.areaAcres,
        records: initialRecords,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to register crop.');
    return mapCropRow(data as Record<string, unknown>);
  },

  async addCultivationRecord(
    userId: string,
    cropId: string,
    nextRecords: CultivationEvent[]
  ): Promise<void> {
    const { error } = await supabase
      .from('crops')
      .update({ records: nextRecords })
      .eq('id', cropId)
      .eq('farmer_id', userId);
    if (error) throw new Error(error.message);
  },

  async deleteCrop(userId: string, cropId: string): Promise<void> {
    const { error } = await supabase
      .from('crops')
      .delete()
      .eq('id', cropId)
      .eq('farmer_id', userId);
    if (error) throw new Error(error.message);
  },

  async deleteHarvestBatch(userId: string, batchId: string): Promise<void> {
    const { error } = await supabase
      .from('harvest_batches')
      .delete()
      .eq('batch_id', batchId)
      .eq('farmer_id', userId);
    if (error) throw new Error(error.message);
  },

  async deleteListing(userId: string, listingId: string): Promise<void> {
    const { error } = await supabase
      .from('marketplace_listings')
      .delete()
      .eq('id', listingId)
      .eq('farmer_id', userId);
    if (error) throw new Error(error.message);
  },

  async analyzeDiseaseEdge(params: {
    userId?: string;
    cropId?: string;
    landId?: string;
    cropName?: string;
    landName?: string;
    imageSource: string;
    saveReport?: boolean;
  }): Promise<{ prediction: DiseasePrediction; savedReport?: DiseaseReport }> {
    const dataUrl = await imageSourceToDataUrl(params.imageSource, 280);
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new Error('Could not encode leaf image as base64.');
    }
    const mimeType = match[1];
    const imageBase64 = match[2];

    const shouldSave = Boolean(params.saveReport && params.userId);
    let imageUrl = params.imageSource;
    if (shouldSave && params.userId && dataUrl.startsWith('data:')) {
      imageUrl = await uploadMediaToStorage(params.userId, 'disease', dataUrl);
    } else if (imageUrl.startsWith('/')) {
      imageUrl = `${window.location.origin}${imageUrl}`;
    }

    const { data, error } = await supabase.functions.invoke('analyze-disease', {
      body: {
        crop_id: params.cropId || null,
        land_id: params.landId || null,
        crop_name: params.cropName,
        land_name: params.landName || '',
        image_url: shouldSave ? imageUrl : undefined,
        image_base64: imageBase64,
        mime_type: mimeType,
        save_report: shouldSave,
      },
    });

    if (error) {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        const errBody = await ctx.json().catch(() => null);
        if (errBody?.error) throw new Error(String(errBody.error));
      }
      throw new Error(error.message || 'Disease analysis failed.');
    }
    if (data?.error) throw new Error(String(data.error));
    if (!data?.disease_name) {
      throw new Error('Disease analysis did not return a valid diagnosis.');
    }

    const preventionSteps = Array.isArray(data.prevention_steps)
      ? (data.prevention_steps as unknown[]).map((s) => String(s).trim()).filter(Boolean)
      : String(data.treatment_advice || '')
          .split(/(?<=\.)\s+/)
          .map((s) => s.trim())
          .filter(Boolean);

    const prediction: DiseasePrediction = {
      detectedCrop: String(data.detected_crop || params.cropName || 'Detected Crop').trim(),
      diseaseName: String(data.disease_name),
      confidence: Number(data.confidence ?? 85),
      severity: (data.severity as DiseasePrediction['severity']) || 'Moderate',
      recommendedAction: String(data.treatment_advice || preventionSteps.join(' ')),
      preventionSteps,
    };
    const savedReport = data.report ? mapDiseaseRow(data.report as Record<string, unknown>) : undefined;
    return { prediction, savedReport };
  },

  async createDiseaseReport(
    userId: string,
    input: Omit<DiseaseReport, 'id' | 'detectedAt'>
  ): Promise<DiseaseReport> {
    const imageUrl = input.imageUrl.startsWith('data:')
      ? await uploadMediaToStorage(userId, 'disease', input.imageUrl)
      : input.imageUrl;

    const { data, error } = await supabase
      .from('disease_reports')
      .insert({
        farmer_id: userId,
        crop_id: input.cropId || null,
        land_id: input.landId || null,
        crop_name: input.cropName,
        land_name: input.landName,
        image_url: imageUrl,
        disease_name: input.diseaseName,
        confidence: input.confidence,
        severity: input.severity,
        treatment_advice: input.recommendedAction,
        resolved: input.resolved,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to save disease report.');
    return mapDiseaseRow(data as Record<string, unknown>);
  },

  async toggleDiseaseResolved(userId: string, reportId: string, nextResolved: boolean): Promise<void> {
    const { error } = await supabase
      .from('disease_reports')
      .update({ resolved: nextResolved })
      .eq('id', reportId)
      .eq('farmer_id', userId);
    if (error) throw new Error(error.message);
  },

  async createHarvestBatch(
    userId: string,
    farmerName: string,
    crop: Crop | undefined,
    land: Land | undefined,
    input: {
      cropId: string;
      customCropName?: string;
      customVariety?: string;
      quantityKg: number;
      grade: QualityGrade;
      harvestDate: string;
      photos: string[];
      notes: string;
      moisturePercent?: number;
    }
  ): Promise<HarvestBatch> {
    const cropName = input.customCropName?.trim() || crop?.name || 'Harvest Lot';
    const variety = input.customVariety?.trim() || crop?.variety || 'Standard';
    const sowingDate = crop?.sowingDate || input.harvestDate;
    const batchId = `CT-${Math.floor(1000 + Math.random() * 9000)}`;
    const photos = await uploadPhotoList(
      userId,
      'harvests',
      input.photos.filter(Boolean)
    );
    const location = land ? `${land.name} (${land.surveyNo}), ${land.village}` : 'Farm Gate';
    const timeline: TraceEvent[] = [
      {
        id: createId('TE'),
        stage: 'Land & Seed Verified',
        date: sowingDate,
        location,
        actor: farmerName,
        notes: crop
          ? `${variety} sown on ${crop.areaAcres} Acres.`
          : `${cropName} (${variety}) origin logged at farm gate.`,
        verified: true,
      },
      {
        id: createId('TE'),
        stage: 'Harvest Completed & Graded',
        date: input.harvestDate,
        location,
        actor: farmerName,
        notes: `${input.quantityKg} kg ${input.grade} lot logged. ${input.notes}`.trim(),
        verified: true,
      },
      {
        id: createId('TE'),
        stage: 'Origin QR Generated',
        date: new Date().toISOString().slice(0, 10),
        location: 'CropTrace Lot Registry',
        actor: 'CropTrace System',
        notes: `Public traceability code ${batchId} ready for scan.`,
        verified: true,
      },
    ];

    const { data, error } = await supabase
      .from('harvest_batches')
      .insert({
        batch_id: batchId,
        farmer_id: userId,
        crop_id: crop?.id || null,
        land_id: crop?.landId || land?.id || null,
        crop_name: cropName,
        variety,
        quantity_kg: Math.max(1, Math.round(input.quantityKg)),
        sowing_date: sowingDate,
        harvest_date: input.harvestDate,
        quality_grade: input.grade,
        moisture_percent: input.moisturePercent ?? null,
        organic_certified: false,
        photos,
        notes: input.notes || 'Cleanly harvested and quality graded at farm gate.',
        timeline,
        qr_payload: getBatchTraceUrl(batchId),
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Failed to create harvest batch.');

    if (crop) {
      await supabase
        .from('crops')
        .update({ status: 'Harvested' })
        .eq('id', crop.id)
        .eq('farmer_id', userId);
    }

    return mapBatchRow(data as Record<string, unknown>);
  },

  async createListing(
    userId: string,
    farmer: User,
    batch: HarvestBatch,
    input: { batchId: string; availableKg: number; pricePerKg: number; mandiRefPerKg: number }
  ): Promise<ProductListing> {
    const { data, error } = await supabase
      .from('marketplace_listings')
      .insert({
        batch_id: batch.id,
        farmer_id: userId,
        price_per_kg: Math.max(1, Math.round(input.pricePerKg)),
        mandi_ref_per_kg: Math.max(1, Math.round(input.mandiRefPerKg)),
        available_kg: Math.max(1, Math.round(input.availableKg)),
        status: 'active',
        image_url: batch.photos[0] || '',
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to publish listing.');

    const district = farmer.district || 'Guntur District, Andhra Pradesh';
    return {
      id: String(data.id),
      batchId: batch.id,
      cropName: batch.cropName,
      variety: batch.variety,
      farmerId: userId,
      farmerName: farmer.name,
      village: farmer.businessOrVillage.replace(' Village', ''),
      district: district.replace(', Andhra Pradesh', ''),
      region: district.replace(' District, Andhra Pradesh', '').replace(' District', ''),
      grade: batch.grade,
      availableKg: Number(data.available_kg),
      pricePerKg: Number(data.price_per_kg),
      mandiRefPerKg: Number(data.mandi_ref_per_kg),
      status: 'Active',
      imageUrl: String(data.image_url || ''),
      updatedAt: String(data.updated_at || new Date().toISOString()).slice(0, 10),
    };
  },

  async updateListing(
    userId: string,
    listingId: string,
    patch: Partial<Pick<ProductListing, 'availableKg' | 'pricePerKg' | 'mandiRefPerKg' | 'status'>>
  ): Promise<void> {
    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.availableKg !== undefined) dbPatch.available_kg = patch.availableKg;
    if (patch.pricePerKg !== undefined) dbPatch.price_per_kg = patch.pricePerKg;
    if (patch.mandiRefPerKg !== undefined) dbPatch.mandi_ref_per_kg = patch.mandiRefPerKg;
    if (patch.status !== undefined) dbPatch.status = patch.status === 'Active' ? 'active' : 'paused';

    const { error } = await supabase
      .from('marketplace_listings')
      .update(dbPatch)
      .eq('id', listingId)
      .eq('farmer_id', userId);
    if (error) throw new Error(error.message);
  },

  async sendPurchaseRequest(
    listing: ProductListing,
    input: {
      buyerId: string;
      buyerName: string;
      buyerLocation: string;
      quantityKg: number;
      offerPricePerKg: number;
      note: string;
    }
  ): Promise<PurchaseRequest> {
    const safeQty = Math.min(listing.availableKg, Math.max(1, Math.round(input.quantityKg)));
    const safePrice = Math.max(1, Math.round(input.offerPricePerKg));
    const history: NegotiationEntry[] = [
      {
        id: createId('NEG'),
        actor: 'Buyer',
        actorName: input.buyerName,
        pricePerKg: safePrice,
        quantityKg: safeQty,
        note: input.note.trim() || `Direct purchase bid for ${safeQty} kg at ₹${safePrice}/kg.`,
        timestamp: 'Just now',
      },
    ];

    const { data, error } = await supabase
      .from('orders')
      .insert({
        listing_id: listing.id,
        batch_id: listing.batchId,
        buyer_id: input.buyerId,
        farmer_id: listing.farmerId,
        quantity_kg: safeQty,
        offered_price: safePrice,
        mandi_ref_per_kg: listing.mandiRefPerKg,
        status: 'pending',
        delivery_address: input.buyerLocation,
        negotiation_history: history,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Failed to send purchase request.');
    return {
      id: String(data.id),
      listingId: listing.id,
      batchId: listing.batchId,
      cropName: listing.cropName,
      variety: listing.variety,
      buyerId: input.buyerId,
      buyerName: input.buyerName,
      buyerLocation: input.buyerLocation,
      farmerName: listing.farmerName,
      quantityKg: safeQty,
      offerPricePerKg: safePrice,
      mandiRefPerKg: listing.mandiRefPerKg,
      status: 'Pending',
      createdAt: String(data.created_at || new Date().toISOString()).slice(0, 10),
      history,
    };
  },

  async updateOrderRecord(
    orderId: string,
    patch: {
      status?: 'pending' | 'countered' | 'accepted' | 'rejected' | 'completed';
      fulfillment_status?: OrderStatus;
      offered_price?: number;
      quantity_kg?: number;
      negotiation_history?: NegotiationEntry[];
    }
  ): Promise<void> {
    const { error } = await supabase.from('orders').update(patch).eq('id', orderId);
    if (error) throw new Error(error.message);
  },

  async fetchPublicTrace(code: string): Promise<PublicTraceResult | null> {
    if (!isSupabaseConfigured || !code.trim()) return null;
    const { data, error } = await supabase.rpc('get_public_trace', { p_code: code.trim() });
    if (error || !data || !data.batch) return null;

    const batch = mapBatchRow(data.batch as Record<string, unknown>);
    const land = data.land ? mapLandRow(data.land as Record<string, unknown>) : undefined;
    const farmer = (data.farmer || {}) as Record<string, unknown>;
    const listing = (data.listing || {}) as Record<string, unknown>;
    const diseaseReports = Array.isArray(data.diseaseReports)
      ? (data.diseaseReports as DiseaseReport[])
      : [];

    return {
      batch,
      land,
      farmerName: String(farmer.full_name || 'Verified Farmer'),
      farmerVillage: String(farmer.village || land?.village || 'Andhra Pradesh'),
      farmerDistrict: String(farmer.district || land?.district || ''),
      listingPricePerKg: listing.price_per_kg != null ? Number(listing.price_per_kg) : undefined,
      mandiRefPerKg: listing.mandi_ref_per_kg != null ? Number(listing.mandi_ref_per_kg) : undefined,
      diseaseReports,
    };
  },

  async fetchPickupQueueOrders(
    fallbackOrders: Order[] = INITIAL_APP_DATA.orders,
    fallbackListings: ProductListing[] = INITIAL_APP_DATA.listings,
    fallbackLands: Land[] = INITIAL_APP_DATA.lands
  ): Promise<PickupQueueItem[]> {
    const handovers = await handoverService.fetchAllHandovers();
    const stagesByBatch = new Map<string, Set<string>>();
    for (const ho of handovers) {
      const key = ho.batch_id.toUpperCase();
      const set = stagesByBatch.get(key) ?? new Set<string>();
      set.add(ho.stage);
      stagesByBatch.set(key, set);
    }

    const toPickupItem = (
      order: Order,
      farmerLoc?: string
    ): PickupQueueItem => {
      const batchKey = order.batchId.toUpperCase();
      const stages = stagesByBatch.get(batchKey) ?? new Set<string>();
      const stagesDone = {
        aggregator: stages.has('aggregator'),
        transporter: stages.has('transporter'),
        retailer: stages.has('retailer'),
      };
      let status: PickupQueueItem['status'] = 'Ready for Pickup';
      if (order.status === 'Delivered') {
        status = 'Delivered';
      } else if (order.status === 'In Transit' || stagesDone.transporter) {
        status = 'In Transit';
      }

      const listingMatch = fallbackListings.find((l) => l.batchId.toUpperCase() === batchKey);
      const defaultLoc = listingMatch
        ? `${listingMatch.village}, ${listingMatch.district}`
        : fallbackLands[0]
          ? `${fallbackLands[0].village}, ${fallbackLands[0].district}`
          : 'Anakapalli, Andhra Pradesh';

      return {
        orderId: order.id,
        batchId: order.batchId,
        cropName: order.cropName,
        variety: order.variety,
        quantityKg: order.quantityKg,
        pricePerKg: order.pricePerKg,
        farmerName: order.farmerName,
        farmerLocation: farmerLoc || defaultLoc,
        buyerName: order.buyerName,
        deliveryHub: order.deliveryAddress || order.buyerLocation,
        status,
        stagesDone,
        orderedAt: order.orderedAt,
      };
    };

    if (isSupabaseConfigured) {
      try {
        const [ordersRes, batchesRes, profilesRes] = await Promise.all([
          supabase
            .from('orders')
            .select('*')
            .in('status', ['accepted', 'confirmed', 'paid', 'packed', 'completed'])
            .order('created_at', { ascending: false }),
          supabase.from('harvest_batches').select('*').order('created_at', { ascending: false }).limit(50),
          supabase.from('public_profiles').select('id, full_name, role, village, district, state'),
        ]);

        if (!ordersRes.error && Array.isArray(ordersRes.data) && ordersRes.data.length > 0) {
          const profileMap = new Map<string, PublicProfileRow>();
          for (const p of (profilesRes.data || []) as PublicProfileRow[]) {
            profileMap.set(p.id, p);
          }
          const batchMap = new Map(
            ((batchesRes.data || []) as Record<string, unknown>[]).map(mapBatchRow).map((b) => [b.id, b])
          );

          const items: PickupQueueItem[] = [];
          for (const row of ordersRes.data as Record<string, unknown>[]) {
            const { order } = mapOrderRowToRequestAndOrder(row, profileMap, batchMap);
            if (!order) continue;
            const fp = profileMap.get(String(row.farmer_id || ''));
            const farmerLoc = [fp?.village, fp?.district].filter(Boolean).join(', ');
            items.push(toPickupItem(order, farmerLoc || undefined));
          }
          if (items.length > 0) return items;
        }
      } catch {
        // Fallback to local/demo orders when offline or RLS-restricted
      }
    }

    const source = fallbackOrders.length > 0 ? fallbackOrders : INITIAL_APP_DATA.orders;
    return source.map((o) => toPickupItem(o));
  },
};

export function buildAcceptOrderNote(pricePerKg: number, quantityKg: number): string {
  const total = computeLineTotal(quantityKg, pricePerKg);
  return `Order confirmed at ₹${pricePerKg}/kg (${formatINR(total)}).`;
}
