import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { connectMongo, getDbStatus } from './db.js';
import {
  analyzeResumeWithGemini,
  evaluateInterviewWithGemini,
  generateQuestionsWithGemini,
  hasServerGeminiKey,
} from './gemini.js';
import {
  calculateWeightedResumeScore,
  evaluateInterviewServer,
  generateRuleBasedQuestions,
} from './scoring.js';
import {
  createRule,
  deleteRuleById,
  deleteSessionLog,
  readRules,
  readSessionLogs,
  resetRulesToDefault,
  type RoleRule,
  updateRule,
  upsertSessionLog,
} from './store.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// ---------- Health ----------
app.get('/api/health', async (_req, res) => {
  try {
    const db = getDbStatus();
    const [rules, sessions] = await Promise.all([readRules(), readSessionLogs()]);
    res.json({
      ok: true,
      geminiConfigured: hasServerGeminiKey(),
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      dbConnected: db.connected,
      dbMode: db.connected?"mongodb":"memory",
      dbReason: db.state,
      rulesCount: rules.length,
      sessionsCount: sessions.length,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Health check failed',
    });
  }
});

// ---------- Role-Based Keyword & Weightage Rules Endpoints ----------
app.get('/api/rules', async (_req, res) => {
  try {
    const rules = await readRules();
    res.json({ rules });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch rules' });
  }
});

app.post('/api/rules', async (req, res) => {
  try {
    const body = req.body ?? {};
    const roleName = String(body.roleName || '').trim();
    if (!roleName) {
      res.status(400).json({ error: 'roleName is required.' });
      return;
    }

    const rules = await readRules();
    const baseId =
      String(body.id || roleName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `role-${Date.now()}`;

    const uniqueId = rules.some((r) => r.id === baseId) ? `${baseId}-${Date.now()}` : baseId;
    const newRule: RoleRule = {
      id: uniqueId,
      roleName,
      matchPatterns: Array.isArray(body.matchPatterns)
        ? body.matchPatterns.map(String).filter(Boolean)
        : [roleName.toLowerCase()],
      passThreshold: Math.max(0, Math.min(100, Number(body.passThreshold) || 70)),
      scoringWeights: {
        keywordMatchWeight: Number(body.scoringWeights?.keywordMatchWeight ?? 55),
        experienceMetricsWeight: Number(body.scoringWeights?.experienceMetricsWeight ?? 20),
        roleAlignmentWeight: Number(body.scoringWeights?.roleAlignmentWeight ?? 25),
      },
      keywords: Array.isArray(body.keywords)
        ? body.keywords
            .filter((k: Record<string, unknown>) => String(k.keyword || '').trim())
            .map((k: Record<string, unknown>) => ({
              keyword: String(k.keyword).trim(),
              weight: Math.max(1, Math.min(5, Math.round(Number(k.weight) || 3))),
              required: Boolean(k.required),
            }))
        : [],
      updatedAt: new Date().toISOString(),
    };

    const result = await createRule(newRule);
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create rule' });
  }
});

app.put('/api/rules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const body = (req.body ?? {}) as Record<string, any>;
    async function getRoleRules():Promise<Record<string,unknown>[]>{const m=await import("./store.js").catch(()=>null) as Record<string,unknown>|null;const f=(m&&(m.getRoleRules||m.getAllRules||m.listRules)) as (()=>Promise<unknown[]>)|undefined;if(typeof f==="function"){const r=await f();return Array.isArray(r)?(r as Record<string,unknown>[]):[];}return [];}
const allRules = await getRoleRules();
    const foundRule = allRules.find((r:Record<string,unknown>)=> r.id === id || r.roleName === id);
    if (!foundRule) {
      const id = String(req.params?.id || "");
      res.status(404).json({ error: `Rule "${id}" not found.` });
      return;
    }
    const existing = foundRule as unknown as Record<string, unknown>;
    const existingWeights = (existing.scoringWeights && typeof existing.scoringWeights === "object"
      ? existing.scoringWeights
      : {}) as Record<string, unknown>;


    const result = await updateRule(id, {
      roleName:
        body.roleName !== undefined
          ? String(body.roleName).trim() || String(existing.roleName || "")
          : String(existing.roleName || ""),
      matchPatterns: Array.isArray(body.matchPatterns)
        ? body.matchPatterns.map(String).map((s: string) => s.trim()).filter(Boolean)
        : Array.isArray(existing.matchPatterns)
          ? existing.matchPatterns.map(String)
          : [],
      passThreshold:
        body.passThreshold !== undefined
          ? Math.max(0, Math.min(100, Math.round(Number(body.passThreshold) || 0)))
          : Number(existing.passThreshold ?? 65),
      scoringWeights: body.scoringWeights
        ? {
            keywordMatchWeight: Math.max(0, Number(body.scoringWeights.keywordMatchWeight) || 0),
            experienceMetricsWeight: Math.max(
              0,
              Number(body.scoringWeights.experienceMetricsWeight) || 0
            ),
            roleAlignmentWeight: Math.max(0, Number(body.scoringWeights.roleAlignmentWeight) || 0),
          }
        : {
            keywordMatchWeight: Number(existingWeights.keywordMatchWeight ?? 50),
            experienceMetricsWeight: Number(existingWeights.experienceMetricsWeight ?? 25),
            roleAlignmentWeight: Number(existingWeights.roleAlignmentWeight ?? 25),
          },
      keywords: Array.isArray(body.keywords)
        ? body.keywords
            .filter((k: Record<string, unknown>) => String(k.keyword || "").trim())
            .map((k: Record<string, unknown>) => ({
              keyword: String(k.keyword).trim(),
              weight: Math.max(1, Math.min(5, Math.round(Number(k.weight) || 1))),
              required: Boolean(k.required),
            }))
        : Array.isArray(existing.keywords)
          ? existing.keywords
          : [],
      updatedAt: new Date().toISOString(),
    });


    if (!result) {
      const id = String(req.params?.id || "");
      res.status(404).json({ error: `Rule "${id}" not found.` });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update rule." });
  }
});


