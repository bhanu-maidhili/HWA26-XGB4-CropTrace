import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { EMPTY_APP_DATA } from '../data/emptyData';
import {
  AppDataState,
  Crop,
  CultivationEvent,
  DiseaseReport,
  Land,
  NegotiationEntry,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductListing,
  QualityGrade,
  User,
} from '../data/types';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { isDemoUser } from '../services/authService';
import { DiseasePrediction, farmService } from '../services/farmService';
import { handoverService } from '../services/handoverService';
import { marketService } from '../services/marketService';
import { buildAcceptOrderNote, supabaseDataService } from '../services/supabaseDataService';
import { computeLineTotal, createId, filterNotificationsForRole, formatINR } from '../utils/format';
import { useAuth } from './AuthContext';

export interface AnalyzeImageOptions {
  imageSource?: string;
  cropId?: string;
  landId?: string;
  landName?: string;
  saveReport?: boolean;
}

interface AppDataContextValue {
  data: AppDataState;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  refreshData: () => Promise<void>;
  pendingRequestsCount: number;
  unreadNotificationsCount: number;
  activeDiseaseAlertsCount: number;
  updateFarmerProfile: (patch: Partial<User>) => void;
  addLand: (input: Omit<Land, 'id' | 'registeredAt'>, documentUrl?: string) => void;
  updateLand: (landId: string, patch: Partial<Land>) => void;
  addCrop: (input: Omit<Crop, 'id' | 'records'>) => void;
  deleteCrop: (cropId: string) => void;
  addCultivationRecord: (cropId: string, record: Omit<CultivationEvent, 'id'>) => void;
  analyzePlantImage: (
    cropName?: string,
    fileName?: string,
    options?: AnalyzeImageOptions
  ) => Promise<DiseasePrediction & { savedReportId?: string }>;
  saveDiseaseReport: (input: Omit<DiseaseReport, 'id' | 'detectedAt'>) => void;
  toggleDiseaseResolved: (reportId: string) => void;
  createHarvestBatch: (input: {
    cropId: string;
    customCropName?: string;
    customVariety?: string;
    quantityKg: number;
    grade: QualityGrade;
    harvestDate: string;
    photos: string[];
    notes: string;
    moisturePercent?: number;
  }) => void;
  deleteHarvestBatch: (batchId: string) => void;
  createListing: (input: {
    batchId: string;
    availableKg: number;
    pricePerKg: number;
    mandiRefPerKg: number;
  }) => void;
  updateListing: (
    listingId: string,
    patch: Partial<Pick<ProductListing, 'availableKg' | 'pricePerKg' | 'mandiRefPerKg' | 'status'>>
  ) => void;
  toggleListingStatus: (listingId: string) => void;
  deleteListing: (listingId: string) => void;
  sendPurchaseRequest: (input: {
    listingId: string;
    buyerId: string;
    buyerName: string;
    buyerLocation: string;
    quantityKg: number;
    offerPricePerKg: number;
    note: string;
  }) => void;
  acceptPurchaseRequest: (requestId: string) => void;
  rejectPurchaseRequest: (requestId: string, reason?: string) => void;
  counterPurchaseRequest: (requestId: string, counterPricePerKg: number, note: string) => void;
  buyerAcceptCounterOffer: (requestId: string) => void;
  buyerReviseRequest: (
    requestId: string,
    newPricePerKg: number,
    newQuantityKg: number,
    note: string
  ) => void;
  updateOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  payForOrder: (
    orderId: string,
    method: PaymentMethod
  ) => { paymentStatus: PaymentStatus; txnId?: string };
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  logQrEvent: (code: string, kind: 'Land' | 'Harvest') => void;
  resetDemoData: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const useBackend = Boolean(user && !isDemoUser(user) && isSupabaseConfigured);

  const [data, setData] = useState<AppDataState>(() => farmService.loadState());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    if (!user || isDemoUser(user) || !isSupabaseConfigured) {
      setData(farmService.loadState());
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const workspace = await supabaseDataService.loadWorkspace(user);
      setData(workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sync workspace from server.');
      setData((prev) => ({
        ...EMPTY_APP_DATA,
        farmerProfile: user,
        listings: prev.listings,
      }));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (useBackend) {
      void refreshData();
    } else {
      setData(farmService.loadState());
    }
  }, [useBackend, refreshData]);

  useEffect(() => {
    if (!useBackend) {
      farmService.saveState(data);
    }
  }, [data, useBackend]);

