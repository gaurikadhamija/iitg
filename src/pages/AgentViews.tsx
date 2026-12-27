import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldAlert, TrendingUp } from 'lucide-react';
import { AppPage, CreatorIntelRecord, PlanSnapshot, TrendSignalRecord } from '../types';
import {
  AgentVisualGlyph,
  AuditStateText,
  ProvenanceNotice,
  TrendDirectionText,
} from '../components/ui/DataTag';
import { AgentOrbit3D } from '../components/AgentOrbit3D';
import { formatCount, formatInr } from '../services/decisionEngine';

interface AgentViewsProps {
  page: Extract<AppPage, 'agents' | 'trend-scout' | 'influencer-intel' | 'campaign-auditor'>;
  plan: PlanSnapshot;
  creators: CreatorIntelRecord[];
  trends: TrendSignalRecord[];
  onNavigate: (page: AppPage) => void;
  onInspectCreator: (code: string) => void;
}

export const AgentViews: React.FC<AgentViewsProps> = ({
  page,
  plan,
  creators,
  trends,
  onNavigate,
  onInspectCreator,
}) => {
  const [selectedTrendId, setSelectedTrendId] = useState(trends[0]?.id ?? '');
  const [selectedAgent, setSelectedAgent] = useState<'trend' | 'intel' | 'auditor' | 'engine'>('engine');
  const [intelFilter, setIntelFilter] = useState<'all' | 'skincare' | 'fitness'>('all');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    hashtag: true,
    disclosure: true,
    region: false,
    tone: true,
  });

  if (page === 'agents') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#805CB8]">Unified AI Analysis</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#321B48]">
              How the three agents reached Plan v{plan.version}
            </h1>
            <p className="mt-1 text-sm text-[#71677A]">
              One coordinated decision — not three disconnected reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#321B48] px-4 py-2 text-xs font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] hover:bg-[#261238] whitespace-nowrap shrink-0"
          >
            Open planner
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <AgentOrbit3D
          plan={plan}
          selectedAgent={selectedAgent}
          onSelectAgent={setSelectedAgent}
          height={340}
        />

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="rounded-[22px] border border-[#D9C6F2] bg-[#FDFBFD] p-6 shadow-[0_10px_28px_-16px_rgba(185,154,233,0.38)]">
            <AgentVisualGlyph agent="trend" size={44} />
            <p className="mt-4 text-xs font-semibold text-[#805CB8]">Agent 1</p>
            <h2 className="mt-1 font-display text-lg font-bold text-[#321B48]">Trend Scout</h2>
            <p className="mt-2 text-sm text-[#71677A]">
              {trends.filter((t) => t.direction === 'rising').length} rising ·{' '}
              {trends.filter((t) => t.direction === 'steady').length} steady ·{' '}
              {trends.filter((t) => t.direction === 'cooling').length} cooling topics tracked in Demo Mode.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('trend-scout')}
              className="mt-4 text-xs font-semibold text-[#805CB8] hover:underline"
            >
              Inspect trend forecasts →
            </button>
          </div>

          <div className="rounded-[22px] border border-[#F3CBE0] bg-[#FDFBFD] p-6 shadow-[0_10px_28px_-16px_rgba(239,165,203,0.38)]">
            <AgentVisualGlyph agent="intel" size={44} />
            <p className="mt-4 text-xs font-semibold text-[#B84C88]">Agent 2 (Primary ML)</p>
            <h2 className="mt-1 font-display text-lg font-bold text-[#321B48]">Influencer Intel</h2>
            <p className="mt-2 text-sm text-[#71677A]">
              Evaluated {creators.length} anonymized creator profiles with illustrative 80% prediction intervals and median baselines.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('influencer-intel')}
              className="mt-4 text-xs font-semibold text-[#B84C88] hover:underline"
            >
              Inspect predictions →
            </button>
          </div>

          <div className="rounded-[22px] border border-[#F3CFC4] bg-[#FDFBFD] p-6 shadow-[0_10px_28px_-16px_rgba(242,183,167,0.38)]">
            <AgentVisualGlyph agent="auditor" size={44} />
            <p className="mt-4 text-xs font-semibold text-[#A4513C]">Agent 3</p>
            <h2 className="mt-1 font-display text-lg font-bold text-[#321B48]">Campaign Auditor</h2>
            <p className="mt-2 text-sm text-[#71677A]">
              {creators.filter((c) => c.audit.status !== 'clear').length} account(s) raised neutral verification signals influencing spend caps or holds.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('campaign-auditor')}
              className="mt-4 text-xs font-semibold text-[#A4513C] hover:underline"
            >
              Inspect audit findings →
            </button>
          </div>
        </div>

        <div className="rounded-[22px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]">
          <h2 className="font-display text-base font-bold text-[#321B48]">
            Cross-Agent Disagreement Matrix
          </h2>
          <div className="mt-4 space-y-3">
            {plan.conflicts.length === 0 ? (
              <p className="text-sm text-[#71677A]">No unresolved agent disagreements in the active plan.</p>
            ) : (
              plan.conflicts.map((c) => (
                <div
                  key={c.creatorCode}
                  className="grid gap-3 rounded-2xl border border-[#E3D8EB] bg-[#F7F0F7] p-4 text-xs lg:grid-cols-12 lg:items-center"
                >
                  <div className="lg:col-span-2">
                    <div className="font-display text-sm font-bold text-[#321B48]">{c.creatorCode}</div>
                    <div className="font-medium text-[#A4513C]">{c.decision}</div>
                  </div>
                  <div className="lg:col-span-3 text-[#71677A]">
                    <span className="font-semibold text-[#805CB8]">Trend:</span> {c.trendSignal}
                  </div>
                  <div className="lg:col-span-3 text-[#71677A]">
                    <span className="font-semibold text-[#B84C88]">Intel:</span> {c.intelSignal}
                  </div>
                  <div className="lg:col-span-4 text-[#71677A]">
                    <span className="font-semibold text-[#321B48]">Resolution:</span> {c.resolutionExplanation}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  if (page === 'trend-scout') {
    const activeTrend = trends.find((t) => t.id === selectedTrendId) ?? trends[0];
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-4">
          <AgentVisualGlyph agent="trend" size={50} />
          <div>
            <p className="text-xs font-semibold text-[#805CB8]">Trend Scout</p>
            <h1 className="mt-0.5 font-display text-2xl font-bold text-[#321B48]">
              Emerging Topic Forecasts
            </h1>
            <p className="mt-1 text-sm text-[#71677A]">
              Relative weekly search-interest shapes (0–100 index) paired with supporting post counts.
            </p>
          </div>
        </div>

        <ProvenanceNotice
          text="Demo Mode notice: Weekly series below are illustrative relative-interest indices (not absolute Instagram volume). Per Data Dictionary v1, live Trend Scout ingests Google Trends CSV exports or timestamped post histories."
          compact
        />

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {trends.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTrendId(t.id)}
                className={`w-full rounded-[20px] border p-4 text-left transition-all ${
                  activeTrend.id === t.id
                    ? 'border-[#B99AE9] bg-[#FDFBFD] shadow-[0_12px_30px_-14px_rgba(185,154,233,0.48)]'
                    : 'border-[#E3D8EB] bg-[#F2EBF7]/65 hover:bg-[#FDFBFD]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-[#321B48]">{t.topic}</div>
                    <div className="mt-0.5 text-xs text-[#71677A]">
                      {t.hashtag} · {t.region} · {t.supportingPostCount} posts
                    </div>
                  </div>
                  <TrendDirectionText direction={t.direction} changePct={t.fourWeekChangePct} />
                </div>
                <div className="mt-2 text-xs text-[#71677A]">
                  Confidence: <span className="font-medium text-[#321B48]">{t.confidence}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[24px] border border-[#D9C6F2] bg-[#FDFBFD] p-6 shadow-[0_12px_32px_-16px_rgba(185,154,233,0.28)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#805CB8]">
                    <TrendingUp className="h-3.5 w-3.5" />
                    {activeTrend.hashtag} · {activeTrend.region}
                  </div>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#321B48]">
                    {activeTrend.topic}
                  </h2>
                </div>
                <TrendDirectionText
                  direction={activeTrend.direction}
                  changePct={activeTrend.fourWeekChangePct}
                />
              </div>

              <div className="mt-6 h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activeTrend.weeklyPoints}>
                    <defs>
                      <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#B99AE9" stopOpacity={0.42} />
                        <stop offset="95%" stopColor="#EFA5CB" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#E9DDF1" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#71677A' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#71677A' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 14,
                        border: '1px solid #E3D8EB',
                        backgroundColor: '#FDFBFD',
                        color: '#321B48',
                        fontSize: 12,
                      }}
                      formatter={(val: unknown) => [`${val} / 100 (Relative Index)`, 'Interest']}
                    />
                    <Area
                      type="monotone"
                      dataKey="interestIndex"
                      stroke="#805CB8"
                      strokeWidth={2.5}
                      fill="url(#trendGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[11px] text-[#71677A]">
                W7–W8 represent illustrative projected weeks · Source: {activeTrend.sourceLabel}
              </p>

              <div className="mt-5 grid gap-4 border-t border-[#E3D8EB] pt-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#321B48]">Why it is moving</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#71677A]">
                    {activeTrend.whyGainingTraction}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#321B48]">Relevant audiences</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#71677A]">
                    {activeTrend.relevantAudiences.join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (page === 'influencer-intel') {
    const filtered =
      intelFilter === 'all' ? creators : creators.filter((c) => c.niche === intelFilter);
    const chartData = filtered.map((c) => ({
      code: c.code,
      median: c.medianInteractions,
      predicted: c.predictedInteractions,
    }));

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-start gap-4">
            <AgentVisualGlyph agent="intel" size={50} />
            <div>
              <p className="text-xs font-semibold text-[#B84C88]">Influencer Intel</p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-[#321B48]">
                Next-Post Performance & Uncertainty Ranges
              </h1>
              <p className="mt-1 text-sm text-[#71677A]">
                Compares illustrative next-post predictions against each creator’s own median baseline.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] p-1">
            {(['all', 'skincare', 'fitness'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setIntelFilter(f)}
                className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  intelFilter === f ? 'bg-[#FDF0F7] text-[#B84C88] font-semibold' : 'text-[#71677A] hover:text-[#321B48]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <ProvenanceNotice
          text="Important model honesty: Predictions below are illustrative Demo Mode values computed on likes + comments (engagement proxy — views/reach are unavailable without private Insights). No supervised ML model has been trained yet; the Colab training script connects in Phase 6."
          compact
        />

        <div className="rounded-[24px] border border-[#F3CBE0] bg-[#FDFBFD] p-6 shadow-[0_12px_32px_-16px_rgba(239,165,203,0.28)]">
          <h2 className="font-display text-base font-bold text-[#321B48]">
            Creator Baseline Median vs. Illustrative Next-Post Estimate
          </h2>
          <div className="mt-4 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid stroke="#E9DDF1" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#71677A' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#71677A' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 14,
                    border: '1px solid #E3D8EB',
                    backgroundColor: '#FDFBFD',
                    color: '#321B48',
                    fontSize: 12,
                  }}
                  formatter={(v: unknown, name: unknown) => [
                    formatCount(Number(v)),
                    name === 'median' ? 'Own median baseline' : 'Illustrative estimate',
                  ]}
                />
                <Bar dataKey="median" fill="#B99AE9" radius={[8, 8, 0, 0]} maxBarSize={32} />
                <Bar dataKey="predicted" fill="#EFA5CB" radius={[8, 8, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((c) => {
            const lift = Math.round(
              ((c.predictedInteractions - c.medianInteractions) / Math.max(1, c.medianInteractions)) *
                100
            );
            return (
              <div
                key={c.code}
                className="rounded-[22px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)] transition-colors hover:border-[#EFA5CB]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#321B48]">
                      {c.code} · {c.archetype}
                    </h3>
                    <p className="text-xs text-[#71677A]">
                      {c.postsAnalyzed} posts analyzed · {c.formatStrength} strength · {formatInr(c.simulatedFeeInr)} simulated
                    </p>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      lift >= 0 ? 'text-[#245C44]' : 'text-[#8E2F52]'
                    }`}
                  >
                    {lift >= 0 ? '+' : ''}
                    {lift}% vs median
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-[#F7F0F7] p-3 text-xs tabular-nums">
                  <div>
                    <div className="text-[#71677A]">Median</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#321B48]">
                      {formatCount(c.medianInteractions)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#71677A]">80% Range</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#321B48]">
                      {formatCount(c.predictedLow80)}–{formatCount(c.predictedHigh80)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#71677A]">Consistency</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#321B48]">
                      {c.consistencyIndex}/100
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#71677A]">{c.predictionDrivers[0]}</p>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-[#71677A]">{c.uncertaintyNote}</span>
                  <button
                    type="button"
                    onClick={() => onInspectCreator(c.code)}
                    className="ml-3 font-semibold text-[#B84C88] hover:underline whitespace-nowrap shrink-0"
                  >
                    Details →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // campaign-auditor view
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <AgentVisualGlyph agent="auditor" size={50} />
        <div>
          <p className="text-xs font-semibold text-[#A4513C]">Campaign Auditor</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-[#321B48]">
            Reliability, Compliance & Brand-Fit Reviews
          </h1>
          <p className="mt-1 text-sm text-[#71677A]">
            Neutral statistical review signals to verify before spend — never unsupported fraud accusations.
          </p>
        </div>
      </div>

      <ProvenanceNotice
        text="Ethics note: Unusual engagement patterns indicate variance worth verifying manually, not proof of fake followers or manipulation. Real names and handles remain hidden."
        compact
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {creators.map((c) => (
            <div
              key={c.code}
              className="rounded-[22px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#321B48]">
                    {c.code} · {c.archetype}
                  </h2>
                  <p className="text-xs text-[#71677A]">
                    {c.audit.brandFitLabel} ({c.audit.brandFitScore}/100) · Comment/like ratio:{' '}
                    <span className="font-mono">{(c.audit.commentToLikeRatio * 100).toFixed(1)}%</span> ·
                    Disclosure: {c.audit.disclosureCheck}
                  </p>
                </div>
                <AuditStateText status={c.audit.status} />
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#71677A]">{c.audit.neutralSummary}</p>

              {c.audit.flags.length > 0 && (
                <div className="mt-3 space-y-1.5 rounded-xl border border-[#F3CFC4] bg-[#FCF0EC] px-4 py-3 text-xs text-[#9A4B37]">
                  {c.audit.flags.map((flag, i) => (
                    <div key={i} className="flex items-start gap-2">
                      {c.audit.status === 'hold_pending_review' ? (
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8E2F52]" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{flag}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between text-xs text-[#71677A] tabular-nums">
                <span>Unusual-pattern score (illustrative): {c.audit.anomalyScore.toFixed(2)}</span>
                <button
                  type="button"
                  onClick={() => onInspectCreator(c.code)}
                  className="font-semibold text-[#A4513C] hover:underline"
                >
                  Open post history →
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4">
          <div className="rounded-[22px] border border-[#F3CFC4] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(242,183,167,0.28)] sticky top-20">
            <h2 className="font-display text-base font-bold text-[#321B48]">
              Brief Compliance Checklist
            </h2>
            <p className="mt-1 text-xs text-[#71677A]">
              Matches `campaign_briefs` rules for human review verification.
            </p>
            <div className="mt-4 space-y-2.5">
              {[
                { key: 'hashtag', label: 'Required hashtags (#nowhitecastspf)' },
                { key: 'disclosure', label: 'Clear paid partnership disclosure' },
                { key: 'region', label: 'Delhi commuter / campus context verified' },
                { key: 'tone', label: 'No unverified medical cure claims' },
              ].map((item) => {
                const checked = !!checkedItems[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setCheckedItems((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                    }
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                      checked
                        ? 'border-[#C6DFD2] bg-[#DDEDE5]/70 text-[#245C44]'
                        : 'border-[#E3D8EB] bg-[#F7F0F7] text-[#71677A] hover:bg-[#E9DDF1]'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        checked ? 'text-[#245C44]' : 'text-[#B99AE9]'
                      }`}
                    />
                    <span className={checked ? 'font-medium' : ''}>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
