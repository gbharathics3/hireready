import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import {
  analyzeResumeWithGemini,
  evaluateInterviewWithGemini,
  generateQuestionsWithGemini,
  hasServerGeminiKey,
} from './gemini.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: hasServerGeminiKey(),
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  });
});

app.post('/api/ai/analyze', async (req, res) => {
  try {
    const { resumeText, targetRole, jobDescription } = req.body ?? {};
    const headerKey = req.header('x-gemini-api-key');

    if (!resumeText?.trim() || !targetRole?.trim() || !jobDescription?.trim()) {
      res.status(400).json({
        error: 'resumeText, targetRole, and jobDescription are required.',
      });
      return;
    }

    const result = await analyzeResumeWithGemini(
      { resumeText, targetRole, jobDescription },
      headerKey
    );
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to analyze resume';
    const status = message === 'GEMINI_API_KEY_MISSING' ? 503 : 500;
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/questions', async (req, res) => {
  try {
    const { resumeText, targetRole, jobDescription, missingKeywords } = req.body ?? {};
    const headerKey = req.header('x-gemini-api-key');

    if (!resumeText?.trim() || !targetRole?.trim() || !jobDescription?.trim()) {
      res.status(400).json({
        error: 'resumeText, targetRole, and jobDescription are required.',
      });
      return;
    }

    const questions = await generateQuestionsWithGemini(
      { resumeText, targetRole, jobDescription, missingKeywords },
      headerKey
    );
    res.json({ questions });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate questions';
    const status = message === 'GEMINI_API_KEY_MISSING' ? 503 : 500;
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/evaluate', async (req, res) => {
  try {
    const { targetRole, resumeText, questions, answers } = req.body ?? {};
    const headerKey = req.header('x-gemini-api-key');

    if (!targetRole?.trim() || !Array.isArray(questions) || !Array.isArray(answers)) {
      res.status(400).json({
        error: 'targetRole, questions, and answers are required.',
      });
      return;
    }

    const scorecard = await evaluateInterviewWithGemini(
      { targetRole, resumeText: resumeText || '', questions, answers },
      headerKey
    );
    res.json(scorecard);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to evaluate answers';
    const status = message === 'GEMINI_API_KEY_MISSING' ? 503 : 500;
    res.status(status).json({ error: message });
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

app.listen(PORT, () => {
  console.log(`HireReady API server listening on http://localhost:${PORT}`);
});
