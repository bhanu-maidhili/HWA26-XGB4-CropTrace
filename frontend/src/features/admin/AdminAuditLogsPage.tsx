import { useEffect, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useLanguage } from '../../context/LanguageContext';
import { LanguagePreference } from '../../data/types';
import { AuditLogEntry, handoverService } from '../../services/handoverService';
import {
  translateAuditAction,
  translateAuditTagLabel,
  translateDistrictText,
  translateRoleOrStage,
} from '../../utils/translateData';

function formatDetailTags(
  details: Record<string, unknown>,
  lang: LanguagePreference,
  kgUnit: string,
  tCrop: (s: string) => string
): Array<{ label: string; value: string }> {
  const tags: Array<{ label: string; value: string }> = [];
  for (const [key, raw] of Object.entries(details || {})) {
    if (raw === null || raw === undefined || raw === '') continue;
    const label = translateAuditTagLabel(key, lang);
    let value = String(raw);
    if (key === 'price_per_kg') value = `₹${value}/${kgUnit}`;
    else if (key === 'quantity_kg') value = `${value} ${kgUnit}`;
    else if (key === 'event_hash') value = `${value.slice(0, 10)}…`;
    else if (key === 'stage' || key === 'user_role' || key === 'required_role') value = translateRoleOrStage(value, lang);
    else if (key === 'location') value = translateDistrictText(value, lang);
    else if (key === 'crop_name') value = tCrop(value);
    tags.push({ label, value });
  }
  return tags;
}

export function AdminAuditLogsPage() {
  const { lang, t, tCrop } = useLanguage();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  useEffect(() => {
    let active = true;
    handoverService
      .fetchAuditLogs()
      .then((rows) => {
        if (active) setLogs(rows);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const actions = ['ALL', ...Array.from(new Set(logs.map((l) => l.action).filter(Boolean)))];
  const filtered = logs.filter((l) => {
    if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      (l.batch_id || '').toLowerCase().includes(q) ||
      (l.user_name || '').toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-3">
        <BackToDashboard />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <ScrollText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#111827]">{t.admin.auditLogTitle}</h1>
              <p className="text-sm text-[#4B5563]">
                {t.admin.auditLogSub}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PageVoiceButton text={t.voiceScripts.auditLog} />
            <div className="relative">
              <Search className="h-4 w-4 text-[#4B5563] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.admin.filterPlaceholder}
                className="min-h-[40px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] pl-9 pr-3 text-xs text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter by action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 text-xs font-semibold text-[#111827] focus:border-[#166534] focus:outline-none"
            >
              {actions.map((act) => (
                <option key={act} value={act}>
                  {act === 'ALL' ? t.admin.allActions : translateAuditAction(act, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-[#E2E8E2] bg-white shadow-sm overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-[#4B5563]">{t.admin.loadingLogs}</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-sm text-[#4B5563]">{t.admin.noLogsFound}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAF8] border-b border-[#E2E8E2] text-[11px] uppercase text-[#4B5563]">
                <tr>
                  <th className="px-4 py-3 font-bold">{t.admin.colTime}</th>
                  <th className="px-4 py-3 font-bold">{t.admin.colUser}</th>
                  <th className="px-4 py-3 font-bold">{t.admin.colRole}</th>
                  <th className="px-4 py-3 font-bold">{t.admin.colAction}</th>
                  <th className="px-4 py-3 font-bold">{t.admin.colBatchId}</th>
                  <th className="px-4 py-3 font-bold">{t.admin.colDetails}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E2]">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F8FAF8]">
                    <td className="px-4 py-3 text-[#4B5563] tabular-nums whitespace-nowrap">
                      {new Date(entry.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#111827]">{entry.user_name || '—'}</td>
                    <td className="px-4 py-3 text-[#4B5563]">
                      {entry.user_role ? translateRoleOrStage(entry.user_role, lang) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#166534]">
                        {translateAuditAction(entry.action, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#111827]">
                      {entry.batch_id || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const tags = formatDetailTags(entry.details, lang, t.units.kg, tCrop);
                        if (tags.length === 0) {
                          return <span className="text-[#4B5563]">—</span>;
                        }
                        return (
                          <div className="flex flex-wrap gap-1.5 max-w-md">
                            {tags.map((tag) => (
                              <span
                                key={`${entry.id}-${tag.label}`}
                                className="inline-flex items-center gap-1 rounded-md border border-[#E2E8E2] bg-[#F8FAF8] px-2 py-0.5 text-[11px] text-[#111827]"
                              >
                                <span className="font-semibold text-[#4B5563] capitalize">
                                  {tag.label}:
                                </span>
                                <span className="font-medium text-[#166534]">{tag.value}</span>
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
