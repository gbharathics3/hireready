import { GoogleGenAI, Type } from '@google/genai';

export interface AnalyzePayload {
  resumeText: string;
  targetRole: string;
  jobDescription: string;
}

export interface QuestionsPayload {
  resumeText: string;
  targetRole: string;
  jobDescription: string;
  missingKeywords?: string[];
}

export interface EvaluatePayload {
  targetRole: string;
  resumeText: string;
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
}

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function getClient(overrideKey?: string): GoogleGenAI | null {
  const apiKey = overrideKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

export function hasServerGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'your_gemini_api_key_here');
}

export async function analyzeResumeWithGemini(
  payload: AnalyzePayload,
  overrideKey?: string
) {
  const ai = getClient(overrideKey);
  if (!ai) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const prompt = `You are an expert technical recruiter and ATS resume coach.
Analyze the candidate's resume against the target job role and job description.

Target Role:
${payload.targetRole}

Job Description:
${payload.jobDescription}

Candidate Resume:
${payload.resumeText.slice(0, 12000)}

Instructions:
1. Compute an accurate, realistic ATS Match Score from 0 to 100 based on skill overlap, relevant experience, and measurable impact.
2. Provide a concise 2-sentence executive summary of fit and biggest gap.
3. Extract 5 to 12 matched skills found in both the resume and role requirements.
4. Extract 3 to 8 important missing keywords or skills mentioned or strongly implied by the job description that are absent from the resume.
5. Provide exactly 3 Before-and-After bullet point improvements. Pick 3 actual bullets or sentences from the resume (or weakest experience lines if bullets are sparse) and rewrite each with strong action verbs, target role alignment, and realistic impact placeholders where metrics are missing.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      temperature: 0.25,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          atsScore: { type: Type.INTEGER },
          summary: { type: Type.STRING },
          matchedSkills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          missingKeywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          bulletImprovements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                before: { type: Type.STRING },
                after: { type: Type.STRING },
                rationale: { type: Type.STRING },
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
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }
  const parsed = JSON.parse(text);
  return {
    atsScore: Math.max(0, Math.min(100, Math.round(Number(parsed.atsScore) || 0))),
    summary: String(parsed.summary || ''),
    matchedSkills: Array.isArray(parsed.matchedSkills)
      ? parsed.matchedSkills.slice(0, 12).map(String)
      : [],
    missingKeywords: Array.isArray(parsed.missingKeywords)
      ? parsed.missingKeywords.slice(0, 10).map(String)
      : [],
    bulletImprovements: Array.isArray(parsed.bulletImprovements)
      ? parsed.bulletImprovements.slice(0, 3).map((b: Record<string, unknown>) => ({
          before: String(b.before || ''),
          after: String(b.after || ''),
          rationale: String(b.rationale || ''),
        }))
      : [],
    source: overrideKey ? ('gemini-client' as const) : ('gemini-server' as const),
  };
}

export async function generateQuestionsWithGemini(
  payload: QuestionsPayload,
  overrideKey?: string
) {
  const ai = getClient(overrideKey);
  if (!ai) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const prompt = `You are a senior hiring manager conducting a focused 5-question interview for a ${payload.targetRole} candidate.

Target Role: ${payload.targetRole}
Job Description:
${payload.jobDescription}

Missing/Focus Keywords: ${(payload.missingKeywords || []).join(', ') || 'None specified'}

Candidate Resume:
${payload.resumeText.slice(0, 10000)}

Instructions:
Generate exactly 5 tailored interview questions:
- Questions 1, 2, and 3 MUST have category "technical" (testing core domain, architecture, tooling, or technical depth relevant to the role and resume).
- Questions 4 and 5 MUST have category "scenario" (testing a real project trade-off, debugging/delivery challenge, or behavioral STAR situation grounded in the candidate's resume).
- Keep each question crisp, realistic, and answerable within 2 minutes.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      temperature: 0.4,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.INTEGER },
                category: { type: Type.STRING, enum: ['technical', 'scenario'] },
                focusSkill: { type: Type.STRING },
                question: { type: Type.STRING },
              },
              required: ['id', 'category', 'focusSkill', 'question'],
            },
          },
        },
        required: ['questions'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }
  const parsed = JSON.parse(text);
  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 5) : [];

  return rawQuestions.map((q: Record<string, unknown>, idx: number) => ({
    id: idx + 1,
    category: idx < 3 ? ('technical' as const) : ('scenario' as const),
    focusSkill: String(q.focusSkill || (idx < 3 ? 'Core Competency' : 'Project Execution')),
    question: String(q.question || ''),
  }));
}

