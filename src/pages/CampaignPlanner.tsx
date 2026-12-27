import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  History,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  CampaignConstraints,
  CreatorIntelRecord,
  PlanSnapshot,
  PushbackMessage,
  TrendSignalRecord,
} from '../types';
import { AgentOrbit3D } from '../components/AgentOrbit3D';
import { BudgetLandscape3D } from '../components/BudgetLandscape3D';
import { AuditStateText, ProvenanceNotice } from '../components/ui/DataTag';
import {
  applyLocalPushback,
  buildCampaignPlan,
  formatCount,
  formatFullInr,
  formatInr,
  parseGoalLocally,
} from '../services/decisionEngine';
import { aiProxyClient } from '../services/apiClient';

interface CampaignPlannerProps {
  goalDraft: string;
  onChangeGoalDraft: (v: string) => void;
  creators: CreatorIntelRecord[];
  trends: TrendSignalRecord[];
  planHistory: PlanSnapshot[];
  activePlan: PlanSnapshot;
  messages: PushbackMessage[];
  approvedVersion: number | null;
  onUpdatePlan: (nextPlan: PlanSnapshot, nextMessages: PushbackMessage[]) => void;
  onSelectVersion: (version: number) => void;
  onApprovePlan: (version: number) => void;
  onInspectCreator: (code: string) => void;
}

const QUICK_PUSHBACKS = [
  'Reduce the budget to ₹6 lakh',
  'Remove creators with unresolved brand-safety concerns',
  'Prioritize engagement over followers',
  "Why didn't you select Creator_04?",
  'Include Creator_03 back with capped spend',
];

