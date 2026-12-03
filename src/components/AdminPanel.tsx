import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  SAMPLE_JOB_DESCRIPTION,
  SAMPLE_RESUME_TEXT,
  SAMPLE_TARGET_ROLE,
} from '../data/sampleData';
import {
  createRoleRule,
  deleteRoleRule,
  fetchRoleRules,
  fetchSessionLogs,
  removeSessionLog,
  resetRoleRules,
  testRuleScoring,
  updateRoleRule,
} from '../services/adminService';
import type {
  ResumeAnalysisResult,
  RoleRule,
  ServerSessionLog,
  SessionLogStats,
  WeightedKeywordItem,
} from '../types/hireready';

type AdminTab = 'rules' | 'logs';

export const AdminPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AdminTab>('rules');
  const [rules, setRules] = useState<RoleRule[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState<string>('');
  const [draftRule, setDraftRule] = useState<RoleRule | null>(null);
  const [patternsText, setPatternsText] = useState('');

  // New Keyword Form
  const [newKeyword, setNewKeyword] = useState('');
  const [newWeight, setNewWeight] = useState(3);
  const [newRequired, setNewRequired] = useState(false);

  // Add New Role Modal/Inline Form
  const [addingRole, setAddingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');

  // Live Rule Tester
  const [testResult, setTestResult] = useState<ResumeAnalysisResult | null>(null);
  const [testingRule, setTestingRule] = useState(false);
  const testPreviewRef = useRef<HTMLDivElement | null>(null);

  // Session Logs State
  const [logs, setLogs] = useState<ServerSessionLog[]>([]);
  const [stats, setStats] = useState<SessionLogStats>({
    totalSessions: 0,
    completedCount: 0,
    avgAtsScore: 0,
    avgReadinessScore: 0,
    passRate: 0,
  });
  const [logSearch, setLogSearch] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState<'all' | 'completed' | 'analyzed'>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Feedback / Loading
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectRule = useCallback((rule: RoleRule) => {
    setSelectedRuleId(rule.id);
    setDraftRule(structuredClone(rule));
    setPatternsText(rule.matchPatterns.join(', '));
    setTestResult(null);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [loadedRules, logsPayload] = await Promise.all([
        fetchRoleRules(),
        fetchSessionLogs(),
      ]);
      setRules(loadedRules);
      setLogs(logsPayload.sessions);
      setStats(logsPayload.stats);

      if (loadedRules.length > 0) {
        const current =
          loadedRules.find((r) => r.id === selectedRuleId) || loadedRules[0];
        selectRule(current);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Make sure the Express backend is running (npm run dev).`
          : 'Unable to reach Express backend endpoints.'
      );
    } finally {
      setLoading(false);
    }
  }, [selectRule, selectedRuleId]);

  useEffect(() => {
    void loadAll();
    // Initial load on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2600);
  };

  const weightTotal = draftRule
    ? draftRule.scoringWeights.keywordMatchWeight +
      draftRule.scoringWeights.experienceMetricsWeight +
      draftRule.scoringWeights.roleAlignmentWeight
    : 100;

  const handleSaveRule = async () => {
    if (!draftRule) return;
    if (weightTotal !== 100) {
      setError(`Scoring weightages must total 100% (currently ${weightTotal}%).`);
      return;
    }

    setError('');
    setSaving(true);
    try {
      const parsedPatterns = patternsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const { rule, rules: updatedRules } = await updateRoleRule(draftRule.id, {
        roleName: draftRule.roleName,
        matchPatterns: parsedPatterns,
        passThreshold: draftRule.passThreshold,
        scoringWeights: draftRule.scoringWeights,
        keywords: draftRule.keywords,
      });

      setRules(updatedRules);
      selectRule(rule);
      showToast(`Saved "${rule.roleName}" rules & weights.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save rule');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    setError('');
    setSaving(true);
    try {
      const { rule, rules: updatedRules } = await createRoleRule({
        roleName: newRoleName.trim(),
        matchPatterns: [newRoleName.trim().toLowerCase()],
        passThreshold: 70,
        scoringWeights: {
          keywordMatchWeight: 55,
          experienceMetricsWeight: 20,
          roleAlignmentWeight: 25,
        },
        keywords: [
          { keyword: 'TypeScript', weight: 4, required: true },
          { keyword: 'Testing', weight: 3, required: false },
        ],
      });
      setRules(updatedRules);
      selectRule(rule);
      setNewRoleName('');
      setAddingRole(false);
      showToast(`Created role rule "${rule.roleName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create role rule');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRule = async (id: string) => {
    setError('');
    try {
      const { rules: updatedRules } = await deleteRoleRule(id);
      setRules(updatedRules);
      if (updatedRules[0]) selectRule(updatedRules[0]);
      showToast('Role rule deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot delete rule');
    }
  };

  const handleResetDefaults = async () => {
    setError('');
    setSaving(true);
    try {
      const fresh = await resetRoleRules();
      setRules(fresh);
      if (fresh[0]) selectRule(fresh[0]);
      showToast('Restored default role rules & keyword weightages.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset rules');
    } finally {
      setSaving(false);
    }
  };

  const handleAddKeyword = () => {
    if (!draftRule || !newKeyword.trim()) return;
    const exists = draftRule.keywords.some(
      (k) => k.keyword.toLowerCase() === newKeyword.trim().toLowerCase()
    );
    if (exists) {
      setError(`Keyword "${newKeyword.trim()}" already exists in this rule.`);
      return;
    }
    setError('');
    const nextItem: WeightedKeywordItem = {
      keyword: newKeyword.trim(),
      weight: newWeight,
      required: newRequired,
    };
    setDraftRule({
      ...draftRule,
      keywords: [nextItem, ...draftRule.keywords],
    });
    setNewKeyword('');
    setNewWeight(3);
    setNewRequired(false);
  };

  const handleUpdateKeywordWeight = (keyword: string, weight: number) => {
    if (!draftRule) return;
    setDraftRule({
      ...draftRule,
      keywords: draftRule.keywords.map((k) =>
        k.keyword === keyword ? { ...k, weight } : k
      ),
    });
  };

  const handleToggleKeywordRequired = (keyword: string) => {
    if (!draftRule) return;
    setDraftRule({
      ...draftRule,
      keywords: draftRule.keywords.map((k) =>
        k.keyword === keyword ? { ...k, required: !k.required } : k
      ),
    });
  };

  const handleRemoveKeyword = (keyword: string) => {
    if (!draftRule) return;
    setDraftRule({
      ...draftRule,
      keywords: draftRule.keywords.filter((k) => k.keyword !== keyword),
    });
  };

  const handleRunRuleTest = async () => {
    if (!draftRule) return;
    setTestingRule(true);
    setError('');
    try {
      const parsedPatterns = patternsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const result = await testRuleScoring({
        resumeText: SAMPLE_RESUME_TEXT,
        targetRole: draftRule.roleName || SAMPLE_TARGET_ROLE,
        jobDescription: SAMPLE_JOB_DESCRIPTION,
        ruleId: draftRule.id,
        ruleOverride: {
          ...draftRule,
          matchPatterns: parsedPatterns,
        },
      });
      setTestResult(result);
      window.setTimeout(() => {
        testPreviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 40);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test scoring failed');
    } finally {
      setTestingRule(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    setError('');
    try {
      await removeSessionLog(id);
      const refreshed = await fetchSessionLogs();
      setLogs(refreshed.sessions);
      setStats(refreshed.stats);
      showToast('Session log removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session log');
    }
  };

  const filteredLogs = logs.filter((log) => {
    const matchesStatus = logStatusFilter === 'all' || log.status === logStatusFilter;
    const q = logSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      log.targetRole.toLowerCase().includes(q) ||
      log.appliedRuleName.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 sm:pt-8">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
            <Shield className="h-3.5 w-3.5" />
            Express Backend Admin Panel
          </span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Scoring Rules, Weightages & Session Logs
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Configure role-based ATS keyword weights and audit server-side scoring logs (Supabase deferred for later).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'rules'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Role Rules ({rules.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('logs');
              void loadAll();
            }}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'logs'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Session Logs ({stats.totalSessions})
          </button>

          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            title="Refresh from Express server"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Banners */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: Role Rules & Weightages */}
      {activeTab === 'rules' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Sidebar: Rule Selector */}
          <aside className="space-y-3 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between pb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Configured Roles
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddingRole((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResetDefaults()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    title="Reset rules to defaults"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>
              </div>

              {addingRole && (
                <form
                  onSubmit={handleCreateRole}
                  className="mb-3 flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-2.5"
                >
                  <input
                    type="text"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    placeholder="e.g., DevOps Engineer"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Create
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {rules.map((rule) => {
                  const isSelected = rule.id === draftRule?.id;
                  return (
                    <div
                      key={rule.id}
                      className={`flex items-center justify-between rounded-xl border p-3 transition ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-50/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectRule(rule)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-bold text-slate-900">
                          {rule.roleName}
                        </p>
                        <p className="font-mono-num mt-0.5 text-[11px] text-slate-500">
                          {rule.keywords.length} keywords · Pass ≥ {rule.passThreshold}%
                        </p>
                      </button>

                      {rules.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteRule(rule.id)}
                          className="ml-2 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete role rule"
                          aria-label={`Delete ${rule.roleName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Editor: Weights & Keywords */}
          <section className="space-y-5 lg:col-span-8">
            {draftRule && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Edit Rule: {draftRule.roleName}
                    </h2>
                    <p className="font-mono-num text-[11px] text-slate-400">
                      ID: {draftRule.id} · Last updated:{' '}
                      {new Date(draftRule.updatedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={testingRule}
                      onClick={() => void handleRunRuleTest()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <FlaskConical className="h-3.5 w-3.5 text-indigo-600" />
                      {testingRule ? 'Testing...' : 'Test With Sample'}
                    </button>

                    <button
                      type="button"
                      disabled={saving || weightTotal !== 100}
                      onClick={() => void handleSaveRule()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? 'Saving...' : 'Save Rule Changes'}
                    </button>
                  </div>
                </div>

                {/* Live Rule Test Preview (positioned prominently above editor fields) */}
                {testResult && (
                  <div
                    ref={testPreviewRef}
                    className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                          Live Sample Score &amp; Breakdown
                        </span>
                        <p className="text-[11px] text-slate-600">
                          Tested against sample resume using current weightages ({draftRule.roleName})
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono-num rounded-full px-3 py-1 text-xs font-bold shadow-2xs ${
                            testResult.appliedRule?.passed
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-600 text-white'
                          }`}
                        >
                          {testResult.atsScore}% ·{' '}
                          {testResult.appliedRule?.passed
                            ? `PASSED (≥ ${testResult.appliedRule.passThreshold}%)`
                            : `BELOW THRESHOLD (${testResult.appliedRule?.passThreshold ?? draftRule.passThreshold}%)`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTestResult(null)}
                          className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-700"
                          aria-label="Close sample score preview"
                          title="Close preview"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {testResult.scoreBreakdown && (
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-indigo-100 bg-white p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700">Keyword Match</span>
                            <span className="font-mono-num text-[11px] text-slate-500">
                              wt {draftRule.scoringWeights.keywordMatchWeight}%
                            </span>
                          </div>
                          <p className="font-mono-num mt-1 text-lg font-bold text-indigo-600">
                            {testResult.scoreBreakdown.keywordScore}%
                          </p>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-indigo-600"
                              style={{ width: `${testResult.scoreBreakdown.keywordScore}%` }}
                            />
                          </div>
                        </div>

                        <div className="rounded-xl border border-indigo-100 bg-white p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700">Impact Metrics</span>
                            <span className="font-mono-num text-[11px] text-slate-500">
                              wt {draftRule.scoringWeights.experienceMetricsWeight}%
                            </span>
                          </div>
                          <p className="font-mono-num mt-1 text-lg font-bold text-emerald-600">
                            {testResult.scoreBreakdown.metricsScore}%
                          </p>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${testResult.scoreBreakdown.metricsScore}%` }}
                            />
                          </div>
                        </div>

                        <div className="rounded-xl border border-indigo-100 bg-white p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700">Role Alignment</span>
                            <span className="font-mono-num text-[11px] text-slate-500">
                              wt {draftRule.scoringWeights.roleAlignmentWeight}%
                            </span>
                          </div>
                          <p className="font-mono-num mt-1 text-lg font-bold text-sky-600">
                            {testResult.scoreBreakdown.alignmentScore}%
                          </p>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-sky-600"
                              style={{ width: `${testResult.scoreBreakdown.alignmentScore}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-emerald-200/70 bg-white p-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Matched ({testResult.matchedWithWeights?.length ?? testResult.matchedSkills.length})
                        </span>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {(testResult.matchedWithWeights ||
                            testResult.matchedSkills.map((k) => ({ keyword: k, weight: 1 }))).map((item) => (
                            <span
                              key={item.keyword}
                              className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                            >
                              {item.keyword}{' '}
                              <span className="font-mono-num text-emerald-600">w{item.weight}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-amber-200/70 bg-white p-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                          Missing ({testResult.missingWithWeights?.length ?? testResult.missingKeywords.length})
                        </span>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {(testResult.missingWithWeights ||
                            testResult.missingKeywords.map((k) => ({ keyword: k, weight: 1 }))).map((item) => (
                            <span
                              key={item.keyword}
                              className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                            >
                              {item.keyword}{' '}
                              <span className="font-mono-num text-amber-600">w{item.weight}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-slate-700">
                      {testResult.summary}
                    </p>
                  </div>
                )}

                {/* Basic Role Fields */}
                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-1">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Role Name
                    </label>
                    <input
                      type="text"
                      value={draftRule.roleName}
                      onChange={(e) =>
                        setDraftRule({ ...draftRule, roleName: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Match Patterns (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={patternsText}
                      onChange={(e) => setPatternsText(e.target.value)}
                      placeholder="frontend, react, ui"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Pass Threshold (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draftRule.passThreshold}
                      onChange={(e) =>
                        setDraftRule({
                          ...draftRule,
                          passThreshold: Math.max(
                            0,
                            Math.min(100, Number(e.target.value) || 0)
                          ),
                        })
                      }
                      className="font-mono-num w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Scoring Formula Weightages */}
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Score Calculation Weightages
                    </h3>
                    <span
                      className={`font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        weightTotal === 100
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      Total: {weightTotal}% {weightTotal !== 100 && '(must equal 100%)'}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Keyword Match (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draftRule.scoringWeights.keywordMatchWeight}
                        onChange={(e) =>
                          setDraftRule({
                            ...draftRule,
                            scoringWeights: {
                              ...draftRule.scoringWeights,
                              keywordMatchWeight: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Impact Metrics (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draftRule.scoringWeights.experienceMetricsWeight}
                        onChange={(e) =>
                          setDraftRule({
                            ...draftRule,
                            scoringWeights: {
                              ...draftRule.scoringWeights,
                              experienceMetricsWeight: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            },
                          })
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Role Alignment (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draftRule.scoringWeights.roleAlignmentWeight}
                        onChange={(e) =>
                          setDraftRule({
                            ...draftRule,
                            scoringWeights: {
                              ...draftRule.scoringWeights,
                              roleAlignmentWeight: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Weighted Keywords Editor */}
                <div className="mt-6">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Weighted Keywords ({draftRule.keywords.length})
                  </h3>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <input
                      type="text"
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder="Add keyword (e.g., Next.js)"
                      className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <select
                      value={newWeight}
                      onChange={(e) => setNewWeight(Number(e.target.value))}
                      className="font-mono-num rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      {[1, 2, 3, 4, 5].map((w) => (
                        <option key={w} value={w}>
                          Weight {w}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={newRequired}
                        onChange={(e) => setNewRequired(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                      />
                      Required
                    </label>
                    <button
                      type="button"
                      onClick={handleAddKeyword}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Keyword
                    </button>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {draftRule.keywords.map((kw) => (
                      <div
                        key={kw.keyword}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="truncate text-xs font-semibold text-slate-900">
                            {kw.keyword}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleKeywordRequired(kw.keyword)}
                            className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              kw.required
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {kw.required ? 'Required' : 'Optional'}
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            value={kw.weight}
                            onChange={(e) =>
                              handleUpdateKeywordWeight(kw.keyword, Number(e.target.value))
                            }
                            aria-label={`Weight for ${kw.keyword}`}
                            className="font-mono-num rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700"
                          >
                            {[1, 2, 3, 4, 5].map((w) => (
                              <option key={w} value={w}>
                                w{w}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleRemoveKeyword(kw.keyword)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Remove ${kw.keyword}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Session Logs & Analytics */}
      {activeTab === 'logs' && (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Server Session Logs
              </span>
              <p className="font-mono-num mt-2 text-3xl font-bold text-slate-900">
                {stats.totalSessions}
              </p>
              <span className="mt-1 block text-xs text-slate-500">
                {stats.completedCount} completed interviews
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg ATS Score
              </span>
              <p className="font-mono-num mt-2 text-3xl font-bold text-indigo-600">
                {stats.avgAtsScore}%
              </p>
              <span className="mt-1 block text-xs text-slate-500">Rule-weighted mean</span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg Readiness Score
              </span>
              <p className="font-mono-num mt-2 text-3xl font-bold text-emerald-600">
                {stats.completedCount ? `${stats.avgReadinessScore}%` : '—'}
              </p>
              <span className="mt-1 block text-xs text-slate-500">5-question evaluations</span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Rule Pass Rate
              </span>
              <p className="font-mono-num mt-2 text-3xl font-bold text-slate-900">
                {stats.passRate}%
              </p>
              <span className="mt-1 block text-xs text-slate-500">Met role pass threshold</span>
            </div>
          </div>

          {/* Filter Bar + Logs Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <input
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Filter logs by target role or rule..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs sm:max-w-xs focus:border-indigo-500 focus:outline-none"
              />

              <div className="flex items-center gap-1.5">
                {(['all', 'completed', 'analyzed'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setLogStatusFilter(status)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                      logStatusFilter === status
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No session logs match your filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredLogs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  return (
                    <div key={log.id} className="p-4 sm:px-6">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-sm font-bold text-slate-900">
                              {log.targetRole}
                            </h3>
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                              {log.appliedRuleName}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                log.passedThreshold
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {log.passedThreshold ? 'Passed Threshold' : 'Below Threshold'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>{new Date(log.createdAt).toLocaleString()}</span>
                            <span className="font-mono-num font-semibold text-indigo-600">
                              ATS: {log.atsScore}%
                            </span>
                            <span className="font-mono-num font-semibold text-emerald-600">
                              Readiness:{' '}
                              {log.readinessScore !== null ? `${log.readinessScore}%` : '—'}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">
                              {log.engine}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLogId(isExpanded ? null : log.id)
                            }
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {isExpanded ? 'Hide Details' : 'Inspect Log'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLog(log.id)}
                            className="rounded-xl border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Delete session log"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                          <div>
                            <span className="font-bold text-emerald-700">
                              Matched Keywords ({log.matchedKeywords.length})
                            </span>
                            <p className="mt-1 text-slate-700">
                              {log.matchedKeywords.join(', ') || 'None'}
                            </p>
                          </div>
                          <div>
                            <span className="font-bold text-amber-700">
                              Missing Keywords ({log.missingKeywords.length})
                            </span>
                            <p className="mt-1 text-slate-700">
                              {log.missingKeywords.join(', ') || 'None'}
                            </p>
                          </div>
                          {log.scoreBreakdown && (
                            <div className="sm:col-span-2 flex flex-wrap gap-4 border-t border-slate-200 pt-2 text-slate-600">
                              <span className="font-mono-num">
                                Keyword Score: <strong>{log.scoreBreakdown.keywordScore}%</strong>
                              </span>
                              <span className="font-mono-num">
                                Metrics Score: <strong>{log.scoreBreakdown.metricsScore}%</strong>
                              </span>
                              <span className="font-mono-num">
                                Alignment Score:{' '}
                                <strong>{log.scoreBreakdown.alignmentScore}%</strong>
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
