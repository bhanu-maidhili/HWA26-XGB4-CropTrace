import { INITIAL_APP_DATA } from '../data/mockData';
import {
  AppDataState,
  Crop,
  CultivationEvent,
  DiseaseReport,
  HarvestBatch,
  Land,
  QualityGrade,
} from '../data/types';
import { createId } from '../utils/format';
import { normalizeFarmerDistrict } from '../utils/translateData';

export const DATA_STORAGE_KEY = 'croptrace_app_data_v1';

export interface DiseasePrediction {
  detectedCrop: string;
  diseaseName: string;
  confidence: number;
  severity: 'Healthy' | 'Moderate' | 'Alert';
  recommendedAction: string;
  preventionSteps: string[];
}

export interface FarmService {
  loadState(): AppDataState;
  saveState(state: AppDataState): void;
  resetState(): AppDataState;
  addLand(state: AppDataState, input: Omit<Land, 'id' | 'registeredAt'>): AppDataState;
  updateLand(state: AppDataState, landId: string, patch: Partial<Land>): AppDataState;
  addCrop(
    state: AppDataState,
    input: Omit<Crop, 'id' | 'records'>
  ): AppDataState;
  deleteCrop(state: AppDataState, cropId: string): AppDataState;
  deleteHarvestBatch(state: AppDataState, batchId: string): AppDataState;
  addCultivationRecord(
    state: AppDataState,
    cropId: string,
    record: Omit<CultivationEvent, 'id'>
  ): AppDataState;
  analyzePlantImage(cropName: string, fileName?: string): Promise<DiseasePrediction>;
  saveDiseaseReport(
    state: AppDataState,
    input: Omit<DiseaseReport, 'id' | 'detectedAt'>
  ): AppDataState;
  toggleDiseaseResolved(state: AppDataState, reportId: string): AppDataState;
  createHarvestBatch(
    state: AppDataState,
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
  ): AppDataState;
}

const DIAGNOSTIC_PRESETS: Record<string, DiseasePrediction> = {
  chilli: {
    detectedCrop: 'Guntur Sannam Chilli',
    diseaseName: 'Cercospora Leaf Spot',
    confidence: 94,
    severity: 'Alert',
    recommendedAction:
      'Remove infected lower leaves and apply Copper Oxychloride (2.5 g/L) foliar spray during late afternoon.',
    preventionSteps: [
      '1. Pluck and destroy severely spotted lower leaves away from the field.',
      '2. Spray Copper Oxychloride (2.5 g/L) evenly on both sides of leaves in late afternoon.',
      '3. Avoid overhead irrigation late in the evening so foliage dries before nightfall.',
      '4. Maintain 45 cm row spacing for airflow and repeat spray after 10 days if dew persists.',
    ],
  },
  paddy: {
    detectedCrop: 'Sona Masoori Paddy',
    diseaseName: 'Early Rice Blast (Leaf Spot)',
    confidence: 91,
    severity: 'Moderate',
    recommendedAction:
      'Avoid excess nitrogen top-dressing, drain excess standing water, and apply Tricyclazole 75 WP (0.6 g/L).',
    preventionSteps: [
      '1. Drain excess standing water from the bund for 2–3 days.',
      '2. Pause urea top-dressing until leaf lesions dry out.',
      '3. Spray Tricyclazole 75 WP (0.6 g/L) evenly over the affected paddy canopy.',
      '4. Apply balanced potash with nitrogen and treat seeds before next nursery sowing.',
    ],
  },
  cotton: {
    detectedCrop: 'Cotton',
    diseaseName: 'Bacterial Blight (Angular Leaf Spot)',
    confidence: 89,
    severity: 'Moderate',
    recommendedAction:
      'Spray Streptocycline (0.1 g/L) + Copper Oxychloride (2.5 g/L) and monitor field humidity.',
    preventionSteps: [
      '1. Remove fallen infected leaves and sanitize tools between plots.',
      '2. Spray Streptocycline (0.1 g/L) mixed with Copper Oxychloride (2.5 g/L).',
      '3. Inspect new upper leaves after 7 days, especially after light rain.',
      '4. Rotate cotton with pulses next season and clear crop residue after picking.',
    ],
  },
  healthy: {
    detectedCrop: 'Crop Canopy',
    diseaseName: 'Healthy Foliage — No Disease Detected',
    confidence: 97,
    severity: 'Healthy',
    recommendedAction:
      'Crop canopy looks healthy. Continue scheduled drip fertigation and weekly scouting.',
    preventionSteps: [
      '1. Continue weekly visual scouting on lower and middle leaves.',
      '2. Maintain drip irrigation at root zone without wetting evening foliage.',
      '3. Keep field bunds weed-free to prevent pest and spore build-up.',
      '4. Follow balanced NPK + micronutrient fertigation schedule.',
    ],
  },
};

