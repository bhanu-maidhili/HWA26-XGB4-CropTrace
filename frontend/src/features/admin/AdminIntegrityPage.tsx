import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, FlaskConical, Gauge, Loader2, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { handoverService } from '../../services/handoverService';
import {
  BatchHandover,
  HashChainVerification,
  runFiveRecordTamperDemo,
  TamperDemoResult,
  verifyHashChain,
} from '../../utils/hashChain';
import { guardRateLimit, resetRateLimit } from '../../utils/rateLimiter';
import {
  translateRoleOrStage,
  translateStatusExtra,
  translateTamperLabel,
  translateTamperReason,
} from '../../utils/translateData';

interface IntegrityReportItem {
  batchId: string;
  chain: BatchHandover[];
  verification: HashChainVerification;
}

export function AdminIntegrityPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [reports, setReports] = useState<IntegrityReportItem[]>([]);
  const [running, setRunning] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string>('');
  const [demoResults, setDemoResults] = useState<TamperDemoResult[] | null>(null);
  const [demoDetectedCount, setDemoDetectedCount] = useState<number>(0);
  const [runningDemo, setRunningDemo] = useState(false);
  const [rateLimitTestResult, setRateLimitTestResult] = useState<{
    status: number;
    message: string;
    allowedCount: number;
  } | null>(null);

  const handleTestRateLimit = () => {
    const key = 'admin-rate-limit-demo';
    resetRateLimit(key);
    let allowedCount = 0;
    let blockedMsg = '';
    let blockedStatus = 200;
    for (let i = 0; i < 6; i += 1) {
      const res = guardRateLimit(key, {
        userId: user?.id ?? null,
        userName: user?.name || 'Admin Demo',
        userRole: user?.role || 'admin',
        action: 'RATE_LIMIT_429_DEMO_TEST',
      });
      if (res.allowed) {
        allowedCount += 1;
      } else {
        blockedStatus = res.status ?? 429;
        blockedMsg = res.error ?? 'Too Many Requests — please wait a few seconds.';
      }
    }
    setRateLimitTestResult({
      status: blockedStatus,
      message: blockedMsg,
      allowedCount,
    });
  };

  const handleRunTamperDemo = async () => {
    setRunningDemo(true);
    try {
      const res = await runFiveRecordTamperDemo();
      setDemoResults(res.results);
      setDemoDetectedCount(res.detectedCount);
    } finally {
      setRunningDemo(false);
    }
  };

  const runIntegrityCheck = useCallback(async () => {
    setRunning(true);
    try {
      const all = await handoverService.fetchAllHandovers();
      const byBatch = new Map<string, BatchHandover[]>();
      for (const ho of all) {
        const list = byBatch.get(ho.batch_id) ?? [];
        list.push(ho);
        byBatch.set(ho.batch_id, list);
      }

      const items: IntegrityReportItem[] = await Promise.all(
        Array.from(byBatch.entries()).map(async ([batchId, chain]) => {
          const sorted = [...chain].sort((a, b) => a.sequence_no - b.sequence_no);
          const verification = await verifyHashChain(sorted);
          return { batchId, chain: sorted, verification };
        })
      );
      setReports(items);
      setLastCheckedAt(new Date().toLocaleTimeString('en-IN'));
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    void runIntegrityCheck();
  }, [runIntegrityCheck]);

  const integritySpeech = [
    t.voiceScripts.integrityCheck,
    reports.length > 0
      ? `${t.admin.totalBatches}: ${reports.length}. ${t.admin.genuineRecords}: ${reports.filter((r) => r.verification.isValid).length}. ${t.admin.tamperAlerts}: ${reports.filter((r) => !r.verification.isValid).length}.`
      : '',
    demoResults ? `${t.admin.tamperTestBtn}: ${demoDetectedCount}/5.` : '',
    rateLimitTestResult ? `${t.admin.rateLimitTestBtn}: ${rateLimitTestResult.allowedCount}/5, ${rateLimitTestResult.status}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-3">
        <BackToDashboard />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
                {t.admin.integrityTitle}
              </h1>
              <p className="text-sm text-[#4B5563]">
                {t.admin.integritySubPage}
                {lastCheckedAt ? ` (${lastCheckedAt})` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PageVoiceButton text={integritySpeech} />
            <button
              type="button"
              onClick={runIntegrityCheck}
              disabled={running}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition"
            >
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t.admin.verifyAllBtn}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {reports.map(({ batchId, chain, verification }) => (
          <section
            key={batchId}
            className={`rounded-2xl border p-5 shadow-sm space-y-3 ${
              verification.isValid
                ? 'border-[#166534]/30 bg-[#DCFCE7]/50'
                : 'border-2 border-[#DC2626]/40 bg-[#FEF2F2]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-white ${
                    verification.isValid ? 'bg-[#166534]' : 'bg-[#D97706]'
                  }`}
                >
                  {verification.isValid ? (
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-extrabold text-[#111827]">
                    <span className="font-mono text-[#166534] mr-2">{batchId}</span>
                    {verification.isValid
                      ? `${t.admin.genuineBannerPrefix} (${verification.checkedCount} ${t.admin.stepsCheckedSuffix})`
                      : `${t.admin.tamperBannerPrefix} (${t.transporter.stepLabel} ${(verification.brokenIndex ?? 0) + 1}: ${
                          translateRoleOrStage(chain[verification.brokenIndex ?? 0]?.stage || '', lang) || '—'
                        })`}
                  </p>
                  {!verification.isValid && (
                    <p className="font-mono text-[11px] text-[#7F1D1D] mt-0.5">
                      {t.pages.buyerVerification.expectedLabel}: {verification.expectedHash?.slice(0, 18) || '—'}... | {t.pages.buyerVerification.storedLabel}:{' '}
                      {verification.actualHash?.slice(0, 18) || '—'}...
                    </p>
                  )}
                </div>
              </div>
            </div>

            <details className="group text-xs text-[#14532D]">
              <summary className="cursor-pointer select-none inline-flex items-center gap-1 font-bold hover:underline">
                <span>{t.admin.securityProofTitle}</span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-2 space-y-1 rounded-xl border border-[#E2E8E2] bg-white p-3 font-mono text-[10px] text-[#111827] break-all">
                {chain.map((ho) => (
                  <p key={ho.id || ho.sequence_no}>
                    <strong>
                      {t.transporter.stepLabel} {ho.sequence_no} ({translateRoleOrStage(ho.stage, lang)}):
                    </strong>{' '}
                    prev_hash={ho.prev_hash} | event_hash={ho.event_hash}
                  </p>
                ))}
              </div>
            </details>
          </section>
        ))}
      </div>

      {/* 5-Record Tamper Check Live Demo Panel */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706]">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-extrabold text-[#111827]">
                {t.admin.tamperPanelTitle}
              </h2>
              <p className="text-xs text-[#4B5563]">
                {t.admin.tamperPanelSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunTamperDemo}
            disabled={runningDemo}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 px-4 py-2 text-xs font-bold text-white shadow-sm transition"
          >
            {runningDemo ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{t.admin.tamperTestBtn}</span>
          </button>
        </div>

        {demoResults && (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-[#DCFCE7] border border-[#166534]/25 px-4 py-2.5">
              <span className="text-xs font-bold text-[#166534]">
                {t.admin.simCompleteBanner}
              </span>
              <span className="rounded-full bg-[#166534] px-3 py-0.5 font-mono text-xs font-bold text-white">
                {demoDetectedCount}/5 {t.admin.detectedSuffix} ({Math.round((demoDetectedCount / 5) * 100)}%)
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8E2]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAF8] border-b border-[#E2E8E2] text-[11px] uppercase text-[#4B5563]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">{t.admin.colCase}</th>
                    <th className="px-3.5 py-2.5 font-bold">{t.admin.colStep}</th>
                    <th className="px-3.5 py-2.5 font-bold">{t.admin.colReason}</th>
                    <th className="px-3.5 py-2.5 font-bold">{t.admin.colSimStatus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E2]">
                  {demoResults.map((row) => (
                    <tr key={row.caseNumber} className="hover:bg-[#F8FAF8]">
                      <td className="px-3.5 py-2.5 font-bold text-[#111827] whitespace-nowrap">
                        ({row.caseNumber}) {translateTamperLabel(row.label, lang)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[#166534] whitespace-nowrap">
                        {t.transporter.stepLabel} {row.stepNo} ({translateRoleOrStage(row.stage, lang)})
                      </td>
                      <td className="px-3.5 py-2.5 text-[#4B5563]">
                        <p>{translateTamperReason(row.reason, lang)}</p>
                        <p className="font-mono text-[10px] text-[#7F1D1D] mt-0.5">
                          {t.pages.buyerVerification.expectedLabel}: {row.expectedHash.slice(0, 14)}... | {t.pages.buyerVerification.storedLabel}: {row.actualHash.slice(0, 14)}...
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            row.detected
                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                              : 'bg-[#F1F5F1] text-[#4B5563]'
                          }`}
                        >
                          {row.detected
                            ? translateStatusExtra('Tamper Detected', lang)
                            : translateStatusExtra('Missed', lang)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Rate Limiter (429) Live Verification Panel */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#DC2626]">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-extrabold text-[#111827]">
                {t.admin.ratePanelTitle}
              </h2>
              <p className="text-xs text-[#4B5563]">
                {t.admin.ratePanelSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestRateLimit}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] hover:bg-[#FEE2E2] px-4 py-2 text-xs font-bold text-[#DC2626] transition"
          >
            <Gauge className="h-4 w-4" aria-hidden="true" />
            <span>{t.admin.rateLimitTestBtn}</span>
          </button>
        </div>

        {rateLimitTestResult && (
          <div
            role="alert"
            className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#991B1B] flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              HTTP {rateLimitTestResult.status}: {rateLimitTestResult.message}
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#DC2626]">
              {rateLimitTestResult.allowedCount} {t.admin.rateAllowedSuffix}
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
