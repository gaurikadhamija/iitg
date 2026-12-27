import {
  AgentConflictResolution,
  AllocationEntry,
  CampaignConstraints,
  CreatorIntelRecord,
  PlanSnapshot,
  RejectedEntry,
  TrendSignalRecord,
} from '../types';

export function formatInr(amount: number): string {
  const abs = Math.round(amount);
  if (abs >= 10000000) {
    return `₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    const lakhs = abs / 100000;
    return `₹${lakhs % 1 === 0 ? lakhs.toFixed(0) : lakhs.toFixed(2)}L`;
  }
  return `₹${abs.toLocaleString('en-IN')}`;
}

export function formatFullInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatCount(n: number): string {
  if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

export function parseGoalLocally(goalText: string): CampaignConstraints {
  const lower = goalText.toLowerCase();

  // Budget extraction (supports lakh / L / k / numeric INR)
  let budgetInr = 1000000;
  const croreMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:cr|crore)/);
  const lakhMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|l)\b/);
  const fullNumMatch = lower.match(/₹\s*([\d,]{5,})/);
  if (croreMatch) {
    budgetInr = Math.round(parseFloat(croreMatch[1]) * 10000000);
  } else if (lakhMatch) {
    budgetInr = Math.round(parseFloat(lakhMatch[1]) * 100000);
  } else if (fullNumMatch) {
    budgetInr = Math.round(parseFloat(fullNumMatch[1].replace(/,/g, '')));
  }

  let region = 'IN-Delhi';
  if (lower.includes('mumbai')) region = 'IN-Mumbai';
  else if (lower.includes('bengaluru') || lower.includes('bangalore')) region = 'IN-Bengaluru';
  else if (lower.includes('pan india') || lower.includes('national')) region = 'IN-All';

  let niche = 'skincare';
  if (lower.includes('fitness') || lower.includes('running')) niche = 'fitness';
  else if (lower.includes('tech') || lower.includes('gadget')) niche = 'tech';

  const targetAudience = lower.includes('college') || lower.includes('student')
    ? `College students in ${region.replace('IN-', '')}`
    : `Urban young adults in ${region.replace('IN-', '')}`;

  const inferredTopics: string[] = [];
  if (lower.includes('sunscreen') || lower.includes('spf')) {
    inferredTopics.push('No-white-cast daily SPF', 'Ingredient breakdown carousels');
  }
  if (lower.includes('college') || lower.includes('student')) {
    inferredTopics.push('Campus morning routines');
  }
  if (inferredTopics.length === 0) {
    inferredTopics.push('No-white-cast daily SPF', 'Campus morning routines');
  }

  const avoidTerms: string[] = [];
  if (lower.includes('brand safety') || lower.includes('safe') || lower.includes('trust')) {
    avoidTerms.push('Unverified giveaway spikes', 'Undisclosed partnerships');
  }

  return {
    campaignName: lower.includes('sunscreen')
      ? `Sunscreen Launch · ${region.replace('IN-', '')}`
      : `${niche[0].toUpperCase()}${niche.slice(1)} Campaign · ${region.replace('IN-', '')}`,
    rawGoal: goalText.trim(),
    budgetInr,
    niche,
    targetAudience,
    region,
    objective: lower.includes('awareness') ? 'awareness' : lower.includes('launch') ? 'product_launch' : 'engagement',
    prioritizeEngagementOverFollowers: lower.includes('engagement') || !lower.includes('follower'),
    strictBrandSafety: lower.includes('brand safety') || lower.includes('safe') || lower.includes('trust'),
    inferredTopics,
    avoidTerms,
    excludedCreatorCodes: [],
    forcedIncludeCodes: [],
    clarifyingQuestion:
      lower.includes('₹') || lakhMatch || croreMatch || fullNumMatch
        ? undefined
        : 'Confirm your approximate campaign budget in INR so allocations reflect a realistic spend cap.',
  };
}

/**
 * Deterministic multi-agent decision engine combining:
 * 1. Trend Scout (topic momentum multiplier)
 * 2. Influencer Intel (predicted engagement & calibrated uncertainty width)
 * 3. Campaign Auditor (neutral brand-fit & anomaly adjustment / conflict resolution)
 */
export function buildCampaignPlan(
  constraints: CampaignConstraints,
  creators: CreatorIntelRecord[],
  trends: TrendSignalRecord[],
  version: number,
  label: string,
  parserSource: 'gemini-server' | 'local-deterministic' = 'local-deterministic'
): PlanSnapshot {
  const trendByTopic = new Map(trends.map((t) => [t.topic, t]));
  const conflicts: AgentConflictResolution[] = [];
  const scored: Array<{
    creator: CreatorIntelRecord;
    efficiencyScore: number;
    trendBoost: number;
    matchedTrend: string;
    auditMultiplier: number;
    conflict?: AgentConflictResolution;
    deferredReason?: string;
    maxAllowedSpend: number;
    isForced: boolean;
  }> = [];

  for (const creator of creators) {
    const isExcluded = constraints.excludedCreatorCodes.includes(creator.code);
    const isForced = constraints.forcedIncludeCodes.includes(creator.code);

    // Trend Scout matching
    let bestTrendPct = 0;
    let matchedTrend = creator.topicTags[0] || 'Evergreen topic';
    for (const tag of creator.topicTags) {
      const sig = trendByTopic.get(tag);
      if (sig && sig.fourWeekChangePct > bestTrendPct) {
        bestTrendPct = sig.fourWeekChangePct;
        matchedTrend = sig.topic;
      } else if (sig && bestTrendPct === 0) {
        bestTrendPct = sig.fourWeekChangePct;
        matchedTrend = sig.topic;
      }
    }
    const trendBoost = 1 + Math.max(-0.18, Math.min(0.28, bestTrendPct / 150));

    // Region alignment
    const regionMatch =
      constraints.region === 'IN-All' || creator.region === constraints.region ? 1.1 : 0.88;

    // Campaign Auditor adjustment + conflict detection
    let auditMultiplier = 1.0;
    let maxAllowedSpend = creator.simulatedFeeInr;
    let conflict: AgentConflictResolution | undefined;
    let deferredReason: string | undefined;

    if (isExcluded) {
      deferredReason = 'Excluded explicitly by manager instruction.';
    } else if (creator.audit.status === 'hold_pending_review') {
      conflict = {
        creatorCode: creator.code,
        trendSignal: `High surface reach on ${matchedTrend} (${bestTrendPct > 0 ? '+' : ''}${bestTrendPct}%)`,
        intelSignal: `Predicted ${creator.predictedInteractions.toLocaleString('en-IN')} avg interactions, wide uncertainty (±${Math.round(
          ((creator.predictedHigh80 - creator.predictedLow80) / (2 * creator.predictedInteractions)) * 100
        )}%)`,
        auditSignal: `Hold recommended — anomaly indicator ${creator.audit.anomalyScore.toFixed(2)}, incomplete disclosure history`,
        conflictType: 'Growth vs. Audit Integrity',
        decision: isForced ? 'Selected with Capped Spend' : 'Held for Human Review',
        resolutionExplanation: isForced
          ? 'Included at reduced allocation cap because manager requested reconsideration; partnership disclosures must be contractually locked.'
          : 'Campaign Auditor flags (giveaway volatility and incomplete disclosure history) outweigh raw reach. Deferred until human review clears the account.',
      };
      if (!isForced) {
        auditMultiplier = 0.0;
        deferredReason = 'Held pending human review due to unusual volatility and disclosure gaps (neutral audit flag).';
      } else {
        auditMultiplier = 0.65;
        maxAllowedSpend = Math.round(creator.simulatedFeeInr * 0.65);
      }
    } else if (creator.audit.status === 'review_recommended') {
      conflict = {
        creatorCode: creator.code,
        trendSignal: `Riding rising topic: ${matchedTrend} (+${bestTrendPct}% 4-week index)`,
        intelSignal: `High predicted volume (${creator.predictedInteractions.toLocaleString('en-IN')}) with wide spread`,
        auditSignal: `Review recommended — 2 historical spikes with low comment-to-like ratio (${(
          creator.audit.commentToLikeRatio * 100
        ).toFixed(1)}%)`,
        conflictType: 'High Upside vs. Unusual Pattern',
        decision: constraints.strictBrandSafety && !isForced ? 'Held for Human Review' : 'Selected with Capped Spend',
        resolutionExplanation:
          constraints.strictBrandSafety && !isForced
            ? 'Because strict brand safety was prioritized, this creator is held until the manager verifies the two anomalous historical posts.'
            : 'Balanced resolution: keep eligible at 65% fee cap (single-post trial instead of multi-deliverable commitment) until manual verification confirms organic fit.',
      };
      if (constraints.strictBrandSafety && !isForced) {
        auditMultiplier = 0.0;
        deferredReason = 'Held under strict brand-safety setting pending verification of two unusual historical spikes.';
      } else {
        auditMultiplier = 0.72;
        maxAllowedSpend = Math.round(creator.simulatedFeeInr * 0.65);
      }
    }

    if (conflict) conflicts.push(conflict);

    // Core value metric driven by Influencer Intel predictions (changing prediction directly changes ranking!)
    const valueNumerator = constraints.prioritizeEngagementOverFollowers
      ? creator.predictedInteractions * trendBoost * regionMatch * (creator.audit.brandFitScore / 100)
      : (creator.snapshotFollowers * 0.03 + creator.predictedInteractions * 0.7) * trendBoost * regionMatch;

    const efficiencyScore =
      auditMultiplier === 0
        ? 0
        : (valueNumerator / Math.max(1, creator.simulatedFeeInr)) * auditMultiplier;

    scored.push({
      creator,
      efficiencyScore,
      trendBoost,
      matchedTrend,
      auditMultiplier,
      conflict,
      deferredReason,
      maxAllowedSpend,
      isForced,
    });
  }

  // Sort forced inclusions first, then highest efficiency score
  scored.sort((a, b) => {
    if (a.isForced !== b.isForced) return a.isForced ? -1 : 1;
    return b.efficiencyScore - a.efficiencyScore;
  });

  const allocations: AllocationEntry[] = [];
  const deferred: RejectedEntry[] = [];
  let remaining = constraints.budgetInr;

  for (const item of scored) {
    if (item.auditMultiplier === 0 || item.deferredReason) {
      deferred.push({
        creator: item.creator,
        reason: item.deferredReason || 'Outside remaining budget envelope.',
        opportunityCostNote: `Reallocating ${formatInr(item.creator.simulatedFeeInr)} funds higher-efficiency, lower-variance creators.`,
        agentDisagreement: Boolean(item.conflict),
      });
      continue;
    }

    const spend = item.maxAllowedSpend;
    if (remaining >= spend && spend > 0) {
      const deliverableFactor = spend / item.creator.simulatedFeeInr;
      const mid = Math.round(item.creator.predictedInteractions * deliverableFactor * item.trendBoost);
      const low = Math.round(item.creator.predictedLow80 * deliverableFactor * item.trendBoost);
      const high = Math.round(item.creator.predictedHigh80 * deliverableFactor * item.trendBoost);
      const estPosts = deliverableFactor < 0.8 ? 1 : 2;

      allocations.push({
        creator: item.creator,
        allocatedBudgetInr: spend,
        estimatedPosts: estPosts,
        expectedInteractionsMid: mid,
        expectedInteractionsLow: low,
        expectedInteractionsHigh: high,
        costPerExpectedInteraction: Math.round(spend / Math.max(1, mid)),
        trendMatch: item.matchedTrend,
        selectionReason: `${item.creator.predictionDrivers[0]} Matches "${item.matchedTrend}" (${item.creator.region}).`,
        riskNote: item.creator.uncertaintyNote,
        adjustedByConflict: Boolean(item.conflict),
        conflictNote: item.conflict?.resolutionExplanation,
      });
      remaining -= spend;
    } else if (remaining >= Math.round(item.creator.simulatedFeeInr * 0.55) && item.creator.simulatedFeeInr > remaining) {
      // Allow a single-post scaled allocation when budget is tight (e.g., cut to ₹6L)
      const scaledSpend = Math.min(remaining, Math.round(item.creator.simulatedFeeInr * 0.6));
      const factor = scaledSpend / item.creator.simulatedFeeInr;
      const mid = Math.round(item.creator.predictedInteractions * factor * item.trendBoost);
      const low = Math.round(item.creator.predictedLow80 * factor * item.trendBoost);
      const high = Math.round(item.creator.predictedHigh80 * factor * item.trendBoost);

      allocations.push({
        creator: item.creator,
        allocatedBudgetInr: scaledSpend,
        estimatedPosts: 1,
        expectedInteractionsMid: mid,
        expectedInteractionsLow: low,
        expectedInteractionsHigh: high,
        costPerExpectedInteraction: Math.round(scaledSpend / Math.max(1, mid)),
        trendMatch: item.matchedTrend,
        selectionReason: `Single-post scaled allocation fits remaining ${formatInr(remaining)} budget while preserving "${item.matchedTrend}" reach.`,
        riskNote: `${item.creator.uncertaintyNote} Reduced post count lowers statistical smoothing.`,
        adjustedByConflict: Boolean(item.conflict),
        conflictNote: item.conflict?.resolutionExplanation,
      });
      remaining -= scaledSpend;
    } else {
      deferred.push({
        creator: item.creator,
        reason:
          remaining < item.creator.simulatedFeeInr * 0.55
            ? `Budget cap reached (${formatInr(remaining)} remaining vs. ${formatInr(item.creator.simulatedFeeInr)} simulated fee).`
            : 'Lower predicted efficiency per rupee than selected mix.',
        opportunityCostNote: `Selecting ${item.creator.code} would require displacing 1–2 higher-consistency creators.`,
        agentDisagreement: Boolean(item.conflict),
      });
    }
  }

  const totalAllocatedInr = allocations.reduce((s, a) => s + a.allocatedBudgetInr, 0);
  const totalExpectedLow = allocations.reduce((s, a) => s + a.expectedInteractionsLow, 0);
  const totalExpectedMid = allocations.reduce((s, a) => s + a.expectedInteractionsMid, 0);
  const totalExpectedHigh = allocations.reduce((s, a) => s + a.expectedInteractionsHigh, 0);

  // Compute naive "most-followed creators" baseline under the exact same budget
  const byFollowers = [...creators].sort((a, b) => b.snapshotFollowers - a.snapshotFollowers);
  let baseRem = constraints.budgetInr;
  let baselineFollowerStrategyMid = 0;
  for (const c of byFollowers) {
    if (baseRem >= c.simulatedFeeInr) {
      baselineFollowerStrategyMid += c.recentAvgInteractions;
      baseRem -= c.simulatedFeeInr;
    }
  }
  if (baselineFollowerStrategyMid === 0 && byFollowers.length > 0) {
    const first = byFollowers[0];
    baselineFollowerStrategyMid = Math.round(
      first.recentAvgInteractions * (constraints.budgetInr / first.simulatedFeeInr)
    );
  }

  const whatWasGivenUp: string[] = [];
  const largestDeferred = deferred.sort(
    (a, b) => b.creator.snapshotFollowers - a.creator.snapshotFollowers
  )[0];
  if (largestDeferred) {
    whatWasGivenUp.push(
      `Skipped ${largestDeferred.creator.code} (${formatCount(largestDeferred.creator.snapshotFollowers)} follower snapshot) — sacrificing raw top-of-funnel name visibility for lower cost per expected interaction.`
    );
  }
  if (constraints.strictBrandSafety) {
    whatWasGivenUp.push(
      'Holding accounts with unresolved audit flags caps short-term peak upside from volatile posts.'
    );
  }
  if (remaining > 50000) {
    whatWasGivenUp.push(
      `${formatInr(remaining)} stays unallocated as contingency reserve rather than forcing low-efficiency spend.`
    );
  }

  const whatCouldProveItWrong = [
    'Demo Mode uses simulated INR rate cards and illustrative predictions — real cost-per-interaction shifts once actual creator quotes are entered.',
    'If a creator switches media format (e.g., static image instead of carousel/reel), actual engagement can fall near or below the lower 80% bound.',
    'Topic momentum derived from relative search interest may cool faster than campaign production lead times.',
  ];

  const summaryNarrative =
    allocations.length > 0
      ? `Allocated ${formatInr(totalAllocatedInr)} across ${allocations.length} anonymized creator${
          allocations.length > 1 ? 's' : ''
        } with ${formatInr(remaining)} reserve. Illustrative expected engagement spans ${formatCount(
          totalExpectedLow
        )}–${formatCount(totalExpectedHigh)} interactions (midpoint ${formatCount(
          totalExpectedMid
        )}), compared with ${formatCount(
          baselineFollowerStrategyMid
        )} under a naive most-followed allocation for the same budget.`
      : `No creators fit inside ${formatInr(constraints.budgetInr)} with the current constraints. Increase the budget or relax brand-safety holds.`;

  return {
    version,
    label,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    constraints,
    allocations,
    deferred,
    conflicts,
    totalAllocatedInr,
    remainingBudgetInr: remaining,
    totalExpectedLow,
    totalExpectedMid,
    totalExpectedHigh,
    baselineFollowerStrategyMid,
    whatWasGivenUp,
    whatCouldProveItWrong,
    parserSource,
    summaryNarrative,
  };
}

export function applyLocalPushback(
  message: string,
  constraints: CampaignConstraints,
  creators: CreatorIntelRecord[]
): { next: CampaignConstraints; acknowledgement: string; explanation?: string } {
  const lower = message.toLowerCase();
  const next: CampaignConstraints = {
    ...constraints,
    excludedCreatorCodes: [...constraints.excludedCreatorCodes],
    forcedIncludeCodes: [...constraints.forcedIncludeCodes],
  };

  // Match explicit creator code (e.g. creator_04, creator 04, creator_03)
  const codeMatch = lower.match(/creator[_\s-]*0?(\d+)/);
  const matchedCreator = codeMatch
    ? creators.find((c) => c.code.toLowerCase() === `creator_0${codeMatch[1]}` || c.code.toLowerCase() === `creator_${codeMatch[1]}`)
    : undefined;

  // Budget adjustment
  const lakhMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|l)\b/);
  const fullNumMatch = lower.match(/₹\s*([\d,]{5,})/);
  if (lakhMatch && (lower.includes('budget') || lower.includes('reduce') || lower.includes('cut') || lower.includes('increase') || lower.includes('set'))) {
    const newBudget = Math.round(parseFloat(lakhMatch[1]) * 100000);
    next.budgetInr = newBudget;
    return {
      next,
      acknowledgement: `Budget updated to ${formatInr(newBudget)}. Recalculated creator allocations and reserve accordingly.`,
    };
  }
  if (fullNumMatch && (lower.includes('budget') || lower.includes('reduce') || lower.includes('cut'))) {
    const newBudget = Math.round(parseFloat(fullNumMatch[1].replace(/,/g, '')));
    next.budgetInr = newBudget;
    return {
      next,
      acknowledgement: `Budget updated to ${formatInr(newBudget)}. Rebalanced the spending plan under the new cap.`,
    };
  }

  // Remove flagged / brand safety
  if (lower.includes('remove') && (lower.includes('brand') || lower.includes('flag') || lower.includes('safety') || lower.includes('review') || lower.includes('concern'))) {
    next.strictBrandSafety = true;
    return {
      next,
      acknowledgement: 'Enabled strict brand-safety hold. Creators with unresolved review flags are deferred pending human verification.',
    };
  }

  // Prioritize engagement over followers
  if (lower.includes('engagement') && (lower.includes('follower') || lower.includes('priorit'))) {
    next.prioritizeEngagementOverFollowers = true;
    return {
      next,
      acknowledgement: 'Shifted optimization weight to predicted engagement efficiency over raw follower count.',
    };
  }

  // Prioritize followers / reach
  if (lower.includes('follower') && (lower.includes('more') || lower.includes('priorit'))) {
    next.prioritizeEngagementOverFollowers = false;
    return {
      next,
      acknowledgement: 'Relaxed efficiency weighting to favor larger follower-snapshot reach alongside predicted engagement.',
    };
  }

  // Why didn't you select Creator_XX?
  if (matchedCreator && (lower.includes('why') || lower.includes('explain'))) {
    const explanation =
      matchedCreator.audit.status === 'hold_pending_review'
        ? `${matchedCreator.code} was held pending human review: ${matchedCreator.audit.neutralSummary} (${matchedCreator.audit.flags[0] ?? 'Audit flag raised'}).`
        : matchedCreator.audit.status === 'review_recommended'
        ? `${matchedCreator.code} has strong upside (${matchedCreator.predictedInteractions.toLocaleString('en-IN')} illustrative midpoint) but wide variance and low comment-to-like ratio (${(
            matchedCreator.audit.commentToLikeRatio * 100
          ).toFixed(1)}%). Under strict safety mode they are held; otherwise they receive a capped trial allocation.`
        : `${matchedCreator.code} (${formatInr(matchedCreator.simulatedFeeInr)} simulated fee, ${matchedCreator.region}) was ranked below higher-efficiency matches on engagement-per-rupee or budget fit. ${matchedCreator.uncertaintyNote}`;

    return {
      next,
      acknowledgement: `Explained decision rationale for ${matchedCreator.code} using agent evidence.`,
      explanation,
    };
  }

  // Exclude / Include specific creator
  if (matchedCreator && (lower.includes('remove') || lower.includes('exclude') || lower.includes('drop'))) {
    if (!next.excludedCreatorCodes.includes(matchedCreator.code)) {
      next.excludedCreatorCodes.push(matchedCreator.code);
    }
    next.forcedIncludeCodes = next.forcedIncludeCodes.filter((c) => c !== matchedCreator.code);
    return {
      next,
      acknowledgement: `Removed ${matchedCreator.code} from the candidate pool and reallocated spend.`,
    };
  }

  if (matchedCreator && (lower.includes('include') || lower.includes('add') || lower.includes('back'))) {
    next.excludedCreatorCodes = next.excludedCreatorCodes.filter((c) => c !== matchedCreator.code);
    if (!next.forcedIncludeCodes.includes(matchedCreator.code)) {
      next.forcedIncludeCodes.push(matchedCreator.code);
    }
    return {
      next,
      acknowledgement: `Added ${matchedCreator.code} into the plan under conflict-aware fee caps where audit review flags apply.`,
    };
  }

  return {
    next,
    acknowledgement:
      'Refreshed plan evaluation. Try specific pushbacks like "Reduce budget to ₹6 lakh", "Why not Creator_04?", "Remove creators with unresolved brand-safety concerns", or "Prioritize engagement over followers".',
  };
}
