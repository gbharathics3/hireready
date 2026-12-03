import { readRules, type RoleRule } from './store.js';

export interface RuleScoreBreakdown {
  keywordScore: number;
  metricsScore: number;
  alignmentScore: number;
}

export interface AppliedRuleSummary {
  id: string;
  roleName: string;
  passThreshold: number;
  passed: boolean;
}

export interface WeightedScoreResult {
  atsScore: number;
  summary: string;
  matchedSkills: string[];
  missingKeywords: string[];
  matchedWithWeights: Array<{ keyword: string; weight: number; required: boolean }>;
  missingWithWeights: Array<{ keyword: string; weight: number; required: boolean }>;
  bulletImprovements: Array<{ before: string; after: string; rationale: string }>;
  scoreBreakdown: RuleScoreBreakdown;
  appliedRule: AppliedRuleSummary;
  source: 'rules-engine';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsToken(haystack: string, needle: string): boolean {
  const normalizedNeedle = needle.trim().toLowerCase();
  if (!normalizedNeedle) return false;
  // Handle symbols like CI/CD or Node.js cleanly
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(normalizedNeedle)}([^a-z0-9]|$)`, 'i');
  return pattern.test(haystack);
}

export function findMatchingRoleRule(targetRole: string, rules: RoleRule[]): RoleRule {
  const allRules = rules;
  const roleLower = targetRole.toLowerCase();

  let bestRule = allRules[0];
  let bestHits = -1;

  for (const rule of allRules) {
    let hits = 0;
    if (roleLower.includes(rule.roleName.toLowerCase())) {
      hits += 3;
    }
    for (const pattern of (Array.isArray(rule.matchPatterns) ? rule.matchPatterns : [])) {
      if (pattern.trim() && roleLower.includes(pattern.trim().toLowerCase())) {
        hits += 2;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestRule = rule;
    }
  }

  return (
    bestRule || {
      id: 'general',
      roleName: 'General Software Role',
      matchPatterns: [],
      passThreshold: 65,
      scoringWeights: {
        keywordMatchWeight: 55,
        experienceMetricsWeight: 20,
        roleAlignmentWeight: 25,
      },
      keywords: [
        { keyword: 'TypeScript', weight: 4 },
        { keyword: 'REST APIs', weight: 3 },
        { keyword: 'Testing', weight: 3 },
        { keyword: 'CI/CD', weight: 2 },
      ],
      updatedAt: new Date().toISOString(),
    }
  );
}

function extractBullets(resumeText: string): string[] {
  const lines = resumeText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 22 && /^[-•*]/.test(line))
    .map((line) => line.replace(/^[-•*]\s*/, '').trim());

  if (lines.length >= 3) return lines.slice(0, 3);

  const sentences = resumeText
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 28 && s.length < 180 && !s.includes('@'));
  return sentences.slice(0, 3);
}

export async function calculateWeightedResumeScore(params: {
  resumeText: string;
  targetRole: string;
  jobDescription: string;
  ruleId?: string;
  ruleOverride?: Partial<RoleRule>;
}): Promise<WeightedScoreResult> {
  const allRules = await readRules();
  const baseRule = params.ruleId
    ? allRules.find((r) => r.id === params.ruleId) || findMatchingRoleRule(params.targetRole, allRules)
    : findMatchingRoleRule(params.targetRole, allRules);

  const selectedRule: RoleRule = params.ruleOverride
    ? {
        ...baseRule,
        ...params.ruleOverride,
        scoringWeights: params.ruleOverride.scoringWeights || baseRule.scoringWeights,
        keywords: Array.isArray(params.ruleOverride.keywords)
          ? params.ruleOverride.keywords
          : baseRule.keywords,
        matchPatterns: Array.isArray(params.ruleOverride.matchPatterns)
          ? params.ruleOverride.matchPatterns
          : baseRule.matchPatterns,
      }
    : baseRule;

  const resumeLower = params.resumeText.toLowerCase();
  const jdLower = `${params.targetRole}\n${params.jobDescription}`.toLowerCase();

  // Combine rule keywords with dynamic JD keywords if present in other rules
  const keywordMap = new Map<string, { keyword: string; weight: number; required: boolean }>();
  for (const kw of (Array.isArray(selectedRule.keywords) ? selectedRule.keywords : [])) {
    keywordMap.set(kw.keyword.toLowerCase(), {
      keyword: kw.keyword,
      weight: Math.max(1, Math.min(5, Number(kw.weight) || 1)),
      required: Boolean(kw.required),
    });
  }

  // Pull any additional high-signal tokens explicitly mentioned in JD from our global catalog
  for (const r of allRules) {
    for (const kw of (Array.isArray(r.keywords) ? r.keywords : [])) {
      const key = kw.keyword.toLowerCase();
      if (!keywordMap.has(key) && containsToken(jdLower, kw.keyword)) {
        keywordMap.set(key, {
          keyword: kw.keyword,
          weight: Math.max(1, Math.min(4, kw.weight)),
          required: false,
        });
      }
    }
  }

  const evaluatedKeywords = Array.from(keywordMap.values());
  const matchedWithWeights: Array<{ keyword: string; weight: number; required: boolean }> = [];
  const missingWithWeights: Array<{ keyword: string; weight: number; required: boolean }> = [];

  let earnedWeight = 0;
  let totalWeight = 0;

  for (const item of evaluatedKeywords) {
    // Give slightly extra importance if keyword also appears in the JD
    const inJd = containsToken(jdLower, item.keyword);
    const effectiveWeight = item.weight + (inJd ? 1 : 0);
    totalWeight += effectiveWeight;

    if (containsToken(resumeLower, item.keyword)) {
      earnedWeight += effectiveWeight;
      matchedWithWeights.push(item);
    } else if (inJd || item.required || item.weight >= 3) {
      missingWithWeights.push(item);
    }
  }

  // Sort by highest weight first
  matchedWithWeights.sort((a, b) => b.weight - a.weight);
  missingWithWeights.sort((a, b) => b.weight - a.weight);

  const keywordScore =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 50;

  // 2. Quantified Experience Metrics Score (0-100)
  const metricMatches = params.resumeText.match(/(\d+%|\d+x|\$\d+|\d+\+|\d+\s*(ms|s|users|req|requests|customers))/gi) || [];
  const actionVerbs = params.resumeText.match(/\b(architected|built|led|spearheaded|designed|optimized|reduced|improved|delivered|scaled|automated|launched)\b/gi) || [];
  const metricsScore = Math.min(
    100,
    35 + Math.min(metricMatches.length, 5) * 9 + Math.min(actionVerbs.length, 6) * 4
  );

  // 3. Role Alignment Score (0-100)
  const roleTokens = params.targetRole
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !['and', 'the', 'for', 'with'].includes(t));
  const matchedRoleTokens = roleTokens.filter((t) => resumeLower.includes(t));
  const hasSections =
    /experience/i.test(params.resumeText) && /skills|projects/i.test(params.resumeText);
  const tokenRatio = roleTokens.length > 0 ? matchedRoleTokens.length / roleTokens.length : 0.6;
  const alignmentScore = Math.min(
    100,
    Math.round(35 + tokenRatio * 45 + (hasSections ? 20 : 8))
  );

  const sw = (selectedRule.scoringWeights && typeof selectedRule.scoringWeights === 'object') ? (selectedRule.scoringWeights as Record<string, unknown>) : {};
  const keywordMatchWeight = Number(sw.keywordMatchWeight ?? 50);
  const experienceMetricsWeight = Number(sw.experienceMetricsWeight ?? 25);
  const roleAlignmentWeight = Number(sw.roleAlignmentWeight ?? 25);
  const weightSum = Math.max(
    1,
    keywordMatchWeight + experienceMetricsWeight + roleAlignmentWeight
  );

  const atsScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (keywordScore * keywordMatchWeight +
          metricsScore * experienceMetricsWeight +
          alignmentScore * roleAlignmentWeight) /
          weightSum
      )
    )
  );

  const rawBullets = extractBullets(params.resumeText);
  const topMissing = missingWithWeights.slice(0, 3).map((m) => m.keyword);
  const topMatched = matchedWithWeights.slice(0, 3).map((m) => m.keyword);

  const defaultBefore = [
    'Built dashboard features and integrated backend endpoints.',
    'Worked with teammates to fix bugs and improve reliability.',
    'Maintained reusable components and wrote automated tests.',
  ];

  const bulletImprovements = [0, 1, 2].map((idx) => {
    const before = rawBullets[idx] || defaultBefore[idx];
    const gapKw = topMissing[idx] || topMatched[idx] || selectedRule.roleName;
    const primarySkill = topMatched[0] || selectedRule.roleName;
    const rewrites = [
      `Architected high-impact ${selectedRule.roleName} workflows with ${primarySkill}, introducing ${gapKw} standards to improve performance by [X]% across [Y]+ users.`,
      `Spearheaded optimization initiatives focused on ${gapKw} and automated verification, cutting production regressions by [X]% and accelerating release cadence.`,
      `Collaborated across product and engineering to standardize ${gapKw} and measurable telemetry, reducing end-to-end delivery cycle time by [X]%.`,
    ];
    return {
      before,
      after: rewrites[idx],
      rationale: `Applies the "${selectedRule.roleName}" rule by prioritizing high-weight keyword "${gapKw}" and quantified impact placeholders.`,
    };
  });

  const passed = atsScore >= (selectedRule.passThreshold ?? 65);
  const summary = `Evaluated against the "${selectedRule.roleName}" rule (pass threshold ${
    (selectedRule.passThreshold ?? 65)
  }%). Weighted score is ${atsScore}% (Keywords ${keywordScore}% · Metrics ${metricsScore}% · Alignment ${alignmentScore}%). ${
    missingWithWeights.length > 0
      ? `Highest-weight missing keywords to add: ${missingWithWeights
          .slice(0, 3)
          .map((m) => `${m.keyword} (w${m.weight})`)
          .join(', ')}.`
      : 'Strong coverage across all weighted role keywords.'
  }`;

  return {
    atsScore,
    summary,
    matchedSkills: matchedWithWeights.map((m) => m.keyword).slice(0, 12),
    missingKeywords: missingWithWeights.map((m) => m.keyword).slice(0, 10),
    matchedWithWeights,
    missingWithWeights,
    bulletImprovements,
    scoreBreakdown: {
      keywordScore,
      metricsScore,
      alignmentScore,
    },
    appliedRule: {
      id: selectedRule.id,
      roleName: selectedRule.roleName,
      passThreshold: (selectedRule.passThreshold ?? 65),
      passed,
    },
    source: 'rules-engine',
  };
}

export function generateRuleBasedQuestions(params: {
  targetRole: string;
  matchedSkills: string[];
  missingKeywords: string[];
}) {
  const s1 = params.matchedSkills[0] || params.targetRole;
  const s2 = params.matchedSkills[1] || 'system performance & reliability';
  const g1 = params.missingKeywords[0] || 'automated testing & observability';

  return [
    {
      id: 1,
      category: 'technical' as const,
      focusSkill: s1,
      question: `For a ${params.targetRole} position, how do you architect ${s1} boundaries, error handling, and data flow so the codebase stays maintainable as team size scales?`,
    },
    {
      id: 2,
      category: 'technical' as const,
      focusSkill: s2,
      question: `Walk through how you diagnose and resolve a production latency or memory bottleneck in ${s2}. Which measurements confirm your fix worked?`,
    },
    {
      id: 3,
      category: 'technical' as const,
      focusSkill: g1,
      question: `This role places strong weight on ${g1}. How would you introduce ${g1} incrementally into an existing production service or app?`,
    },
    {
      id: 4,
      category: 'scenario' as const,
      focusSkill: 'Architecture Trade-offs',
      question: `Tell me about a high-stakes technical trade-off from your resume. What constraints forced the decision, and how did you mitigate future tech debt?`,
    },
    {
      id: 5,
      category: 'scenario' as const,
      focusSkill: 'Delivery & Ownership',
      question: `Describe a time a critical dependency or requirement changed late in a sprint. How did you communicate risk and still ship reliably?`,
    },
  ];
}

export function evaluateInterviewServer(params: {
  targetRole: string;
  questions: Array<{
    id: number;
    category: 'technical' | 'scenario';
    focusSkill: string;
    question: string;
  }>;
  answers: Array<{
    questionId: number;
    answer: string;
    timeSpentSeconds: number;
  }>;
}) {
  const evaluations = params.questions.map((q) => {
    const ans = params.answers.find((a) => a.questionId === q.id);
    const text = (ans?.answer || '').trim();
    const words = text ? text.split(/\s+/).length : 0;

    let score = 0;
    if (words === 0) score = 0;
    else if (words < 15) score = 4;
    else if (words < 35) score = 6;
    else if (words < 75) score = 8;
    else score = 9;

    const hasMetric = /\d+%|\d+ms|\d+x|\d+/.test(text);
    const hasReasoning = /because|trade-off|result|impact|measured|reduced|improved|latency/i.test(
      text
    );
    if (words >= 18 && hasMetric) score = Math.min(10, score + 1);
    if (words >= 18 && hasReasoning) score = Math.min(10, score + 1);

    const feedback =
      words === 0
        ? `No answer recorded. For ${q.focusSkill}, summarize your approach, key trade-offs, and measurable impact in 3–5 sentences.`
        : score >= 8
          ? `Strong, specific answer covering ${q.focusSkill}. Adding one concrete metric or edge-case mitigation makes it stand out further.`
          : `Good starting direction on ${q.focusSkill}. Strengthen the response by naming exact architecture choices and a quantified outcome.`;

    const modelAnswer =
      q.category === 'technical'
        ? `In a ${params.targetRole} context, I isolate ${q.focusSkill} behind clean module contracts, measure baseline latency or error rates before optimizing, and enforce regression checks in CI so changes remain verifiable under load.`
        : `When handling shifting requirements on a core delivery milestone, I first quantified scope impact with product and engineering leads, shipped the critical path behind a feature flag, and scheduled fast-follow hardening with automated smoke coverage.`;

    return {
      questionId: q.id,
      score,
      feedback,
      modelAnswer,
    };
  });

  const avg = evaluations.reduce((sum, e) => sum + e.score, 0) / Math.max(1, evaluations.length);
  const overallScore = Math.round(avg * 10);
  const readinessLevel =
    overallScore >= 75
      ? ('Interview Ready' as const)
      : overallScore >= 55
        ? ('Almost Ready' as const)
        : ('Needs Practice' as const);

  return {
    overallScore,
    readinessLevel,
    summary: `Server evaluation complete for ${params.targetRole}: ${overallScore}% (${readinessLevel}). Ground answers in measurable metrics and explicit architectural trade-offs.`,
    evaluations,
    source: 'rules-engine' as const,
  };
}
