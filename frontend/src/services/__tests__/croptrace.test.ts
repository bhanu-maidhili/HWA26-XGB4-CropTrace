import { beforeEach, describe, expect, it } from 'vitest';
import { INITIAL_APP_DATA } from '../../data/mockData';
import { TRANSLATIONS } from '../../data/translations';
import { extractBatchCode } from '../../features/buyer/BuyerVerificationPage';
import { haversineKm, resolveManualApLocation } from '../../utils/apLocation';
import { computeLineTotal, filterNotificationsForRole, formatDateShort, formatINR, perKgToPerQuintal } from '../../utils/format';
import { isOnboardingCompleted, markOnboardingCompleted } from '../../components/OnboardingGuideModal';
import { hasVoiceForLang, isSpeaking, pickBestVoice, speak, speakText, stop } from '../../utils/speakText';
import { buildPickupQueueItems } from '../supabaseDataService';
import {
  loadBatchRatings,
  saveBatchRating,
  saveBuyerIssueReport,
  summarizeBatchRatings,
} from '../../utils/buyerFeedback';
import { computeQualityFairPrice } from '../../utils/qualityPricing';
import { checkRateLimit, guardRateLimit, resetRateLimit } from '../../utils/rateLimiter';
import {
  formatCropWithVariety,
  normalizeFarmerDistrict,
  translateDistrictText,
  translateIrrigation,
  translateNotificationItem,
  translateRoleOrStage,
  translateSoil,
} from '../../utils/translateData';
import { authService, parseAuthIdentifier } from '../authService';
import { farmService } from '../farmService';
import { marketService } from '../marketService';

function installMemoryStorage() {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
}

