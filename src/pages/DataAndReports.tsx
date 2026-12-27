import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  AppPage,
  AuthSession,
  CreatorIntelRecord,
  DataImportRecord,
  PlanSnapshot,
} from '../types';
import { DEMO_MODEL_EVALUATION_NOTE } from '../data/demoData';
import { AuditStateText, ProvenanceNotice } from '../components/ui/DataTag';
import { formatCount, formatFullInr, formatInr } from '../services/decisionEngine';
import { fastApiClient, getConfiguredApiBaseUrl } from '../services/apiClient';

interface DataAndReportsProps {
  page: Extract<AppPage, 'dashboard' | 'creators' | 'reports' | 'imports' | 'settings'>;
  session: AuthSession;
  plan: PlanSnapshot;
  creators: CreatorIntelRecord[];
  selectedCreatorCode: string;
  onSelectCreatorCode: (code: string) => void;
  imports: DataImportRecord[];
  onAddImport: (record: DataImportRecord) => void;
  onNavigate: (page: AppPage) => void;
  onReplayOnboarding: () => void;
  onToggleInPlan: (code: string, include: boolean) => void;
}

export const DataAndReports: React.FC<DataAndReportsProps> = ({
  page,
  session,
  plan,
  creators,
  selectedCreatorCode,
  onSelectCreatorCode,
  imports,
  onAddImport,
  onNavigate,
  onReplayOnboarding,
  onToggleInPlan,
}) => {
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [healthResult, setHealthResult] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const apiBase = getConfiguredApiBaseUrl();

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        setUploadNotice('CSV file appears empty or missing data rows.');
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
      const dataLines = lines.slice(1);
      const sampleRows = dataLines.slice(0, 3).map((line) => {
        const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
        const row: Record<string, string> = {};
        headers.forEach((h, i) => {
          row[h] = vals[i] === undefined || vals[i] === '' ? 'NULL' : vals[i];
        });
        return row;
      });
      const nullCount = dataLines.reduce((acc, line) => {
        const vals = line.split(',');
        return acc + (vals.some((v) => v.trim() === '') ? 1 : 0);
      }, 0);

      onAddImport({
        id: `imp-${Date.now()}`,
        fileName: file.name,
        sourceType: 'csv_upload',
        importedAt: new Date().toLocaleString('en-IN'),
        totalRows: dataLines.length,
        validRows: dataLines.length,
        errorRows: 0,
        status: nullCount > 0 ? 'partial' : 'completed',
        notes: `Client-side preview parsed ${headers.length} columns. ${nullCount} row(s) contain blank values preserved as NULL (never zero-filled).`,
        headersDetected: headers,
        sampleRows,
      });
      setUploadNotice(
        `Previewed "${file.name}" (${dataLines.length} rows, ${headers.length} columns). Blank values are kept as NULL per Data Dictionary v1.`
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadReportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: session.mode,
      disclaimer:
        'Demo Mode export — simulated INR rate cards and illustrative predictions. Not from a trained ML model.',
      plan,
      evaluationStatus: DEMO_MODEL_EVALUATION_NOTE,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spend-it-right-plan-v${plan.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTestBackend = async () => {
    setCheckingHealth(true);
    setHealthResult(null);
    try {
      const res = await fastApiClient.checkHealth();
      setHealthResult(`Backend reachable: database = ${res.database}`);
    } catch (err) {
      setHealthResult(err instanceof Error ? err.message : 'Unable to reach FastAPI backend.');
    } finally {
      setCheckingHealth(false);
    }
  };

  if (page === 'dashboard') {
    return (
      <div className="space-y-6">
        <div className="rounded-[26px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 shadow-[0_12px_32px_-16px_rgba(50,27,72,0.12)] sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#805CB8]">
                Welcome back, {session.user.name} · {session.workspace.name}
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#321B48]">
                Active campaign intelligence
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#71677A]">
                {plan.summaryNarrative}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#321B48] px-5 py-2.5 text-sm font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] hover:bg-[#261238] whitespace-nowrap shrink-0"
            >
              Open campaign planner
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 grid gap-4 border-t border-[#E3D8EB] pt-6 sm:grid-cols-3">
            <div>
              <p className="text-xs text-[#71677A]">Current plan</p>
              <p className="mt-1 font-display text-lg font-bold text-[#321B48]">
                {plan.constraints.campaignName}
              </p>
              <p className="text-xs text-[#71677A] tabular-nums">
                v{plan.version} · {formatInr(plan.totalAllocatedInr)} of {formatInr(plan.constraints.budgetInr)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#71677A]">Agent disagreements surfaced</p>
              <p className="mt-1 font-display text-lg font-bold text-[#321B48] tabular-nums">
                {plan.conflicts.length} active
              </p>
              <p className="text-xs text-[#71677A]">
                Handled via fee caps & human-review holds
              </p>
            </div>
            <div>
              <p className="text-xs text-[#71677A]">ML model status</p>
              <p className="mt-1 font-display text-lg font-bold text-[#A4513C]">
                Demo illustrations
              </p>
              <p className="text-xs text-[#71677A]">
                Awaiting Google Drive dataset run in Colab
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              title: 'Inspect agent collaboration',
              body: 'Explore the interactive 3D Agent Orbit and cross-agent disagreement matrix.',
              cta: 'Open unified agents',
              target: 'agents' as AppPage,
              border: 'border-[#D9C6F2]',
              ctaClass: 'text-[#805CB8]',
            },
            {
              title: 'Preview & validate CSV data',
              body: 'Drop a post-level CSV to inspect columns and null preservation before Colab training.',
              cta: 'Manage data imports',
              target: 'imports' as AppPage,
              border: 'border-[#F3CBE0]',
              ctaClass: 'text-[#B84C88]',
            },
            {
              title: 'Review honest evaluation plan',
              body: 'Check the 4 required PDF evaluation checks and export current plan JSON.',
              cta: 'Open campaign reports',
              target: 'reports' as AppPage,
              border: 'border-[#F3CFC4]',
              ctaClass: 'text-[#A4513C]',
            },
          ].map((item) => (
            <div
              key={item.title}
              className={`flex flex-col justify-between rounded-[22px] border ${item.border} bg-[#FDFBFD] p-6 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]`}
            >
              <div>
                <h2 className="font-display text-base font-bold text-[#321B48]">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#71677A]">{item.body}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(item.target)}
                className={`mt-5 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline ${item.ctaClass}`}
              >
                {item.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (page === 'creators') {
    const active = creators.find((c) => c.code === selectedCreatorCode) ?? creators[0];
    const isAllocated = plan.allocations.some((a) => a.creator.code === active.code);

    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#B84C88]">Creator Intelligence</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#321B48]">
            Anonymized Creator Profiles
          </h1>
          <p className="mt-1 text-sm text-[#71677A]">
            Real handles are hidden per EnCode IIT Guwahati competition privacy rules.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {creators.map((c) => {
              const backed = plan.allocations.some((a) => a.creator.code === c.code);
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => onSelectCreatorCode(c.code)}
                  className={`w-full rounded-[18px] border p-4 text-left transition-all ${
                    active.code === c.code
                      ? 'border-[#EFA5CB] bg-[#FDFBFD] shadow-[0_10px_28px_-14px_rgba(239,165,203,0.45)]'
                      : 'border-[#E3D8EB] bg-[#F2EBF7]/65 hover:bg-[#FDFBFD]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#321B48]">{c.code}</span>
                    <span className="text-[11px] font-medium text-[#71677A]">
                      {backed ? 'In plan' : 'Deferred'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#71677A]">{c.archetype}</p>
                  <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#71677A]">{formatInr(c.simulatedFeeInr)} sim.</span>
                    <AuditStateText status={c.audit.status} />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            <div className="rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 space-y-6 shadow-[0_12px_32px_-16px_rgba(50,27,72,0.1)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#321B48]">
                    {active.code} · {active.archetype}
                  </h2>
                  <p className="mt-1 text-xs text-[#71677A]">
                    {active.niche} · {active.region} · {formatCount(active.snapshotFollowers)} follower snapshot (not historical denominator)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleInPlan(active.code, !isAllocated)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isAllocated
                      ? 'border border-[#F3CBE0] bg-[#F9DCE6] text-[#8E2F52]'
                      : 'bg-[#321B48] text-[#FDFBFD] hover:bg-[#261238]'
                  }`}
                >
                  {isAllocated ? 'Exclude from active plan' : 'Include in active plan'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
                <div className="rounded-xl bg-[#F7F0F7] p-3">
                  <div className="text-[11px] text-[#71677A]">Simulated fee</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#321B48]">
                    {formatFullInr(active.simulatedFeeInr)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F7F0F7] p-3">
                  <div className="text-[11px] text-[#71677A]">Median interactions</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#321B48]">
                    {formatCount(active.medianInteractions)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F7F0F7] p-3">
                  <div className="text-[11px] text-[#71677A]">80% range (demo)</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#321B48]">
                    {formatCount(active.predictedLow80)}–{formatCount(active.predictedHigh80)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F7F0F7] p-3">
                  <div className="text-[11px] text-[#71677A]">Brand fit (demo)</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#321B48]">
                    {active.audit.brandFitScore}/100
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-[#321B48]">
                  Historical Post Interaction Series (Illustrative Proxy)
                </h3>
                <div className="mt-3 h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={active.history}>
                      <defs>
                        <linearGradient id="creatorHistGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#EFA5CB" stopOpacity={0.5} />
                          <stop offset="95%" stopColor="#EFA5CB" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#E9DDF1" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#71677A' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#71677A' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid #E3D8EB',
                          backgroundColor: '#FDFBFD',
                          color: '#321B48',
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="interactions"
                        stroke="#B84C88"
                        strokeWidth={2.2}
                        fill="url(#creatorHistGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid gap-4 border-t border-[#E3D8EB] pt-4 sm:grid-cols-2 text-xs">
                <div>
                  <h3 className="font-semibold text-[#321B48]">Audience & Prediction Drivers</h3>
                  <p className="mt-1.5 text-[#71677A]">{active.audienceSummary}</p>
                  <ul className="mt-2 space-y-1 text-[#71677A]">
                    {active.predictionDrivers.map((d, i) => (
                      <li key={i}>• {d}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold text-[#321B48]">Neutral Audit Summary</h3>
                  <div className="mt-1.5">
                    <AuditStateText status={active.audit.status} />
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[#71677A]">
                    {active.audit.neutralSummary}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (page === 'reports') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#805CB8]">Campaign Reports</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#321B48]">
              Plan Summary & Evaluation Readiness
            </h1>
            <p className="mt-1 text-sm text-[#71677A]">
              Honest tracking of the 4 EnCode IIT Guwahati model validation checks.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadReportJson}
            className="inline-flex items-center gap-2 rounded-xl bg-[#321B48] px-4 py-2 text-xs font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] hover:bg-[#261238] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export plan JSON
          </button>
        </div>

        <ProvenanceNotice
          text={`Model status: ${DEMO_MODEL_EVALUATION_NOTE.modelStatus}. Target metric: ${DEMO_MODEL_EVALUATION_NOTE.targetMetric}. No accuracy metrics are fabricated here.`}
        />

        <div className="rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] overflow-hidden shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]">
          <div className="border-b border-[#E3D8EB] px-6 py-4">
            <h2 className="font-display text-base font-bold text-[#321B48]">
              Mandatory Competition Evaluation Checks
            </h2>
          </div>
          <div className="divide-y divide-[#E9DDF1]">
            {DEMO_MODEL_EVALUATION_NOTE.checks.map((chk) => (
              <div key={chk.name} className="grid gap-2 px-6 py-4 sm:grid-cols-12 sm:items-center text-xs">
                <div className="sm:col-span-4 font-semibold text-[#321B48]">{chk.name}</div>
                <div className="sm:col-span-3 font-medium text-[#A4513C]">{chk.status}</div>
                <div className="sm:col-span-5 text-[#71677A]">
                  <div>{chk.target}</div>
                  <div className="mt-0.5 text-[#71677A]/80">{chk.note}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]">
          <h2 className="font-display text-base font-bold text-[#321B48]">
            Active Plan Snapshot (v{plan.version})
          </h2>
          <p className="mt-2 text-sm text-[#71677A]">{plan.summaryNarrative}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 text-xs text-[#71677A]">
            <div>
              <strong className="text-[#321B48]">What was given up:</strong>
              <ul className="mt-1.5 space-y-1">
                {plan.whatWasGivenUp.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
            <div>
              <strong className="text-[#321B48]">What could prove this plan wrong:</strong>
              <ul className="mt-1.5 space-y-1">
                {plan.whatCouldProveItWrong.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (page === 'imports') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#805CB8]">Data Imports</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#321B48]">
              Dataset Management & CSV Validation
            </h1>
            <p className="mt-1 text-sm text-[#71677A]">
              Upload any post-level CSV to preview headers and null preservation locally before Colab training.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#321B48] px-4 py-2.5 text-xs font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] hover:bg-[#261238] whitespace-nowrap shrink-0">
            <Upload className="h-3.5 w-3.5" />
            Preview CSV file
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvUpload} />
          </label>
        </div>

        {uploadNotice && <ProvenanceNotice text={uploadNotice} compact />}

        <div className="space-y-4">
          {imports.map((imp) => (
            <div
              key={imp.id}
              className="rounded-[22px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9DDF1] text-[#805CB8]">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#321B48]">{imp.fileName}</h2>
                    <p className="text-xs text-[#71677A]">
                      {imp.sourceType} · {imp.importedAt} · {imp.totalRows} rows
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71677A]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      imp.status === 'completed'
                        ? 'text-[#245C44]'
                        : imp.status === 'partial'
                        ? 'text-[#A4513C]'
                        : 'text-[#71677A]'
                    }`}
                  />
                  {imp.status === 'preview' ? 'Pending upload' : imp.status}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#71677A]">{imp.notes}</p>

              {imp.headersDetected && imp.sampleRows && (
                <div className="mt-4 overflow-x-auto rounded-xl border border-[#E3D8EB]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F2EBF7]/75 text-[#71677A]">
                      <tr>
                        {imp.headersDetected.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9DDF1] font-mono">
                      {imp.sampleRows.map((row, idx) => (
                        <tr key={idx}>
                          {imp.headersDetected!.map((h) => (
                            <td key={h} className="px-3 py-2 text-[#71677A] whitespace-nowrap">
                              {row[h]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // settings view
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#805CB8]">Settings</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#321B48]">
          Workspace & Backend Connection
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 space-y-3 text-sm shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]">
          <h2 className="font-display text-base font-bold text-[#321B48]">Profile & Role</h2>
          <div className="grid grid-cols-2 gap-3 text-xs pt-2">
            <div>
              <div className="text-[#71677A]">User</div>
              <div className="mt-0.5 font-semibold text-[#321B48]">{session.user.name}</div>
            </div>
            <div>
              <div className="text-[#71677A]">Email</div>
              <div className="mt-0.5 font-semibold text-[#321B48]">{session.user.email}</div>
            </div>
            <div>
              <div className="text-[#71677A]">Workspace</div>
              <div className="mt-0.5 font-semibold text-[#321B48]">{session.workspace.name}</div>
            </div>
            <div>
              <div className="text-[#71677A]">Role</div>
              <div className="mt-0.5 font-semibold capitalize text-[#321B48]">
                {session.user.role}
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-[#E3D8EB]">
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E3D8EB] bg-[#F2EBF7] px-4 py-2 text-xs font-semibold text-[#321B48] transition-colors hover:bg-[#E9DDF1]"
            >
              <Play className="h-3.5 w-3.5 text-[#805CB8]" />
              Replay guided onboarding tour
            </button>
          </div>
        </div>

        <div className="rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 space-y-3 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]">
          <h2 className="font-display text-base font-bold text-[#321B48]">
            FastAPI Backend Integration
          </h2>
          <p className="text-xs leading-relaxed text-[#71677A]">
            Configured strictly via <code className="font-mono text-[#805CB8]">VITE_API_BASE_URL</code>. No database credentials or secrets are ever placed in frontend code.
          </p>
          <div className="rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 font-mono text-xs text-[#71677A]">
            VITE_API_BASE_URL = {apiBase || '(empty — Demo Mode active)'}
          </div>
          <button
            type="button"
            disabled={checkingHealth}
            onClick={handleTestBackend}
            className="inline-flex items-center gap-2 rounded-xl bg-[#321B48] px-4 py-2 text-xs font-semibold text-[#FDFBFD] hover:bg-[#261238] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            Check FastAPI /db-check
          </button>
          {healthResult && <ProvenanceNotice text={healthResult} compact />}
        </div>
      </div>
    </div>
  );
};