export const CampaignPlanner: React.FC<CampaignPlannerProps> = ({
  goalDraft,
  onChangeGoalDraft,
  creators,
  trends,
  planHistory,
  activePlan,
  messages,
  approvedVersion,
  onUpdatePlan,
  onSelectVersion,
  onApprovePlan,
  onInspectCreator,
}) => {
  const [selectedAgent, setSelectedAgent] = useState<'trend' | 'intel' | 'auditor' | 'engine'>('engine');
  const [selectedCreatorCode, setSelectedCreatorCode] = useState<string | null>(
    activePlan.allocations[0]?.creator.code ?? null
  );
  const [pushbackInput, setPushbackInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [parserNotice, setParserNotice] = useState<string | null>(null);
  const [showDeferred, setShowDeferred] = useState(true);

  const selectedAllocation = activePlan.allocations.find(
    (a) => a.creator.code === selectedCreatorCode
  );
  const selectedDeferred = activePlan.deferred.find(
    (d) => d.creator.code === selectedCreatorCode
  );

  const nowTime = () =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  const handleAnalyzeGoal = async () => {
    const trimmed = goalDraft.trim();
    if (!trimmed) return;
    setAnalyzing(true);
    setParserNotice(null);

    let constraints: CampaignConstraints;
    let source: 'gemini-server' | 'local-deterministic' = 'local-deterministic';

    try {
      const res = await aiProxyClient.parseGoal(trimmed);
      constraints = {
        ...res.parsed,
        budgetInr: res.parsed.budgetInr > 0 ? res.parsed.budgetInr : parseGoalLocally(trimmed).budgetInr,
        rawGoal: trimmed,
        excludedCreatorCodes: [],
        forcedIncludeCodes: [],
      };
      source = 'gemini-server';
      setParserNotice(
        `Goal parsed via server-side language model (${res.parsed.summaryNote}). All numbers below come from Demo Mode data and deterministic calculation.`
      );
    } catch (err) {
      constraints = parseGoalLocally(trimmed);
      source = 'local-deterministic';
      setParserNotice(
        `${
          err instanceof Error ? err.message : 'Server language model unavailable.'
        } Applied deterministic local constraint parser so you can continue exploring.`
      );
    } finally {
      setAnalyzing(false);
    }

    const nextVer = planHistory.length + 1;
    const nextPlan = buildCampaignPlan(
      constraints,
      creators,
      trends,
      nextVer,
      constraints.campaignName,
      source
    );

    const newMessages: PushbackMessage[] = [
      ...messages,
      {
        id: `m-${Date.now()}-u`,
        role: 'manager',
        text: trimmed,
        meta: 'Campaign goal',
        timestamp: nowTime(),
      },
      {
        id: `m-${Date.now()}-s`,
        role: 'system',
        text: nextPlan.summaryNarrative,
        meta: `Plan v${nextVer} · ${source === 'gemini-server' ? 'Server intent parser + Demo optimizer' : 'Local parser + Demo optimizer'}`,
        timestamp: nowTime(),
      },
    ];

    setSelectedCreatorCode(nextPlan.allocations[0]?.creator.code ?? null);
    onUpdatePlan(nextPlan, newMessages);
  };

  const handlePushback = async (rawText?: string) => {
    const text = (rawText ?? pushbackInput).trim();
    if (!text) return;
    setAnalyzing(true);
    setParserNotice(null);
    setPushbackInput('');

    let nextConstraints = activePlan.constraints;
    let ack = '';
    let extraExplanation: string | undefined;
    let source: 'gemini-server' | 'local-deterministic' = 'local-deterministic';

    try {
      const res = await aiProxyClient.interpretPushback(
        text,
        activePlan.constraints,
        creators.map((c) => c.code)
      );
      const u = res.update;
      nextConstraints = {
        ...activePlan.constraints,
        excludedCreatorCodes: [...activePlan.constraints.excludedCreatorCodes],
        forcedIncludeCodes: [...activePlan.constraints.forcedIncludeCodes],
      };

      if (u.actionType === 'rebudget' && u.newBudgetInr > 0) {
        nextConstraints.budgetInr = u.newBudgetInr;
      } else if (u.actionType === 'prioritize_engagement') {
        nextConstraints.prioritizeEngagementOverFollowers = u.prioritizeEngagementOverFollowers;
      } else if (u.actionType === 'remove_flagged') {
        nextConstraints.strictBrandSafety = true;
      } else if (u.actionType === 'exclude_creator' && u.targetCreatorCode) {
        if (!nextConstraints.excludedCreatorCodes.includes(u.targetCreatorCode)) {
          nextConstraints.excludedCreatorCodes.push(u.targetCreatorCode);
        }
        nextConstraints.forcedIncludeCodes = nextConstraints.forcedIncludeCodes.filter(
          (c) => c !== u.targetCreatorCode
        );
      } else if (u.actionType === 'include_creator' && u.targetCreatorCode) {
        nextConstraints.excludedCreatorCodes = nextConstraints.excludedCreatorCodes.filter(
          (c) => c !== u.targetCreatorCode
        );
        if (!nextConstraints.forcedIncludeCodes.includes(u.targetCreatorCode)) {
          nextConstraints.forcedIncludeCodes.push(u.targetCreatorCode);
        }
      } else if (u.actionType === 'update_region' && u.newRegion) {
        nextConstraints.region = u.newRegion;
      } else if (u.actionType === 'explain_creator' && u.targetCreatorCode) {
        const found = applyLocalPushback(text, activePlan.constraints, creators);
        extraExplanation = found.explanation;
      }

      ack = u.acknowledgement;
      source = 'gemini-server';
    } catch {
      const local = applyLocalPushback(text, activePlan.constraints, creators);
      nextConstraints = local.next;
      ack = local.acknowledgement;
      extraExplanation = local.explanation;
      source = 'local-deterministic';
    } finally {
      setAnalyzing(false);
    }

    const nextVer = planHistory.length + 1;
    const label = text.length > 34 ? `${text.slice(0, 34)}…` : text;
    const nextPlan = buildCampaignPlan(
      nextConstraints,
      creators,
      trends,
      nextVer,
      `Adapted: ${label}`,
      source
    );

    const systemReply = extraExplanation
      ? `${extraExplanation} ${nextPlan.summaryNarrative}`
      : `${ack} ${nextPlan.summaryNarrative}`;

    const newMessages: PushbackMessage[] = [
      ...messages,
      {
        id: `m-${Date.now()}-u`,
        role: 'manager',
        text,
        meta: 'Manager pushback',
        timestamp: nowTime(),
      },
      {
        id: `m-${Date.now()}-s`,
        role: 'system',
        text: systemReply,
        meta: `Plan v${nextVer} · ${source === 'gemini-server' ? 'Server interpreter' : 'Local interpreter'}`,
        timestamp: nowTime(),
      },
    ];

    setSelectedCreatorCode(nextPlan.allocations[0]?.creator.code ?? null);
    onUpdatePlan(nextPlan, newMessages);
  };

  const handleResetConstraints = () => {
    const base = parseGoalLocally(
      'I have ₹10 lakh for a sunscreen campaign targeting college students in Delhi. Recommend creators who can generate strong engagement while maintaining brand safety.'
    );
    const nextVer = planHistory.length + 1;
    const nextPlan = buildCampaignPlan(base, creators, trends, nextVer, 'Reset to ₹10L Delhi SPF Brief');
    onUpdatePlan(nextPlan, [
      ...messages,
      {
        id: `m-${Date.now()}-reset`,
        role: 'system',
        text: `Reset constraints to default ₹10L Delhi sunscreen campaign. ${nextPlan.summaryNarrative}`,
        meta: `Plan v${nextVer}`,
        timestamp: nowTime(),
      },
    ]);
  };

  const isApproved = approvedVersion === activePlan.version;
  const upliftPct =
    activePlan.baselineFollowerStrategyMid > 0
      ? Math.round(
          ((activePlan.totalExpectedMid - activePlan.baselineFollowerStrategyMid) /
            activePlan.baselineFollowerStrategyMid) *
            100
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Goal Intake Header */}
      <section className="rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_30px_-14px_rgba(50,27,72,0.1)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#805CB8]">AI-Native Campaign Planner</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#321B48]">
              {activePlan.constraints.campaignName}
            </h1>
            <p className="mt-1 text-xs text-[#71677A]">
              Version v{activePlan.version} · Budget {formatInr(activePlan.constraints.budgetInr)} ·{' '}
              {activePlan.constraints.targetAudience} ·{' '}
              {activePlan.constraints.prioritizeEngagementOverFollowers
                ? 'Engagement-efficiency priority'
                : 'Follower-reach priority'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetConstraints}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2 text-xs font-medium text-[#321B48] transition-colors hover:bg-[#E9DDF1] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset ₹10L brief
            </button>
            <button
              type="button"
              onClick={() => onApprovePlan(activePlan.version)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isApproved
                  ? 'bg-[#DDEDE5] text-[#245C44] border border-[#C6DFD2]'
                  : 'bg-[#321B48] text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] hover:bg-[#261238]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isApproved ? `Plan v${activePlan.version} approved` : `Approve plan v${activePlan.version}`}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <textarea
            rows={2}
            value={goalDraft}
            onChange={(e) => onChangeGoalDraft(e.target.value)}
            placeholder="Describe your campaign goal, target audience, budget in INR, and brand-safety priorities..."
            className="flex-1 resize-none rounded-2xl border border-[#E3D8EB] bg-[#F7F0F7] px-4 py-3 text-sm text-[#321B48] transition-colors focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
          />
          <button
            type="button"
            disabled={analyzing}
            onClick={handleAnalyzeGoal}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#321B48] px-5 py-3 text-sm font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.42)] transition-colors hover:bg-[#261238] disabled:opacity-60 sm:self-stretch whitespace-nowrap shrink-0"
          >
            {analyzing ? 'Analyzing...' : 'Analyze goal'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {activePlan.constraints.clarifyingQuestion && (
          <div className="mt-3 rounded-xl border border-[#F3CFC4] bg-[#FCF0EC] px-3.5 py-2.5 text-xs text-[#9A4B37]">
            Essential clarification: {activePlan.constraints.clarifyingQuestion}
          </div>
        )}

        {parserNotice && (
          <div className="mt-3">
            <ProvenanceNotice text={parserNotice} compact />
          </div>
        )}

        {/* Version History strip */}
        {planHistory.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E3D8EB] pt-3">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#71677A]">
              <History className="h-3.5 w-3.5" />
              Plan versions:
            </span>
            {planHistory.map((p) => (
              <button
                key={p.version}
                type="button"
                onClick={() => onSelectVersion(p.version)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  p.version === activePlan.version
                    ? 'bg-[#E9DDF1] text-[#321B48] font-semibold'
                    : 'bg-[#F2EBF7] text-[#71677A] hover:bg-[#E9DDF1]'
                }`}
              >
                v{p.version} · {formatInr(p.constraints.budgetInr)}
                {approvedVersion === p.version ? ' ✓' : ''}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Executive Summary Row — Calm, Grounded Figures */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.1)]">
          <p className="text-xs font-medium text-[#71677A]">Allocated budget (simulated)</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#321B48]">
            {formatInr(activePlan.totalAllocatedInr)}
          </p>
          <p className="mt-1 text-xs text-[#71677A] tabular-nums">
            {formatInr(activePlan.remainingBudgetInr)} reserve held
          </p>
        </div>

        <div className="rounded-[20px] border border-[#F3CBE0] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(239,165,203,0.3)]">
          <p className="text-xs font-medium text-[#71677A]">Illustrative 80% range</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#321B48]">
            {formatCount(activePlan.totalExpectedLow)}–{formatCount(activePlan.totalExpectedHigh)}
          </p>
          <p className="mt-1 text-xs text-[#71677A] tabular-nums">
            Midpoint {formatCount(activePlan.totalExpectedMid)} interactions
          </p>
        </div>

        <div className="rounded-[20px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.1)]">
          <p className="text-xs font-medium text-[#71677A]">Vs. most-followed baseline</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              upliftPct >= 0 ? 'text-[#245C44]' : 'text-[#8E2F52]'
            }`}
          >
            {upliftPct >= 0 ? '+' : ''}
            {upliftPct}%
          </p>
          <p className="mt-1 text-xs text-[#71677A] tabular-nums">
            Baseline {formatCount(activePlan.baselineFollowerStrategyMid)} (same budget)
          </p>
        </div>

        <div className="rounded-[20px] border border-[#F3CFC4] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(242,183,167,0.3)]">
          <p className="text-xs font-medium text-[#71677A]">Agent conflicts settled</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#321B48]">
            {activePlan.conflicts.length}
          </p>
          <p className="mt-1 text-xs text-[#71677A]">
            {activePlan.allocations.length} backed · {activePlan.deferred.length} deferred
          </p>
        </div>
      </section>

      {/* Dual 3D/2D Interactive Studio */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5 space-y-4">
          <AgentOrbit3D
            plan={activePlan}
            selectedAgent={selectedAgent}
            onSelectAgent={setSelectedAgent}
            height={300}
          />
          <div className="rounded-[20px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]">
            <h3 className="font-display text-sm font-bold text-[#321B48]">
              {selectedAgent === 'engine' && 'Decision Engine Synthesis'}
              {selectedAgent === 'trend' && 'Trend Scout Evidence'}
              {selectedAgent === 'intel' && 'Influencer Intel Evidence'}
              {selectedAgent === 'auditor' && 'Campaign Auditor Evidence'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#71677A]">
              {selectedAgent === 'engine' && activePlan.summaryNarrative}
              {selectedAgent === 'trend' &&
                `Tracking ${trends.filter((t) => t.direction === 'rising').length} rising demo topics including #nowhitecastspf (+38% 4-week relative index) and #hostelroutine (+26%). Cooling formats like multi-step glass-skin hauls (-19%) are down-weighted.`}
              {selectedAgent === 'intel' &&
                `Ranks creators by illustrative predicted interactions per simulated rupee, adjusting for historical consistency and 80% uncertainty range. Changing predictions directly reorders allocations.`}
              {selectedAgent === 'auditor' &&
                `${activePlan.conflicts.length} creator(s) triggered neutral verification signals. Audit flags adjust spend caps or hold allocations pending human review—never framed as fraud accusations.`}
            </p>
          </div>
        </div>

        <div className="xl:col-span-7 space-y-4">
          <BudgetLandscape3D
            allocations={activePlan.allocations}
            selectedCode={selectedCreatorCode}
            onSelectCreator={setSelectedCreatorCode}
            height={300}
          />

          {(selectedAllocation || selectedDeferred) && (
            <div className="rounded-[20px] border border-[#E3D8EB] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(50,27,72,0.08)]">
              {selectedAllocation ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#321B48]">
                        {selectedAllocation.creator.code} · {selectedAllocation.creator.archetype}
                      </h3>
                      <p className="text-xs text-[#71677A]">
                        {selectedAllocation.creator.region} · {selectedAllocation.estimatedPosts} est. post(s) ·{' '}
                        {selectedAllocation.creator.deliverablesIncluded}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <AuditStateText status={selectedAllocation.creator.audit.status} />
                      <button
                        type="button"
                        onClick={() => onInspectCreator(selectedAllocation.creator.code)}
                        className="text-xs font-semibold text-[#805CB8] hover:underline whitespace-nowrap"
                      >
                        Full profile →
                      </button>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-[#71677A]">
                    {selectedAllocation.selectionReason}
                  </p>
                  {selectedAllocation.adjustedByConflict && selectedAllocation.conflictNote && (
                    <div className="flex items-start gap-2 rounded-xl border border-[#F3CFC4] bg-[#FCF0EC] px-3.5 py-2.5 text-xs text-[#9A4B37]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>Conflict adjustment: {selectedAllocation.conflictNote}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs text-[#71677A] tabular-nums">
                    <span>
                      Allocated:{' '}
                      <strong className="font-mono text-[#321B48]">
                        {formatFullInr(selectedAllocation.allocatedBudgetInr)}
                      </strong>
                    </span>
                    <span>
                      80% Range:{' '}
                      <strong className="font-mono text-[#321B48]">
                        {formatCount(selectedAllocation.expectedInteractionsLow)}–
                        {formatCount(selectedAllocation.expectedInteractionsHigh)}
                      </strong>
                    </span>
                    <span>
                      Est. cost / interaction:{' '}
                      <strong className="font-mono text-[#321B48]">
                        ₹{selectedAllocation.costPerExpectedInteraction}
                      </strong>
                    </span>
                  </div>
                </div>
              ) : selectedDeferred ? (
                <div className="space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-[#321B48]">
                    {selectedDeferred.creator.code} · Deferred
                  </h3>
                  <p className="text-xs text-[#71677A]">{selectedDeferred.reason}</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {/* Recommended Plan Table + Pushback Conversation */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7 space-y-5">
          <div className="rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] overflow-hidden shadow-[0_10px_30px_-14px_rgba(50,27,72,0.08)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3D8EB] px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#321B48]">
                  Recommended Spend Plan
                </h2>
                <p className="text-xs text-[#71677A]">
                  Anonymized creators · Simulated fees · Illustrative engagement proxy (likes + comments)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDeferred((v) => !v)}
                className="text-xs font-semibold text-[#805CB8] hover:underline whitespace-nowrap"
              >
                {showDeferred ? 'Hide deferred' : `Show deferred (${activePlan.deferred.length})`}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-[#E3D8EB] bg-[#F2EBF7]/75 text-xs font-medium text-[#71677A]">
                  <tr>
                    <th className="px-5 py-3">Creator</th>
                    <th className="px-3 py-3 text-right">Allocated ₹</th>
                    <th className="px-3 py-3 text-right">80% Range</th>
                    <th className="px-3 py-3">Audit</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DDF1]">
                  {activePlan.allocations.map((entry) => (
                    <tr
                      key={entry.creator.code}
                      onClick={() => setSelectedCreatorCode(entry.creator.code)}
                      className={`cursor-pointer transition-colors hover:bg-[#F7F0F7] ${
                        selectedCreatorCode === entry.creator.code ? 'bg-[#E9DDF1]/55' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#321B48]">{entry.creator.code}</div>
                        <div className="text-xs text-[#71677A]">
                          {entry.trendMatch} · {entry.creator.region}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#321B48]">
                        {formatInr(entry.allocatedBudgetInr)}
                        {entry.adjustedByConflict && (
                          <div className="text-[11px] font-sans text-[#A4513C]">Capped</div>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#71677A]">
                        {formatCount(entry.expectedInteractionsLow)}–{formatCount(entry.expectedInteractionsHigh)}
                      </td>
                      <td className="px-3 py-3.5">
                        <AuditStateText status={entry.creator.audit.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePushback(`Remove ${entry.creator.code}`);
                          }}
                          className="text-xs font-medium text-[#8E2F52] hover:underline whitespace-nowrap"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {showDeferred && activePlan.deferred.length > 0 && (
              <div className="border-t border-[#E3D8EB] bg-[#F7F0F7]/75 px-5 py-4">
                <h3 className="text-xs font-semibold text-[#321B48]">
                  Deferred creators & why they were skipped
                </h3>
                <div className="mt-3 space-y-2.5">
                  {activePlan.deferred.map((d) => (
                    <div
                      key={d.creator.code}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] px-4 py-3 text-xs"
                    >
                      <div className="max-w-lg">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#321B48]">{d.creator.code}</span>
                          <span className="text-[#71677A]">· {formatInr(d.creator.simulatedFeeInr)} simulated</span>
                          <AuditStateText status={d.creator.audit.status} />
                        </div>
                        <p className="mt-1 text-[#71677A]">{d.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePushback(`Include ${d.creator.code} back`)}
                        className="text-xs font-semibold text-[#805CB8] hover:underline whitespace-nowrap shrink-0"
                      >
                        Include
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Conflict Resolutions + Trade-offs */}
          {activePlan.conflicts.length > 0 && (
            <div className="rounded-[24px] border border-[#F3CFC4] bg-[#FDFBFD] p-5 shadow-[0_10px_28px_-16px_rgba(242,183,167,0.28)]">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-[#A4513C]" />
                <h2 className="font-display text-base font-bold text-[#321B48]">
                  Agent Disagreement Resolution
                </h2>
              </div>
              <div className="mt-4 space-y-3">
                {activePlan.conflicts.map((c) => (
                  <div
                    key={c.creatorCode}
                    className="rounded-2xl border border-[#E3D8EB] bg-[#F7F0F7] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#321B48]">
                        {c.creatorCode} · {c.conflictType}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#A4513C]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {c.decision}
                      </span>
                    </div>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-3 text-[#71677A]">
                      <div>
                        <strong className="text-[#805CB8]">Trend Scout:</strong> {c.trendSignal}
                      </div>
                      <div>
                        <strong className="text-[#B84C88]">Influencer Intel:</strong> {c.intelSignal}
                      </div>
                      <div>
                        <strong className="text-[#A4513C]">Campaign Auditor:</strong> {c.auditSignal}
                      </div>
                    </div>
                    <p className="mt-2.5 border-t border-[#E3D8EB] pt-2.5 leading-relaxed text-[#71677A]">
                      <strong className="text-[#321B48]">Resolution:</strong> {c.resolutionExplanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[20px] border border-[#E3D8EB] bg-[#FDFBFD] p-5">
              <h3 className="font-display text-sm font-bold text-[#321B48]">What was given up</h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#71677A]">
                {activePlan.whatWasGivenUp.map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-[20px] border border-[#E3D8EB] bg-[#FDFBFD] p-5">
              <h3 className="font-display text-sm font-bold text-[#321B48]">What could prove this wrong</h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#71677A]">
                {activePlan.whatCouldProveItWrong.map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Plain-Language Pushback Panel */}
        <div className="xl:col-span-5">
          <div className="flex h-full min-h-[480px] flex-col rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] overflow-hidden shadow-[0_10px_30px_-14px_rgba(50,27,72,0.08)]">
            <div className="border-b border-[#E3D8EB] px-5 py-4">
              <div className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-[#805CB8]" />
                <h2 className="font-display text-base font-bold text-[#321B48]">
                  Challenge & Adapt Plan
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#71677A]">
                Push back in plain language. Plan allocations and 3D views recalculate immediately.
              </p>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 max-h-[440px]">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    m.role === 'manager'
                      ? 'ml-6 bg-[#E9DDF1] text-[#321B48]'
                      : 'mr-4 border border-[#E3D8EB] bg-[#F7F0F7] text-[#71677A]'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-[#71677A]">
                    <span className="font-medium text-[#321B48]">
                      {m.role === 'manager' ? 'You' : 'Decision Engine'}
                      {m.meta ? ` · ${m.meta}` : ''}
                    </span>
                    <span>{m.timestamp}</span>
                  </div>
                  <p>{m.text}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E3D8EB] bg-[#F7F0F7] p-4">
              <div className="mb-3 flex flex-wrap gap-1.5">
                {QUICK_PUSHBACKS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handlePushback(prompt)}
                    className="rounded-lg border border-[#E3D8EB] bg-[#FDFBFD] px-2.5 py-1 text-[11px] font-medium text-[#71677A] transition-colors hover:border-[#B99AE9] hover:text-[#321B48]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handlePushback();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={pushbackInput}
                  onChange={(e) => setPushbackInput(e.target.value)}
                  placeholder='e.g. "Cut budget to ₹6 lakh"'
                  className="flex-1 rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={analyzing}
                  aria-label="Send pushback"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#321B48] text-[#FDFBFD] transition-colors hover:bg-[#261238] disabled:opacity-60 shrink-0"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
