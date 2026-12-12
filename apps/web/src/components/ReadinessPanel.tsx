import { evaluateEventReadiness, type ReadinessEventCandidate } from '@festos/shared';
import { AlertCircle, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';

export function ReadinessPanel({
  candidate,
  compact = false,
}: {
  candidate: ReadinessEventCandidate;
  compact?: boolean;
}) {
  const report = useMemo(() => evaluateEventReadiness(candidate), [candidate]);

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 ${
        report.ready
          ? 'border-emerald-200 bg-emerald-50/50'
          : 'border-amber-200 bg-amber-50/60'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck
            className={`h-5 w-5 ${report.ready ? 'text-emerald-600' : 'text-amber-600'}`}
          />
          <h3 className="text-sm font-bold text-slate-900">
            {report.ready
              ? 'Event Readiness: Ready to publish'
              : `Event Readiness: ${report.blockers.length} item${report.blockers.length === 1 ? '' : 's'} need attention`}
          </h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            report.ready
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-900'
          }`}
        >
          {report.passed.length}/{report.checks.length} checks passed
        </span>
      </div>

      <ul className={`mt-3 space-y-2 ${compact ? 'text-xs' : 'text-xs sm:text-sm'}`}>
        {report.checks.map((item) => (
          <li key={item.id} className="flex items-start gap-2">
            {item.status === 'pass' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : item.status === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <div>
              <span className="font-semibold text-slate-900">{item.label}: </span>
              <span
                className={
                  item.status === 'blocker'
                    ? 'font-medium text-rose-700'
                    : item.status === 'warning'
                      ? 'text-amber-900'
                      : 'text-slate-600'
                }
              >
                {item.detail}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
