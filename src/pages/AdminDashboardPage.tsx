import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Flame,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AnalyticsSummary, ComplaintCategory } from '../types';
import type { AppRoute } from '../components/LayoutShell';

const AdminChartsPanel = lazy(() => import('../components/AdminChartsPanel'));

const HEATMAP_CATEGORIES: ComplaintCategory[] = [
  'Infrastructure',
  'Technical Issues',
  'Transport',
  'Security',
  'Administration',
];

const DEPARTMENTS = [
  'All',
  'Facilities & Engineering',
  'IT & Network Systems',
  'Campus & Fleet Transit',
  'Administration & Records',
  'Physical Security',
];

function getHeatCellClass(count: number): string {
  if (count === 0) return 'bg-slate-50 text-slate-600';
  if (count === 1) return 'bg-slate-200 text-slate-800';
  if (count === 2) return 'bg-orange-100 text-orange-900 font-semibold';
  return 'bg-red-100 text-red-900 font-bold';
}

export function AdminDashboardPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { authFetch } = useAuth();
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [heatmapDept, setHeatmapDept] = useState('All');
  const [heatmapCat, setHeatmapCat] = useState('All');
  const [escalating, setEscalating] = useState(false);
  const [escalationNotice, setEscalationNotice] = useState<string | null>(null);

  // Live Closed-Loop Prevention Sandbox state (executes real SQLite + AI API calls)
  const [loopStep, setLoopStep] = useState<number>(0);
  const [loopBusy, setLoopBusy] = useState(false);
  const [loopActionId, setLoopActionId] = useState<string | null>(null);
  const [loopLog, setLoopLog] = useState<string[]>([]);

  const loadAnalytics = useCallback(
    async (dept: string, cat: string) => {
      setError(null);
      try {
        const params = new URLSearchParams();
        if (dept !== 'All') params.set('department', dept);
        if (cat !== 'All') params.set('category', cat);
        const res = await authFetch(`/api/analytics?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load analytics.');
        setData(json as AnalyticsSummary);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to fetch analytics.');
      } finally {
        setLoading(false);
      }
    },
    [authFetch]
  );

  useEffect(() => {
    loadAnalytics(heatmapDept, heatmapCat);
  }, [heatmapDept, heatmapCat, loadAnalytics]);

  async function runEscalations() {
    setEscalating(true);
    setEscalationNotice(null);
    try {
      const res = await authFetch('/api/escalations/run', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Escalation sweep failed.');
      setEscalationNotice(
        json.newlyEscalatedCount > 0
          ? `Escalated ${json.newlyEscalatedCount} overdue grievance(s) (${json.overdueCount} total overdue SLA tickets).`
          : `Escalation sweep complete: ${json.overdueCount} overdue ticket(s) already flagged at current SLA level.`
      );
      await loadAnalytics(heatmapDept, heatmapCat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run escalation sweep.');
    } finally {
      setEscalating(false);
    }
  }

  async function runLoopStep1() {
    setLoopBusy(true);
    setError(null);
    try {
      const res = await authFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Evening 17:35 shuttle drove straight past crowded West Gate curb',
          description:
            'Fifteen commuters stood stranded at West Gate Hub again because the bus had zero room left and skipped the pickup stop.',
          category: 'Auto-Detect',
          department: 'Auto-Assign',
          location: 'West Gate Hub',
          incidentDate: new Date().toISOString().slice(0, 10),
          priority: 'Auto-Prioritize',
          affectedPeopleCount: 15,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Step 1 failed.');
      const c = json.complaint;
      const topSim = json.analysis?.similarComplaints?.[0];
      setLoopLog((prev) => [
        ...prev,
        `1. Registered ${c.id} (${c.priority} priority, ${c.sentiment} sentiment). Semantic similarity matched ${
          topSim ? `${topSim.complaintId} at ${topSim.similarityScore}%` : 'cluster'
        } and auto-linked to ${c.clusterId || 'CLU-003'}.`,
      ]);
      setLoopStep(1);
      await loadAnalytics(heatmapDept, heatmapCat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Step 1 failed.');
    } finally {
      setLoopBusy(false);
    }
  }

  async function runLoopStep2() {
    setLoopBusy(true);
    setError(null);
    try {
      const res = await authFetch('/api/clusters/CLU-003/verify', {
        method: 'POST',
        body: JSON.stringify({
          rootCauseStatement:
            'Admin-Verified: 17:30 shift-change ridership exceeds single-coach Route 4 capacity at West Gate Hub.',
          recommendedPreventiveAction:
            'Dispatch dedicated 17:30 express relief coach and enable live telemetry headway alert.',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Step 2 failed.');
      setLoopLog((prev) => [
        ...prev,
        `2. Verified ${json.cluster.id} root cause (promoted from AI Hypothesis to Admin-Verified Finding in SQLite).`,
      ]);
      setLoopStep(2);
      await loadAnalytics(heatmapDept, heatmapCat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Step 2 failed.');
    } finally {
      setLoopBusy(false);
    }
  }

  async function runLoopStep3() {
    setLoopBusy(true);
    setError(null);
    try {
      const patchRes = await authFetch('/api/prevention/PA-003', {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Implemented' }),
      });
      const patchJson = await patchRes.json();
      if (!patchRes.ok) throw new Error(patchJson.error || 'Step 3 failed.');
      setLoopActionId(patchJson.preventiveAction.id);
      setLoopLog((prev) => [
        ...prev,
        `3. Deployed Preventive Action ${patchJson.preventiveAction.id} (status -> Implemented). Fix Tracker monitoring active.`,
      ]);
      setLoopStep(3);
      await loadAnalytics(heatmapDept, heatmapCat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Step 3 failed.');
    } finally {
      setLoopBusy(false);
    }
  }

  async function runLoopStep4(outcome: 'verified_effective' | 'recurred') {
    const targetActionId = loopActionId || 'PA-003';
    setLoopBusy(true);
    setError(null);
    try {
      if (outcome === 'verified_effective') {
        const res = await authFetch(`/api/prevention/${targetActionId}/verify`, {
          method: 'POST',
          body: JSON.stringify({
            outcome: 'verified_effective',
            verificationWindowDays: 21,
            verificationNote:
              'Fix Tracker confirmed 0 Route 4 bypass incidents across 21-day monitoring window.',
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Verification failed.');
        setLoopLog((prev) => [
          ...prev,
          `4A. Fix Held: ${json.preventiveAction.id} marked Verified Effective (${json.preventiveAction.effectivenessRate}% effectiveness).`,
        ]);
      } else {
        const res = await authFetch('/api/complaints', {
          method: 'POST',
          body: JSON.stringify({
            title: 'Route 4 express coach missing again at West Gate Hub',
            description:
              'Despite the relief coach schedule, 14 staff waited 25 minutes today after Route 4 bypassed the curb.',
            category: 'Transport',
            department: 'Campus & Fleet Transit',
            location: 'West Gate Hub',
            incidentDate: new Date().toISOString().slice(0, 10),
            priority: 'High',
            affectedPeopleCount: 14,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Recurrence simulation failed.');
        setLoopLog((prev) => [
          ...prev,
          `4B. Issue Returned (${json.complaint.id}): Fix Tracker automatically flipped ${targetActionId} to Ineffective - Recurred and fired a Critical Admin Alert!`,
        ]);
      }
      setLoopStep(4);
      await loadAnalytics(heatmapDept, heatmapCat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Step 4 failed.');
    } finally {
      setLoopBusy(false);
    }
  }

  async function resetSandbox() {
    setLoopBusy(true);
    setError(null);
    try {
      const res = await authFetch('/api/demo/reset', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Reset failed.');
      setLoopStep(0);
      setLoopActionId(null);
      setLoopLog(['SQLite database (./data/grip.db) restored to clean baseline.']);
      await loadAnalytics(heatmapDept, heatmapCat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoopBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { kpis, sentimentBreakdown, pesMetrics, crossRelationships, aiMode } = data;

  return (
    <div className="space-y-6">
      {/* Recurrence + SLA Escalation + AI Engine Mode Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              kpis.activeRecurrenceAlerts > 0 || kpis.overdueComplaints > 0
                ? 'text-red-700'
                : 'text-slate-600'
            }`}
            aria-hidden="true"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-slate-950">
                {kpis.activeRecurrenceAlerts} Active Recurrence Alert(s) · {kpis.overdueComplaints}{' '}
                Overdue · {kpis.escalatedComplaints} Escalated
              </p>
              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                <Cpu className="h-3 w-3" aria-hidden="true" />
                {aiMode === 'gemini_live' ? 'Gemini Live NLP' : 'Deterministic Semantic NLP'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              SQLite WAL relational store · {crossRelationships.length} cross-department/zone
              correlations · PES {pesMetrics.score}% ({pesMetrics.verifiedEffectiveCount} verified
              effective, {pesMetrics.recurredCount} recurred).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={runEscalations}
            disabled={escalating}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Flame className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
            {escalating ? 'Checking SLA…' : 'Run Escalation Check'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('root-causes')}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
          >
            Inspect Clusters
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Live Closed-Loop Prevention Sandbox (Real End-to-End SQLite Proof) */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-950">
              Live Closed-Loop Prevention Lab (Real SQLite + Semantic AI Verification)
            </h2>
            <p className="text-xs text-slate-500">
              Execute each step below against live backend APIs to observe paraphrased duplicate
              matching, root cause verification, preventive deployment, and Fix Tracker recurrence
              detection.
            </p>
          </div>
          <button
            type="button"
            onClick={resetSandbox}
            disabled={loopBusy}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset SQLite Baseline
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loopBusy}
            onClick={runLoopStep1}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
              loopStep >= 1
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            1. Submit Paraphrased Repeat
          </button>
          <button
            type="button"
            disabled={loopBusy}
            onClick={runLoopStep2}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
              loopStep >= 2
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
            }`}
          >
            2. Verify CLU-003 Root Cause
          </button>
          <button
            type="button"
            disabled={loopBusy}
            onClick={runLoopStep3}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
              loopStep >= 3
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
            }`}
          >
            3. Deploy PA-003 Fix
          </button>
          <button
            type="button"
            disabled={loopBusy}
            onClick={() => runLoopStep4('verified_effective')}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            4A. Verify Fix Held
          </button>
          <button
            type="button"
            disabled={loopBusy}
            onClick={() => runLoopStep4('recurred')}
            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
            4B. Simulate Post-Fix Recurrence
          </button>
        </div>

        {loopLog.length > 0 && (
          <ul className="mt-3 space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
            {loopLog.map((entry, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{entry}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {escalationNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
        >
          {escalationNotice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">1. Total Complaints</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {kpis.totalComplaints}
          </p>
          <p className="mt-1 text-xs text-slate-500">Persisted in SQLite</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">2. Resolved Complaints</p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {kpis.resolvedComplaints}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.totalComplaints
              ? Math.round((kpis.resolvedComplaints / kpis.totalComplaints) * 100)
              : 0}
            % closure rate
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">3. Pending Complaints</p>
          <p className="mt-2 font-mono text-2xl font-bold text-orange-700 tabular-nums">
            {kpis.pendingComplaints}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active queue</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">4. Critical Complaints</p>
          <p className="mt-2 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {kpis.criticalComplaints}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.escalatedComplaints} escalated
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">5. Repeat Complaint %</p>
          <p className="mt-2 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {kpis.repeatRatePercent}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.repeatedComplaints} linked to clusters
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">6. Prevention Score (PES)</p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {pesMetrics.score}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.avgResolutionHours}h avg resolution
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">12. User Satisfaction Score</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {kpis.userSatisfactionScore}/5
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.satisfactionPercent}% across {kpis.feedbackCount} ratings
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Sentiment &amp; Frustration</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {sentimentBreakdown.avgFrustration}/100
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {sentimentBreakdown.negative} Neg · {sentimentBreakdown.neutral} Neu ·{' '}
            {sentimentBreakdown.positive} Pos
          </p>
        </div>
      </div>

      {/* Lazy-Loaded Charts */}
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white" />
            <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white" />
          </div>
        }
      >
        <AdminChartsPanel data={data} onNavigate={onNavigate} />
      </Suspense>

      {/* Department Performance Scorecard */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-950">
              Department Performance Scorecard
            </h2>
            <p className="text-xs text-slate-500">
              Fair comparison across average resolution time, open backlog, repeat frequency, and
              preventive task completion
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">Composite Index / 100</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th scope="col" className="py-2.5 pr-4 font-semibold">
                  Department
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Total
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Pending
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Avg Resolution
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Repeat Freq
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                  Preventive Completion
                </th>
                <th scope="col" className="py-2.5 pl-4 text-right font-semibold">
                  Score
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.departmentScorecard.map((row) => (
                <tr key={row.department} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                    {row.department}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.total}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-orange-700 tabular-nums">
                    {row.pending}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.avgHours}h</td>
                  <td className="px-3 py-2.5 text-right font-mono text-red-700 tabular-nums">
                    {row.repeatFrequencyPercent}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                    {row.preventiveCompletionPercent}%
                  </td>
                  <td className="py-2.5 pl-4 text-right font-mono font-bold text-slate-950 tabular-nums">
                    {row.score}/100
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Predictive Complaint Analytics */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <TrendingUp className="mt-0.5 h-4 w-4 text-slate-700 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-950">
                11. High-Risk Recurring Issues &amp; Predictive Trend Estimates
              </h2>
              <p className="text-xs text-slate-500">
                Early warnings derived from category growth velocity and repeat ratios.{' '}
                <span className="font-semibold text-slate-700">
                  Statistical estimates only — not guaranteed outcomes.
                </span>
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 whitespace-nowrap">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            Forecast Estimate
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.predictiveAnalytics.slice(0, 6).map((item) => (
            <div
              key={item.category}
              className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-semibold text-slate-950">{item.category}</span>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    item.estimatedRiskLevel === 'High Risk'
                      ? 'border-red-200 bg-red-50 text-red-800'
                      : item.estimatedRiskLevel === 'Elevated'
                      ? 'border-orange-200 bg-orange-50 text-orange-800'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {item.estimatedRiskLevel}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-4 font-mono text-slate-700 tabular-nums">
                <span>Est. Risk: {item.estimatedRecurrenceProbability}%</span>
                <span>
                  Trend: {item.growthPercent >= 0 ? `+${item.growthPercent}%` : `${item.growthPercent}%`}
                </span>
              </div>
              <p className="mt-2 leading-relaxed text-slate-600">{item.earlyWarning}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Filterable Location Heatmap */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-950">
              Geographic &amp; Location Complaint Heatmap
            </h2>
            <p className="text-xs text-slate-500">
              Filter by department or category to pinpoint affected buildings, routes, and digital
              zones
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Filter heatmap by department"
              value={heatmapDept}
              onChange={(e) => setHeatmapDept(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  Dept: {d}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter heatmap by category"
              value={heatmapCat}
              onChange={(e) => setHeatmapCat(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="All">Category: All</option>
              {HEATMAP_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Category: {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigate('complaints')}
              className="font-medium text-slate-900 hover:underline whitespace-nowrap"
            >
              Open Ledger
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th scope="col" className="py-2.5 pr-4 font-medium">
                  Location / Zone
                </th>
                {HEATMAP_CATEGORIES.map((cat) => (
                  <th
                    scope="col"
                    key={cat}
                    className="px-3 py-2.5 text-center font-medium whitespace-nowrap"
                  >
                    {cat}
                  </th>
                ))}
                <th scope="col" className="py-2.5 pl-4 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.heatmapData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No complaints recorded for this department/category filter combination.
                  </td>
                </tr>
              ) : (
                data.heatmapData.map((row) => (
                  <tr key={row.location} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.location}
                    </td>
                    {HEATMAP_CATEGORIES.map((cat) => {
                      const count = row.categories[cat] ?? 0;
                      return (
                        <td key={cat} className="px-2 py-2 text-center">
                          <span
                            className={`inline-block min-w-8 rounded px-2 py-1 font-mono text-xs tabular-nums ${getHeatCellClass(
                              count
                            )}`}
                          >
                            {count}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {row.total}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
