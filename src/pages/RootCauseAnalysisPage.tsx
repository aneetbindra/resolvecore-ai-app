import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type {
  AnalyticsSummary,
  Complaint,
  CrossRelationshipLink,
  PreventiveAction,
  RootCauseCluster,
} from '../types';
import { ProvenanceLabel } from '../components/StatusIndicators';
import { RootCauseMap } from '../components/RootCauseMap';
import type { AppRoute } from '../components/LayoutShell';

interface ClusterWithComplaints extends RootCauseCluster {
  complaints: Complaint[];
}

export function RootCauseAnalysisPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { authFetch } = useAuth();
  const [clusters, setClusters] = useState<ClusterWithComplaints[]>([]);
  const [preventiveActions, setPreventiveActions] = useState<PreventiveAction[]>([]);
  const [crossLinks, setCrossLinks] = useState<CrossRelationshipLink[]>([]);
  const [focusedClusterId, setFocusedClusterId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rescanning, setRescanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [verifyingCluster, setVerifyingCluster] = useState<ClusterWithComplaints | null>(null);
  const [rootCauseDraft, setRootCauseDraft] = useState('');
  const [preventionDraft, setPreventionDraft] = useState('');
  const [savingVerify, setSavingVerify] = useState(false);

  async function loadClusters() {
    setLoading(true);
    setError(null);
    try {
      const [cluRes, prevRes, anaRes] = await Promise.all([
        authFetch('/api/clusters'),
        authFetch('/api/prevention'),
        authFetch('/api/analytics'),
      ]);
      const [cluData, prevData, anaData] = await Promise.all([
        cluRes.json(),
        prevRes.json(),
        anaRes.json(),
      ]);
      if (!cluRes.ok) throw new Error(cluData.error || 'Failed to load root cause clusters.');
      setClusters(cluData.clusters ?? []);
      if (prevRes.ok) setPreventiveActions(prevData.preventiveActions ?? []);
      if (anaRes.ok) setCrossLinks((anaData as AnalyticsSummary).crossRelationships ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load clusters.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClusters();
  }, []);

  useEffect(() => {
    if (!verifyingCluster) return undefined;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setVerifyingCluster(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [verifyingCluster]);

  async function handleRescan() {
    setRescanning(true);
    setBanner(null);
    try {
      const res = await authFetch('/api/clusters/rescan', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rescan failed.');
      setBanner(
        `Similarity scan complete: linked ${data.newlyLinked} unclustered complaint(s) across ${data.totalClusters} cluster(s).`
      );
      await loadClusters();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rescan failed.');
    } finally {
      setRescanning(false);
    }
  }

  function openVerifyModal(cl: ClusterWithComplaints) {
    setVerifyingCluster(cl);
    setRootCauseDraft(cl.rootCauseStatement);
    setPreventionDraft(cl.recommendedPreventiveAction);
  }

  async function submitVerification(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyingCluster) return;
    setSavingVerify(true);
    try {
      const res = await authFetch(`/api/clusters/${verifyingCluster.id}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          rootCauseStatement: rootCauseDraft,
          recommendedPreventiveAction: preventionDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');
      setVerifyingCluster(null);
      setBanner(`Cluster ${verifyingCluster.id} marked as Admin-Verified Finding.`);
      await loadClusters();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify root cause.');
    } finally {
      setSavingVerify(false);
    }
  }

  const verifiedCount = clusters.filter((c) => c.verificationStatus === 'admin_verified').length;
  const unverifiedCount = clusters.length - verifiedCount;
  const alertsCount = clusters.filter((c) => c.recurrenceAlert).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-950">
            Root Cause Intelligence &amp; Relationship Engine
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Connect grievances across departments, locations, and time periods while separating AI
            hypotheses from admin-verified findings.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRescan}
          disabled={rescanning}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${rescanning ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {rescanning ? 'Scanning Similarity…' : 'Run Similarity Scan'}
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Admin-Verified Findings</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {verifiedCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Unverified AI / Rule Hypotheses</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {unverifiedCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Active Recurrence Alerts</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {alertsCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Cross-Dept &amp; Zone Links</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {crossLinks.length}
          </p>
        </div>
      </div>

      {/* Interactive SVG Root Cause Relationship Map */}
      {!loading && clusters.length > 0 && (
        <RootCauseMap
          clusters={clusters}
          preventiveActions={preventiveActions}
          onSelectCluster={(id) => {
            setFocusedClusterId(id);
            document.getElementById(`cluster-${id}`)?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }}
        />
      )}

      {/* Cross-Department, Location & Time-Period Relationship Engine */}
      {!loading && crossLinks.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="mb-4 flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-950">
                Cross-Department, Location &amp; Temporal Correlations
              </h3>
              <p className="text-xs text-slate-500">
                Automatically surfaced correlations connecting clusters across departments, physical
                corridors, and overlapping reporting windows.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {crossLinks.map((link) => (
              <div
                key={link.id}
                className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-slate-900">
                    {link.type === 'cross_department'
                      ? 'Cross-Department Link'
                      : link.type === 'temporal_spike'
                      ? 'Temporal Co-Occurrence'
                      : 'Multi-Zone Propagation'}{' '}
                    · {link.sourceClusterId}
                    {link.targetClusterId ? ` ↔ ${link.targetClusterId}` : ''}
                  </span>
                  <span className="font-mono font-semibold text-slate-700 tabular-nums">
                    {link.strengthScore}% link
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-700">{link.summary}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
                  <span>Window: {link.timePeriod}</span>
                  <span>Depts: {link.departments.join(' + ')}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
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
            <div key={i} className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {clusters.map((cl) => (
            <article
              id={`cluster-${cl.id}`}
              key={cl.id}
              className={`rounded-lg border bg-white p-6 transition-colors ${
                focusedClusterId === cl.id
                  ? 'border-slate-900 ring-1 ring-slate-900'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">{cl.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cl.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cl.department}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {cl.complaintIds.length} linked reports
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{cl.confidence}% confidence</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-bold text-slate-950">
                    {cl.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <ProvenanceLabel source={cl.verificationStatus} />
                  {cl.recurrenceAlert && (
                    <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 whitespace-nowrap">
                      <AlertTriangle className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                      Recurrence Alert
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      {cl.verificationStatus === 'admin_verified'
                        ? 'Verified Root Cause'
                        : 'Proposed Root Cause Hypothesis (Requires Admin Verification)'}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {cl.rootCauseStatement}
                    </p>
                    {cl.verifiedBy && (
                      <p className="mt-1 text-[11px] text-emerald-700">
                        Verified by {cl.verifiedBy} on{' '}
                        {cl.verifiedAt ? new Date(cl.verifiedAt).toLocaleDateString() : ''}
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-800">Supporting Evidence</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                      {cl.supportingEvidence.map((ev, idx) => (
                        <li key={idx}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs lg:col-span-5">
                  <div>
                    <p className="font-semibold text-slate-800">Affected Locations</p>
                    <p className="mt-0.5 text-slate-600">{cl.affectedLocations.join(' · ')}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Recurrence Velocity</p>
                    <p className="mt-0.5 text-slate-600">{cl.recurrenceVelocity}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Recommended Preventive Measure</p>
                    <p className="mt-0.5 leading-relaxed text-slate-600">
                      {cl.recommendedPreventiveAction}
                    </p>
                  </div>
                  <div className="pt-1">
                    <p className="font-semibold text-slate-800">Linked Complaints</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[11px]">
                      {cl.complaintIds.map((cid) => (
                        <span
                          key={cid}
                          className="rounded border border-slate-200 bg-white px-2 py-0.5 text-slate-700"
                        >
                          {cid}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => openVerifyModal(cl)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {cl.verificationStatus === 'admin_verified' ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      Edit Verified Root Cause
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-slate-800" aria-hidden="true" />
                      Verify Root Cause
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('prevention')}
                  className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Open Fix Tracker
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Verify Modal */}
      {verifyingCluster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-rc-title"
        >
          <form
            onSubmit={submitVerification}
            className="w-full max-w-lg space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-slate-600">
                  {verifyingCluster.id}
                </p>
                <h3 id="verify-rc-title" className="font-display text-base font-bold text-slate-950">
                  Confirm Root Cause Finding
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyingCluster(null)}
                aria-label="Close verification modal"
                className="rounded p-1 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label
                htmlFor="verify-rc-statement"
                className="block text-xs font-medium text-slate-700"
              >
                Verified Root Cause Statement
              </label>
              <textarea
                id="verify-rc-statement"
                rows={3}
                required
                value={rootCauseDraft}
                onChange={(e) => setRootCauseDraft(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="verify-rc-prevention"
                className="block text-xs font-medium text-slate-700"
              >
                Long-Term Preventive Recommendation
              </label>
              <textarea
                id="verify-rc-prevention"
                rows={3}
                required
                value={preventionDraft}
                onChange={(e) => setPreventionDraft(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setVerifyingCluster(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVerify}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingVerify ? 'Saving…' : 'Mark as Admin-Verified'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
