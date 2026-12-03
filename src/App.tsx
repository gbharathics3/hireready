import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AuthModal } from './components/AuthModal';
import { HistoryDashboard } from './components/HistoryDashboard';
import { LandingHero } from './components/LandingHero';
import { MockInterview } from './components/MockInterview';
import { Navbar } from './components/Navbar';
import { ReadinessScorecard } from './components/ReadinessScorecard';
import { ResumeAnalyzer } from './components/ResumeAnalyzer';
import { SettingsModal } from './components/SettingsModal';
import { StepProgress } from './components/StepProgress';
import {
  SAMPLE_JOB_DESCRIPTION,
  SAMPLE_RESUME_TEXT,
  SAMPLE_TARGET_ROLE,
} from './data/sampleData';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  analyzeResume,
  checkAiHealth,
  evaluateInterview,
  generateInterviewQuestions,
  getStoredGeminiKey,
} from './services/aiService';
import {
  deletePracticeSession,
  listPracticeSessions,
  savePracticeSession,
} from './services/historyService';
import type {
  AppView,
  AuthUser,
  InterviewAnswer,
  InterviewQuestion,
  PracticeSession,
  ResumeAnalysisResult,
  WorkflowStep,
} from './types/hireready';

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `hr-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function getInitialViewFromHash(): AppView {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.replace('#', '');
  if (hash === 'workflow' || hash === 'history' || hash === 'admin') {
    return hash;
  }
  return 'landing';
}

export default function App() {
  const [activeView, setActiveViewState] = useState<AppView>(() => getInitialViewFromHash());
  const [workflowStep, setWorkflowStep] = useState<WorkflowStep>(1);

  const setActiveView = useCallback((view: AppView) => {
    setActiveViewState(view);
    if (typeof window !== 'undefined') {
      const nextHash = view === 'landing' ? '' : `#${view}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash || window.location.pathname);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Auth & AI Configuration
  const [user, setUser] = useState<AuthUser | null>({
    id: 'guest',
    email: 'guest@hireready.local',
    isGuest: true,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [serverOnline, setServerOnline] = useState(false);
  const [serverGeminiConfigured, setServerGeminiConfigured] = useState(false);
  const [hasClientKey, setHasClientKey] = useState(() => Boolean(getStoredGeminiKey()));
  const [useDemoMode, setUseDemoMode] = useState(false);

  // Active Practice Session State
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [resumeText, setResumeText] = useState('');
  const [resumeFileName, setResumeFileName] = useState<string | undefined>(undefined);
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [analysis, setAnalysis] = useState<ResumeAnalysisResult | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [answers, setAnswers] = useState<InterviewAnswer[]>([]);
  const [activeSessionRecord, setActiveSessionRecord] = useState<PracticeSession | null>(null);

  // Async Status
  const [analyzing, setAnalyzing] = useState(false);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  // History State
  const [historySessions, setHistorySessions] = useState<PracticeSession[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const refreshHealth = useCallback(async () => {
    const health = await checkAiHealth();
    setServerOnline(health.serverOnline);
    setServerGeminiConfigured(health.serverGeminiConfigured);
    setHasClientKey(Boolean(getStoredGeminiKey()));
  }, []);

  const refreshHistory = useCallback(async (currentUser: AuthUser | null) => {
    setHistoryLoading(true);
    try {
      const list = await listPracticeSessions(currentUser);
      setHistorySessions(list);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      void refreshHistory(user);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        const authUser: AuthUser = {
          id: data.session.user.id,
          email: data.session.user.email || '',
          fullName: (data.session.user.user_metadata?.full_name as string) || undefined,
          isGuest: false,
        };
        setUser(authUser);
        void refreshHistory(authUser);
      } else {
        void refreshHistory(user);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const authUser: AuthUser = {
          id: session.user.id,
          email: session.user.email || '',
          fullName: (session.user.user_metadata?.full_name as string) || undefined,
          isGuest: false,
        };
        setUser(authUser);
        void refreshHistory(authUser);
      } else {
        const guest: AuthUser = {
          id: 'guest',
          email: 'guest@hireready.local',
          isGuest: true,
        };
        setUser(guest);
        void refreshHistory(guest);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshHistory]);

  const aiModeLabel = useMemo(() => {
    if (useDemoMode) return 'Demo AI';
    if (serverGeminiConfigured || hasClientKey) return 'Gemini Live';
    if (serverOnline) return 'Rules Engine';
    return 'Demo AI';
  }, [useDemoMode, serverGeminiConfigured, hasClientKey, serverOnline]);

  const resetWorkflow = () => {
    setSessionId(createSessionId());
    setResumeText('');
    setResumeFileName(undefined);
    setTargetRole('');
    setJobDescription('');
    setAnalysis(null);
    setQuestions([]);
    setAnswers([]);
    setActiveSessionRecord(null);
    setWorkflowStep(1);
    setErrorBanner('');
  };

  const executeAnalysis = async (rText: string, tRole: string, jd: string) => {
    setErrorBanner('');
    setAnalyzing(true);
    try {
      const result = await analyzeResume({
        resumeText: rText,
        targetRole: tRole,
        jobDescription: jd,
        useDemoMode,
      });

      setAnalysis(result);
      const now = new Date().toISOString();
      const draftSession: PracticeSession = {
        id: sessionId,
        userId: user?.id,
        targetRole: tRole,
        jobDescription: jd,
        resumeText: rText,
        resumeFileName,
        analysis: result,
        questions: [],
        answers: [],
        status: 'analyzed',
        createdAt: activeSessionRecord?.createdAt || now,
        updatedAt: now,
      };
      const saved = await savePracticeSession(draftSession, user);
      setActiveSessionRecord(saved);
      await refreshHistory(user);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to analyze resume.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleStartSampleDemo = async () => {
    const newId = createSessionId();
    setSessionId(newId);
    setResumeText(SAMPLE_RESUME_TEXT);
    setResumeFileName('Sample_Aarav_Mehta_Resume.txt');
    setTargetRole(SAMPLE_TARGET_ROLE);
    setJobDescription(SAMPLE_JOB_DESCRIPTION);
    setAnalysis(null);
    setQuestions([]);
    setAnswers([]);
    setActiveSessionRecord(null);
    setWorkflowStep(1);
    setActiveView('workflow');

    // Run analysis immediately so the guest sees instant value
    setAnalyzing(true);
    setErrorBanner('');
    try {
      const result = await analyzeResume({
        resumeText: SAMPLE_RESUME_TEXT,
        targetRole: SAMPLE_TARGET_ROLE,
        jobDescription: SAMPLE_JOB_DESCRIPTION,
        useDemoMode,
      });
      setAnalysis(result);
      const now = new Date().toISOString();
      const saved = await savePracticeSession(
        {
          id: newId,
          userId: user?.id,
          targetRole: SAMPLE_TARGET_ROLE,
          jobDescription: SAMPLE_JOB_DESCRIPTION,
          resumeText: SAMPLE_RESUME_TEXT,
          resumeFileName: 'Sample_Aarav_Mehta_Resume.txt',
          analysis: result,
          questions: [],
          answers: [],
          status: 'analyzed',
          createdAt: now,
          updatedAt: now,
        },
        user
      );
      setActiveSessionRecord(saved);
      await refreshHistory(user);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to run sample analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleProceedToInterview = async () => {
    if (!analysis) return;
    setErrorBanner('');

    if (questions.length === 5) {
      setWorkflowStep(2);
      return;
    }

    setGeneratingQuestions(true);
    try {
      const generated = await generateInterviewQuestions({
        resumeText,
        targetRole,
        jobDescription,
        matchedSkills: analysis.matchedSkills,
        missingKeywords: analysis.missingKeywords,
        useDemoMode,
      });
      setQuestions(generated.questions);
      setAnswers(
        generated.questions.map((q) => ({
          questionId: q.id,
          answer: '',
          timeSpentSeconds: 0,
        }))
      );
      setWorkflowStep(2);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to generate interview questions.');
    } finally {
      setGeneratingQuestions(false);
    }
  };

  const handleUpdateAnswer = (questionId: number, answer: string, timeSpentSeconds: number) => {
    setAnswers((prev) => {
      const exists = prev.some((a) => a.questionId === questionId);
      if (!exists) {
        return [...prev, { questionId, answer, timeSpentSeconds }];
      }
      return prev.map((a) =>
        a.questionId === questionId ? { questionId, answer, timeSpentSeconds } : a
      );
    });
  };

  const handleSubmitInterview = async () => {
    if (!analysis || questions.length === 0) return;
    setErrorBanner('');
    setEvaluating(true);
    try {
      const scorecard = await evaluateInterview({
        targetRole,
        resumeText,
        questions,
        answers,
        useDemoMode,
      });

      const now = new Date().toISOString();
      const completedSession: PracticeSession = {
        id: sessionId,
        userId: user?.id,
        targetRole,
        jobDescription,
        resumeText,
        resumeFileName,
        analysis,
        questions,
        answers,
        scorecard,
        status: 'completed',
        createdAt: activeSessionRecord?.createdAt || now,
        updatedAt: now,
      };

      const saved = await savePracticeSession(completedSession, user);
      setActiveSessionRecord(saved);
      await refreshHistory(user);
      setWorkflowStep(3);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to evaluate answers.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleOpenHistorySession = (session: PracticeSession) => {
    setSessionId(session.id);
    setResumeText(session.resumeText);
    setResumeFileName(session.resumeFileName);
    setTargetRole(session.targetRole);
    setJobDescription(session.jobDescription);
    setAnalysis(session.analysis);
    setQuestions(session.questions);
    setAnswers(session.answers);
    setActiveSessionRecord(session);
    setWorkflowStep(session.scorecard ? 3 : 1);
    setActiveView('workflow');
  };

  const handleDeleteSession = async (id: string) => {
    await deletePracticeSession(id, user);
    await refreshHistory(user);
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    const guest: AuthUser = {
      id: 'guest',
      email: 'guest@hireready.local',
      isGuest: true,
    };
    setUser(guest);
    void refreshHistory(guest);
  };

  const maxCompletedStep = activeSessionRecord?.scorecard
    ? 3
    : questions.length > 0
      ? 2
      : analysis
        ? 1
        : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        user={user}
        aiModeLabel={aiModeLabel}
        historyCount={historySessions.length}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <main className="pb-16">
        {activeView === 'landing' && (
          <LandingHero
            onStartPractice={() => {
              setActiveView('workflow');
            }}
            onStartSampleDemo={() => void handleStartSampleDemo()}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeView === 'workflow' && (
          <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">
            <StepProgress
              currentStep={workflowStep}
              maxCompletedStep={maxCompletedStep}
              onSelectStep={(step) => {
                if (step === 1) setWorkflowStep(1);
                if (step === 2 && questions.length > 0) setWorkflowStep(2);
                if (step === 3 && activeSessionRecord?.scorecard) setWorkflowStep(3);
              }}
            />

            {errorBanner && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorBanner}</span>
              </div>
            )}

            {workflowStep === 1 && (
              <ResumeAnalyzer
                resumeText={resumeText}
                resumeFileName={resumeFileName}
                targetRole={targetRole}
                jobDescription={jobDescription}
                analysis={analysis}
                analyzing={analyzing}
                startingInterview={generatingQuestions}
                onChangeResumeText={(text, fileName) => {
                  setResumeText(text);
                  if (fileName !== undefined) setResumeFileName(fileName);
                }}
                onChangeTargetRole={setTargetRole}
                onChangeJobDescription={setJobDescription}
                onRunAnalysis={() => void executeAnalysis(resumeText, targetRole, jobDescription)}
                onProceedToInterview={() => void handleProceedToInterview()}
              />
            )}

            {workflowStep === 2 && (
              <MockInterview
                targetRole={targetRole}
                questions={questions}
                answers={answers}
                evaluating={evaluating}
                onUpdateAnswer={handleUpdateAnswer}
                onBackToAnalyzer={() => setWorkflowStep(1)}
                onSubmitAll={() => void handleSubmitInterview()}
              />
            )}

            {workflowStep === 3 && activeSessionRecord?.scorecard && (
              <ReadinessScorecard
                session={activeSessionRecord}
                onRetakeInterview={() => {
                  setAnswers(
                    questions.map((q) => ({
                      questionId: q.id,
                      answer: '',
                      timeSpentSeconds: 0,
                    }))
                  );
                  setWorkflowStep(2);
                }}
                onStartNewSession={() => {
                  resetWorkflow();
                }}
              />
            )}
          </div>
        )}

        {activeView === 'history' && (
          <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">
            <HistoryDashboard
              sessions={historySessions}
              user={user}
              loading={historyLoading}
              onOpenSession={handleOpenHistorySession}
              onDeleteSession={(id) => void handleDeleteSession(id)}
              onStartNew={() => {
                resetWorkflow();
                setActiveView('workflow');
              }}
            />
          </div>
        )}

        {activeView === 'admin' && <AdminPanel />}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onContinueGuest={() => {
          setUser({
            id: 'guest',
            email: 'guest@hireready.local',
            isGuest: true,
          });
        }}
        onAuthenticated={(authUser) => {
          setUser(authUser);
          void refreshHistory(authUser);
        }}
      />

      <SettingsModal
        isOpen={settingsModalOpen}
        serverOnline={serverOnline}
        serverGeminiConfigured={serverGeminiConfigured}
        useDemoMode={useDemoMode}
        onToggleDemoMode={setUseDemoMode}
        onKeyUpdated={() => void refreshHealth()}
        onClose={() => setSettingsModalOpen(false)}
      />
    </div>
  );
}
