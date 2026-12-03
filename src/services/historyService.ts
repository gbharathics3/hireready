import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { recordSessionLog, removeSessionLog } from './adminService';
import type { AuthUser, PracticeSession } from '../types/hireready';

const GUEST_STORAGE_KEY = 'hireready_guest_sessions_v1';

function readGuestSessions(): PracticeSession[] {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestSessions(sessions: PracticeSession[]): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
  } catch {
    // ignore storage limits
  }
}

interface SupabaseSessionRow {
  id: string;
  user_id: string;
  target_role: string;
  job_description: string;
  resume_snippet: string;
  ats_score: number;
  analysis_summary: string;
  matched_skills: string[];
  missing_keywords: string[];
  bullet_improvements: PracticeSession['analysis']['bulletImprovements'];
  questions: PracticeSession['questions'];
  answers: PracticeSession['answers'];
  readiness_score: number | null;
  readiness_level: PracticeSession['scorecard'] extends undefined
    ? never
    : NonNullable<PracticeSession['scorecard']>['readinessLevel'] | null;
  readiness_summary: string | null;
  question_evaluations: NonNullable<PracticeSession['scorecard']>['evaluations'];
  ai_source: string;
  status: PracticeSession['status'];
  created_at: string;
  updated_at: string;
}

function mapRowToSession(row: SupabaseSessionRow): PracticeSession {
  const source =
    row.ai_source === 'gemini-server' || row.ai_source === 'gemini-client'
      ? row.ai_source
      : 'demo';

  return {
    id: row.id,
    userId: row.user_id,
    targetRole: row.target_role,
    jobDescription: row.job_description,
    resumeText: row.resume_snippet,
    analysis: {
      atsScore: row.ats_score,
      summary: row.analysis_summary || '',
      matchedSkills: row.matched_skills || [],
      missingKeywords: row.missing_keywords || [],
      bulletImprovements: row.bullet_improvements || [],
      source,
    },
    questions: row.questions || [],
    answers: row.answers || [],
    scorecard:
      row.readiness_score !== null
        ? {
            overallScore: row.readiness_score,
            readinessLevel: row.readiness_level || 'Almost Ready',
            summary: row.readiness_summary || '',
            evaluations: row.question_evaluations || [],
            source,
          }
        : undefined,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listPracticeSessions(user: AuthUser | null): Promise<PracticeSession[]> {
  if (user && !user.isGuest && isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('practice_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);

    if (!error && data) {
      return (data as SupabaseSessionRow[]).map(mapRowToSession);
    }
  }

  return readGuestSessions().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function savePracticeSession(
  session: PracticeSession,
  user: AuthUser | null
): Promise<PracticeSession> {
  // Always mirror a structured log entry to the Express backend /api/sessions
  void recordSessionLog({
    id: session.id,
    targetRole: session.targetRole,
    appliedRuleId: session.analysis.appliedRule?.id || 'general',
    appliedRuleName: session.analysis.appliedRule?.roleName || 'General Rule',
    atsScore: session.analysis.atsScore,
    readinessScore: session.scorecard?.overallScore ?? null,
    readinessLevel: session.scorecard?.readinessLevel ?? null,
    passedThreshold:
      session.analysis.appliedRule?.passed ?? session.analysis.atsScore >= 70,
    engine: session.scorecard?.source || session.analysis.source,
    matchedKeywords: session.analysis.matchedSkills,
    missingKeywords: session.analysis.missingKeywords,
    scoreBreakdown: session.analysis.scoreBreakdown,
    status: session.status,
    createdAt: session.createdAt,
  }).catch(() => {
    // Ignore if backend API is unavailable in static-only preview
  });

  if (user && !user.isGuest && isSupabaseConfigured && supabase) {
    const payload = {
      id: session.id,
      user_id: user.id,
      target_role: session.targetRole,
      job_description: session.jobDescription,
      resume_snippet: session.resumeText.slice(0, 10000),
      ats_score: session.analysis.atsScore,
      analysis_summary: session.analysis.summary,
      matched_skills: session.analysis.matchedSkills,
      missing_keywords: session.analysis.missingKeywords,
      bullet_improvements: session.analysis.bulletImprovements,
      questions: session.questions,
      answers: session.answers,
      readiness_score: session.scorecard?.overallScore ?? null,
      readiness_level: session.scorecard?.readinessLevel ?? null,
      readiness_summary: session.scorecard?.summary ?? null,
      question_evaluations: session.scorecard?.evaluations ?? [],
      ai_source: session.scorecard?.source || session.analysis.source,
      status: session.status,
    };

    const { data, error } = await supabase
      .from('practice_sessions')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (!error && data) {
      return mapRowToSession(data as SupabaseSessionRow);
    }
  }

  const existing = readGuestSessions();
  const idx = existing.findIndex((item) => item.id === session.id);
  if (idx >= 0) {
    existing[idx] = session;
  } else {
    existing.unshift(session);
  }
  writeGuestSessions(existing);
  return session;
}

export async function deletePracticeSession(
  sessionId: string,
  user: AuthUser | null
): Promise<void> {
  void removeSessionLog(sessionId).catch(() => {
    // Ignore if backend API is unavailable
  });

  if (user && !user.isGuest && isSupabaseConfigured && supabase) {
    await supabase
      .from('practice_sessions')
      .delete()
      .eq('id', sessionId)
      .eq('user_id', user.id);
  }

  const remaining = readGuestSessions().filter((item) => item.id !== sessionId);
  writeGuestSessions(remaining);
}