app.delete('/api/rules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await deleteRuleById(id);
    if (String(result) === 'LAST_RULE') {
      res.status(400).json({ error: 'At least one role rule must remain configured.' });
      return;
    }
    if (String(result) === 'NOT_FOUND') {
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete rule' });
  }
});

app.post('/api/rules/reset', async (_req, res) => {
  try {
    const rules = await resetRulesToDefault();
    res.json({ rules });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reset rules' });
  }
});

// ---------- Custom Score Calculation Endpoint ----------
app.post('/api/scoring/calculate', async (req, res) => {
  try {
    const { resumeText, targetRole, jobDescription, ruleId, ruleOverride } = req.body ?? {};
    if (!resumeText?.trim() || !targetRole?.trim()) {
      res.status(400).json({ error: 'resumeText and targetRole are required.' });
      return;
    }

    const scored = await calculateWeightedResumeScore({
      resumeText: String(resumeText),
      targetRole: String(targetRole),
      jobDescription: String(jobDescription || ''),
      ruleId: ruleId ? String(ruleId) : undefined,
      ruleOverride: ruleOverride && typeof ruleOverride === 'object' ? ruleOverride : undefined,
    });
    res.json(scored);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Score calculation failed' });
  }
});

// ---------- Session Logs Endpoints ----------
app.get('/api/sessions', async (_req, res) => {
  try {
    const logs = await readSessionLogs();
    const completed = logs.filter((l) => Number((l as Record<string, unknown>)?.readinessScore || 0) !== null);
    const avgAts = logs.length
      ? Math.round(logs.reduce((s, l) => s + Number((l as Record<string, unknown>)?.atsScore || 0), 0) / logs.length)
      : 0;
    const avgReadiness = completed.length
      ? Math.round(completed.reduce((s, l) => s + (Number((l as Record<string, unknown>)?.readinessScore || 0) || 0), 0) / completed.length)
      : 0;
    const passCount = logs.filter((l) => l.passedThreshold).length;

    res.json({
      sessions: logs,
      stats: {
        totalSessions: logs.length,
        completedCount: completed.length,
        avgAtsScore: avgAts,
        avgReadinessScore: avgReadiness,
        passRate: logs.length ? Math.round((passCount / logs.length) * 100) : 0,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch sessions' });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.id || !body.targetRole) {
      res.status(400).json({ error: 'id and targetRole are required.' });
      return;
    }

    const saved = await upsertSessionLog({
      id: String(body.id),
      targetRole: String(body.targetRole),
      appliedRuleId: String(body.appliedRuleId || 'general'),
      appliedRuleName: String(body.appliedRuleName || 'General Role Rule'),
      atsScore: Math.max(0, Math.min(100, Math.round(Number(body.atsScore) || 0))),
      readinessScore:
        body.readinessScore !== null && body.readinessScore !== undefined
          ? Math.max(0, Math.min(100, Math.round(Number(body.readinessScore) || 0)))
          : null,
      readinessLevel: body.readinessLevel ? String(body.readinessLevel) : null,
      passedThreshold: Boolean(body.passedThreshold),
      engine: body.engine || 'rules-engine',
      matchedKeywords: Array.isArray(body.matchedKeywords) ? body.matchedKeywords.map(String) : [],
      missingKeywords: Array.isArray(body.missingKeywords) ? body.missingKeywords.map(String) : [],
      scoreBreakdown: body.scoreBreakdown,
      status: body.status || 'analyzed',
      createdAt: String(body.createdAt || new Date().toISOString()),
      updatedAt: new Date().toISOString(),
    });

    res.status(201).json({ session: saved });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save session' });
  }
});

app.delete('/api/sessions/:id', async (req, res) => {
  try {
    const deleted = await deleteSessionLog(req.params.id);
    if (!deleted) {
      const id = String(req.params?.id || "");
      res.status(404).json({ error: `Rule "${id}" not found.` });
      return;
    }
    res.json({ deletedId: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete session' });
  }
});

// ---------- AI Analysis & Interview Endpoints (Gemini when configured, Custom Rule Engine fallback) ----------
app.post('/api/ai/analyze', async (req, res) => {
  try {
    const { resumeText, targetRole, jobDescription, forceRulesEngine } = req.body ?? {};
    const headerKey = req.header('x-gemini-api-key');

    if (!resumeText?.trim() || !targetRole?.trim() || !jobDescription?.trim()) {
      res.status(400).json({
        error: 'resumeText, targetRole, and jobDescription are required.',
      });
      return;
    }

    const ruleResult = await calculateWeightedResumeScore({
      resumeText,
      targetRole,
      jobDescription,
    });

    if (forceRulesEngine || (!hasServerGeminiKey() && !headerKey?.trim())) {
      res.json(ruleResult);
      return;
    }

    try {
      const geminiResult = await analyzeResumeWithGemini(
        { resumeText, targetRole, jobDescription },
        headerKey
      );
      res.json({
        ...geminiResult,
        scoreBreakdown: ruleResult.scoreBreakdown,
        appliedRule: {
          ...ruleResult.appliedRule,
          passed: geminiResult.atsScore >= Number(((ruleResult.appliedRule as unknown as Record<string, unknown>)?.passThreshold ?? 65)),
        },
        matchedWithWeights: ruleResult.matchedWithWeights,
        missingWithWeights: ruleResult.missingWithWeights,
      });
    } catch {
      res.json(ruleResult);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to analyze resume';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/questions', async (req, res) => {
  try {
    const {
      resumeText,
      targetRole,
      jobDescription,
      matchedSkills,
      missingKeywords,
      forceRulesEngine,
    } = req.body ?? {};
    const headerKey = req.header('x-gemini-api-key');

    if (!resumeText?.trim() || !targetRole?.trim() || !jobDescription?.trim()) {
      res.status(400).json({
        error: 'resumeText, targetRole, and jobDescription are required.',
      });
      return;
    }

    if (forceRulesEngine || (!hasServerGeminiKey() && !headerKey?.trim())) {
      res.json({
        questions: generateRuleBasedQuestions({
          targetRole,
          matchedSkills: Array.isArray(matchedSkills) ? matchedSkills : [],
          missingKeywords: Array.isArray(missingKeywords) ? missingKeywords : [],
        }),
        source: 'rules-engine',
      });
      return;
    }

    try {
      const questions = await generateQuestionsWithGemini(
        { resumeText, targetRole, jobDescription, missingKeywords },
        headerKey
      );
      res.json({ questions, source: headerKey ? 'gemini-client' : 'gemini-server' });
    } catch {
      res.json({
        questions: generateRuleBasedQuestions({
          targetRole,
          matchedSkills: Array.isArray(matchedSkills) ? matchedSkills : [],
          missingKeywords: Array.isArray(missingKeywords) ? missingKeywords : [],
        }),
        source: 'rules-engine',
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate questions';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/evaluate', async (req, res) => {
  try {
    const { targetRole, resumeText, questions, answers, forceRulesEngine } = req.body ?? {};
    const headerKey = req.header('x-gemini-api-key');

    if (!targetRole?.trim() || !Array.isArray(questions) || !Array.isArray(answers)) {
      res.status(400).json({
        error: 'targetRole, questions, and answers are required.',
      });
      return;
    }

    if (forceRulesEngine || (!hasServerGeminiKey() && !headerKey?.trim())) {
      res.json(evaluateInterviewServer({ targetRole, questions, answers }));
      return;
    }

    try {
      const scorecard = await evaluateInterviewWithGemini(
        { targetRole, resumeText: resumeText || '', questions, answers },
        headerKey
      );
      res.json(scorecard);
    } catch {
      res.json(evaluateInterviewServer({ targetRole, questions, answers }));
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to evaluate answers';
    res.status(500).json({ error: message });
  }
});

// Serve production Vite build when present
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

async function bootstrap() {
  await connectMongo();
  app.listen(PORT, () => {
    console.log(`HireReady API server listening on http://localhost:${PORT}`);
  });
}

void bootstrap();