describe('CropTrace core logic & services', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('formats Indian Rupees and computes line totals accurately', () => {
    expect(computeLineTotal(500, 185)).toBe(92500);
    expect(formatINR(92500)).toBe('₹92,500');
    expect(perKgToPerQuintal(185)).toBe(18500);
    expect(computeLineTotal(-10, 100)).toBe(0);
  });

  it('seeds authentic Andhra Pradesh baseline stats', () => {
    const totalAcres = INITIAL_APP_DATA.lands.reduce((s, l) => s + l.areaAcres, 0);
    expect(totalAcres).toBe(4.5);
    expect(INITIAL_APP_DATA.crops.length).toBe(3);
    expect(INITIAL_APP_DATA.batches.length).toBe(8);
    expect(
      INITIAL_APP_DATA.diseaseReports.filter((d) => !d.resolved && d.severity !== 'Healthy').length
    ).toBe(1);
    expect(
      INITIAL_APP_DATA.requests.filter((r) => r.status === 'Pending' || r.status === 'Countered').length
    ).toBe(2);
  });

  it('supports farmer and buyer auth flows with validation and persistence', () => {
    const farmer = authService.demoLogin('farmer');
    expect(farmer.role).toBe('farmer');
    expect(authService.getCurrentUser()?.name).toBe('Ramesh Naidu');

    authService.logout();
    expect(authService.getCurrentUser()).toBeNull();

    const createdBuyer = authService.register({
      role: 'buyer',
      name: 'Coastal Agri Exports',
      district: 'Krishna District, Andhra Pradesh',
      identifier: 'desk@coastalagri.in',
      phone: '+91 98480 11223',
      password: 'password123',
    });
    expect(createdBuyer.role).toBe('buyer');
    expect(createdBuyer.phone).toBe('+91 98480 11223');
    expect(authService.getCurrentUser()?.name).toBe('Coastal Agri Exports');

    const pwdOk = authService.changePassword('password123', 'newpass123');
    expect(pwdOk.ok).toBe(true);

    const resetOk = authService.resetPassword('desk@coastalagri.in', 'resetpass123');
    expect(resetOk.ok).toBe(true);
    const reLoggedIn = authService.login({
      role: 'buyer',
      identifier: 'desk@coastalagri.in',
      password: 'resetpass123',
    });
    expect(reLoggedIn.name).toBe('Coastal Agri Exports');
  });

  it('creates lands, crops, disease reports, and harvest batches with QR timelines', async () => {
    const withLand = farmService.addLand(INITIAL_APP_DATA, {
      name: 'South Borewell Plot',
      surveyNo: '155/B',
      areaAcres: 1.5,
      village: 'Anakapalli',
      district: 'Guntur District, Andhra Pradesh',
      soilType: 'Black Cotton',
      irrigationType: 'Drip',
      photos: ['/images/land-plot-1.jpg'],
      documents: [],
    });
    expect(withLand.lands.length).toBe(INITIAL_APP_DATA.lands.length + 1);

    const withCrop = farmService.addCrop(withLand, {
      name: 'Guntur Sannam Chilli',
      variety: 'Teja S17',
      landId: withLand.lands[0].id,
      sowingDate: '2026-11-10',
      expectedHarvestDate: '2027-03-15',
      status: 'Growing',
      areaAcres: 1.5,
    });
    expect(withCrop.crops.length).toBe(INITIAL_APP_DATA.crops.length + 1);

    const withBatch = farmService.createHarvestBatch(withCrop, {
      cropId: 'CRP-201',
      quantityKg: 650,
      grade: 'Grade A',
      harvestDate: '2026-12-02',
      photos: [],
      notes: 'Clean sun-dried lot',
    });
    expect(withBatch.batches.length).toBe(INITIAL_APP_DATA.batches.length + 1);
    expect(withBatch.batches[0].timeline.length).toBeGreaterThanOrEqual(3);

    const pred = await farmService.analyzePlantImage('Guntur Sannam Chilli', 'leaf.jpg');
    expect(pred.confidence).toBeGreaterThan(80);
  });

  it('handles buyer bid, farmer counter-offer, acceptance into order, and status update', () => {
    const withBid = marketService.sendPurchaseRequest(INITIAL_APP_DATA, {
      listingId: 'LST-401',
      buyerId: 'USR-BUYER-1',
      buyerName: 'FreshMart Wholesale',
      buyerLocation: 'Vijayawada, AP',
      quantityKg: 200,
      offerPricePerKg: 180,
      note: 'Trial batch request',
    });
    const newReq = withBid.requests[0];
    expect(newReq.status).toBe('Pending');

    const withCounter = marketService.counterPurchaseRequest(
      withBid,
      newReq.id,
      188,
      'Grade A rate'
    );
    expect(withCounter.requests[0].status).toBe('Countered');
    expect(withCounter.requests[0].offerPricePerKg).toBe(188);

    const accepted = marketService.buyerAcceptCounterOffer(withCounter, newReq.id);
    expect(accepted.requests[0].status).toBe('Accepted');
    expect(accepted.orders[0].totalAmount).toBe(200 * 188);
    expect(accepted.orders[0].status).toBe('Confirmed');

    const listingAfter = accepted.listings.find((l) => l.id === 'LST-401');
    expect(listingAfter?.availableKg).toBe(1400 - 200);

    const delivered = marketService.updateOrderStatus(accepted, accepted.orders[0].id, 'Delivered');
    expect(delivered.orders[0].status).toBe('Delivered');
  });

  it('fixes Kakinada district, filters buyer notifications, and provides en/te/hi translations', () => {
    const kakinadaLand = INITIAL_APP_DATA.lands.find((l) => l.id === 'LND-102');
    expect(kakinadaLand?.district).toBe('Kakinada District, Andhra Pradesh');

    const buyerAlerts = filterNotificationsForRole(
      INITIAL_APP_DATA.notifications,
      true,
      'FreshMart Wholesale'
    );
    expect(buyerAlerts.every((n) => n.type === 'procurement' || n.type === 'order')).toBe(true);
    expect(buyerAlerts.some((n) => n.type === 'disease' || n.type === 'qr')).toBe(false);
    expect(buyerAlerts.length).toBe(1);

    expect(TRANSLATIONS.en.auth.farmer).toBe('Farmer');
    expect(TRANSLATIONS.te.auth.farmer).toBe('రైతు');
    expect(TRANSLATIONS.hi.auth.farmer).toBe('किसान');
    expect(TRANSLATIONS.te.topbar.namaste).toBe('నమస్తే');
    expect(TRANSLATIONS.hi.topbar.namaste).toBe('नमस्ते');

    expect(extractBatchCode('https://croptrace.in/trace/CT-104')).toBe('CT-104');
    expect(extractBatchCode('/trace/ct-103')).toBe('CT-103');
    expect(extractBatchCode('  ct-102  ')).toBe('CT-102');
  });

  it('parses both email and 10-digit mobile identifiers and supports mobile auth', () => {
    expect(parseAuthIdentifier('farmer@example.com')).toEqual({
      kind: 'email',
      email: 'farmer@example.com',
      authEmail: 'farmer@example.com',
    });
    expect(parseAuthIdentifier('+91 98480 42156')).toEqual({
      kind: 'phone',
      digits: '9848042156',
      displayPhone: '+91 98480 42156',
      authEmail: '9848042156@phone.croptrace.app',
    });
    expect(parseAuthIdentifier('9848042156')).toEqual({
      kind: 'phone',
      digits: '9848042156',
      displayPhone: '9848042156',
      authEmail: '9848042156@phone.croptrace.app',
    });
    expect(parseAuthIdentifier('12345').kind).toBe('invalid');

    const mobileFarmer = authService.register({
      role: 'farmer',
      name: 'Venkatesh Rao',
      district: 'Guntur District',
      identifier: '+91 99887 76655',
      password: 'password123',
    });
    expect(mobileFarmer.phone).toBe('+91 99887 76655');
    expect(mobileFarmer.email).toBe('');

    const signedIn = authService.login({
      role: 'farmer',
      identifier: '9988776655',
      password: 'password123',
    });
    expect(signedIn.name).toBe('Venkatesh Rao');
  });

  it('resolves AP PIN/districts, computes Haversine distance, and records buyer payments', () => {
    const guntur = resolveManualApLocation('522001');
    const vijayawada = resolveManualApLocation('Vijayawada');
    expect(guntur?.label).toContain('Guntur');
    expect(vijayawada?.label).toBe('Vijayawada');
    expect(resolveManualApLocation('999999')).toBeNull();
    if (guntur && vijayawada) {
      const km = Math.round(haversineKm(guntur.lat, guntur.lng, vijayawada.lat, vijayawada.lng));
      expect(km).toBeGreaterThan(20);
      expect(km).toBeLessThan(60);
    }

    const paid = marketService.recordOrderPayment(
      INITIAL_APP_DATA,
      'ORD-602',
      'Online UPI / NetBanking',
      'CTPAY-TEST-001'
    );
    const updatedOrder = paid.orders.find((o) => o.id === 'ORD-602');
    expect(updatedOrder?.paymentStatus).toBe('Paid');
    expect(updatedOrder?.paymentTxnId).toBe('CTPAY-TEST-001');

    const cod = marketService.recordOrderPayment(INITIAL_APP_DATA, 'ORD-602', 'Pay on Delivery');
    expect(cod.orders.find((o) => o.id === 'ORD-602')?.paymentStatus).toBe(
      'Pay on Delivery Scheduled'
    );
  });

  it('strictly filters notifications by targetRole across all 4 roles without cross-role leaks', () => {
    for (const role of ['farmer', 'buyer', 'transporter', 'admin'] as const) {
      const items = filterNotificationsForRole(INITIAL_APP_DATA.notifications, role);
      expect(items.length).toBeGreaterThan(0);
      expect(items.every((n) => n.targetRole === role)).toBe(true);
      expect(
        items.every((n) => !n.link || n.link.startsWith(`/${role}/`) || n.link.startsWith('/trace/'))
      ).toBe(true);
    }
  });

  it('enforces sliding-window 429 rate limiting and logs blocked events gracefully', () => {
    resetRateLimit('test-bid');
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(checkRateLimit('test-bid', 5, 10_000, t0 + i * 100).allowed).toBe(true);
    }
    const blocked = checkRateLimit('test-bid', 5, 10_000, t0 + 600);
    expect(blocked.allowed).toBe(false);
    expect(blocked.status).toBe(429);
    expect(blocked.error).toContain('Too Many Requests');

    // Window expiry restores access
    expect(checkRateLimit('test-bid', 5, 10_000, t0 + 10_500).allowed).toBe(true);

    // guardRateLimit logs blocked 429 events gracefully to local audit log
    resetRateLimit('test-guard');
    for (let i = 0; i < 5; i += 1) guardRateLimit('test-guard', { userName: 'Tester', userRole: 'buyer' });
    const guardBlocked = guardRateLimit('test-guard', { userName: 'Tester', userRole: 'buyer' });
    expect(guardBlocked.status).toBe(429);
    const savedLogs = JSON.parse(localStorage.getItem('croptrace_audit_logs_v1') || '[]') as Array<{ action: string }>;
    expect(savedLogs.some((l) => l.action === 'RATE_LIMIT_429_TEST-GUARD')).toBe(true);
  });

  it('computes quality-based fair pricing, supports delete actions, and keeps unique listing batch IDs', () => {
    const gradeA = computeQualityFairPrice(170, 'Grade A');
    expect(gradeA.minFairPerKg).toBe(187);
    expect(gradeA.maxFairPerKg).toBe(190);
    expect(gradeA.recommendedFairPerKg).toBe(190);

    const gradeB = computeQualityFairPrice(170, 'Grade B');
    expect(gradeB.recommendedFairPerKg).toBe(170);

    const gradeC = computeQualityFairPrice(100, 'Grade C');
    expect(gradeC.minFairPerKg).toBe(85);
    expect(gradeC.maxFairPerKg).toBe(90);

    const afterCropDel = farmService.deleteCrop(INITIAL_APP_DATA, 'CRP-201');
    expect(afterCropDel.crops.some((c) => c.id === 'CRP-201')).toBe(false);

    const afterBatchDel = farmService.deleteHarvestBatch(INITIAL_APP_DATA, 'CT-104');
    expect(afterBatchDel.batches.some((b) => b.id === 'CT-104')).toBe(false);
    expect(afterBatchDel.listings.some((l) => l.batchId === 'CT-104')).toBe(false);

    const afterListDel = marketService.deleteListing(INITIAL_APP_DATA, 'LST-401');
    expect(afterListDel.listings.some((l) => l.id === 'LST-401')).toBe(false);

    const batchIds = INITIAL_APP_DATA.listings.map((l) => l.batchId);
    expect(new Set(batchIds).size).toBe(batchIds.length);
  });

  it('saves verified buyer batch ratings and quality issue reports with RPT-2026 IDs', () => {
    const initial = loadBatchRatings();
    expect(initial.length).toBeGreaterThanOrEqual(2);

    const updated = saveBatchRating({
      batchId: 'CT-102',
      buyerName: 'FreshMart Wholesale',
      stars: 5,
      comment: 'Clean kapas staple length verified at pickup.',
    });
    const summary = summarizeBatchRatings(updated, 'CT-102');
    expect(summary.avg).toBe(5);
    expect(summary.count).toBe(1);

    const { report } = saveBuyerIssueReport({
      batchId: 'CT-104',
      buyerName: 'FreshMart Wholesale',
      issueType: 'Quality Mismatch',
      description: 'Moisture measured higher than declared.',
    });
    expect(report.id).toMatch(/^RPT-2026-\d{4}$/);
  });

  it('provides R5 en/te/hi translations, safe speech fallback, and onboarding persistence', async () => {
    for (const code of ['en', 'te', 'hi'] as const) {
      const dict = TRANSLATIONS[code];
      expect(dict.voice.listen).toBeTruthy();
      expect(dict.onboarding.steps).toHaveLength(5);
      expect(dict.fairIncome.chooseProduce).toBeTruthy();
      expect(dict.transporter.pickupQueueTitle).toBeTruthy();
      expect(dict.admin.tamperTestBtn).toBeTruthy();
      expect(dict.extra.submitPurchaseRequest).toBeTruthy();
    }

    const speech = speakText('నమస్తే', 'te');
    expect(speech.supported).toBe(false);

    // Voice selection prefers exact locale and never falls back to English for te/hi
    const fakeVoices = [
      { lang: 'en-US', name: 'English US' },
      { lang: 'hi-IN', name: 'Google हिन्दी' },
    ] as SpeechSynthesisVoice[];
    expect(pickBestVoice(fakeVoices, 'hi')?.lang).toBe('hi-IN');
    expect(pickBestVoice(fakeVoices, 'te')).toBeUndefined();

    // Localized date formatting and complete R5 keys
    expect(formatDateShort('2026-12-01', 'en')).toContain('2026');
    expect(formatDateShort('2026-12-01', 'te')).toBeTruthy();
    expect(formatDateShort('2026-12-01', 'hi')).toBeTruthy();
    for (const code of ['en', 'te', 'hi'] as const) {
      expect(TRANSLATIONS[code].statuses.Resolved).toBeTruthy();
      expect(TRANSLATIONS[code].diseases['Early Aphid Curl']).toBeTruthy();
      expect(TRANSLATIONS[code].diseases['Healthy Canopy — No Infection']).toBeTruthy();
      expect(TRANSLATIONS[code].fairIncome.stageFarmGate).toBeTruthy();
      expect(TRANSLATIONS[code].voice.noOsVoice).toBeTruthy();
      expect(TRANSLATIONS[code].voiceScripts.onboardingSteps).toHaveLength(5);
      expect(TRANSLATIONS[code].voiceScripts.landing).toBeTruthy();
      expect(TRANSLATIONS[code].voiceScripts.integrityCheck).toBeTruthy();
      if (code === 'te' || code === 'hi') {
        expect(/[A-Za-z]/.test(TRANSLATIONS[code].voiceScripts.landing)).toBe(false);
        expect(TRANSLATIONS[code].voiceScripts.onboardingSteps.every((s) => !/[A-Za-z]/.test(s))).toBe(true);
      }
    }

    // Mock Web Speech API to verify rate=0.92, cancel(), and te-IN/hi-IN fallback without English substitution
    const spoken: Array<{ lang: string; rate: number; voice?: SpeechSynthesisVoice }> = [];
    let cancelled = 0;
    const mockVoices = [
      { lang: 'en-US', name: 'English US' },
      { lang: 'en-IN', name: 'English India' },
      { lang: 'hi-IN', name: 'Google हिन्दी' },
    ] as SpeechSynthesisVoice[];
    const listeners = new Map<string, () => void>();
    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      rate = 1;
      voice?: SpeechSynthesisVoice;
      constructor(text: string) {
        this.text = text;
      }
    };
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      speechSynthesis: {
        speaking: false,
        getVoices: () => mockVoices,
        cancel: () => {
          cancelled += 1;
        },
        speak: (u: { lang: string; rate: number; voice?: SpeechSynthesisVoice }) => {
          spoken.push({ lang: u.lang, rate: u.rate, voice: u.voice });
        },
        addEventListener: (ev: string, fn: () => void) => listeners.set(ev, fn),
        removeEventListener: (ev: string) => listeners.delete(ev),
      },
    };

    expect(await hasVoiceForLang('en')).toBe(true);
    expect(await hasVoiceForLang('hi')).toBe(true);
    expect(await hasVoiceForLang('te')).toBe(false);

    let missingNotified = false;
    const teRes = speak('నమస్తే', 'te', { onMissingVoice: () => { missingNotified = true; } });
    expect(teRes.supported).toBe(true);
    expect(teRes.speaking).toBe(true);
    expect(teRes.missingVoice).toBe(true);
    expect(missingNotified).toBe(true);
    expect(cancelled).toBeGreaterThanOrEqual(1);
    expect(spoken[0].lang).toBe('te-IN');
    expect(spoken[0].rate).toBe(0.92);
    expect(spoken[0].voice).toBeUndefined();
    expect(isSpeaking()).toBe(true);
    stop();
    expect(isSpeaking()).toBe(false);

    delete (globalThis as unknown as { window?: unknown }).window;
    delete (globalThis as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;

    // Transporter pickup queue matches active non-Delivered orders count
    const activeOrders = INITIAL_APP_DATA.orders.filter((o) => o.status !== 'Delivered');
    const pickupItems = buildPickupQueueItems(activeOrders, INITIAL_APP_DATA.listings, INITIAL_APP_DATA.lands, []);
    expect(pickupItems.length).toBe(activeOrders.length);
    expect(pickupItems.every((p) => p.status !== 'Delivered')).toBe(true);

    expect(isOnboardingCompleted()).toBe(false);
    markOnboardingCompleted();
    expect(isOnboardingCompleted()).toBe(true);
  });

  it('translates DB seeds, roles, districts, crop varieties, and notifications across EN/TE/HI', () => {
    expect(translateSoil('Red Soil', 'te')).toBe('ఎర్ర నేల');
    expect(translateIrrigation('Drip + Canal', 'hi')).toBe('ड्रिप + नहर');
    expect(translateRoleOrStage('aggregator', 'te')).toBe('అగ్రిగేటర్');
    expect(translateDistrictText('Anakapalli District, Andhra Pradesh', 'hi')).toContain('अनकापल्ली');
    expect(normalizeFarmerDistrict('Anakapalli, Andhra Pradesh', 'Guntur District, Andhra Pradesh')).toBe(
      'Anakapalli District, Andhra Pradesh'
    );
    expect(
      formatCropWithVariety(
        'BPT-5204 Sona Masoori Paddy',
        'BPT-5204',
        (s) => s,
        (s) => s
      )
    ).toBe('BPT-5204 Sona Masoori Paddy');

    const ntf = INITIAL_APP_DATA.notifications[0];
    const teNtf = translateNotificationItem(ntf, 'te');
    expect(teNtf.title).not.toBe(ntf.title);
    expect(teNtf.timestamp).not.toContain('Today');
  });
});
