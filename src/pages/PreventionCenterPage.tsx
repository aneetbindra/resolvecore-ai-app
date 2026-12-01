import React, { useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, Plus, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type {
  AnalyticsSummary,
  ComplaintPriority,
  PreventionStatus,
  PreventiveAction,
  RootCauseCluster,
} from '../types';
import { PreventionStatusTag, PriorityTag } from '../components/StatusIndicators';

const PREVENTION_STATUSES: PreventionStatus[] = [
  'Proposed',
  'Scheduled',
  'In Progress',
  'Implemented',
  'Monitoring',
  'Verified Effective',
  'Ineffective - Recurred',
];

export function PreventionCenterPage() {
  const { authFetch } = useAuth();
  const [actions, setActions] = useState<PreventiveAction[]>([]);
  const [clusters, setClusters] = useState<RootCauseCluster[]>([]);
  const [pesMetrics, setPesMetrics] = useState<AnalyticsSummary['pesMetrics'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [clusterId, setClusterId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState('Facilities & Engineering');
  const [ownerName, setOwnerName] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('High');
  const [targetDate, setTargetDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [saving, setSaving] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [prevRes, cluRes, anaRes] = await Promise.all([
        authFetch('/api/prevention'),
        authFetch('/api/clusters'),
        authFetch('/api/analytics'),
      ]);
      const [prevData, cluData, anaData] = await Promise.all([
        prevRes.json(),
        cluRes.json(),
        anaRes.json(),
      ]);
      if (!prevRes.ok) throw new Error(prevData.error || 'Failed to load preventive actions.');
      setActions(prevData.preventiveActions ?? []);
      const cluList = (cluData.clusters ?? []) as RootCauseCluster[];
      setClusters(cluList);
      if (anaRes.ok && anaData.pesMetrics) {
        setPesMetrics(anaData.pesMetrics);
      }
      if (cluList.length > 0 && !clusterId) {
        setClusterId(cluList[0].id);
        setDepartment(cluList[0].department);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load prevention center.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!modalOpen) return undefined;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setModalOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  async function updateStatus(id: string, status: PreventionStatus) {
    setBanner(null);
    try {
      const res = await authFetch(`/api/prevention/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  }

  async function verifyOutcome(id: string, outcome: 'verified_effective' | 'recurred') {
    setVerifyingId(id);
    setError(null);
    setBanner(null);
    try {
      const res = await authFetch(`/api/prevention/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ outcome }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');
      setBanner(
        outcome === 'verified_effective'
          ? `Fix Tracker verified ${id} effective (0 post-fix recurrences). PES recalculated.`
          : `Fix Tracker recorded post-fix recurrence on ${id}. Alert dispatched and PES updated.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete verification.');
    } finally {
      setVerifyingId(null);
    }
  }

  async function createAction(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await authFetch('/api/prevention', {
        method: 'POST',
        body: JSON.stringify({
          clusterId,
          title,
          description,
          department,
          ownerName,
          priority,
          targetDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create preventive task.');
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setOwnerName('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create preventive task.');
    } finally {
      setSaving(false);
    }
  }

  function handleClusterSelect(id: string) {
    setClusterId(id);
    const cl = clusters.find((c) => c.id === id);
    if (cl) {
      setDepartment(cl.department);
      if (!title.trim()) {
        setTitle(cl.recommendedPreventiveAction.slice(0, 72));
      }
      if (!description.trim()) {
        setDescription(cl.recommendedPreventiveAction);
      }
    }
  }

  const verifiedCount =
    pesMetrics?.verifiedEffectiveCount ??
    actions.filter((a) => a.status === 'Verified Effective').length;
  const recurredCount =
    pesMetrics?.recurredCount ?? actions.filter((a) => a.recurrenceDetectedAfterAction).length;
  const pesScore = pesMetrics?.score ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-950">
            Fix Tracker &amp; Preventive Action Verification System
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Deploy long-term corrective initiatives, monitor post-implementation windows, and
            verify whether issues stayed eliminated or returned.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Assign Preventive Action
        </button>
      </div>

      {/* KPI Strip + PES Breakdown */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Prevention Effectiveness (PES)</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {pesScore}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {pesMetrics
              ? `${pesMetrics.totalPreReports} pre → ${pesMetrics.totalPostReports} post reports`
              : 'Live tracked score'}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Verified Effective Fixes</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {verifiedCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">0 recurrences over window</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Monitoring / Active</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {actions.filter((a) => a.status === 'Implemented' || a.status === 'Monitoring' || a.status === 'In Progress').length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Under Fix Tracker watch</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Post-Fix Recurrence Alerts</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {recurredCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Requires root cause rework</p>
        </div>
      </div>

      {pesMetrics && (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">PES Methodology:</span>{' '}
          {pesMetrics.formulaNote}
        </div>
      )}

      {banner && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          {banner}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-lg border border-slate-200 bg-white" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {actions.map((pa) => {
            const canVerify =
              pa.status === 'Implemented' ||
              pa.status === 'Monitoring' ||
              pa.status === 'In Progress';
            return (
              <article
                key={pa.id}
                className="rounded-lg border border-slate-200 bg-white p-6"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">{pa.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{pa.clusterId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pa.department}</span>
                      <span aria-hidden="true">·</span>
                      <span>Owner: {pa.ownerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Target: {pa.targetDate}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-slate-950">
                      {pa.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <PriorityTag priority={pa.priority} />
                    <PreventionStatusTag status={pa.status} />
                  </div>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{pa.description}</p>

                {pa.verificationNote && (
                  <div
                    className={`mt-4 flex items-start gap-2.5 rounded-md border px-4 py-3 text-xs ${
                      pa.recurrenceDetectedAfterAction
                        ? 'border-red-200 bg-red-50 text-red-900'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    {pa.recurrenceDetectedAfterAction ? (
                      <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    )}
                    <div>
                      <p className="font-semibold">
                        {pa.recurrenceDetectedAfterAction
                          ? `Post-Implementation Recurrence Detected (${pa.postActionComplaints} complaint(s) returned)`
                          : `Fix Tracker Verification (${pa.verificationWindowDays ?? 30}-day window)`}
                      </p>
                      <p className="mt-0.5">{pa.verificationNote}</p>
                    </div>
                  </div>
                )}

                {!pa.verificationNote && pa.recurrenceDetectedAfterAction && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                    <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        Post-Implementation Recurrence Detected ({pa.postActionComplaints} new
                        complaint(s) after closure)
                      </p>
                      <p className="mt-0.5 text-red-800">
                        Similar grievances continued arriving for cluster {pa.clusterId} after this
                        action was marked Implemented. Escalate root cause re-evaluation.
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 lg:flex-row lg:items-center">
                  <div className="flex flex-wrap items-center gap-6 text-xs">
                    <div>
                      <span className="text-slate-500">Pre-Action Reports: </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {pa.preActionComplaints}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Post-Action Reports: </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {pa.postActionComplaints}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="text-slate-500">Effectiveness: </span>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {pa.effectivenessRate}%
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canVerify && (
                      <>
                        <button
                          type="button"
                          disabled={verifyingId === pa.id}
                          onClick={() => verifyOutcome(pa.id, 'verified_effective')}
                          className="inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          Verify Fix Held
                        </button>
                        <button
                          type="button"
                          disabled={verifyingId === pa.id}
                          onClick={() => verifyOutcome(pa.id, 'recurred')}
                          className="inline-flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                        >
                          <AlertOctagon className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                          Flag Recurrence
                        </button>
                      </>
                    )}

                    <label
                      htmlFor={`status-${pa.id}`}
                      className="text-xs font-medium text-slate-600"
                    >
                      Stage:
                    </label>
                    <select
                      id={`status-${pa.id}`}
                      value={pa.status}
                      onChange={(e) => updateStatus(pa.id, e.target.value as PreventionStatus)}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {PREVENTION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Preventive Action Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-pa-title"
        >
          <form
            onSubmit={createAction}
            className="w-full max-w-lg space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 id="create-pa-title" className="font-display text-base font-bold text-slate-950">
                Assign Long-Term Preventive Action
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close assign preventive action dialog"
                className="rounded p-1 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label htmlFor="pa-cluster" className="block text-xs font-medium text-slate-700">
                Target Root Cause Cluster
              </label>
              <select
                id="pa-cluster"
                value={clusterId}
                onChange={(e) => handleClusterSelect(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {clusters.map((cl) => (
                  <option key={cl.id} value={cl.id}>
                    {cl.id} — {cl.title} ({cl.complaintIds.length} reports)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pa-title" className="block text-xs font-medium text-slate-700">
                Action Title
              </label>
              <input
                id="pa-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Install inline UPS on South Annex PoE switch"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-slate-900"
              />
            </div>

            <div>
              <label htmlFor="pa-desc" className="block text-xs font-medium text-slate-700">
                Systemic Execution Plan
              </label>
              <textarea
                id="pa-desc"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe permanent architectural or process changes..."
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="pa-dept" className="block text-xs font-medium text-slate-700">
                  Department
                </label>
                <input
                  id="pa-dept"
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="pa-owner" className="block text-xs font-medium text-slate-700">
                  Lead Owner
                </label>
                <input
                  id="pa-owner"
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. K. Thorne"
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="pa-date" className="block text-xs font-medium text-slate-700">
                  Target Date
                </label>
                <input
                  id="pa-date"
                  type="date"
                  required
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pa-priority" className="block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                id="pa-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Scheduling…' : 'Schedule Preventive Action'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
