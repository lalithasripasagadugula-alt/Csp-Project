import { CheckCircle2, Clock, Eye, XCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import type { ComplaintHistoryItem, ComplaintStatus } from '../types.ts';

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  const { t } = useApp();

  switch (status) {
    case 'RESOLVED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.statuses.RESOLVED}</span>
        </span>
      );
    case 'UNDER_CONSIDERATION':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-md whitespace-nowrap">
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.statuses.UNDER_CONSIDERATION}</span>
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-md whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.statuses.REJECTED}</span>
        </span>
      );
    case 'PENDING':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md whitespace-nowrap">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.statuses.PENDING}</span>
        </span>
      );
  }
}

export function StatusTimeline({
  status,
  history = [],
}: {
  status: ComplaintStatus;
  history?: ComplaintHistoryItem[];
}) {
  const { t } = useApp();

  const stages: Array<{ key: ComplaintStatus; label: string }> =
    status === 'REJECTED'
      ? [
          { key: 'PENDING', label: t.statuses.PENDING },
          { key: 'UNDER_CONSIDERATION', label: t.statuses.UNDER_CONSIDERATION },
          { key: 'REJECTED', label: t.statuses.REJECTED },
        ]
      : [
          { key: 'PENDING', label: t.statuses.PENDING },
          { key: 'UNDER_CONSIDERATION', label: t.statuses.UNDER_CONSIDERATION },
          { key: 'RESOLVED', label: t.statuses.RESOLVED },
        ];

  const reachedSet = new Set<string>(['PENDING']);
  if (status === 'UNDER_CONSIDERATION') reachedSet.add('UNDER_CONSIDERATION');
  if (status === 'RESOLVED') {
    reachedSet.add('UNDER_CONSIDERATION');
    reachedSet.add('RESOLVED');
  }
  if (status === 'REJECTED') {
    for (const h of history) reachedSet.add(h.newStatus);
    reachedSet.add('REJECTED');
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {stages.map((st) => {
          const active = reachedSet.has(st.key);
          const isReject = st.key === 'REJECTED' && active;
          return (
            <div
              key={st.key}
              className={`rounded-lg border p-2.5 text-xs transition-colors ${
                isReject
                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                  : active
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-400'
              }`}
            >
              <div className="font-semibold">{st.label}</div>
            </div>
          );
        })}
      </div>

      {history.length > 0 && (
        <div className="border-t border-slate-100 pt-2.5 space-y-2">
          {history.map((item) => (
            <div key={item.id} className="text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <div>
                <span className="font-semibold text-slate-800">
                  {t.statuses[item.newStatus as ComplaintStatus] || item.newStatus}
                </span>
                {item.remarks && <span className="text-slate-600"> — {item.remarks}</span>}
              </div>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                {new Date(item.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
