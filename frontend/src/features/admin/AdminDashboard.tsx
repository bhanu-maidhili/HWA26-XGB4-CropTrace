import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Package, ScrollText, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatCard } from '../../components/StatCard';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { INITIAL_APP_DATA } from '../../data/mockData';
import { handoverService } from '../../services/handoverService';
import { BatchHandover, HashChainVerification, verifyHashChain } from '../../utils/hashChain';
import { translateStatusExtra } from '../../utils/translateData';

interface BatchHealthRow {
  batchId: string;
  cropName: string;
  stepsCount: number;
  verification: HashChainVerification;
}

export function AdminDashboard() {
  const { data } = useAppData();
  const { lang, t, tCrop } = useLanguage();
  const [rows, setRows] = useState<BatchHealthRow[]>([]);
  const [auditCount, setAuditCount] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([handoverService.fetchAllHandovers(), handoverService.fetchAuditLogs()]).then(
      async ([handovers, audits]) => {
        if (!active) return;
        setAuditCount(audits.length);

        const byBatch = new Map<string, BatchHandover[]>();
        for (const ho of handovers) {
          const list = byBatch.get(ho.batch_id) ?? [];
          list.push(ho);
          byBatch.set(ho.batch_id, list);
        }

        const knownBatches = data.batches.length > 0 ? data.batches : INITIAL_APP_DATA.batches;
        const batchIds = Array.from(new Set([...knownBatches.map((b) => b.id), ...byBatch.keys()]));

        const evaluated: BatchHealthRow[] = await Promise.all(
          batchIds.map(async (id) => {
            const chain = (byBatch.get(id) ?? []).sort((a, b) => a.sequence_no - b.sequence_no);
            const verification = await verifyHashChain(chain);
            const meta = knownBatches.find((b) => b.id === id);
            return {
              batchId: id,
              cropName: meta?.cropName || 'Registered Produce Lot',
              stepsCount: chain.length,
              verification,
            };
          })
        );
        if (active) setRows(evaluated);
      }
    );
    return () => {
      active = false;
    };
  }, [data.batches]);

  const genuineCount = rows.filter((r) => r.stepsCount > 0 && r.verification.isValid).length;
  const tamperCount = rows.filter((r) => !r.verification.isValid).length;
  const adminSpeech = [
    t.voiceScripts.adminDashboard,
    `${t.admin.totalBatches}: ${rows.length}.`,
    `${t.admin.genuineRecords}: ${genuineCount}.`,
    `${t.admin.tamperAlerts}: ${tamperCount}.`,
    `${t.admin.totalAuditEvents}: ${auditCount}.`,
  ].join(' ');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-[#4B5563]">{t.admin.integritySub}</p>
        <PageVoiceButton text={adminSpeech} />
      </div>
      {/* Admin KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t.admin.totalBatches}
          value={String(rows.length)}
          sublabel={t.admin.monitoredLots}
          icon={<Package className="h-5 w-5" aria-hidden="true" />}
          tone="neutral"
        />
        <StatCard
          label={t.admin.genuineRecords}
          value={String(genuineCount)}
          sublabel={t.admin.lockedChains}
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label={t.admin.tamperAlerts}
          value={String(tamperCount)}
          sublabel={tamperCount === 0 ? t.admin.allClean : t.admin.actionRequired}
          icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />}
          tone={tamperCount > 0 ? 'amber' : 'green'}
        />
        <StatCard
          label={t.admin.totalAuditEvents}
          value={String(auditCount)}
          sublabel={t.admin.loggedActions}
          icon={<ScrollText className="h-5 w-5" aria-hidden="true" />}
          tone="blue"
        />
      </div>

      {/* Live Batch Verification Table */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#E2E8E2] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-extrabold text-[#111827]">
              {t.admin.integrityOverview}
            </h2>
            <p className="text-xs text-[#4B5563]">
              {t.admin.integritySub}
            </p>
          </div>
          <Link
            to="/admin/integrity"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t.admin.openIntegrity}</span>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAF8] border-b border-[#E2E8E2] text-[11px] uppercase text-[#4B5563]">
              <tr>
                <th className="px-4 py-3 font-bold">{t.admin.colBatchId}</th>
                <th className="px-4 py-3 font-bold">{t.admin.colCrop}</th>
                <th className="px-4 py-3 font-bold">{t.admin.colLockedSteps}</th>
                <th className="px-4 py-3 font-bold">{t.admin.colStatus}</th>
                <th className="px-4 py-3 font-bold text-right">{t.admin.colPublicPassport}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E2]">
              {rows.map((r) => (
                <tr key={r.batchId} className="hover:bg-[#F8FAF8]">
                  <td className="px-4 py-3 font-mono font-bold text-[#111827]">{r.batchId}</td>
                  <td className="px-4 py-3 font-semibold text-[#111827]">{tCrop(r.cropName)}</td>
                  <td className="px-4 py-3 tabular-nums text-[#4B5563]">{r.stepsCount}</td>
                  <td className="px-4 py-3">
                    {r.stepsCount === 0 ? (
                      <span className="rounded-full bg-[#F1F5F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#4B5563]">
                        {translateStatusExtra('No Handovers Yet', lang)}
                      </span>
                    ) : r.verification.isValid ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {translateStatusExtra('Genuine', lang)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.admin.tamperedStepPrefix} {(r.verification.brokenIndex ?? 0) + 1})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/trace/${r.batchId}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8E2] bg-white hover:bg-[#DCFCE7] px-2.5 py-1.5 font-semibold text-[#166534]"
                    >
                      <span>{t.admin.inspectBtn}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
