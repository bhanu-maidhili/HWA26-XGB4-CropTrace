import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Package,
  QrCode,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { Modal } from '../../components/Modal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Order, PaymentMethod } from '../../data/types';
import { handoverService } from '../../services/handoverService';
import { formatDateShort, formatINR, formatNumberIN } from '../../utils/format';
import { BatchHandover } from '../../utils/hashChain';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import {
  formatCropWithVariety,
  translateDistrictText,
  translateKnownText,
  translatePaymentMethod,
} from '../../utils/translateData';

export function BuyerOrders() {
  const { data, payForOrder } = useAppData();
  const { user } = useAuth();
  const { lang, t, tCrop, tVariety } = useLanguage();
  const [invoiceOrderId, setInvoiceOrderId] = useState<string | null>(null);
  const [payOrderId, setPayOrderId] = useState<string | null>(null);
  const [trackOrderId, setTrackOrderId] = useState<string | null>(null);
  const [trackHandovers, setTrackHandovers] = useState<BatchHandover[]>([]);
  const [trackLoading, setTrackLoading] = useState(false);
  const [ordersFilter, setOrdersFilter] = useState<'active' | 'all'>('all');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('Online UPI / NetBanking');
  const [paymentSuccess, setPaymentSuccess] = useState<string>('');
  const [receiptData, setReceiptData] = useState<{
    orderId: string;
    batchId: string;
    cropName: string;
    farmerName: string;
    amount: number;
    method: PaymentMethod;
    statusLabel: string;
    txnId: string;
    timestamp: string;
  } | null>(null);

  const myOrders = data.orders.filter(
    (o) => o.buyerId === user?.id || o.buyerName === user?.name
  );
  const activeOrders = myOrders.filter((o) => o.status !== 'Delivered');
  const pastOrders = myOrders.filter((o) => o.status === 'Delivered');
  const pendingPaymentOrders = myOrders.filter(
    (o) => (o.paymentStatus ?? 'Payment Pending') === 'Payment Pending'
  );

  const invoiceOrder: Order | null = invoiceOrderId
    ? myOrders.find((o) => o.id === invoiceOrderId) ?? null
    : null;
  const payOrder: Order | null = payOrderId
    ? myOrders.find((o) => o.id === payOrderId) ?? null
    : null;
  const trackOrder: Order | null = trackOrderId
    ? myOrders.find((o) => o.id === trackOrderId) ?? null
    : null;

  useEffect(() => {
    let active = true;
    if (!trackOrder) {
      setTrackHandovers([]);
      setTrackLoading(false);
      return;
    }
    setTrackLoading(true);
    handoverService
      .fetchHandoversForBatch(trackOrder.batchId)
      .then((rows) => {
        if (active) setTrackHandovers(rows);
      })
      .finally(() => {
        if (active) setTrackLoading(false);
      });
    return () => {
      active = false;
    };
  }, [trackOrder?.batchId]);

  const openPayModal = (order: Order) => {
    setSelectedMethod('Online UPI / NetBanking');
    setInvoiceOrderId(null);
    setPayOrderId(order.id);
  };

  const handleConfirmPayment = () => {
    if (!payOrder) return;
    const res = payForOrder(payOrder.id, selectedMethod);
    const txnId = res.txnId || `TXN-CT-2026-${Date.now().toString().slice(-4)}`;
    const statusLabel = res.paymentStatus === 'Paid' ? 'Paid' : 'COD Scheduled';
    setPayOrderId(null);
    setReceiptData({
      orderId: payOrder.id,
      batchId: payOrder.batchId,
      cropName: payOrder.cropName,
      farmerName: payOrder.farmerName,
      amount: payOrder.totalAmount,
      method: selectedMethod,
      statusLabel,
      txnId,
      timestamp: new Date().toLocaleString('en-IN'),
    });
    setPaymentSuccess(
      `${statusLabel} for Order ${payOrder.id} (${formatINR(payOrder.totalAmount)}). Transaction ID: ${txnId}`
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <BackToDashboard />
            <button
              type="button"
              onClick={() => {
                setOrdersFilter((prev) => (prev === 'all' ? 'active' : 'all'));
                document.getElementById('my-orders-section')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                ordersFilter === 'active'
                  ? 'border-[#166534] bg-[#166534] text-white'
                  : 'border-[#166534]/30 bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]'
              }`}
            >
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {t.pages.buyerOrders.myOrders} ({ordersFilter === 'active' ? activeOrders.length : myOrders.length})
              </span>
            </button>
          </div>
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
              {t.pages.buyerOrders.title}
            </h1>
            <p className="text-sm text-[#4B5563]">
              {t.pages.buyerOrders.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.buyerOrders} />
          <Link
            to="/buyer/marketplace"
            className="inline-flex min-h-[42px] items-center rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition"
          >
            {t.pages.buyerOrders.sourceMore}
          </Link>
        </div>
      </div>

      {paymentSuccess && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#047857]/30 bg-[#D1FAE5] px-4 py-3 text-xs sm:text-sm font-semibold text-[#047857]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {paymentSuccess}
          </span>
          <button
            type="button"
            aria-label="Dismiss payment confirmation"
            onClick={() => setPaymentSuccess('')}
            className="p-1 rounded-lg hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {pendingPaymentOrders.length > 0 && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FEF3C7] px-4 py-3.5 text-xs text-[#92400E]"
        >
          <div className="flex items-start gap-2.5">
            <CreditCard className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#92400E]">
                {t.pages.buyerOrders.paymentPendingPrefix} {pendingPaymentOrders.length}{' '}
                {pendingPaymentOrders.length === 1
                  ? t.pages.buyerOrders.confirmedOrderSingular
                  : t.pages.buyerOrders.confirmedOrderPlural}
              </p>
              <p className="mt-0.5 text-[#92400E]/90">
                {t.pages.buyerOrders.paymentBannerSub}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openPayModal(pendingPaymentOrders[0])}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition self-start sm:self-center"
          >
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            {t.pages.buyerOrders.proceedToPay}
          </button>
        </div>
      )}

      {myOrders.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8E2] bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-[#4B5563]">{t.pages.buyerOrders.empty}</p>
          <Link
            to="/buyer/marketplace"
            className="mt-4 inline-flex rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
          >
            {t.pages.buyerOrders.exploreMarket}
          </Link>
        </div>
      ) : (
        <>
          <section id="my-orders-section" className="space-y-3">
            <h2 className="font-heading text-lg font-bold text-[#111827]">
              {ordersFilter === 'active'
                ? `${t.pages.buyerOrders.activeOrders} (${activeOrders.length})`
                : `${t.pages.buyerOrders.myOrders} (${myOrders.length})`}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(ordersFilter === 'active' ? activeOrders : myOrders).map((order) => {
                const payStatus = order.paymentStatus ?? 'Payment Pending';
                return (
                  <div
                    key={order.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setTrackOrderId(order.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setTrackOrderId(order.id);
                      }
                    }}
                    className="cursor-pointer rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-[#166534]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#4B5563]">
                          {order.id} • {t.pages.buyerOrders.batch} {order.batchId}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={order.status} />
                          <StatusBadge status={payStatus} />
                        </div>
                      </div>

                      <h3 className="mt-2 font-heading text-lg font-bold text-[#111827]">
                        {formatCropWithVariety(order.cropName, order.variety, tCrop, tVariety)}
                      </h3>
                      <p className="text-xs text-[#4B5563]">
                        {t.pages.buyerOrders.farmer}: <span className="font-semibold text-[#111827]">{order.farmerName}</span> •{' '}
                        {t.pages.buyerOrders.ordered} {formatDateShort(order.orderedAt, lang)}
                      </p>

                      <div className="mt-4 rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3.5 flex items-center justify-between">
                        <div className="text-xs text-[#4B5563] tabular-nums">
                          {formatNumberIN(order.quantityKg)} {t.units.kg} × {formatINR(order.pricePerKg)}/{t.units.kg}
                        </div>
                        <div className="font-heading text-lg font-extrabold text-[#166534] tabular-nums">
                          {formatINR(order.totalAmount)}
                        </div>
                      </div>

                      {order.paymentTxnId && (
                        <p className="mt-2.5 text-[11px] font-semibold text-[#047857] bg-[#D1FAE5]/60 rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t.pages.buyerOrders.txnIdLabel}: <span className="font-mono">{order.paymentTxnId}</span> (
                          {order.paymentMethod ? translatePaymentMethod(order.paymentMethod, lang) : ''})
                        </p>
                      )}

                      <p className="mt-3 flex items-center gap-1.5 text-xs text-[#4B5563]">
                        <Truck className="h-3.5 w-3.5 text-[#166534]" />
                        {translateDistrictText(order.deliveryAddress, lang)}
                      </p>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8E2] pt-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {(payStatus === 'Payment Pending' || order.status === 'Confirmed') && payStatus !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() => openPayModal(order)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-3.5 py-2 text-xs font-bold text-white transition"
                          >
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            {t.pages.buyerOrders.proceedToPay}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTrackOrderId(order.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/30 bg-[#DCFCE7]/50 hover:bg-[#DCFCE7] px-3 py-2 text-xs font-bold text-[#166534] transition"
                        >
                          <span>{t.pages.buyerOrders.trackOrder}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvoiceOrderId(order.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-2 text-xs font-semibold text-[#111827]"
                        >
                          <ReceiptText className="h-3.5 w-3.5" />
                          {t.pages.buyerOrders.billingSummary}
                        </button>
                      </div>
                      <Link
                        to={`/trace/${order.batchId}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] hover:bg-[#DCFCE7]/80 px-3.5 py-2 text-xs font-bold text-[#166534] transition"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        {t.pages.buyerOrders.originQr}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {pastOrders.length > 0 && (
            <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm">
              <h2 className="font-heading text-lg font-bold text-[#111827]">
                {t.pages.buyerOrders.purchaseHistory} ({pastOrders.length})
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F1F5F1] text-[#4B5563] uppercase">
                    <tr>
                      <th className="px-3 py-2.5 rounded-l-lg">{t.pages.buyerOrders.orderCol}</th>
                      <th className="px-3 py-2.5">{t.pages.buyerOrders.farmerCropCol}</th>
                      <th className="px-3 py-2.5">{t.pages.buyerOrders.itemizedTotalCol}</th>
                      <th className="px-3 py-2.5">{t.pages.buyerOrders.deliveredCol}</th>
                      <th className="px-3 py-2.5 rounded-r-lg">{t.pages.buyerOrders.actionsCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8E2]">
                    {pastOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="px-3 py-3 font-mono font-bold text-[#111827]">{order.id}</td>
                        <td className="px-3 py-3 text-[#111827]">
                          <strong>{tCrop(order.cropName)}</strong> • {order.farmerName}
                        </td>
                        <td className="px-3 py-3 font-semibold text-[#166534] tabular-nums">
                          {formatNumberIN(order.quantityKg)} {t.units.kg} × {formatINR(order.pricePerKg)} ={' '}
                          {formatINR(order.totalAmount)}
                        </td>
                        <td className="px-3 py-3 text-[#4B5563]">{formatDateShort(order.updatedAt, lang)}</td>
                        <td className="px-3 py-3 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setInvoiceOrderId(order.id)}
                            className="font-semibold text-[#166534] hover:underline"
                          >
                            {t.pages.buyerOrders.invoiceShort}
                          </button>
                          <Link
                            to={`/trace/${order.batchId}`}
                            className="font-semibold text-[#2563EB] hover:underline"
                          >
                            {t.pages.buyerOrders.originQr}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {/* Itemized Billing / Invoice Summary Modal */}
      <Modal
        open={Boolean(invoiceOrder)}
        onClose={() => setInvoiceOrderId(null)}
        title={invoiceOrder ? `${t.pages.buyerOrders.billingSummary} — ${invoiceOrder.id}` : t.pages.buyerOrders.billingSummary}
        subtitle={
          invoiceOrder
            ? `${t.pages.buyerOrders.farmer}: ${invoiceOrder.farmerName} • ${t.pages.buyerOrders.batch} ${invoiceOrder.batchId}`
            : undefined
        }
      >
        {invoiceOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={invoiceOrder.status} />
                <StatusBadge status={invoiceOrder.paymentStatus ?? 'Payment Pending'} />
              </div>
              <span className="text-xs text-[#4B5563]">
                {t.pages.buyerOrders.ordered} {formatDateShort(invoiceOrder.orderedAt, lang)}
              </span>
            </div>

            <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.produceLabel}</span>
                <strong className="text-[#111827]">
                  {formatCropWithVariety(invoiceOrder.cropName, invoiceOrder.variety, tCrop, tVariety)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.qtyLabel}</span>
                <strong className="tabular-nums">{formatNumberIN(invoiceOrder.quantityKg)} {t.units.kg}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.agreedRateLabel}</span>
                <strong className="tabular-nums">{formatINR(invoiceOrder.pricePerKg)}/{t.units.kg}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.mandiBenchmarkLabel}</span>
                <strong className="text-[#1D4ED8] tabular-nums">
                  {formatINR(invoiceOrder.mandiRefPerKg)}/{t.units.kg}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.deliveryDestLabel}</span>
                <strong className="text-right text-[#111827] max-w-[200px]">
                  {translateDistrictText(invoiceOrder.deliveryAddress, lang)}
                </strong>
              </div>
              {invoiceOrder.paymentMethod && (
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">{t.pages.buyerOrders.paymentMethodLabel}</span>
                  <strong className="text-[#111827]">{translatePaymentMethod(invoiceOrder.paymentMethod, lang)}</strong>
                </div>
              )}
              {invoiceOrder.paymentTxnId && (
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">{t.pages.buyerOrders.txnIdLabel}</span>
                  <strong className="font-mono text-[#047857]">{invoiceOrder.paymentTxnId}</strong>
                </div>
              )}
              <div className="border-t border-[#E2E8E2] pt-2.5 flex justify-between text-sm">
                <span className="font-bold text-[#111827]">{t.pages.buyerOrders.totalPayableLabel}</span>
                <strong className="font-heading text-base font-extrabold text-[#166534] tabular-nums">
                  {formatINR(invoiceOrder.totalAmount)}
                </strong>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {((invoiceOrder.paymentStatus ?? 'Payment Pending') === 'Payment Pending' ||
                (invoiceOrder.status === 'Confirmed' && invoiceOrder.paymentStatus !== 'Paid')) && (
                <button
                  type="button"
                  onClick={() => openPayModal(invoiceOrder)}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 px-4 text-xs font-bold text-white transition-all duration-200"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  {t.pages.buyerOrders.proceedToPay}
                </button>
              )}
              <Link
                to={`/trace/${invoiceOrder.batchId}`}
                className={`flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-bold transition-all duration-200 ${
                  (invoiceOrder.paymentStatus ?? 'Payment Pending') === 'Payment Pending'
                    ? 'border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] text-[#111827]'
                    : 'bg-[#166534] hover:bg-[#14532D] text-white'
                }`}
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {t.pages.buyerOrders.inspectOriginQr} ({invoiceOrder.batchId})
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Buyer Test Payment Choice Modal */}
      <Modal
        open={Boolean(payOrder)}
        onClose={() => setPayOrderId(null)}
        title={payOrder ? `${t.pages.buyerOrders.testPaymentTitle} — ${payOrder.id}` : t.pages.buyerOrders.testPaymentTitle}
        subtitle={
          payOrder
            ? `${tCrop(payOrder.cropName)} • ${t.pages.buyerOrders.farmer}: ${payOrder.farmerName}`
            : undefined
        }
      >
        {payOrder && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/70 px-3.5 py-2 text-xs font-semibold text-[#92400E]">
              {t.pages.buyerOrders.testModeNotice}
            </div>

            <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#4B5563]">
                {t.pages.buyerOrders.totalSettlementLabel}
              </span>
              <strong className="font-heading text-xl font-extrabold text-[#166534] tabular-nums">
                {formatINR(payOrder.totalAmount)}
              </strong>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#111827]">{t.pages.buyerOrders.choosePayMethod}</p>

              <button
                type="button"
                onClick={() => setSelectedMethod('Online UPI / NetBanking')}
                className={`w-full flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  selectedMethod === 'Online UPI / NetBanking'
                    ? 'border-[#166534] bg-[#DCFCE7]/50 ring-1 ring-[#166534]'
                    : 'border-[#E2E8E2] bg-white hover:bg-[#F8FAF8]'
                }`}
              >
                <span className="rounded-lg bg-[#DCFCE7] p-2 text-[#166534] shrink-0">
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#111827]">
                    {t.pages.buyerOrders.payOnlineTitle}
                  </p>
                  <p className="text-xs text-[#4B5563] mt-0.5">
                    {t.pages.buyerOrders.payOnlineDesc}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMethod('Pay on Delivery')}
                className={`w-full flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  selectedMethod === 'Pay on Delivery'
                    ? 'border-[#166534] bg-[#DCFCE7]/50 ring-1 ring-[#166534]'
                    : 'border-[#E2E8E2] bg-white hover:bg-[#F8FAF8]'
                }`}
              >
                <span className="rounded-lg bg-[#DBEAFE] p-2 text-[#1D4ED8] shrink-0">
                  <Banknote className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#111827]">
                    {t.pages.buyerOrders.codTitle}
                  </p>
                  <p className="text-xs text-[#4B5563] mt-0.5">
                    {t.pages.buyerOrders.codDesc}
                  </p>
                </div>
              </button>
            </div>

            <button
              type="button"
              onClick={handleConfirmPayment}
              className="w-full min-h-[44px] rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-sm font-bold text-white transition"
            >
              {selectedMethod === 'Online UPI / NetBanking'
                ? `${t.pages.buyerOrders.simPayPrefix} ${formatINR(payOrder.totalAmount)} ${t.pages.buyerOrders.simPaySuffix}`.trim()
                : t.pages.buyerOrders.confirmCodBtn}
            </button>
          </div>
        )}
      </Modal>

      {/* Interactive Track Order Modal */}
      <Modal
        open={Boolean(trackOrder)}
        onClose={() => setTrackOrderId(null)}
        title={trackOrder ? `${t.pages.buyerOrders.trackOrderTitle} — ${trackOrder.id}` : t.pages.buyerOrders.trackOrderTitle}
        subtitle={
          trackOrder
            ? `${tCrop(trackOrder.cropName)} (${trackOrder.batchId}) • ${formatNumberIN(trackOrder.quantityKg)} ${t.units.kg}`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {trackOrder && (() => {
          const payStatus = trackOrder.paymentStatus ?? 'Payment Pending';
          const payLabel =
            payStatus === 'Paid'
              ? t.pages.buyerOrders.paidLabel
              : payStatus === 'Pay on Delivery Scheduled'
              ? t.pages.buyerOrders.codScheduledLabel
              : t.pages.buyerOrders.pendingLabel;
          const aggStep = trackHandovers.find((h) => h.stage === 'aggregator');
          const trnStep = trackHandovers.find((h) => h.stage === 'transporter');
          const retStep = trackHandovers.find((h) => h.stage === 'retailer');

          const steps: Array<{
            title: string;
            done: boolean;
            subtitle: string;
            handover?: BatchHandover;
          }> = [
            {
              title: t.pages.buyerOrders.step1Placed,
              done: true,
              subtitle: `${t.pages.buyerOrders.ordered} ${formatDateShort(trackOrder.orderedAt, lang)} (${formatINR(trackOrder.totalAmount)})`,
            },
            {
              title: t.pages.buyerOrders.step2Accepted,
              done: true,
              subtitle: `${t.pages.buyerOrders.confirmedByPrefix} ${trackOrder.farmerName} @ ${formatINR(trackOrder.pricePerKg)}/${t.units.kg}`,
            },
            {
              title: `${t.pages.buyerOrders.step3Payment}: ${payLabel}`,
              done: payStatus !== 'Payment Pending',
              subtitle:
                payStatus === 'Paid'
                  ? `${t.pages.buyerOrders.settledViaPrefix} ${translatePaymentMethod(trackOrder.paymentMethod || 'Online UPI / NetBanking', lang)} (${trackOrder.paymentTxnId || t.statuses.Paid})`
                  : payStatus === 'Pay on Delivery Scheduled'
                  ? `${t.pages.buyerOrders.codScheduledDesc} (${trackOrder.paymentTxnId || 'COD'})`
                  : t.pages.buyerOrders.awaitingPayment,
            },
            {
              title: t.pages.buyerOrders.step4Aggregator,
              done: Boolean(aggStep) || trackOrder.status === 'Packed' || trackOrder.status === 'In Transit' || trackOrder.status === 'Delivered',
              subtitle: aggStep
                ? `${aggStep.handler_name} • ${translateDistrictText(aggStep.location, lang)}`
                : t.pages.buyerOrders.awaitingAggregator,
              handover: aggStep,
            },
            {
              title: t.pages.buyerOrders.step5Transporter,
              done: Boolean(trnStep) || trackOrder.status === 'In Transit' || trackOrder.status === 'Delivered',
              subtitle: trnStep
                ? `${trnStep.handler_name} • ${translateDistrictText(trnStep.location, lang)}`
                : t.pages.buyerOrders.awaitingTransporter,
              handover: trnStep,
            },
            {
              title: t.pages.buyerOrders.step6Retailer,
              done: Boolean(retStep) || trackOrder.status === 'Delivered',
              subtitle: retStep
                ? `${retStep.handler_name} • ${translateDistrictText(retStep.location, lang)}`
                : `${t.pages.buyerOrders.destinationPrefix}: ${translateDistrictText(trackOrder.deliveryAddress, lang)}`,
              handover: retStep,
            },
          ];

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={trackOrder.status} />
                  <StatusBadge status={payStatus} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {trackLoading && (
                    <span className="inline-flex items-center gap-1 text-[#4B5563]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#166534]" />
                      {t.pages.buyerOrders.syncingHandovers}
                    </span>
                  )}
                  <PageVoiceButton
                    text={`${trackOrder.id}, ${tCrop(trackOrder.cropName)}, ${trackOrder.batchId}, ${t.pages.buyerOrders.ordered} ${formatDateShort(trackOrder.orderedAt, lang)}. ${t.voiceScripts.trackOrderModal}`}
                  />
                </div>
              </div>

              <ol className="space-y-3 border-l-2 border-[#DCFCE7] pl-4 ml-1.5">
                {steps.map((step) => (
                  <li key={step.title} className="relative">
                    <span
                      className={`absolute -left-[25px] top-1 inline-flex h-4 w-4 items-center justify-center rounded-full text-white ${
                        step.done ? 'bg-[#166534]' : 'bg-[#D1D5DB]'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <strong className={step.done ? 'text-[#111827]' : 'text-[#4B5563]'}>
                          {step.title}
                        </strong>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            step.done ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#F1F5F1] text-[#6B7280]'
                          }`}
                        >
                          {step.done ? t.pages.buyerOrders.completedBadge : t.pages.buyerOrders.pendingBadge}
                        </span>
                      </div>
                      <p className="text-[#4B5563]">{step.subtitle}</p>
                      {step.handover && (
                        <div className="flex items-center gap-3 pt-1">
                          <img
                            src={resolvePhotoSrc(step.handover.photo_url)}
                            onError={onPhotoError}
                            alt={`${step.title}`}
                            className="h-14 w-20 rounded-lg object-cover border border-[#E2E8E2] bg-[#EEF2EE] shrink-0"
                          />
                          <div className="text-[11px] text-[#4B5563] space-y-0.5">
                            <p className="font-semibold text-[#166534] tabular-nums">
                              {t.pages.buyerOrders.stepRateLabel}: {formatINR(step.handover.price_per_kg)}/{t.units.kg}
                            </p>
                            {step.handover.notes && <p className="line-clamp-2">{translateKnownText(step.handover.notes, lang)}</p>}
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#E2E8E2]">
                <Link
                  to={`/buyer/verify?batch=${encodeURIComponent(trackOrder.batchId)}`}
                  onClick={() => setTrackOrderId(null)}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition"
                >
                  <ScanLine className="h-4 w-4" aria-hidden="true" />
                  {t.pages.buyerOrders.fullVerification} ({trackOrder.batchId})
                </Link>
                <Link
                  to={`/trace/${trackOrder.batchId}`}
                  onClick={() => setTrackOrderId(null)}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2 text-xs font-bold text-[#111827] transition"
                >
                  <QrCode className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                  {t.pages.buyerOrders.publicPassport}
                </Link>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Receipt Summary Modal */}
      <Modal
        open={Boolean(receiptData)}
        onClose={() => setReceiptData(null)}
        title={t.pages.buyerOrders.receiptTitle}
        subtitle={t.pages.buyerOrders.receiptSub}
      >
        {receiptData && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 rounded-xl bg-[#DCFCE7] border border-[#166534]/25 p-3.5">
              <CheckCircle2 className="h-5 w-5 text-[#166534] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-extrabold text-[#166534]">{receiptData.statusLabel}</p>
                <p className="text-xs text-[#14532D]">
                  {t.pages.buyerOrders.orderPrefix} {receiptData.orderId} • {t.pages.buyerOrders.batch} {receiptData.batchId}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.txnIdLabel}</span>
                <strong className="font-mono text-[#166534]">{receiptData.txnId}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.farmerCropCol}</span>
                <strong className="text-[#111827]">{tCrop(receiptData.cropName)} ({receiptData.farmerName})</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.paymentModeLabel}</span>
                <strong className="text-[#111827]">{translatePaymentMethod(receiptData.method, lang)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.buyerOrders.timestampLabel}</span>
                <strong className="text-[#111827]">{receiptData.timestamp}</strong>
              </div>
              <div className="border-t border-[#E2E8E2] pt-2 flex justify-between text-sm">
                <span className="font-bold text-[#111827]">{t.pages.buyerOrders.amountLabel}</span>
                <strong className="font-heading text-base font-extrabold text-[#166534] tabular-nums">
                  {formatINR(receiptData.amount)}
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReceiptData(null)}
              className="w-full min-h-[42px] rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-xs font-bold text-white transition"
            >
              {t.pages.buyerOrders.doneBtn}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
