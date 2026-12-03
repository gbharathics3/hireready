import mongoose, { Schema } from 'mongoose';
import type { RoleRule, SessionLogEntry } from './store.js';

const WeightedKeywordSchema = new Schema(
  {
    keyword: { type: String, required: true, trim: true },
    weight: { type: Number, required: true, min: 1, max: 5, default: 3 },
    required: { type: Boolean, default: false },
  },
  { _id: false }
);

const ScoringWeightsSchema = new Schema(
  {
    keywordMatchWeight: { type: Number, required: true, default: 55 },
    experienceMetricsWeight: { type: Number, required: true, default: 20 },
    roleAlignmentWeight: { type: Number, required: true, default: 25 },
  },
  { _id: false }
);

const RoleRuleSchema = new Schema<RoleRule>(
  {
    id: { type: String, required: true, unique: true, index: true },
    roleName: { type: String, required: true, trim: true },
    matchPatterns: { type: [String], default: [] },
    passThreshold: { type: Number, required: true, min: 0, max: 100, default: 70 },
    scoringWeights: { type: ScoringWeightsSchema, required: true },
    keywords: { type: [WeightedKeywordSchema], default: [] },
    updatedAt: { type: String, required: true },
  },
  {
    collection: 'role_rules',
    versionKey: false,
  }
);

const ScoreBreakdownSchema = new Schema(
  {
    keywordScore: { type: Number, required: true },
    metricsScore: { type: Number, required: true },
    alignmentScore: { type: Number, required: true },
  },
  { _id: false }
);

const SessionLogSchema = new Schema<SessionLogEntry>(
  {
    id: { type: String, required: true, unique: true, index: true },
    targetRole: { type: String, required: true, trim: true },
    appliedRuleId: { type: String, required: true },
    appliedRuleName: { type: String, required: true },
    atsScore: { type: Number, required: true, min: 0, max: 100 },
    readinessScore: { type: Number, default: null },
    readinessLevel: { type: String, default: null },
    passedThreshold: { type: Boolean, default: false },
    engine: { type: String, default: 'rules-engine' },
    matchedKeywords: { type: [String], default: [] },
    missingKeywords: { type: [String], default: [] },
    scoreBreakdown: { type: ScoreBreakdownSchema, required: false },
    status: {
      type: String,
      enum: ['analyzed', 'interviewed', 'completed'],
      default: 'analyzed',
    },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  {
    collection: 'session_logs',
    versionKey: false,
  }
);

export const RoleRuleModel =
  (mongoose.models.RoleRule as mongoose.Model<RoleRule>) ||
  mongoose.model<RoleRule>('RoleRule', RoleRuleSchema);

export const SessionLogModel =
  (mongoose.models.SessionLog as mongoose.Model<SessionLogEntry>) ||
  mongoose.model<SessionLogEntry>('SessionLog', SessionLogSchema);
