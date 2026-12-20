import { useState } from 'react';
import { ArrowRight, Eye, QrCode, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { Modal } from '../../components/Modal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { OrderStatus } from '../../data/types';
import { ORDER_FLOW } from '../../services/marketService';
import { formatDateShort, formatINR, formatNumberIN } from '../../utils/format';
import { formatCropWithVariety, translateDistrictText, translatePaymentMethod } from '../../utils/translateData';

export function OrdersPage() {
  const { data, updateOrderStatus } = useAppData();
  const { lang, t, tCrop, tVariety, tStatus, tBuyer } = useLanguage();
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const selectedOrder = selectedOrderId
    ? data.orders.find((o) => o.id === selectedOrderId) ?? null
    : null;

  const activeOrders = data.orders.filter((o) => o.status !== 'Delivered');
  const deliveredOrders = data.orders.filter((o) => o.status === 'Delivered');
  const totalSalesRevenue = deliveredOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  const nextStatusFor = (status: OrderStatus): OrderStatus | null => {
    const idx = ORDER_FLOW.indexOf(status);
    return idx >= 0 && idx < ORDER_FLOW.length - 1 ? ORDER_FLOW[idx + 1] : null;
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
              {t.pages.orders.title}
            </h1>
            <p className="text-sm text-[#4B5563]">
              {t.pages.orders.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <PageVoiceButton text={t.voiceScripts.orders} />
          <div className="rounded-xl bg-[#DCFCE7] px-4 py-2.5 text-right">
            <p className="text-[11px] font-semibold uppercase text-[#166534]">{t.pages.orders.deliveredSales}</p>
            <p className="font-heading text-lg font-extrabold text-[#166534] tabular-nums">
              {formatINR(totalSalesRevenue)}
            </p>
          </div>
        </div>
      </div>

      {/* Active Orders */}
      <section className="space-y-3">
        <h2 className="font-heading text-lg font-bold text-[#111827]">
          {t.pages.orders.activeOrders} ({activeOrders.length})
        </h2>

        {activeOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-8 text-center text-sm text-[#4B5563]">
            {t.pages.orders.noActive}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeOrders.map((order) => {
              const nextStatus = nextStatusFor(order.status);
              return (
                <article
                  key={order.id}
                  className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#4B5563]">
                        <span className="font-mono">{order.id}</span> • {t.pages.orders.lot}{' '}
                        <span className="font-mono">{order.batchId}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={order.status} />
                        <StatusBadge status={order.paymentStatus ?? 'Payment Pending'} />
                      </div>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-bold text-[#111827]">
                      {tBuyer(order.buyerName)}
                    </h3>
                    <p className="text-xs font-semibold text-[#166534]">
                      {formatCropWithVariety(order.cropName, order.variety, tCrop, tVariety)}
                    </p>
                    <p className="mt-2 text-sm font-medium text-[#111827] tabular-nums">
                      {formatNumberIN(order.quantityKg)} {t.units.kg} × {formatINR(order.pricePerKg)}/{t.units.kg} •{' '}
                      <strong>{formatINR(order.totalAmount)}</strong>
                    </p>
                    {order.paymentTxnId && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#D1FAE5]/60 px-2.5 py-1 text-[11px] font-semibold text-[#047857]">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {t.pages.orders.txnPrefix}: <span className="font-mono">{order.paymentTxnId}</span>
                      </p>
                    )}
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#4B5563]">
                      <Truck className="h-3.5 w-3.5 text-[#166534]" />
                      {translateDistrictText(order.deliveryAddress, lang)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8E2] pt-3">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(order.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-2 text-xs font-semibold text-[#111827]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t.pages.orders.detailsBtn}
                    </button>

                    {nextStatus && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, nextStatus)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-3.5 py-2 text-xs font-bold text-white transition"
                      >
                        {t.pages.orders.markPrefix} {tStatus(nextStatus)}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Sales History */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-[#111827]">
            {t.pages.orders.salesHistory} ({deliveredOrders.length})
          </h2>
          <PageVoiceButton text={t.voiceScripts.salesHistory} />
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F1F5F1] text-[#4B5563] uppercase">
              <tr>
                <th className="px-3 py-2.5 rounded-l-lg">{t.pages.orders.colOrder}</th>
                <th className="px-3 py-2.5">{t.pages.orders.colBuyer}</th>
                <th className="px-3 py-2.5">{t.pages.orders.colCropLot}</th>
                <th className="px-3 py-2.5">{t.pages.orders.colBilling}</th>
                <th className="px-3 py-2.5">{t.pages.orders.colDelivered}</th>
                <th className="px-3 py-2.5 rounded-r-lg">{t.pages.orders.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E2]">
              {deliveredOrders.map((order) => (
                <tr key={order.id}>
                  <td className="px-3 py-3 font-mono font-bold text-[#111827]">{order.id}</td>
                  <td className="px-3 py-3 font-semibold text-[#111827]">{tBuyer(order.buyerName)}</td>
                  <td className="px-3 py-3 text-[#4B5563]">
                    {tCrop(order.cropName)} ({order.batchId})
                  </td>
                  <td className="px-3 py-3 font-semibold text-[#166534] tabular-nums">
                    {formatNumberIN(order.quantityKg)} {t.units.kg} × {formatINR(order.pricePerKg)} ={' '}
                    {formatINR(order.totalAmount)}
                  </td>
                  <td className="px-3 py-3 text-[#4B5563]">{formatDateShort(order.updatedAt, lang)}</td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(order.id)}
                      className="font-semibold text-[#166534] hover:underline"
                    >
                      {t.pages.orders.viewSummary}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Order Details Modal (portaled for full-screen blur) */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrderId(null)}
        title={selectedOrder ? `${t.pages.orders.orderLabel} ${selectedOrder.id}` : t.pages.orders.orderDetailsTitle}
        subtitle={selectedOrder ? tBuyer(selectedOrder.buyerName) : undefined}
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={selectedOrder.status} />
                <StatusBadge status={selectedOrder.paymentStatus ?? 'Payment Pending'} />
              </div>
              <Link
                to={`/trace/${selectedOrder.batchId}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline"
              >
                <QrCode className="h-3.5 w-3.5" />
                {t.pages.orders.batchLabel} {selectedOrder.batchId}
              </Link>
            </div>

            <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.orders.cropLabel}</span>
                <strong className="text-[#111827]">
                  {formatCropWithVariety(selectedOrder.cropName, selectedOrder.variety, tCrop, tVariety)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.orders.qtyLabel}</span>
                <strong className="tabular-nums">{formatNumberIN(selectedOrder.quantityKg)} {t.units.kg}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.orders.agreedRateLabel}</span>
                <strong className="tabular-nums">{formatINR(selectedOrder.pricePerKg)}/{t.units.kg}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">{t.pages.orders.mandiBenchmarkLabel}</span>
                <strong className="text-[#2563EB] tabular-nums">
                  {formatINR(selectedOrder.mandiRefPerKg)}/{t.units.kg}
                </strong>
              </div>
              {selectedOrder.paymentMethod && (
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">{t.pages.orders.paymentMethodLabel}</span>
                  <strong className="text-[#111827]">{translatePaymentMethod(selectedOrder.paymentMethod, lang)}</strong>
                </div>
              )}
              {selectedOrder.paymentTxnId && (
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">{t.pages.orders.txnIdLabel}</span>
                  <strong className="font-mono text-[#047857]">{selectedOrder.paymentTxnId}</strong>
                </div>
              )}
              <div className="border-t border-[#E2E8E2] pt-2 flex justify-between text-sm">
                <span className="font-bold text-[#111827]">{t.pages.orders.totalSettlementLabel}</span>
                <strong className="font-heading text-base font-extrabold text-[#166534] tabular-nums">
                  {formatINR(selectedOrder.totalAmount)}
                </strong>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111827] mb-2">{t.pages.orders.updateStageLabel}</p>
              <div className="grid grid-cols-2 gap-2">
                {ORDER_FLOW.map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => updateOrderStatus(selectedOrder.id, step)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                      selectedOrder.status === step
                        ? 'border-[#166534] bg-[#166534] text-white'
                        : 'border-[#E2E8E2] bg-[#F8FAF8] text-[#111827] hover:bg-[#F1F5F1]'
                    }`}
                  >
                    {tStatus(step)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
