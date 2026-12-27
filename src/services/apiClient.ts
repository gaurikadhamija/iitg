import { AuthSession, CampaignConstraints, UserRole } from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

export function getConfiguredApiBaseUrl(): string {
  return API_BASE_URL;
}

export function isExternalBackendConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = (data as { detail?: string; error?: string }).detail || (data as { error?: string }).error || `Request failed (${response.status})`;
    throw new Error(detail);
  }
  return data as T;
}

/**
 * Existing FastAPI Backend Integration Contract (configured via VITE_API_BASE_URL).
 * Matches uploaded main.py endpoints without modifying backend files.
 */
export const fastApiClient = {
  async checkHealth(): Promise<{ database: string; test_result?: number; error?: string }> {
    if (!API_BASE_URL) {
      throw new Error('VITE_API_BASE_URL is not configured in this preview environment.');
    }
    return requestJson(`${API_BASE_URL}/db-check`);
  },

  async login(email: string, password: string): Promise<AuthSession> {
    if (!API_BASE_URL) {
      throw new Error('No external FastAPI server configured.');
    }
    const res = await requestJson<{
      access_token: string;
      user: { id: string; email: string; role: UserRole };
    }>(`${API_BASE_URL}/login`, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const me = await requestJson<{
      user: { id: string; name: string; email: string; role: UserRole };
      workspace: { id: string; name: string };
    }>(`${API_BASE_URL}/me`, {
      headers: { Authorization: `Bearer ${res.access_token}` },
    });

    return {
      mode: 'api',
      token: res.access_token,
      user: me.user,
      workspace: me.workspace,
    };
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    workspace_name: string;
    niche?: string;
    instagram_username?: string;
    region?: string;
    brand_name?: string;
    industry?: string;
    agency_name?: string;
    specialization?: string;
  }): Promise<{ message: string }> {
    if (!API_BASE_URL) {
      throw new Error('No external FastAPI server configured.');
    }
    return requestJson(`${API_BASE_URL}/users`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

/**
 * Server-side Gemini Intent Proxy (Express routes in /server.ts).
 * The API key stays strictly server-side; the browser only receives structured intent JSON.
 */
export interface ParsedGoalResponse {
  parsed: Omit<CampaignConstraints, 'rawGoal' | 'excludedCreatorCodes' | 'forcedIncludeCodes'> & {
    summaryNote: string;
  };
  source: 'gemini-server';
}

export interface PushbackUpdateResponse {
  update: {
    actionType:
      | 'rebudget'
      | 'prioritize_engagement'
      | 'remove_flagged'
      | 'exclude_creator'
      | 'include_creator'
      | 'explain_creator'
      | 'update_region'
      | 'general_clarify';
    newBudgetInr: number;
    prioritizeEngagementOverFollowers: boolean;
    strictBrandSafety: boolean;
    targetCreatorCode: string;
    newRegion: string;
    acknowledgement: string;
  };
  source: 'gemini-server';
}

export const aiProxyClient = {
  async status(): Promise<{ available: boolean; provider: string; mode: string }> {
    return requestJson('/api/ai/status');
  },

  async parseGoal(goalText: string): Promise<ParsedGoalResponse> {
    return requestJson('/api/ai/parse-goal', {
      method: 'POST',
      body: JSON.stringify({ goalText }),
    });
  },

  async interpretPushback(
    message: string,
    currentConstraints: CampaignConstraints,
    availableCreatorCodes: string[]
  ): Promise<PushbackUpdateResponse> {
    return requestJson('/api/ai/pushback', {
      method: 'POST',
      body: JSON.stringify({
        message,
        currentConstraints,
        availableCreatorCodes,
      }),
    });
  },
};
