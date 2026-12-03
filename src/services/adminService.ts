import type {
  ResumeAnalysisResult,
  RoleRule,
  ServerSessionLog,
  SessionLogStats,
} from '../types/hireready';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `API request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchRoleRules(): Promise<RoleRule[]> {
  const data = await requestJson<{ rules: RoleRule[] }>('/api/rules');
  return data.rules;
}

export async function createRoleRule(
  rule: Omit<RoleRule, 'id' | 'updatedAt'> & { id?: string }
): Promise<{ rule: RoleRule; rules: RoleRule[] }> {
  return requestJson('/api/rules', {
    method: 'POST',
    body: JSON.stringify(rule),
  });
}

export async function updateRoleRule(
  id: string,
  updates: Partial<RoleRule>
): Promise<{ rule: RoleRule; rules: RoleRule[] }> {
  return requestJson(`/api/rules/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function deleteRoleRule(id: string): Promise<{ deletedId: string; rules: RoleRule[] }> {
  return requestJson(`/api/rules/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function resetRoleRules(): Promise<RoleRule[]> {
  const data = await requestJson<{ rules: RoleRule[] }>('/api/rules/reset', {
    method: 'POST',
  });
  return data.rules;
}

export async function testRuleScoring(params: {
  resumeText: string;
  targetRole: string;
  jobDescription: string;
  ruleId?: string;
  ruleOverride?: Partial<RoleRule>;
}): Promise<ResumeAnalysisResult> {
  try {
    return await requestJson<ResumeAnalysisResult>('/api/scoring/calculate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  } catch {
    // Client-side fallback calculation using the current ruleOverride if backend is offline
    const rule = params.ruleOverride;
    const keywords = rule?.keywords || [];
    const resumeLower = params.resumeText.toLowerCase();
    const matchedWithWeights = keywords.filter((k) =>
      resumeLower.includes(k.keyword.toLowerCase())
    );
    const missingWithWeights = keywords.filter(
      (k) => !resumeLower.includes(k.keyword.toLowerCase())
    );
    const totalWeight = keywords.reduce((s, k) => s + (k.weight || 1), 0);
    const earnedWeight = matchedWithWeights.reduce((s, k) => s + (k.weight || 1), 0);
    const keywordScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 60;
    const metricsScore = /\d+%|\d+\+/.test(params.resumeText) ? 75 : 50;
    const alignmentScore = 75;

    const w = rule?.scoringWeights || {
      keywordMatchWeight: 55,
      experienceMetricsWeight: 20,
      roleAlignmentWeight: 25,
    };
    const wSum = Math.max(
      1,
      w.keywordMatchWeight + w.experienceMetricsWeight + w.roleAlignmentWeight
    );
    const atsScore = Math.round(
      (keywordScore * w.keywordMatchWeight +
        metricsScore * w.experienceMetricsWeight +
        alignmentScore * w.roleAlignmentWeight) /
        wSum
    );
    const passThreshold = rule?.passThreshold ?? 70;

    return {
      atsScore,
      summary: `Evaluated sample resume against "${rule?.roleName || params.targetRole}" (pass threshold ${passThreshold}%). Weighted score: ${atsScore}%.`,
      matchedSkills: matchedWithWeights.map((m) => m.keyword),
      missingKeywords: missingWithWeights.map((m) => m.keyword),
      matchedWithWeights,
      missingWithWeights,
      bulletImprovements: [],
      scoreBreakdown: {
        keywordScore,
        metricsScore,
        alignmentScore,
      },
      appliedRule: {
        id: rule?.id || params.ruleId || 'preview',
        roleName: rule?.roleName || params.targetRole,
        passThreshold,
        passed: atsScore >= passThreshold,
      },
      source: 'demo',
    };
  }
}

export async function fetchSessionLogs(): Promise<{
  sessions: ServerSessionLog[];
  stats: SessionLogStats;
}> {
  return requestJson('/api/sessions');
}

export async function recordSessionLog(
  payload: Omit<ServerSessionLog, 'updatedAt'>
): Promise<ServerSessionLog> {
  const data = await requestJson<{ session: ServerSessionLog }>('/api/sessions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.session;
}

export async function removeSessionLog(id: string): Promise<void> {
  await requestJson(`/api/sessions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
