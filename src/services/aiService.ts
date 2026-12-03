import type {
  EngineSource,
  InterviewAnswer,
  InterviewQuestion,
  ReadinessLevel,
  ReadinessScorecardResult,
  ResumeAnalysisResult,
} from '../types/hireready';

const CLIENT_KEY_STORAGE = 'hireready_gemini_api_key';

export function getStoredGeminiKey(): string {
  try {
    return localStorage.getItem(CLIENT_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setStoredGeminiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(CLIENT_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(CLIENT_KEY_STORAGE);
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function checkAiHealth(): Promise<{
  serverOnline: boolean;
  serverGeminiConfigured: boolean;
  model: string;
}> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return { serverOnline: false, serverGeminiConfigured: false, model: 'gemini-2.5-flash' };
    }
    const data = await res.json();
    return {
      serverOnline: true,
      serverGeminiConfigured: Boolean(data.geminiConfigured),
      model: String(data.model || 'gemini-2.5-flash'),
    };
  } catch {
    return { serverOnline: false, serverGeminiConfigured: false, model: 'gemini-2.5-flash' };
  }
}

async function postApi<T>(path: string, body: unknown, apiKey?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey?.trim()) {
    headers['x-gemini-api-key'] = apiKey.trim();
  }

  const res = await fetch(path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

async function callGeminiDirect(
  apiKey: string,
  prompt: string,
  responseSchema: Record<string, unknown>,
  temperature = 0.25
) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Empty JSON response from Gemini API');
  }
  return JSON.parse(rawText);
}

// ---------- Local Deterministic Demo Engine (for instant frictionless testing without API keys) ----------

const SKILL_CATALOG = [
  'React',
  'TypeScript',
  'JavaScript',
  'Next.js',
  'Tailwind CSS',
  'Node.js',
  'Express',
  'Python',
  'PostgreSQL',
  'Supabase',
  'GraphQL',
  'REST APIs',
  'Docker',
  'Kubernetes',
  'AWS',
  'CI/CD',
  'Playwright',
  'Vitest',
  'Jest',
  'Redux',
  'WebSockets',
  'Core Web Vitals',
  'Accessibility',
  'WCAG',
  'Design Systems',
  'SQL',
  'Git',
  'System Design',
  'LLM',
  'AI',
  'Microservices',
  'Redis',
  'Performance Optimization',
  'Code Splitting',
  'Bundle Analysis',
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractBullets(resumeText: string): string[] {
  const lines = resumeText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 24 && (l.startsWith('-') || l.startsWith('•') || l.startsWith('*')));
  const cleaned = lines.map((l) => l.replace(/^[-•*]\s*/, '').trim());
  if (cleaned.length >= 3) return cleaned.slice(0, 3);

  const sentences = resumeText
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30 && s.length < 180 && !s.includes('@'));
  return sentences.slice(0, 3);
}