export const farmService: FarmService = {
  loadState(): AppDataState {
    try {
      const raw = localStorage.getItem(DATA_STORAGE_KEY);
      if (!raw) return INITIAL_APP_DATA;
      // Migrate legacy cartoon SVG asset paths saved in earlier sessions to real photos
      const normalized = raw
        .replace(/\/images\/chilli-leaf-sample\.svg/g, '/images/chilli-leaf.jpg')
        .replace(/\/images\/(guntur-chilli|sona-masoori-paddy|cotton-crop|land-plot-1|land-plot-2)\.svg/g, '/images/$1.jpg')
        .replace(/\b(Kaza|Kaja|Nambur)\b/g, 'Anakapalli');
      const parsed = JSON.parse(normalized) as Partial<AppDataState>;
      const seenBatchIds = new Set<string>();
      const mergedListings = (parsed.listings ?? INITIAL_APP_DATA.listings)
        .filter((l) => {
          const key = l.batchId.toUpperCase();
          if (seenBatchIds.has(key)) return false;
          seenBatchIds.add(key);
          return true;
        })
        .map((l) => {
          const isAnakapalli = l.village.toLowerCase().includes('anakapalli');
          const district = isAnakapalli ? 'Anakapalli District' : l.district;
          return {
            ...l,
            district,
            region: isAnakapalli
              ? 'Anakapalli'
              : l.region || district.replace(' District', '').trim(),
          };
        });
      const rawNotifications = parsed.notifications ?? INITIAL_APP_DATA.notifications;
      const mergedNotifications = rawNotifications.map((n) => ({
        ...n,
        targetRole:
          n.targetRole ??
          (n.link?.startsWith('/buyer')
            ? ('buyer' as const)
            : n.link?.startsWith('/transporter')
              ? ('transporter' as const)
              : n.link?.startsWith('/admin')
                ? ('admin' as const)
                : ('farmer' as const)),
      }));
      const rawProfile = parsed.farmerProfile ?? INITIAL_APP_DATA.farmerProfile;
      const normalizedProfile = {
        ...rawProfile,
        district: normalizeFarmerDistrict(rawProfile.businessOrVillage, rawProfile.district),
      };
      return {
        ...INITIAL_APP_DATA,
        ...parsed,
        farmerProfile: normalizedProfile,
        listings: mergedListings,
        notifications: mergedNotifications,
      };
    } catch {
      return INITIAL_APP_DATA;
    }
  },

  saveState(state: AppDataState): void {
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(state));
  },

  resetState(): AppDataState {
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(INITIAL_APP_DATA));
    return INITIAL_APP_DATA;
  },

  addLand(state, input) {
    const newLand: Land = {
      ...input,
      id: `LND-${100 + state.lands.length + 1}`,
      registeredAt: new Date().toISOString().slice(0, 10),
    };
    return {
      ...state,
      lands: [newLand, ...state.lands],
      activities: [
        {
          id: createId('ACT'),
          title: `Land plot registered: ${newLand.name}`,
          subtitle: `Survey No. ${newLand.surveyNo} • ${newLand.areaAcres} Acres`,
          timestamp: 'Just now',
          category: 'land',
        },
        ...state.activities,
      ],
    };
  },

  updateLand(state, landId, patch) {
    return {
      ...state,
      lands: state.lands.map((l) => (l.id === landId ? { ...l, ...patch } : l)),
    };
  },

  addCrop(state, input) {
    const newCrop: Crop = {
      ...input,
      id: `CRP-${200 + state.crops.length + 1}`,
      records: [
        {
          id: createId('CEV'),
          date: input.sowingDate,
          activity: 'Sowing & Crop Registration',
          notes: `${input.variety} registered on ${input.areaAcres} Acres.`,
        },
      ],
    };
    return {
      ...state,
      crops: [newCrop, ...state.crops],
      activities: [
        {
          id: createId('ACT'),
          title: `Crop registered: ${newCrop.name}`,
          subtitle: `${newCrop.variety} • ${newCrop.areaAcres} Acres`,
          timestamp: 'Just now',
          category: 'land',
        },
        ...state.activities,
      ],
    };
  },

  deleteCrop(state, cropId) {
    const target = state.crops.find((c) => c.id === cropId);
    return {
      ...state,
      crops: state.crops.filter((c) => c.id !== cropId),
      activities: target
        ? [
            {
              id: createId('ACT'),
              title: `Crop deleted: ${target.name}`,
              subtitle: `${target.variety} • ${target.areaAcres} Acres`,
              timestamp: 'Just now',
              category: 'land',
            },
            ...state.activities,
          ]
        : state.activities,
    };
  },

  deleteHarvestBatch(state, batchId) {
    const target = state.batches.find((b) => b.id === batchId);
    return {
      ...state,
      batches: state.batches.filter((b) => b.id !== batchId),
      listings: state.listings.filter((l) => l.batchId !== batchId),
      activities: target
        ? [
            {
              id: createId('ACT'),
              title: `Harvest batch ${batchId} deleted`,
              subtitle: `${target.quantityKg} kg ${target.cropName}`,
              timestamp: 'Just now',
              category: 'harvest',
            },
            ...state.activities,
          ]
        : state.activities,
    };
  },

  addCultivationRecord(state, cropId, record) {
    const newEvent: CultivationEvent = { ...record, id: createId('CEV') };
    return {
      ...state,
      crops: state.crops.map((crop) =>
        crop.id === cropId ? { ...crop, records: [newEvent, ...crop.records] } : crop
      ),
    };
  },

  async analyzePlantImage(cropName: string, fileName = ''): Promise<DiseasePrediction> {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const lowerCrop = cropName.toLowerCase();
    const lowerFile = fileName.toLowerCase();
    if (lowerFile.includes('healthy')) return DIAGNOSTIC_PRESETS.healthy;
    if (lowerCrop.includes('chilli')) return DIAGNOSTIC_PRESETS.chilli;
    if (lowerCrop.includes('paddy') || lowerCrop.includes('masoori')) return DIAGNOSTIC_PRESETS.paddy;
    if (lowerCrop.includes('cotton')) return DIAGNOSTIC_PRESETS.cotton;
    return DIAGNOSTIC_PRESETS.chilli;
  },

  saveDiseaseReport(state, input) {
    const report: DiseaseReport = {
      ...input,
      id: `DR-${300 + state.diseaseReports.length + 1}`,
      detectedAt: new Date().toISOString().slice(0, 10),
    };
    return {
      ...state,
      diseaseReports: [report, ...state.diseaseReports],
      activities: [
        {
          id: createId('ACT'),
          title: `Disease scan saved: ${report.diseaseName}`,
          subtitle: `${report.cropName} (${report.confidence}% confidence)`,
          timestamp: 'Just now',
          category: 'disease',
        },
        ...state.activities,
      ],
    };
  },

  toggleDiseaseResolved(state, reportId) {
    return {
      ...state,
      diseaseReports: state.diseaseReports.map((r) =>
        r.id === reportId ? { ...r, resolved: !r.resolved } : r
      ),
    };
  },

  createHarvestBatch(state, input) {
    const crop = state.crops.find((c) => c.id === input.cropId);
    const cropName = input.customCropName?.trim() || crop?.name;
    if (!cropName) return state;
    const variety = input.customVariety?.trim() || crop?.variety || 'Standard';
    const land = crop ? state.lands.find((l) => l.id === crop.landId) : state.lands[0];
    const batchNumber = 105 + state.batches.length;
    const batchId = `CT-${batchNumber}`;
    const location = land ? `${land.name} (${land.surveyNo}), ${land.village}` : 'Anakapalli';
    const sowingDate = crop?.sowingDate || input.harvestDate;

    const newBatch: HarvestBatch = {
      id: batchId,
      cropId: crop?.id || '',
      landId: crop?.landId || land?.id || '',
      cropName,
      variety,
      quantityKg: Math.max(1, Math.round(input.quantityKg)),
      grade: input.grade,
      harvestDate: input.harvestDate,
      sowingDate,
      photos: input.photos.filter(Boolean),
      notes: input.notes || 'Cleanly harvested and quality graded at farm gate.',
      moisturePercent: input.moisturePercent,
      timeline: [
        {
          id: createId('TE'),
          stage: 'Land & Seed Verified',
          date: sowingDate,
          location,
          actor: state.farmerProfile.name,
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
          actor: state.farmerProfile.name,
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
      ],
    };

    return {
      ...state,
      batches: [newBatch, ...state.batches],
      crops: crop
        ? state.crops.map((c) => (c.id === crop.id ? { ...c, status: 'Harvested' } : c))
        : state.crops,
      activities: [
        {
          id: createId('ACT'),
          title: `Harvest batch ${batchId} created`,
          subtitle: `${newBatch.quantityKg} kg ${newBatch.grade} ${newBatch.cropName}`,
          timestamp: 'Just now',
          category: 'harvest',
        },
        ...state.activities,
      ],
      notifications: [
        {
          id: createId('NTF'),
          title: `Origin QR ${batchId} Ready`,
          description: `Traceability lot created for ${newBatch.quantityKg} kg ${newBatch.cropName}.`,
          timestamp: 'Just now',
          read: false,
          type: 'qr',
          targetRole: 'farmer',
          link: '/farmer/qr',
        },
        ...state.notifications,
      ],
    };
  },
};