export async function evaluateInterviewWithGemini(
  payload: EvaluatePayload,
  overrideKey?: string
) {
  const ai = getClient(overrideKey);
  if (!ai) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const qaBlock = payload.questions
    .map((q) => {
      const ans = payload.answers.find((a) => a.questionId === q.id);
      return `Question ${q.id} [${q.category.toUpperCase()} - ${q.focusSkill}]:
${q.question}
Candidate Answer (${ans?.timeSpentSeconds ?? 0}s):
${ans?.answer?.trim() || '[No answer provided]'}`;
    })
    .join('\n\n---\n\n');

  const prompt = `You are a rigorous yet constructive interview coach evaluating a 5-question mock interview for the role: ${payload.targetRole}.

Candidate Resume Context:
${payload.resumeText.slice(0, 6000)}

Interview Transcript:
${qaBlock}

Instructions:
Evaluate all 5 answers in one structured scorecard:
1. Score each question from 0 to 10 (be honest: empty or vague answers get 0-3, partial answers 4-6, strong specific answers 7-9, exceptional STAR/deep technical answers 9-10).
2. Provide concise, actionable key feedback (2 sentences max per question) highlighting what worked and what was missing.
3. Provide an ideal concise "Model Answer" (3-5 sentences) tailored to the candidate's actual background and the target role.
4. Compute an overallScore (0-100) aligned with the 5 question scores, a readinessLevel ("Interview Ready" for >=75, "Almost Ready" for 55-74, "Needs Practice" for <55), and a crisp 2-3 sentence summary.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      temperature: 0.25,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: { type: Type.INTEGER },
          readinessLevel: {
            type: Type.STRING,
            enum: ['Interview Ready', 'Almost Ready', 'Needs Practice'],
          },
          summary: { type: Type.STRING },
          evaluations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionId: { type: Type.INTEGER },
                score: { type: Type.INTEGER },
                feedback: { type: Type.STRING },
                modelAnswer: { type: Type.STRING },
              },
              required: ['questionId', 'score', 'feedback', 'modelAnswer'],
            },
          },
        },
        required: ['overallScore', 'readinessLevel', 'summary', 'evaluations'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }
  const parsed = JSON.parse(text);
  const overallScore = Math.max(0, Math.min(100, Math.round(Number(parsed.overallScore) || 0)));
  const readinessLevel =
    overallScore >= 75
      ? ('Interview Ready' as const)
      : overallScore >= 55
        ? ('Almost Ready' as const)
        : ('Needs Practice' as const);

  return {
    overallScore,
    readinessLevel,
    summary: String(parsed.summary || ''),
    evaluations: payload.questions.map((q) => {
      const found = Array.isArray(parsed.evaluations)
        ? parsed.evaluations.find((e: Record<string, unknown>) => Number(e.questionId) === q.id)
        : null;
      return {
        questionId: q.id,
        score: Math.max(0, Math.min(10, Math.round(Number(found?.score ?? 0)))),
        feedback: String(found?.feedback || 'Provide concrete technical depth and measurable outcomes.'),
        modelAnswer: String(found?.modelAnswer || ''),
      };
    }),
    source: overrideKey ? ('gemini-client' as const) : ('gemini-server' as const),
  };
}
