import { RoleRuleModel, SessionLogModel } from './models.js';


export type RoleRule = {
  id: string;
  roleName: string;
  keywords?: unknown;
  scoringWeights?: unknown;
  passThreshold?: number;
  updatedAt?: string;
  [key: string]: unknown;
};


export type SessionLogEntry = {
  sessionId?: string;
  id?: string;
  roleName?: string;
  score?: number;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
};


function toPlainRule(doc: Record<string, unknown>): RoleRule {
  const obj = { ...doc };
  delete obj._id;
  delete obj.__v;
  if (obj.updatedAt instanceof Date) {
    obj.updatedAt = obj.updatedAt.toISOString();
  }
  return obj as RoleRule;
}


function toPlainSession(doc: Record<string, unknown>): SessionLogEntry {
  const obj = { ...doc };
  delete obj._id;
  delete obj.__v;
  if (!obj.id && typeof obj.sessionId === 'string') {
    obj.id = obj.sessionId;
  }
  if (obj.createdAt instanceof Date) {
    obj.createdAt = obj.createdAt.toISOString();
  }
  if (obj.updatedAt instanceof Date) {
    obj.updatedAt = obj.updatedAt.toISOString();
  }
  return obj as SessionLogEntry;
}


export async function readRules(): Promise<RoleRule[]> {
  const docs = await RoleRuleModel.find({}).lean<Record<string, unknown>[]>().exec();
  return docs.map(toPlainRule);
}


export async function createRule(rule: Partial<RoleRule>): Promise<RoleRule> {
  const id = String(rule.id || rule.roleName || Date.now());
  const roleName = String(rule.roleName || id);
  const doc = await RoleRuleModel.findOneAndUpdate(
    { id },
    {
      $set: {
        ...rule,
        id,
        roleName,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )
    .lean<Record<string, unknown>>()
    .exec();
  return toPlainRule(doc!);
}


export async function updateRule(idOrRole: string, patch: Partial<RoleRule>): Promise<RoleRule | null> {
  const doc = await RoleRuleModel.findOneAndUpdate(
    { $or: [{ id: idOrRole }, { roleName: idOrRole }] },
    { $set: { ...patch } },
    { new: true }
  )
    .lean<Record<string, unknown> | null>()
    .exec();
  return doc ? toPlainRule(doc) : null;
}


export async function deleteRuleById(idOrRole: string): Promise<boolean> {
  const res = await RoleRuleModel.deleteOne({
    $or: [{ id: idOrRole }, { roleName: idOrRole }],
  }).exec();
  return (res.deletedCount ?? 0) > 0;
}


export async function resetRulesToDefault(defaults: RoleRule[] = []): Promise<RoleRule[]> {
  await RoleRuleModel.deleteMany({}).exec();
  for (const r of defaults) {
    await createRule(r);
  }
  return readRules();
}


export async function readSessionLogs(): Promise<SessionLogEntry[]> {
  const docs = await SessionLogModel.find({})
    .sort({ createdAt: -1 })
    .lean<Record<string, unknown>[]>()
    .exec();
  return docs.map(toPlainSession);
}


export async function upsertSessionLog(entry: Partial<SessionLogEntry>): Promise<SessionLogEntry> {
  const nowIso = new Date().toISOString();
  const sessionId = String(entry.sessionId || entry.id || ('session_' + Date.now()));
  const doc = await SessionLogModel.findOneAndUpdate(
    { sessionId },
    {
      $set: {
        ...entry,
        sessionId,
        updatedAt: nowIso,
      },
      $setOnInsert: {
        createdAt: entry.createdAt || nowIso,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )
    .lean<Record<string, unknown>>()
    .exec();
  return toPlainSession(doc!);
}


export async function deleteSessionLog(idOrSessionId: string): Promise<boolean> {
  const res = await SessionLogModel.deleteOne({
    $or: [{ sessionId: idOrSessionId }, { id: idOrSessionId }],
  }).exec();
  return (res.deletedCount ?? 0) > 0;
}
