export type UserRole = 'brand' | 'agency' | 'creator';

export type PublicPage =
  | 'landing'
  | 'overview'
  | 'features'
  | 'how-it-works'
  | 'login'
  | 'signup';

export type AppPage =
  | 'dashboard'
  | 'planner'
  | 'agents'
  | 'trend-scout'
  | 'influencer-intel'
  | 'campaign-auditor'
  | 'creators'
  | 'reports'
  | 'imports'
  | 'settings';

export type AuditStatus = 'clear' | 'review_recommended' | 'hold_pending_review';

export type TrendDirection = 'rising' | 'steady' | 'cooling';

export interface CreatorPostPoint {
  date: string;
  mediaType: 'REEL' | 'CAROUSEL_ALBUM' | 'IMAGE';
  likes: number;
  comments: number;
  interactions: number;
  topic: string;
}

export interface CreatorIntelRecord {
  id: string;
  code: string; // Anonymized identifier per competition privacy rule
  archetype: string;
  niche: string;
  region: string;
  audienceSummary: string;
  snapshotFollowers: number; // Explicitly labeled snapshot; not used as historical denominator
  postsAnalyzed: number;
  medianInteractions: number;
  recentAvgInteractions: number;
  predictedInteractions: number; // Illustrative demo value (not from trained model yet)
  predictedLow80: number;
  predictedHigh80: number;
  consistencyIndex: number; // 0-100 dispersion summary for demo UI
  engagementRatePct: number;
  formatStrength: 'REEL' | 'CAROUSEL_ALBUM' | 'IMAGE';
  postingPerWeek: number;
  simulatedFeeInr: number; // Clearly flagged simulated pricing
  deliverablesIncluded: string;
  topicTags: string[];
  predictionDrivers: string[];
  uncertaintyNote: string;
  history: CreatorPostPoint[];
  audit: {
    status: AuditStatus;
    brandFitLabel: 'Strong Fit' | 'Moderate Fit' | 'Review Fit';
    brandFitScore: number; // Illustrative 0-100 compatibility
    anomalyScore: number; // 0-1 normalized unusualness indicator
    commentToLikeRatio: number;
    captionComplianceRate: number;
    flags: string[];
    neutralSummary: string;
    disclosureCheck: 'Clear' | 'Needs Reminder' | 'Incomplete';
  };
}

export interface TrendSignalRecord {
  id: string;
  topic: string;
  hashtag: string;
  niche: string;
  region: string;
  direction: TrendDirection;
  fourWeekChangePct: number;
  confidence: 'High' | 'Moderate' | 'Limited Data';
  sourceLabel: string;
  weeklyPoints: Array<{
    week: string;
    interestIndex: number; // 0-100 relative index
    isForecast?: boolean;
  }>;
  whyGainingTraction: string;
  relevantAudiences: string[];
  supportingPostCount: number;
}

export interface CampaignConstraints {
  campaignName: string;
  rawGoal: string;
  budgetInr: number;
  niche: string;
  targetAudience: string;
  region: string;
  objective: 'engagement' | 'awareness' | 'product_launch' | 'trust_building';
  prioritizeEngagementOverFollowers: boolean;
  strictBrandSafety: boolean;
  inferredTopics: string[];
  avoidTerms: string[];
  excludedCreatorCodes: string[];
  forcedIncludeCodes: string[];
  clarifyingQuestion?: string;
}

export interface AgentConflictResolution {
  creatorCode: string;
  trendSignal: string;
  intelSignal: string;
  auditSignal: string;
  conflictType: string;
  decision: 'Selected with Capped Spend' | 'Held for Human Review' | 'Selected (Minor Watch)' | 'Deferred';
  resolutionExplanation: string;
}

export interface AllocationEntry {
  creator: CreatorIntelRecord;
  allocatedBudgetInr: number;
  estimatedPosts: number;
  expectedInteractionsMid: number;
  expectedInteractionsLow: number;
  expectedInteractionsHigh: number;
  costPerExpectedInteraction: number;
  trendMatch: string;
  selectionReason: string;
  riskNote: string;
  adjustedByConflict: boolean;
  conflictNote?: string;
}

export interface RejectedEntry {
  creator: CreatorIntelRecord;
  reason: string;
  opportunityCostNote: string;
  agentDisagreement: boolean;
}

export interface PlanSnapshot {
  version: number;
  label: string;
  timestamp: string;
  constraints: CampaignConstraints;
  allocations: AllocationEntry[];
  deferred: RejectedEntry[];
  conflicts: AgentConflictResolution[];
  totalAllocatedInr: number;
  remainingBudgetInr: number;
  totalExpectedLow: number;
  totalExpectedMid: number;
  totalExpectedHigh: number;
  baselineFollowerStrategyMid: number;
  whatWasGivenUp: string[];
  whatCouldProveItWrong: string[];
  parserSource: 'gemini-server' | 'local-deterministic';
  summaryNarrative: string;
}

export interface PushbackMessage {
  id: string;
  role: 'manager' | 'system';
  text: string;
  meta?: string;
  timestamp: string;
}

export interface DataImportRecord {
  id: string;
  fileName: string;
  sourceType: 'csv_upload' | 'google_trends_csv' | 'academic_dataset';
  importedAt: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  status: 'completed' | 'partial' | 'preview';
  notes: string;
  headersDetected?: string[];
  sampleRows?: Record<string, string>[];
}

export interface AuthSession {
  mode: 'demo' | 'api';
  token?: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
  workspace: {
    id: string;
    name: string;
  };
}
