import React, { useEffect, useState } from 'react';
import { AlertOctagon, Plus, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type {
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
  'Ineffective - Recurred',
];

export function PreventionCenterPage() {
  const { authFetch } = useAuth();
  const [actions, setActions] = useState<PreventiveAction[]>([]);
  const [clusters, setClusters] = useState<RootCauseCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [prevRes, cluRes] = await Promise.all([
        authFetch('/api/prevention'),
        authFetch('/api/clusters'),
      ]);
      const prevData = await prevRes.json();
      const cluData = await cluRes.json();
      if (!prevRes.ok) throw new Error(prevData.error || 'Failed to load preventive actions.');
      setActions(prevData.preventiveActions ?? []);
      const cluList = (cluData.clusters ?? []) as RootCauseCluster[];
      setClusters(cluList);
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

  async function updateStatus(id: string, status: PreventionStatus) {
    try {
      const res = await authFetch(`/api/prevention/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      setActions((prev) =>
        prev.map((pa) => (pa.id === id ? (data.preventiveAction as PreventiveAction) : pa))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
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
      setActions((prev) => [data.preventiveAction as PreventiveAction, ...prev]);
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setOwnerName('');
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

  const implementedCount = actions.filter(
    (a) => a.status === 'Implemented' || a.status === 'Monitoring'
  ).length;
  const recurredCount = actions.filter((a) => a.recurrenceDetectedAfterAction).length;
  const avgEfficacy = actions.length
    ? Math.round(actions.reduce((s, a) => s + a.effectivenessRate, 0) / actions.length)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-950">
            Repeat Complaint Prevention Center
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Assign long-term corrective projects to departments, track execution milestones, and
            monitor post-implementation recurrence.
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Preventive Tasks</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {actions.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Implemented / Monitoring</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {implementedCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Mean Effectiveness</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {avgEfficacy}%
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Post-Fix Recurrence Alerts</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {recurredCount}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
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
          {actions.map((pa) => (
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

              {pa.recurrenceDetectedAfterAction && (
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

              <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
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

                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`status-${pa.id}`}
                    className="text-xs font-medium text-slate-600"
                  >
                    Progress:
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
          ))}
        </div>
      )}

      {/* Create Preventive Action Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-label="Assign Preventive Action"
        >
          <form
            onSubmit={createAction}
            className="w-full max-w-lg space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-bold text-slate-950">
                Assign Long-Term Preventive Action
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Root Cause Cluster
              </label>
              <select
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
              <label className="block text-xs font-medium text-slate-700">Action Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Install inline UPS on South Annex PoE switch"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Systemic Execution Plan
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe permanent architectural or process changes..."
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Department</label>
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Lead Owner</label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. K. Thorne"
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Target Date</label>
                <input
                  type="date"
                  required
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Priority</label>
              <select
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
