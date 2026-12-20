import {
  AppDataState,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductListing,
  PurchaseRequest,
  UserRole,
} from '../data/types';
import { computeLineTotal, createId, formatINR } from '../utils/format';

export const ORDER_FLOW: OrderStatus[] = ['Confirmed', 'Packed', 'In Transit', 'Delivered'];

export interface MarketService {
  createListing(
    state: AppDataState,
    input: {
      batchId: string;
      availableKg: number;
      pricePerKg: number;
      mandiRefPerKg: number;
    }
  ): AppDataState;
  updateListing(
    state: AppDataState,
    listingId: string,
    patch: Partial<Pick<ProductListing, 'availableKg' | 'pricePerKg' | 'mandiRefPerKg' | 'status'>>
  ): AppDataState;
  toggleListingStatus(state: AppDataState, listingId: string): AppDataState;
  deleteListing(state: AppDataState, listingId: string): AppDataState;
  sendPurchaseRequest(
    state: AppDataState,
    input: {
      listingId: string;
      buyerId: string;
      buyerName: string;
      buyerLocation: string;
      quantityKg: number;
      offerPricePerKg: number;
      note: string;
    }
  ): AppDataState;
  acceptPurchaseRequest(state: AppDataState, requestId: string): AppDataState;
  rejectPurchaseRequest(state: AppDataState, requestId: string, reason?: string): AppDataState;
  counterPurchaseRequest(
    state: AppDataState,
    requestId: string,
    counterPricePerKg: number,
    note: string
  ): AppDataState;
  buyerAcceptCounterOffer(state: AppDataState, requestId: string): AppDataState;
  buyerReviseRequest(
    state: AppDataState,
    requestId: string,
    newPricePerKg: number,
    newQuantityKg: number,
    note: string
  ): AppDataState;
  updateOrderStatus(state: AppDataState, orderId: string, nextStatus: OrderStatus): AppDataState;
  recordOrderPayment(
    state: AppDataState,
    orderId: string,
    method: PaymentMethod,
    txnId?: string
  ): AppDataState;
  markNotificationRead(state: AppDataState, notificationId: string): AppDataState;
  markAllNotificationsRead(state: AppDataState, role?: UserRole): AppDataState;
}

function appendOrderTraceEvent(
  state: AppDataState,
  batchId: string,
  stage: string,
  actor: string,
  notes: string
) {
  return state.batches.map((b) =>
    b.id === batchId
      ? {
          ...b,
          timeline: [
            ...b.timeline,
            {
              id: createId('TE'),
              stage,
              date: new Date().toISOString().slice(0, 10),
              location: `${state.farmerProfile.businessOrVillage}, ${state.farmerProfile.district}`,
              actor,
              notes,
              verified: true,
            },
          ],
        }
      : b
  );
}

