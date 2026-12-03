export interface BulletImprovement {
  before: string;
  after: string;
  rationale: string;
}

export interface ScoreBreakdown {
  keywordScore: number;
  metricsScore: number;
  alignmentScore: number;
}

export interface AppliedRuleInfo {
  id: string;
  roleName: string;
  passThreshold: number;
  passed: boolean;
}

export interface WeightedKeywordItem {
  keyword: string;
  weight: number;
  required?: boolean;
}

export type EngineSource = 'gemini-server' | 'gemini-client' | 'rules-engine' | 'demo';

export interface ResumeAnalysisResult {
  atsScore: number;
  summary: string;
  matchedSkills: string[];
  missingKeywords: string[];
  bulletImprovements: BulletImprovement[];
  scoreBreakdown?: ScoreBreakdown;
  appliedRule?: AppliedRuleInfo;
  matchedWithWeights?: WeightedKeywordItem[];
  missingWithWeights?: WeightedKeywordItem[];
  source: EngineSource;
}

export type QuestionCategory = 'technical' | 'scenario';

export interface InterviewQuestion {
  id: number;
  category: QuestionCategory;
  focusSkill: string;
  question: string;
}

export interface InterviewAnswer {
  questionId: number;
  answer: string;
  timeSpentSeconds: number;
}

export interface QuestionEvaluation {
  questionId: number;
  score: number; // 0 to 10
  feedback: string;
  modelAnswer: string;
}

export type ReadinessLevel = 'Interview Ready' | 'Almost Ready' | 'Needs Practice';

export interface ReadinessScorecardResult {
  overallScore: number; // 0 to 100
  readinessLevel: ReadinessLevel;
  summary: string;
  evaluations: QuestionEvaluation[];
  source: EngineSource;
}

export type SessionStatus = 'analyzed' | 'interviewed' | 'completed';

export interface PracticeSession {
  id: string;
  userId?: string;
  targetRole: string;
  jobDescription: string;
  resumeText: string;
  resumeFileName?: string;
  analysis: ResumeAnalysisResult;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  scorecard?: ReadinessScorecardResult;
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RoleRule {
  id: string;
  roleName: string;
  matchPatterns: string[];
  passThreshold: number;
  scoringWeights: {
    keywordMatchWeight: number;
    experienceMetricsWeight: number;
    roleAlignmentWeight: number;
  };
  keywords: WeightedKeywordItem[];
  updatedAt: string;
}

export interface ServerSessionLog {
  id: string;
  targetRole: string;
  appliedRuleId: string;
  appliedRuleName: string;
  atsScore: number;
  readinessScore: number | null;
  readinessLevel: string | null;
  passedThreshold: boolean;
  engine: EngineSource;
  matchedKeywords: string[];
  missingKeywords: string[];
  scoreBreakdown?: ScoreBreakdown;
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SessionLogStats {
  totalSessions: number;
  completedCount: number;
  avgAtsScore: number;
  avgReadinessScore: number;
  passRate: number;
}

export type AppView = 'landing' | 'workflow' | 'history' | 'admin';
export type WorkflowStep = 1 | 2 | 3;

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  isGuest: boolean;
}