function runDemoAnalyze(
  resumeText: string,
  targetRole: string,
  jobDescription: string
): ResumeAnalysisResult {
  const resumeLower = resumeText.toLowerCase();
  const jdLower = `${targetRole} ${jobDescription}`.toLowerCase();

  const jdSkills = SKILL_CATALOG.filter((skill) =>
    new RegExp(`\\b${escapeRegex(skill.toLowerCase())}\\b`, 'i').test(jdLower)
  );

  // Also check custom technical tokens if catalog matches are sparse
  const matchedSkills: string[] = [];
  const missingKeywords: string[] = [];

  for (const skill of jdSkills) {
    if (new RegExp(`\\b${escapeRegex(skill.toLowerCase())}\\b`, 'i').test(resumeLower)) {
      matchedSkills.push(skill);
    } else {
      missingKeywords.push(skill);
    }
  }

  // Add resume strengths even if not explicitly repeated
  for (const skill of SKILL_CATALOG) {
    if (
      matchedSkills.length < 8 &&
      !matchedSkills.includes(skill) &&
      !missingKeywords.includes(skill) &&
      new RegExp(`\\b${escapeRegex(skill.toLowerCase())}\\b`, 'i').test(resumeLower)
    ) {
      matchedSkills.push(skill);
    }
  }

  if (matchedSkills.length === 0) {
    matchedSkills.push('Problem Solving', 'Cross-functional Collaboration', 'Software Delivery');
  }
  if (missingKeywords.length === 0) {
    missingKeywords.push('Measurable KPIs', 'System Architecture Trade-offs', 'CI/CD Quality Gates');
  }

  const jdRelevantTotal = Math.max(jdSkills.length, 4);
  const jdOverlapCount = jdSkills.filter((s) => matchedSkills.includes(s)).length;
  const hasQuantifiedMetrics = /\d+%|\d+x|\$\d+|\d+\+/.test(resumeText);
  const rawScore = Math.round(
    42 + (jdOverlapCount / jdRelevantTotal) * 44 + (hasQuantifiedMetrics ? 8 : 0)
  );
  const atsScore = Math.max(35, Math.min(94, rawScore));

  const rawBullets = extractBullets(resumeText);
  const focusMissing = missingKeywords.slice(0, 3);

  const defaultBefore = [
    'Built dashboard views and integrated APIs for customer workflows.',
    'Worked with team members to fix bugs and improve performance.',
    'Maintained reusable components and wrote frontend unit tests.',
  ];

  const bulletImprovements = [0, 1, 2].map((idx) => {
    const before = rawBullets[idx] || defaultBefore[idx];
    const kw = focusMissing[idx] || matchedSkills[idx] || targetRole;
    const templates = [
      `Architected and delivered high-throughput ${targetRole} workflows leveraging ${matchedSkills[0] || 'modern tooling'}, incorporating ${kw} to cut latency by [X]% across [Y]+ active users.`,
      `Spearheaded end-to-end optimization around ${kw} and automated quality gates, elevating release reliability to [99.X]% and reducing regression defects by [X]%.`,
      `Partnered across product and engineering to standardize ${kw} practices and reusable architecture patterns, accelerating feature delivery velocity by [X]%.`,
    ];
    return {
      before,
      after: templates[idx],
      rationale: `Replaces passive phrasing with an ownership verb, injects the role-critical keyword "${kw}", and adds a clear placeholder for measurable business impact.`,
    };
  });

  return {
    atsScore,
    summary: `Your resume shows strong alignment on ${matchedSkills
      .slice(0, 3)
      .join(', ')} for the ${targetRole} role. Closing gaps around ${missingKeywords
      .slice(0, 3)
      .join(', ')} and adding quantified impact metrics will meaningfully boost ATS ranking.`,
    matchedSkills: matchedSkills.slice(0, 10),
    missingKeywords: missingKeywords.slice(0, 8),
    bulletImprovements,
    source: 'demo',
  };
}

function runDemoQuestions(
  targetRole: string,
  matchedSkills: string[],
  missingKeywords: string[]
): InterviewQuestion[] {
  const s1 = matchedSkills[0] || 'your primary stack';
  const s2 = matchedSkills[1] || 'system performance';
  const g1 = missingKeywords[0] || 'observability & testing';

  return [
    {
      id: 1,
      category: 'technical',
      focusSkill: s1,
      question: `In the context of a ${targetRole} role, how do you structure state, data fetching, and error boundaries in ${s1} so the application stays predictable as complexity grows?`,
    },
    {
      id: 2,
      category: 'technical',
      focusSkill: s2,
      question: `Walk me through how you diagnose and eliminate a performance bottleneck related to ${s2}. Which profiling metrics and concrete optimizations do you reach for first?`,
    },
    {
      id: 3,
      category: 'technical',
      focusSkill: g1,
      question: `This role emphasizes ${g1}. How would you design an automated strategy and architecture around ${g1} to catch regressions before production?`,
    },
    {
      id: 4,
      category: 'scenario',
      focusSkill: 'Architecture Trade-offs',
      question: `Tell me about the most technically challenging project on your resume. What architectural trade-off did you make under a tight deadline, and what would you change today?`,
    },
    {
      id: 5,
      category: 'scenario',
      focusSkill: 'Cross-Team Execution',
      question: `Describe a time you uncovered a critical ambiguity or quality risk late in a sprint. How did you align product, design, and engineering to ship safely?`,
    },
  ];
}

