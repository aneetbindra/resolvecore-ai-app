import { useEffect, useState } from 'react';
import {
  FilePlus2,
  GitBranch,
  Lock,
  MessageSquare,
  RotateCcw,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Complaint } from '../types';
import {
  EscalationTag,
  PriorityTag,
  ProvenanceLabel,
  SentimentTag,
  StatusTag,
} from '../components/StatusIndicators';
import type { AppRoute } from '../components/LayoutShell';

const STAGES: Array<{ key: string; label: string }> = [
  { key: 'Pending', label: 'Registered & Triaged' },
  { key: 'In Progress', label: 'Department Assigned' },
  { key: 'Under Prevention', label: 'Preventive Fix Active' },
  { key: 'Resolved', label: 'Resolved' },
];

function getStageIndex(status: Complaint['status']): number {
  if (status === 'Pending') return 0;
  if (status === 'In Progress') return 1;
  if (status === 'Under Prevention') return 2;
  return 3;
}

export function UserDashboardPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { authFetch, user } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [feedbackDrafts, setFeedbackDrafts] = useState<
    Record<string, { rating: number; comment: string; submitting: boolean }>
  >({});
  const [reopenReasons, setReopenReasons] = useState<Record<string, string>>({});
  const [reopenBusyId, setReopenBusyId] = useState<string | null>(null);

  async function loadMyComplaints() {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/complaints?limit=50');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load complaints.');
      setComplaints(data.complaints ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaints.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMyComplaints();
  }, []);

  async function submitFeedback(complaintId: string) {
    const draft = feedbackDrafts[complaintId] ?? { rating: 5, comment: '', submitting: false };
    setFeedbackDrafts((prev) => ({
      ...prev,
      [complaintId]: { ...draft, submitting: true },
    }));
    try {
      const res = await authFetch(`/api/complaints/${complaintId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ rating: draft.rating, comment: draft.comment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit feedback.');
      setComplaints((prev) =>
        prev.map((c) => (c.id === complaintId ? (data.complaint as Complaint) : c))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save feedback.');
    } finally {
      setFeedbackDrafts((prev) => ({
        ...prev,
        [complaintId]: { ...draft, submitting: false },
      }));
    }
  }

  async function handleReopen(complaintId: string) {
    setError(null);
    setReopenBusyId(complaintId);
    try {
      const reason = reopenReasons[complaintId]?.trim() || 'Issue recurred after resolution.';
      const res = await authFetch(`/api/complaints/${complaintId}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to reopen complaint.');
      setComplaints((prev) =>
        prev.map((c) => (c.id === complaintId ? (data.complaint as Complaint) : c))
      );
      setReopenReasons((prev) => ({ ...prev, [complaintId]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reopen complaint.');
    } finally {
      setReopenBusyId(null);
    }
  }

  const filtered =
    statusFilter === 'All'
      ? complaints
      : complaints.filter((c) => c.status === statusFilter);

  const totalCount = complaints.length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const activeCount = totalCount - resolvedCount;
  const clusteredCount = complaints.filter((c) => Boolean(c.clusterId)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-950">Welcome, {user?.name}</h2>
          <p className="mt-1 text-sm text-slate-600">
            Track real-time resolution progress, confidential tracking codes, satisfaction ratings,
            and authorized reopens.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('submit')}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Register New Complaint
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Submitted Grievances</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            {totalCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Active / Pending</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-orange-700 tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {resolvedCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Linked to Root Clusters</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            {clusteredCount}
          </p>
        </div>
      </div>

      {/* Filter Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-md bg-slate-200/70 p-1">
          {['All', 'Pending', 'In Progress', 'Under Prevention', 'Resolved'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          Showing {filtered.length} of {complaints.length} complaints
        </span>
      </div>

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
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-lg border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No complaints match this filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Submit a new grievance or switch status filters to view existing records.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('submit')}
            className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Register First Complaint
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((c) => {
            const stageIdx = getStageIndex(c.status);
            const draft = feedbackDrafts[c.id] ?? { rating: 5, comment: '', submitting: false };

            return (
              <article key={c.id} className="rounded-lg border border-slate-200 bg-white p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">{c.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.department}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.location}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{c.incidentDate}</span>
                      {c.reopenCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-800">
                            Reopened {c.reopenCount}x
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-slate-950">
                      {c.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <EscalationTag level={c.escalationLevel} />
                    <SentimentTag sentiment={c.sentiment} />
                    <PriorityTag priority={c.priority} />
                    <StatusTag status={c.status} />
                  </div>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{c.description}</p>

                {c.translatedSummary && (
                  <p className="mt-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <span className="font-semibold">English Summary:</span> {c.translatedSummary}
                  </p>
                )}

                {c.isAnonymous && c.trackingCode && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Lock className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                    Confidential Filing · Tracking Code:{' '}
                    <span className="font-mono font-semibold text-slate-950">{c.trackingCode}</span>
                  </p>
                )}

                {/* Real-time 4-Stage Progress Tracker */}
                <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-4">
                  {STAGES.map((st, idx) => {
                    const completed = idx <= stageIdx;
                    return (
                      <div key={st.key} className="space-y-1.5">
                        <div
                          className={`h-1.5 w-full rounded-sm ${
                            completed ? 'bg-slate-900' : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`text-[11px] font-medium ${
                            completed ? 'text-slate-900' : 'text-slate-600'
                          }`}
                        >
                          {st.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Root Cause / Cluster Intelligence Notice */}
                <div className="mt-4 flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <GitBranch className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                      {c.clusterId
                        ? `Linked to Recurring Issue Cluster ${c.clusterId}`
                        : 'Root Cause Assessment'}
                    </span>
                    <ProvenanceLabel source={c.analysisSource} />
                  </div>
                  <p className="text-slate-600">
                    {c.verifiedRootCause || c.aiRootCauseHypothesis}
                  </p>
                  {c.resolutionNotes && (
                    <p className="border-t border-slate-200 pt-2 text-slate-700">
                      <span className="font-semibold">Resolution Note:</span> {c.resolutionNotes}
                    </p>
                  )}
                </div>

                {/* Resolution Feedback + Authorized Reopen on Resolved Items */}
                {c.status === 'Resolved' && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                    {c.feedback ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            c.unsatisfactoryClosure ? 'text-amber-800' : 'text-emerald-800'
                          }`}
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          Your Resolution Feedback: {c.feedback.rating}/5
                          {c.unsatisfactoryClosure ? ' (Flagged Unsatisfactory)' : ''}
                        </span>
                        {c.feedback.comment && (
                          <span className="italic text-slate-600">“{c.feedback.comment}”</span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-700">
                            Rate Resolution:
                          </span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() =>
                                  setFeedbackDrafts((prev) => ({
                                    ...prev,
                                    [c.id]: { ...draft, rating: star },
                                  }))
                                }
                                className="p-0.5 text-slate-400 hover:text-amber-500"
                                aria-label={`Rate ${star} out of 5`}
                              >
                                <Star
                                  className={`h-4 w-4 ${
                                    star <= draft.rating
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-1 items-center gap-2 sm:max-w-md">
                          <input
                            type="text"
                            aria-label={`Feedback comment for ${c.id}`}
                            value={draft.comment}
                            onChange={(e) =>
                              setFeedbackDrafts((prev) => ({
                                ...prev,
                                [c.id]: { ...draft, comment: e.target.value },
                              }))
                            }
                            placeholder="Did the fix hold? Share feedback..."
                            className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900"
                          />
                          <button
                            type="button"
                            disabled={draft.submitting}
                            onClick={() => submitFeedback(c.id)}
                            className="rounded bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                          >
                            {draft.submitting ? 'Saving…' : 'Submit Feedback'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Authorized Reopen Row */}
                    <div className="flex flex-col gap-2 rounded border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        aria-label={`Reason to reopen ${c.id}`}
                        value={reopenReasons[c.id] ?? ''}
                        onChange={(e) =>
                          setReopenReasons((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="Problem still occurring? Reason to reopen..."
                        className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900"
                      />
                      <button
                        type="button"
                        disabled={reopenBusyId === c.id}
                        onClick={() => handleReopen(c.id)}
                        className="inline-flex items-center justify-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        {reopenBusyId === c.id ? 'Reopening…' : 'Reopen Complaint'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