  const runBackendMutation = useCallback(
    (fn: () => Promise<void>) => {
      setError(null);
      fn().catch((err) => {
        setError(err instanceof Error ? err.message : 'Network error while saving changes.');
        void refreshData();
      });
    },
    [refreshData]
  );

  const value = useMemo<AppDataContextValue>(() => {
    const pendingRequestsCount = data.requests.filter(
      (r) => r.status === 'Pending' || r.status === 'Countered'
    ).length;
    const unreadNotificationsCount = filterNotificationsForRole(
      data.notifications,
      user?.role ?? 'farmer',
      user?.name
    ).filter((n) => !n.read).length;
    const activeDiseaseAlertsCount = data.diseaseReports.filter(
      (d) => !d.resolved && d.severity !== 'Healthy'
    ).length;

    return {
      data,
      loading,
      error,
      clearError: () => setError(null),
      refreshData,
      pendingRequestsCount,
      unreadNotificationsCount,
      activeDiseaseAlertsCount,

      updateFarmerProfile: (patch) =>
        setData((prev) => ({
          ...prev,
          farmerProfile: { ...prev.farmerProfile, ...patch },
        })),

      addLand: (input, documentUrl) => {
        if (!useBackend || !user) {
          setData((prev) => farmService.addLand(prev, input));
          return;
        }
        runBackendMutation(async () => {
          const created = await supabaseDataService.createLand(user.id, input, documentUrl);
          setData((prev) => ({
            ...prev,
            lands: [created, ...prev.lands],
            activities: [
              {
                id: createId('ACT'),
                title: `Land plot registered: ${created.name}`,
                subtitle: `Survey No. ${created.surveyNo} • ${created.areaAcres} Acres`,
                timestamp: 'Just now',
                category: 'land',
              },
              ...prev.activities,
            ],
          }));
        });
      },

      updateLand: (landId, patch) => {
        if (!useBackend || !user) {
          setData((prev) => farmService.updateLand(prev, landId, patch));
          return;
        }
        setData((prev) => farmService.updateLand(prev, landId, patch));
        runBackendMutation(async () => {
          const updated = await supabaseDataService.updateLand(user.id, landId, patch);
          setData((prev) => ({
            ...prev,
            lands: prev.lands.map((l) => (l.id === landId ? updated : l)),
          }));
        });
      },

      addCrop: (input) => {
        if (!useBackend || !user) {
          setData((prev) => farmService.addCrop(prev, input));
          return;
        }
        runBackendMutation(async () => {
          const created = await supabaseDataService.createCrop(user.id, input);
          setData((prev) => ({
            ...prev,
            crops: [created, ...prev.crops],
            activities: [
              {
                id: createId('ACT'),
                title: `Crop registered: ${created.name}`,
                subtitle: `${created.variety} • ${created.areaAcres} Acres`,
                timestamp: 'Just now',
                category: 'land',
              },
              ...prev.activities,
            ],
          }));
        });
      },

      deleteCrop: (cropId) => {
        const target = data.crops.find((c) => c.id === cropId);
        setData((prev) => farmService.deleteCrop(prev, cropId));
        void handoverService.logAuditEvent({
          actor: user,
          action: 'CROP_DELETED',
          batchId: null,
          details: { crop_id: cropId, crop_name: target?.name || 'Crop' },
        });
        if (!useBackend || !user) return;
        runBackendMutation(() => supabaseDataService.deleteCrop(user.id, cropId));
      },

      addCultivationRecord: (cropId, record) => {
        if (!useBackend || !user) {
          setData((prev) => farmService.addCultivationRecord(prev, cropId, record));
          return;
        }
        const target = data.crops.find((c) => c.id === cropId);
        if (!target) return;
        const newEvent: CultivationEvent = { ...record, id: createId('CEV') };
        const nextRecords = [newEvent, ...target.records];
        setData((prev) => ({
          ...prev,
          crops: prev.crops.map((c) => (c.id === cropId ? { ...c, records: nextRecords } : c)),
        }));
        runBackendMutation(() =>
          supabaseDataService.addCultivationRecord(user.id, cropId, nextRecords)
        );
      },

      analyzePlantImage: async (cropName, _fileName, options) => {
        if (!isSupabaseConfigured) {
          throw new Error('AI disease detection requires Supabase configuration.');
        }
        if (!options?.imageSource) {
          throw new Error('Please upload or select a leaf image to analyze.');
        }
        const shouldSave = Boolean(useBackend && user && (options.saveReport ?? true));
        const { prediction, savedReport } = await supabaseDataService.analyzeDiseaseEdge({
          userId: useBackend && user ? user.id : undefined,
          cropId: options.cropId,
          landId: options.landId,
          cropName,
          landName: options.landName,
          imageSource: options.imageSource,
          saveReport: shouldSave,
        });
        if (savedReport) {
          setData((prev) => ({
            ...prev,
            diseaseReports: [savedReport, ...prev.diseaseReports],
          }));
        }
        return { ...prediction, savedReportId: savedReport?.id };
      },

      saveDiseaseReport: (input) => {
        if (!useBackend || !user) {
          setData((prev) => farmService.saveDiseaseReport(prev, input));
          return;
        }
        // Avoid duplicate insert if Edge Function already persisted this exact report
        const duplicate = data.diseaseReports.find(
          (r) =>
            r.diseaseName === input.diseaseName &&
            r.cropId === input.cropId &&
            r.confidence === input.confidence &&
            r.detectedAt === new Date().toISOString().slice(0, 10)
        );
        if (duplicate) return;

        runBackendMutation(async () => {
          const saved = await supabaseDataService.createDiseaseReport(user.id, input);
          setData((prev) => ({
            ...prev,
            diseaseReports: [saved, ...prev.diseaseReports],
          }));
        });
      },

      toggleDiseaseResolved: (reportId) => {
        if (!useBackend || !user) {
          setData((prev) => farmService.toggleDiseaseResolved(prev, reportId));
          return;
        }
        const target = data.diseaseReports.find((r) => r.id === reportId);
        if (!target) return;
        const nextResolved = !target.resolved;
        setData((prev) => farmService.toggleDiseaseResolved(prev, reportId));
        runBackendMutation(() =>
          supabaseDataService.toggleDiseaseResolved(user.id, reportId, nextResolved)
        );
      },

      createHarvestBatch: (input) => {
        if (!useBackend || !user) {
          setData((prev) => farmService.createHarvestBatch(prev, input));
          return;
        }
        const crop = data.crops.find((c) => c.id === input.cropId);
        if (!crop && !input.customCropName?.trim()) return;
        const land = crop ? data.lands.find((l) => l.id === crop.landId) : data.lands[0];
        runBackendMutation(async () => {
          const batch = await supabaseDataService.createHarvestBatch(
            user.id,
            user.name,
            crop,
            land,
            input
          );
          setData((prev) => ({
            ...prev,
            batches: [batch, ...prev.batches],
            crops: crop
              ? prev.crops.map((c) => (c.id === crop.id ? { ...c, status: 'Harvested' } : c))
              : prev.crops,
            activities: [
              {
                id: createId('ACT'),
                title: `Harvest batch ${batch.id} created`,
                subtitle: `${batch.quantityKg} kg ${batch.grade} ${batch.cropName}`,
                timestamp: 'Just now',
                category: 'harvest',
              },
              ...prev.activities,
            ],
          }));
        });
      },

      deleteHarvestBatch: (batchId) => {
        const target = data.batches.find((b) => b.id === batchId);
        setData((prev) => farmService.deleteHarvestBatch(prev, batchId));
        void handoverService.logAuditEvent({
          actor: user,
          action: 'BATCH_DELETED',
          batchId,
          details: { crop_name: target?.cropName || 'Batch', quantity_kg: target?.quantityKg ?? 0 },
        });
        if (!useBackend || !user) return;
        runBackendMutation(() => supabaseDataService.deleteHarvestBatch(user.id, batchId));
      },

      createListing: (input) => {
        if (!useBackend || !user) {
          setData((prev) => marketService.createListing(prev, input));
          return;
        }
        const batch = data.batches.find((b) => b.id === input.batchId);
        if (!batch) return;
        runBackendMutation(async () => {
          const listing = await supabaseDataService.createListing(user.id, user, batch, input);
          setData((prev) => ({
            ...prev,
            listings: [listing, ...prev.listings],
          }));
        });
      },

      updateListing: (listingId, patch) => {
        setData((prev) => marketService.updateListing(prev, listingId, patch));
        if (!useBackend || !user) return;
        runBackendMutation(() => supabaseDataService.updateListing(user.id, listingId, patch));
      },

      toggleListingStatus: (listingId) => {
        const current = data.listings.find((l) => l.id === listingId);
        setData((prev) => marketService.toggleListingStatus(prev, listingId));
        if (!useBackend || !user || !current) return;
        const nextStatus = current.status === 'Active' ? 'Paused' : 'Active';
        runBackendMutation(() =>
          supabaseDataService.updateListing(user.id, listingId, { status: nextStatus })
        );
      },

      deleteListing: (listingId) => {
        const target = data.listings.find((l) => l.id === listingId);
        setData((prev) => marketService.deleteListing(prev, listingId));
        void handoverService.logAuditEvent({
          actor: user,
          action: 'LISTING_DELETED',
          batchId: target?.batchId ?? null,
          details: { listing_id: listingId, crop_name: target?.cropName || 'Listing' },
        });
        if (!useBackend || !user) return;
        runBackendMutation(() => supabaseDataService.deleteListing(user.id, listingId));
      },

      sendPurchaseRequest: (input) => {
        if (!useBackend || !user) {
          setData((prev) => marketService.sendPurchaseRequest(prev, input));
          return;
        }
        const listing = data.listings.find((l) => l.id === input.listingId);
        if (!listing) return;
        runBackendMutation(async () => {
          const created = await supabaseDataService.sendPurchaseRequest(listing, input);
          setData((prev) => ({
            ...prev,
            requests: [created, ...prev.requests],
          }));
        });
      },

      acceptPurchaseRequest: (requestId) => {
        const req = data.requests.find((r) => r.id === requestId);
        setData((prev) => marketService.acceptPurchaseRequest(prev, requestId));
        if (!useBackend || !user || !req) return;
        const entry: NegotiationEntry = {
          id: createId('NEG'),
          actor: 'Farmer',
          actorName: user.name,
          pricePerKg: req.offerPricePerKg,
          quantityKg: req.quantityKg,
          note: buildAcceptOrderNote(req.offerPricePerKg, req.quantityKg),
          timestamp: 'Just now',
        };
        runBackendMutation(async () => {
          await supabaseDataService.updateOrderRecord(requestId, {
            status: 'accepted',
            fulfillment_status: 'Confirmed',
            negotiation_history: [...req.history, entry],
          });
          await refreshData();
        });
      },

      rejectPurchaseRequest: (requestId, reason) => {
        const req = data.requests.find((r) => r.id === requestId);
        setData((prev) => marketService.rejectPurchaseRequest(prev, requestId, reason));
        if (!useBackend || !user || !req) return;
        const entry: NegotiationEntry = {
          id: createId('NEG'),
          actor: 'Farmer',
          actorName: user.name,
          pricePerKg: req.offerPricePerKg,
          quantityKg: req.quantityKg,
          note: reason?.trim() || 'Offer declined by farmer.',
          timestamp: 'Just now',
        };
        runBackendMutation(() =>
          supabaseDataService.updateOrderRecord(requestId, {
            status: 'rejected',
            negotiation_history: [...req.history, entry],
          })
        );
      },

      counterPurchaseRequest: (requestId, counterPricePerKg, note) => {
        const req = data.requests.find((r) => r.id === requestId);
        setData((prev) =>
          marketService.counterPurchaseRequest(prev, requestId, counterPricePerKg, note)
        );
        if (!useBackend || !user || !req) return;
        const safePrice = Math.max(1, Math.round(counterPricePerKg));
        const entry: NegotiationEntry = {
          id: createId('NEG'),
          actor: 'Farmer',
          actorName: user.name,
          pricePerKg: safePrice,
          quantityKg: req.quantityKg,
          note: note.trim() || `Counter-offer sent at ₹${safePrice}/kg for ${req.quantityKg} kg.`,
          timestamp: 'Just now',
        };
        runBackendMutation(() =>
          supabaseDataService.updateOrderRecord(requestId, {
            status: 'countered',
            offered_price: safePrice,
            negotiation_history: [...req.history, entry],
          })
        );
      },

      buyerAcceptCounterOffer: (requestId) => {
        const req = data.requests.find((r) => r.id === requestId);
        setData((prev) => marketService.buyerAcceptCounterOffer(prev, requestId));
        if (!useBackend || !user || !req) return;
        const total = computeLineTotal(req.quantityKg, req.offerPricePerKg);
        const entry: NegotiationEntry = {
          id: createId('NEG'),
          actor: 'Buyer',
          actorName: req.buyerName,
          pricePerKg: req.offerPricePerKg,
          quantityKg: req.quantityKg,
          note: `Order confirmed at ₹${req.offerPricePerKg}/kg (${formatINR(total)}).`,
          timestamp: 'Just now',
        };
        runBackendMutation(async () => {
          await supabaseDataService.updateOrderRecord(requestId, {
            status: 'accepted',
            fulfillment_status: 'Confirmed',
            negotiation_history: [...req.history, entry],
          });
          await refreshData();
        });
      },

      buyerReviseRequest: (requestId, newPricePerKg, newQuantityKg, note) => {
        const req = data.requests.find((r) => r.id === requestId);
        setData((prev) =>
          marketService.buyerReviseRequest(prev, requestId, newPricePerKg, newQuantityKg, note)
        );
        if (!useBackend || !user || !req) return;
        const safePrice = Math.max(1, Math.round(newPricePerKg));
        const safeQty = Math.max(1, Math.round(newQuantityKg));
        const entry: NegotiationEntry = {
          id: createId('NEG'),
          actor: 'Buyer',
          actorName: req.buyerName,
          pricePerKg: safePrice,
          quantityKg: safeQty,
          note: note.trim() || `Revised buyer offer: ${safeQty} kg @ ₹${safePrice}/kg.`,
          timestamp: 'Just now',
        };
        runBackendMutation(() =>
          supabaseDataService.updateOrderRecord(requestId, {
            status: 'pending',
            offered_price: safePrice,
            quantity_kg: safeQty,
            negotiation_history: [...req.history, entry],
          })
        );
      },

      updateOrderStatus: (orderId, nextStatus) => {
        setData((prev) => marketService.updateOrderStatus(prev, orderId, nextStatus));
        if (!useBackend || !user) return;
        runBackendMutation(() =>
          supabaseDataService.updateOrderRecord(orderId, {
            fulfillment_status: nextStatus,
            status: nextStatus === 'Delivered' ? 'completed' : 'accepted',
          })
        );
      },

      payForOrder: (orderId, method) => {
        const paymentStatus: PaymentStatus =
          method === 'Online UPI / NetBanking' ? 'Paid' : 'Pay on Delivery Scheduled';
        const txnId = `TXN-CT-2026-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
        const paidAt = paymentStatus === 'Paid' ? new Date().toISOString().slice(0, 10) : undefined;
        const ord = data.orders.find((o) => o.id === orderId);

        setData((prev) => marketService.recordOrderPayment(prev, orderId, method, txnId));
        void handoverService.logAuditEvent({
          actor: user,
          action: method === 'Online UPI / NetBanking' ? 'ORDER_PAID_TEST' : 'ORDER_COD_SCHEDULED',
          batchId: ord?.batchId ?? null,
          details: { order_id: orderId, txn_id: txnId, method, status: paymentStatus },
        });

        if (useBackend && user) {
          const req = data.requests.find((r) => r.id === orderId);
          const baseHistory = req?.history || [];
          const entry: NegotiationEntry = {
            id: createId('PAY'),
            actor: 'Buyer',
            actorName: ord?.buyerName || user.name,
            pricePerKg: ord?.pricePerKg || req?.offerPricePerKg || 0,
            quantityKg: ord?.quantityKg || req?.quantityKg || 0,
            note:
              paymentStatus === 'Paid'
                ? `Online UPI / NetBanking payment completed (Txn: ${txnId}).`
                : `Pay on Delivery (COD) scheduled (Ref: ${txnId}).`,
            timestamp: 'Just now',
            paymentStatus,
            paymentMethod: method,
            paymentTxnId: txnId,
            paidAt,
          };
          runBackendMutation(() =>
            supabaseDataService.updateOrderRecord(orderId, {
              negotiation_history: [...baseHistory, entry],
            })
          );
        }

        return { paymentStatus, txnId };
      },

      markNotificationRead: (notificationId) =>
        setData((prev) => marketService.markNotificationRead(prev, notificationId)),

      markAllNotificationsRead: () =>
        setData((prev) => marketService.markAllNotificationsRead(prev, user?.role)),

      logQrEvent: (code, kind) =>
        setData((prev) => ({
          ...prev,
          activities: [
            {
              id: createId('ACT'),
              title: `${kind} QR ${code} exported`,
              subtitle: `Downloaded or prepared for farm-gate tagging`,
              timestamp: 'Just now',
              category: 'qr',
            },
            ...prev.activities,
          ],
        })),

      resetDemoData: () => {
        if (useBackend) {
          void refreshData();
          return;
        }
        setData(farmService.resetState());
      },
    };
  }, [data, loading, error, useBackend, user, refreshData, runBackendMutation]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