function runDemoEvaluate(
  targetRole: string,
  questions: InterviewQuestion[],
  answers: InterviewAnswer[]
): ReadinessScorecardResult {
  const evaluations = questions.map((q) => {
    const ans = answers.find((a) => a.questionId === q.id);
    const text = (ans?.answer || '').trim();
    const wordCount = text ? text.split(/\s+/).length : 0;

    let score = 2;
    if (wordCount === 0) {
      score = 0;
    } else if (wordCount < 15) {
      score = 4;
    } else if (wordCount < 40) {
      score = 6;
    } else if (wordCount < 85) {
      score = 8;
    } else {
      score = 9;
    }

    const hasNumbers = /\d+%|\d+ms|\d+x|\d+/.test(text);
    const hasStructure = /because|therefore|trade-off|result|impact|measured|reduced|improved/i.test(
      text
    );
    if (wordCount >= 20 && hasNumbers) score = Math.min(10, score + 1);
    if (wordCount >= 20 && hasStructure) score = Math.min(10, score + 1);
    score = Math.max(0, Math.min(10, score));

    const feedback =
      wordCount === 0
        ? `No answer was submitted. For ${q.focusSkill}, aim for a concise 60–90 second response covering your approach, trade-offs, and a measurable outcome.`
        : score >= 8
          ? `Strong, well-structured explanation covering ${q.focusSkill}. Adding one specific production metric or edge-case trade-off would push this to a 10/10.`
          : `Good foundational direction on ${q.focusSkill}, though the response is brief. Expand with a concrete example, the exact tools/patterns used, and the measurable result.`;

    const modelAnswer =
      q.category === 'technical'
        ? `For ${q.focusSkill} in a ${targetRole} setting, I separate server/cache state from local UI state and establish clear error and loading boundaries at feature seams. When optimizing, I profile real bottlenecks first using browser DevTools and telemetry before applying targeted fixes like route-level code splitting or request deduplication. This approach keeps latency predictable while maintaining clean test coverage.`
        : `On a recent core delivery project, we faced rising latency and inconsistent UX across modules. I proposed a phased rollout behind feature flags, aligned backend and design on explicit API contracts, and added automated smoke checks in CI. As a result, we shipped on schedule with zero P1 regressions and cut user task completion time significantly.`;

    return {
      questionId: q.id,
      score,
      feedback,
      modelAnswer,
    };
  });

  const avg = evaluations.reduce((sum, e) => sum + e.score, 0) / Math.max(1, evaluations.length);
  const overallScore = Math.round(avg * 10);
  const readinessLevel: ReadinessLevel =
    overallScore >= 75
      ? 'Interview Ready'
      : overallScore >= 55
        ? 'Almost Ready'
        : 'Needs Practice';

  return {
    overallScore,
    readinessLevel,
    summary: `Across the 5 ${targetRole} questions, your overall readiness is ${overallScore}% (${readinessLevel}). Focus on anchoring every technical and scenario answer with concrete trade-offs and quantified outcomes.`,
    evaluations,
    source: 'demo',
  };
}

// ---------- Public AI Service Functions ----------

export async function analyzeResume(params: {
  resumeText: string;
  targetRole: string;
  jobDescription: string;
  useDemoMode?: boolean;
}): Promise<ResumeAnalysisResult> {
  const clientKey = getStoredGeminiKey();
  if (params.useDemoMode) {
    return runDemoAnalyze(params.resumeText, params.targetRole, params.jobDescription);
  }

  // 1. Try Express backend proxy first
  try {
    return await postApi<ResumeAnalysisResult>(
      '/api/ai/analyze',
      {
        resumeText: params.resumeText,
        targetRole: params.targetRole,
        jobDescription: params.jobDescription,
      },
      clientKey
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    // 2. If user provided a client key and proxy wasn't reachable, call Gemini directly
    if (clientKey && !msg.includes('400')) {
      try {
        const parsed = await callGeminiDirect(
          clientKey,
          `Analyze this resume for ${params.targetRole}.\nJD:\n${params.jobDescription}\nResume:\n${params.resumeText.slice(0, 12000)}`,
          {
            type: 'OBJECT',
            properties: {
              atsScore: { type: 'INTEGER' },
              summary: { type: 'STRING' },
              matchedSkills: { type: 'ARRAY', items: { type: 'STRING' } },
              missingKeywords: { type: 'ARRAY', items: { type: 'STRING' } },
              bulletImprovements: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    before: { type: 'STRING' },
                    after: { type: 'STRING' },
                    rationale: { type: 'STRING' },
                  },
                  required: ['before', 'after', 'rationale'],
                },
              },
            },
            required: [
              'atsScore',
              'summary',
              'matchedSkills',
              'missingKeywords',
              'bulletImprovements',
            ],
          }
        );
        return {
          atsScore: Math.max(0, Math.min(100, Math.round(Number(parsed.atsScore) || 0))),
          summary: String(parsed.summary || ''),
          matchedSkills: (parsed.matchedSkills || []).slice(0, 12),
          missingKeywords: (parsed.missingKeywords || []).slice(0, 10),
          bulletImprovements: (parsed.bulletImprovements || []).slice(0, 3),
          source: 'gemini-client',
        };
      } catch {
        // fall through to demo fallback
      }
    }

    // 3. Fallback gracefully to Local Demo Engine if no Gemini API key is configured
    return runDemoAnalyze(params.resumeText, params.targetRole, params.jobDescription);
  }
}

