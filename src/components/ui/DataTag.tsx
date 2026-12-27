import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { AuditStatus, TrendDirection } from '../../types';

/**
 * Clean unboxed typographic metadata helpers using the exact palette:
 * - Soft Sage (#DDEDE5) for clear/verified states
 * - Muted Coral (#F2B7A7 tint) for review/caution/hold states
 * - Soft Lavender (#B99AE9 tint) for informational provenance notes
 */
export const AuditStateText: React.FC<{ status: AuditStatus }> = ({ status }) => {
  if (status === 'clear') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDEDE5] px-2 py-0.5 text-[11px] font-medium text-[#245C44] whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        Clear
      </span>
    );
  }
  if (status === 'review_recommended') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBEAE4] px-2 py-0.5 text-[11px] font-medium text-[#9A4B37] whitespace-nowrap">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        Review recommended
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F9DCE6] px-2 py-0.5 text-[11px] font-medium text-[#8E2F52] whitespace-nowrap">
      <ShieldAlert className="h-3 w-3 shrink-0" />
      Hold pending review
    </span>
  );
};

export const TrendDirectionText: React.FC<{ direction: TrendDirection; changePct: number }> = ({
  direction,
  changePct,
}) => {
  const sign = changePct > 0 ? '+' : '';
  const style =
    direction === 'rising'
      ? 'text-[#245C44] bg-[#DDEDE5]'
      : direction === 'cooling'
      ? 'text-[#8E2F52] bg-[#F9DCE6]'
      : 'text-[#71677A] bg-[#E9DDF1]';
  const label =
    direction === 'rising' ? 'Rising' : direction === 'cooling' ? 'Cooling' : 'Steady';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-medium tabular-nums whitespace-nowrap ${style}`}>
      <span>{label}</span>
      <span className="font-mono">
        {sign}
        {changePct}%
      </span>
    </span>
  );
};

export const ProvenanceNotice: React.FC<{ text: string; compact?: boolean }> = ({ text, compact }) => (
  <div
    className={`flex items-start gap-2.5 rounded-2xl border border-[#E3D8EB] bg-[#F2EBF7]/80 text-[#71677A] ${
      compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-sm'
    }`}
  >
    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#805CB8]" />
    <span className="leading-relaxed">{text}</span>
  </div>
);

/**
 * Distinct subtle animated agent motifs matching each specialist identity:
 * - Trend Scout: Soft Lavender (#B99AE9) radar sweep
 * - Influencer Intel: Rose Pink (#EFA5CB) performance arc
 * - Campaign Auditor: Muted Coral (#F2B7A7) verification beam
 */
export const AgentVisualGlyph: React.FC<{ agent: 'trend' | 'intel' | 'auditor'; size?: number }> = ({
  agent,
  size = 44,
}) => {
  if (agent === 'trend') {
    return (
      <div
        style={{ width: size, height: size }}
        className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-[#D9C6F2] bg-[#F2EBF7]"
      >
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="none" stroke="#B99AE9" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="20" cy="20" r="8" fill="none" stroke="#B99AE9" strokeOpacity="0.55" strokeWidth="1" />
          <g className="radar-spin">
            <line x1="20" y1="20" x2="20" y2="6" stroke="#805CB8" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M20 20 L20 6 A14 14 0 0 1 32 13 Z" fill="#B99AE9" fillOpacity="0.35" />
          </g>
          <circle cx="25" cy="14" r="2.2" fill="#321B48" />
        </svg>
      </div>
    );
  }
  if (agent === 'intel') {
    return (
      <div
        style={{ width: size, height: size }}
        className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-[#F3CBE0] bg-[#FDF0F7]"
      >
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M6 27 Q14 13, 21 20 T34 11"
            fill="none"
            stroke="#EFA5CB"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M6 31 Q15 22, 22 25 T34 18"
            fill="none"
            stroke="#B84C88"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeDasharray="2 3"
          />
          <circle cx="34" cy="11" r="2.6" fill="#321B48" />
          <circle cx="21" cy="20" r="2" fill="#EFA5CB" />
        </svg>
      </div>
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-[#F3CFC4] bg-[#FCF0EC]"
    >
      <div className="audit-scan-beam pointer-events-none absolute inset-x-0 h-5 bg-gradient-to-b from-transparent via-[#F2B7A7]/45 to-transparent" />
      <svg viewBox="0 0 40 40" className="relative h-full w-full" aria-hidden="true">
        <path
          d="M20 7 L31 12 V21 C31 27.5 26 31.8 20 33.8 C14 31.8 9 27.5 9 21 V12 Z"
          fill="none"
          stroke="#A4513C"
          strokeWidth="1.6"
        />
        <path
          d="M15.5 20.5 L18.8 23.8 L25 17.2"
          fill="none"
          stroke="#321B48"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