function convertRequestToOrder(state: AppDataState, req: PurchaseRequest, actorLabel: string): AppDataState {
  const totalAmount = computeLineTotal(req.quantityKg, req.offerPricePerKg);
  const newOrder: Order = {
    id: `ORD-${600 + state.orders.length + 1}`,
    requestId: req.id,
    batchId: req.batchId,
    cropName: req.cropName,
    variety: req.variety,
    buyerId: req.buyerId,
    buyerName: req.buyerName,
    buyerLocation: req.buyerLocation,
    farmerName: req.farmerName,
    quantityKg: req.quantityKg,
    pricePerKg: req.offerPricePerKg,
    mandiRefPerKg: req.mandiRefPerKg,
    totalAmount,
    status: 'Confirmed',
    paymentStatus: 'Payment Pending',
    orderedAt: new Date().toISOString().slice(0, 10),
    updatedAt: new Date().toISOString().slice(0, 10),
    deliveryAddress: req.buyerLocation,
  };

  const updatedListings = state.listings.map((l) => {
    if (l.id !== req.listingId) return l;
    const remaining = Math.max(0, l.availableKg - req.quantityKg);
    return {
      ...l,
      availableKg: remaining,
      status: remaining === 0 ? ('Paused' as const) : l.status,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  });

  const updatedBatches = appendOrderTraceEvent(
    state,
    req.batchId,
    `Buyer Order Confirmed (${req.buyerName})`,
    actorLabel,
    `${req.quantityKg} kg agreed at ₹${req.offerPricePerKg}/kg (${formatINR(totalAmount)}).`
  );

  return {
    ...state,
    requests: state.requests.map((r) =>
      r.id === req.id
        ? {
            ...r,
            status: 'Accepted',
            history: [
              ...r.history,
              {
                id: createId('NEG'),
                actor: actorLabel === req.buyerName ? 'Buyer' : 'Farmer',
                actorName: actorLabel,
                pricePerKg: req.offerPricePerKg,
                quantityKg: req.quantityKg,
                note: `Order confirmed at ₹${req.offerPricePerKg}/kg (${formatINR(totalAmount)}).`,
                timestamp: 'Just now',
              },
            ],
          }
        : r
    ),
    orders: [newOrder, ...state.orders],
    listings: updatedListings,
    batches: updatedBatches,
    activities: [
      {
        id: createId('ACT'),
        title: `Order ${newOrder.id} confirmed with ${req.buyerName}`,
        subtitle: `${req.cropName} • ${req.quantityKg} kg × ₹${req.offerPricePerKg}/kg = ${formatINR(totalAmount)}`,
        timestamp: 'Just now',
        category: 'procurement',
      },
      ...state.activities,
    ],
    notifications: [
      {
        id: createId('NTF'),
        title: `Order ${newOrder.id} Confirmed`,
        description: `${req.buyerName} — ${req.quantityKg} kg ${req.cropName} (${formatINR(totalAmount)}). Payment pending in Orders & Billing.`,
        timestamp: 'Just now',
        read: false,
        type: 'order',
        targetRole: 'buyer',
        link: '/buyer/orders',
      },
      {
        id: createId('NTF'),
        title: `Order ${newOrder.id} Confirmed`,
        description: `${req.buyerName} — ${req.quantityKg} kg ${req.cropName} (${formatINR(totalAmount)}). Ready for dispatch.`,
        timestamp: 'Just now',
        read: false,
        type: 'order',
        targetRole: 'farmer',
        link: '/farmer/orders',
      },
      {
        id: createId('NTF'),
        title: `Pickup Ready: Order ${newOrder.id} (${req.batchId})`,
        description: `${req.quantityKg} kg ${req.cropName} from ${req.farmerName} for ${req.buyerName}.`,
        timestamp: 'Just now',
        read: false,
        type: 'order',
        targetRole: 'transporter',
        link: '/transporter/pickups',
      },
      ...state.notifications,
    ],
  };
}

export const marketService: MarketService = {
  createListing(state, input) {
    const batch = state.batches.find((b) => b.id === input.batchId);
    if (!batch) return state;
    const newListing: ProductListing = {
      id: `LST-${400 + state.listings.length + 1}`,
      batchId: batch.id,
      cropName: batch.cropName,
      variety: batch.variety,
      farmerId: state.farmerProfile.id,
      farmerName: state.farmerProfile.name,
      village: state.farmerProfile.businessOrVillage.replace(' Village', ''),
      district: state.farmerProfile.district.replace(', Andhra Pradesh', ''),
      region: state.farmerProfile.district.replace(' District, Andhra Pradesh', '').replace(' District', ''),
      grade: batch.grade,
      availableKg: Math.max(1, Math.round(input.availableKg)),
      pricePerKg: Math.max(1, Math.round(input.pricePerKg)),
      mandiRefPerKg: Math.max(1, Math.round(input.mandiRefPerKg)),
      status: 'Active',
      imageUrl: batch.photos[0] || '',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    return {
      ...state,
      listings: [newListing, ...state.listings],
    };
  },

  updateListing(state, listingId, patch) {
    return {
      ...state,
      listings: state.listings.map((l) =>
        l.id === listingId
          ? { ...l, ...patch, updatedAt: new Date().toISOString().slice(0, 10) }
          : l
      ),
    };
  },

  toggleListingStatus(state, listingId) {
    return {
      ...state,
      listings: state.listings.map((l) =>
        l.id === listingId
          ? {
              ...l,
              status: l.status === 'Active' ? 'Paused' : 'Active',
              updatedAt: new Date().toISOString().slice(0, 10),
            }
          : l
      ),
    };
  },

  deleteListing(state, listingId) {
    const target = state.listings.find((l) => l.id === listingId);
    return {
      ...state,
      listings: state.listings.filter((l) => l.id !== listingId),
      activities: target
        ? [
            {
              id: createId('ACT'),
              title: `Listing deleted: ${target.cropName}`,
              subtitle: `Batch ${target.batchId} • ${target.availableKg} kg`,
              timestamp: 'Just now',
              category: 'procurement',
            },
            ...state.activities,
          ]
        : state.activities,
    };
  },

  sendPurchaseRequest(state, input) {
    const listing = state.listings.find((l) => l.id === input.listingId);
    if (!listing) return state;
    const safeQty = Math.min(listing.availableKg, Math.max(1, Math.round(input.quantityKg)));
    const safePrice = Math.max(1, Math.round(input.offerPricePerKg));
    const total = computeLineTotal(safeQty, safePrice);

    const newReq: PurchaseRequest = {
      id: `REQ-${500 + state.requests.length + 1}`,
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
      createdAt: new Date().toISOString().slice(0, 10),
      history: [
        {
          id: createId('NEG'),
          actor: 'Buyer',
          actorName: input.buyerName,
          pricePerKg: safePrice,
          quantityKg: safeQty,
          note: input.note.trim() || `Direct purchase bid for ${safeQty} kg at ₹${safePrice}/kg.`,
          timestamp: 'Just now',
        },
      ],
    };

    return {
      ...state,
      requests: [newReq, ...state.requests],
      activities: [
        {
          id: createId('ACT'),
          title: `New offer from ${input.buyerName}`,
          subtitle: `${listing.cropName} • ${safeQty} kg × ₹${safePrice}/kg (${formatINR(total)})`,
          timestamp: 'Just now',
          category: 'procurement',
        },
        ...state.activities,
      ],
      notifications: [
        {
          id: createId('NTF'),
          title: `New Purchase Request from ${input.buyerName}`,
          description: `${safeQty} kg ${listing.cropName} @ ₹${safePrice}/kg (Total ${formatINR(total)}).`,
          timestamp: 'Just now',
          read: false,
          type: 'procurement',
          targetRole: 'farmer',
          link: '/farmer/procurement',
        },
        ...state.notifications,
      ],
    };
  },

  acceptPurchaseRequest(state, requestId) {
    const req = state.requests.find((r) => r.id === requestId);
    if (!req || req.status === 'Accepted' || req.status === 'Rejected') return state;
    return convertRequestToOrder(state, req, state.farmerProfile.name);
  },

  rejectPurchaseRequest(state, requestId, reason) {
    return {
      ...state,
      requests: state.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Rejected',
              history: [
                ...r.history,
                {
                  id: createId('NEG'),
                  actor: 'Farmer',
                  actorName: state.farmerProfile.name,
                  pricePerKg: r.offerPricePerKg,
                  quantityKg: r.quantityKg,
                  note: reason?.trim() || 'Offer declined by farmer.',
                  timestamp: 'Just now',
                },
              ],
            }
          : r
      ),
    };
  },

  counterPurchaseRequest(state, requestId, counterPricePerKg, note) {
    const safePrice = Math.max(1, Math.round(counterPricePerKg));
    return {
      ...state,
      requests: state.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              offerPricePerKg: safePrice,
              status: 'Countered',
              history: [
                ...r.history,
                {
                  id: createId('NEG'),
                  actor: 'Farmer',
                  actorName: state.farmerProfile.name,
                  pricePerKg: safePrice,
                  quantityKg: r.quantityKg,
                  note:
                    note.trim() ||
                    `Counter-offer sent at ₹${safePrice}/kg for ${r.quantityKg} kg.`,
                  timestamp: 'Just now',
                },
              ],
            }
          : r
      ),
    };
  },

  buyerAcceptCounterOffer(state, requestId) {
    const req = state.requests.find((r) => r.id === requestId);
    if (!req || req.status !== 'Countered') return state;
    return convertRequestToOrder(state, req, req.buyerName);
  },

  buyerReviseRequest(state, requestId, newPricePerKg, newQuantityKg, note) {
    const safePrice = Math.max(1, Math.round(newPricePerKg));
    const safeQty = Math.max(1, Math.round(newQuantityKg));
    return {
      ...state,
      requests: state.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              offerPricePerKg: safePrice,
              quantityKg: safeQty,
              status: 'Pending',
              history: [
                ...r.history,
                {
                  id: createId('NEG'),
                  actor: 'Buyer',
                  actorName: r.buyerName,
                  pricePerKg: safePrice,
                  quantityKg: safeQty,
                  note: note.trim() || `Revised buyer offer: ${safeQty} kg @ ₹${safePrice}/kg.`,
                  timestamp: 'Just now',
                },
              ],
            }
          : r
      ),
    };
  },

  updateOrderStatus(state, orderId, nextStatus) {
    const target = state.orders.find((o) => o.id === orderId);
    if (!target) return state;

    const updatedBatches = appendOrderTraceEvent(
      state,
      target.batchId,
      `Order ${target.id} — ${nextStatus}`,
      state.farmerProfile.name,
      `Lot status updated to ${nextStatus} for ${target.buyerName}.`
    );

    return {
      ...state,
      orders: state.orders.map((o) =>
        o.id === orderId
          ? { ...o, status: nextStatus, updatedAt: new Date().toISOString().slice(0, 10) }
          : o
      ),
      batches: updatedBatches,
      activities: [
        {
          id: createId('ACT'),
          title: `Order ${orderId} marked ${nextStatus}`,
          subtitle: `${target.cropName} for ${target.buyerName}`,
          timestamp: 'Just now',
          category: 'procurement',
        },
        ...state.activities,
      ],
    };
  },

  recordOrderPayment(state, orderId, method, txnId) {
    const target = state.orders.find((o) => o.id === orderId);
    if (!target) return state;

    const paymentStatus: PaymentStatus =
      method === 'Online UPI / NetBanking' ? 'Paid' : 'Pay on Delivery Scheduled';
    const today = new Date().toISOString().slice(0, 10);
    const resolvedTxn =
      txnId || `TXN-CT-2026-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;

    const traceNote =
      paymentStatus === 'Paid'
        ? `Online payment of ${formatINR(target.totalAmount)} completed by ${target.buyerName} (Txn: ${resolvedTxn}).`
        : `Pay on Delivery scheduled for ${formatINR(target.totalAmount)} by ${target.buyerName}.`;

    const updatedBatches = appendOrderTraceEvent(
      state,
      target.batchId,
      `Order ${target.id} — ${paymentStatus}`,
      target.buyerName,
      traceNote
    );

    return {
      ...state,
      orders: state.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              paymentStatus,
              paymentMethod: method,
              paymentTxnId: resolvedTxn,
              paidAt: paymentStatus === 'Paid' ? today : undefined,
              updatedAt: today,
            }
          : o
      ),
      batches: updatedBatches,
      activities: [
        {
          id: createId('ACT'),
          title:
            paymentStatus === 'Paid'
              ? `Payment received for Order ${orderId}`
              : `Pay on Delivery scheduled for Order ${orderId}`,
          subtitle: `${target.buyerName} • ${formatINR(target.totalAmount)}${resolvedTxn ? ` • ${resolvedTxn}` : ''}`,
          timestamp: 'Just now',
          category: 'procurement',
        },
        ...state.activities,
      ],
      notifications: [
        {
          id: createId('NTF'),
          title:
            paymentStatus === 'Paid'
              ? `Payment Received (${orderId})`
              : `Pay on Delivery Scheduled (${orderId})`,
          description: `${target.buyerName} — ${formatINR(target.totalAmount)} (${target.cropName})${resolvedTxn ? ` • Txn ${resolvedTxn}` : ''}.`,
          timestamp: 'Just now',
          read: false,
          type: 'order',
          targetRole: 'farmer',
          link: '/farmer/orders',
        },
        ...state.notifications,
      ],
    };
  },

  markNotificationRead(state, notificationId) {
    return {
      ...state,
      notifications: state.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    };
  },

  markAllNotificationsRead(state, role) {
    return {
      ...state,
      notifications: state.notifications.map((n) =>
        !role || n.targetRole === role ? { ...n, read: true } : n
      ),
    };
  },
};