export async function generateInterviewQuestions(params: {
  resumeText: string;
  targetRole: string;
  jobDescription: string;
  matchedSkills: string[];
  missingKeywords: string[];
  useDemoMode?: boolean;
}): Promise<{ questions: InterviewQuestion[]; source: EngineSource }> {
  const clientKey = getStoredGeminiKey();
  if (params.useDemoMode) {
    return {
      questions: runDemoQuestions(params.targetRole, params.matchedSkills, params.missingKeywords),
      source: 'demo',
    };
  }

  try {
    const res = await postApi<{ questions: InterviewQuestion[]; source?: EngineSource }>(
      '/api/ai/questions',
      {
        resumeText: params.resumeText,
        targetRole: params.targetRole,
        jobDescription: params.jobDescription,
        matchedSkills: params.matchedSkills,
        missingKeywords: params.missingKeywords,
      },
      clientKey
    );
    return {
      questions: res.questions,
      source: res.source || (clientKey ? 'gemini-client' : 'gemini-server'),
    };
  } catch {
    if (clientKey) {
      try {
        const parsed = await callGeminiDirect(
          clientKey,
          `Generate exactly 5 tailored mock interview questions (first 3 category="technical", last 2 category="scenario") for role "${params.targetRole}". Missing keywords: ${params.missingKeywords.join(', ')}. Resume:\n${params.resumeText.slice(0, 10000)}`,
          {
            type: 'OBJECT',
            properties: {
              questions: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    id: { type: 'INTEGER' },
                    category: { type: 'STRING', enum: ['technical', 'scenario'] },
                    focusSkill: { type: 'STRING' },
                    question: { type: 'STRING' },
                  },
                  required: ['id', 'category', 'focusSkill', 'question'],
                },
              },
            },
            required: ['questions'],
          },
          0.4
        );
        const list = (parsed.questions || []).slice(0, 5).map((q: InterviewQuestion, idx: number) => ({
          id: idx + 1,
          category: idx < 3 ? ('technical' as const) : ('scenario' as const),
          focusSkill: q.focusSkill || 'Role Competency',
          question: q.question,
        }));
        return { questions: list, source: 'gemini-client' };
      } catch {
        // fall through
      }
    }

    return {
      questions: runDemoQuestions(params.targetRole, params.matchedSkills, params.missingKeywords),
      source: 'demo',
    };
  }
}

export async function evaluateInterview(params: {
  targetRole: string;
  resumeText: string;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  useDemoMode?: boolean;
}): Promise<ReadinessScorecardResult> {
  const clientKey = getStoredGeminiKey();
  if (params.useDemoMode) {
    return runDemoEvaluate(params.targetRole, params.questions, params.answers);
  }

  try {
    return await postApi<ReadinessScorecardResult>(
      '/api/ai/evaluate',
      {
        targetRole: params.targetRole,
        resumeText: params.resumeText,
        questions: params.questions,
        answers: params.answers,
      },
      clientKey
    );
  } catch {
    if (clientKey) {
      try {
        const qa = params.questions
          .map((q) => {
            const a = params.answers.find((item) => item.questionId === q.id);
            return `Q${q.id} (${q.category} - ${q.focusSkill}): ${q.question}\nAnswer: ${a?.answer || '[Empty]'}`;
          })
          .join('\n\n');
        const parsed = await callGeminiDirect(
          clientKey,
          `Evaluate all 5 answers for ${params.targetRole} and return overallScore (0-100), readinessLevel, summary, and 5 evaluations with score (0-10), feedback, modelAnswer.\n\n${qa}`,
          {
            type: 'OBJECT',
            properties: {
              overallScore: { type: 'INTEGER' },
              readinessLevel: {
                type: 'STRING',
                enum: ['Interview Ready', 'Almost Ready', 'Needs Practice'],
              },
              summary: { type: 'STRING' },
              evaluations: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    questionId: { type: 'INTEGER' },
                    score: { type: 'INTEGER' },
                    feedback: { type: 'STRING' },
                    modelAnswer: { type: 'STRING' },
                  },
                  required: ['questionId', 'score', 'feedback', 'modelAnswer'],
                },
              },
            },
            required: ['overallScore', 'readinessLevel', 'summary', 'evaluations'],
          }
        );
        return {
          overallScore: Math.max(0, Math.min(100, Math.round(Number(parsed.overallScore) || 0))),
          readinessLevel: parsed.readinessLevel,
          summary: String(parsed.summary || ''),
          evaluations: parsed.evaluations || [],
          source: 'gemini-client',
        };
      } catch {
        // fall through
      }
    }

    return runDemoEvaluate(params.targetRole, params.questions, params.answers);
  }
}
