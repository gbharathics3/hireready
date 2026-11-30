export interface BulletImprovement {
  before: string;
  after: string;
  rationale: string;
}

export interface ResumeAnalysisResult {
  atsScore: number;
  summary: string;
  matchedSkills: string[];
  missingKeywords: string[];
  bulletImprovements: BulletImprovement[];
  source: 'gemini-server' | 'gemini-client' | 'demo';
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
  source: 'gemini-server' | 'gemini-client' | 'demo';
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

export type AppView = 'landing' | 'workflow' | 'history';
export type WorkflowStep = 1 | 2 | 3;

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  isGuest: boolean;
}
