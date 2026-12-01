import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Lock,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Complaint, ComplaintPriority, ComplaintStatus } from '../types';
import {
  EscalationTag,
  PriorityTag,
  ProvenanceLabel,
  SentimentTag,
  StatusTag,
} from '../components/StatusIndicators';

const CATEGORIES = [
  'All',
  'Infrastructure',
  'Technical Issues',
  'Administration',
  'Transport',
  'Security',
  'Other',
];

const STATUSES = ['All', 'Pending', 'In Progress', 'Under Prevention', 'Resolved'];
const PRIORITIES = ['All', 'Critical', 'High', 'Medium', 'Low'];
const SENTIMENTS = ['All', 'Negative', 'Neutral', 'Positive'];
const DEPARTMENTS = [
  'All',
  'Facilities & Engineering',
  'IT & Network Systems',
  'Campus & Fleet Transit',
  'Administration & Records',
  'Physical Security',
];

export function ComplaintManagementPage() {
  const { authFetch } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [department, setDepartment] = useState('All');
  const [sentiment, setSentiment] = useState('All');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const PAGE_SIZE = 8;

  const [selected, setSelected] = useState<Complaint | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Pending');
  const [editPriority, setEditPriority] = useState<ComplaintPriority>('Medium');
  const [editDepartment, setEditDepartment] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editRootCause, setEditRootCause] = useState('');
  const [saving, setSaving] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  const loadComplaints = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('page', String(targetPage));
        params.set('limit', String(PAGE_SIZE));
        if (category !== 'All') params.set('category', category);
        if (status !== 'All') params.set('status', status);
        if (priority !== 'All') params.set('priority', priority);
        if (department !== 'All') params.set('department', department);
        if (sentiment !== 'All') params.set('sentiment', sentiment);
        if (search.trim()) params.set('search', search.trim());
        if (dateFrom) params.set('dateFrom', dateFrom);
        if (dateTo) params.set('dateTo', dateTo);

        const res = await authFetch(`/api/complaints?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load complaints.');
        setComplaints(data.complaints ?? []);
        setTotalCount(data.totalCount ?? 0);
        setTotalPages(data.totalPages ?? 1);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to fetch complaints.');
      } finally {
        setLoading(false);
      }
    },
    [authFetch, category, status, priority, department, sentiment, search, dateFrom, dateTo, page]
  );

  useEffect(() => {
    loadComplaints(page);
  }, [page, category, status, priority, department, sentiment, dateFrom, dateTo]);

  useEffect(() => {
    if (!selected) return undefined;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setSelected(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  function openInspector(c: Complaint) {
    setSelected(c);
    setEditStatus(c.status);
    setEditPriority(c.priority);
    setEditDepartment(c.department);
    setEditNotes(c.resolutionNotes || '');
    setEditRootCause(c.verifiedRootCause || c.aiRootCauseHypothesis);
    setReopenReason('');
  }

  async function saveChanges(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/complaints/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          priority: editPriority,
          department: editDepartment,
          resolutionNotes: editNotes,
          verifiedRootCause: editRootCause,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update complaint.');
      const updated = data.complaint as Complaint;
      setComplaints((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelected(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  }

  async function adminReopen() {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/complaints/${selected.id}/reopen`, {
        method: 'POST',
        body: JSON.stringify({
          reason: reopenReason.trim() || 'Reopened by administrator after verification check.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reopen complaint.');
      const updated = data.complaint as Complaint;
      setComplaints((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelected(updated);
      setEditStatus(updated.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reopen complaint.');
    } finally {
      setSaving(false);
    }
  }

  async function downloadAttachment(c: Complaint) {
    if (!c.attachment?.storageId) return;
    try {
      const res = await authFetch(`/api/complaints/${c.id}/attachment`);
      if (!res.ok) throw new Error('Unable to download attachment.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = c.attachment.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  }

  function clearFilters() {
    setCategory('All');
    setStatus('All');
    setPriority('All');
    setDepartment('All');
    setSentiment('All');
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          <div className="lg:col-span-2">
            <label htmlFor="flt-search" className="block text-[11px] font-medium text-slate-500">
              Search ID, Title, Location, Submitter
            </label>
            <div className="mt-1 flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="flt-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setPage(1);
                      loadComplaints(1);
                    }
                  }}
                  placeholder="Search..."
                  className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  loadComplaints(1);
                }}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                Go
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="flt-cat" className="block text-[11px] font-medium text-slate-500">
              Category
            </label>
            <select
              id="flt-cat"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-status" className="block text-[11px] font-medium text-slate-500">
              Status
            </label>
            <select
              id="flt-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-prio" className="block text-[11px] font-medium text-slate-500">
              Priority
            </label>
            <select
              id="flt-prio"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-sent" className="block text-[11px] font-medium text-slate-500">
              Sentiment
            </label>
            <select
              id="flt-sent"
              value={sentiment}
              onChange={(e) => {
                setSentiment(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {SENTIMENTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-dept" className="block text-[11px] font-medium text-slate-500">
              Department
            </label>
            <select
              id="flt-dept"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-slate-500">
              From
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-800"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-500">
              To
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-800"
              />
            </label>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-500 tabular-nums">
              {totalCount} total · Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-slate-700 hover:text-slate-950 hover:underline"
            >
              Reset Filters
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* High-Density Complaints Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                  ID
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Complaint &amp; Reporter
                </th>
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                  Department
                </th>
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                  Sentiment
                </th>
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                  Priority / SLA
                </th>
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap text-right">
                  Date
                </th>
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading grievance ledger…
                  </td>
                </tr>
              ) : complaints.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No complaints match the current filter criteria.
                  </td>
                </tr>
              ) : (
                complaints.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openInspector(c)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {c.id}
                      {c.clusterId && (
                        <span className="block text-[10px] font-normal text-slate-500">
                          {c.clusterId}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 min-w-[240px]">
                      <p className="font-medium text-slate-950 line-clamp-1">
                        {c.requiresImmediateAttention && (
                          <AlertOctagon
                            className="mr-1 inline h-3.5 w-3.5 text-red-700"
                            aria-label="Immediate attention"
                          />
                        )}
                        {c.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {c.category} · {c.location} ·{' '}
                        {c.isAnonymous ? (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Confidential Reporter
                          </span>
                        ) : (
                          c.submittedByName
                        )}
                        {c.affectedPeopleCount > 1 && ` · ${c.affectedPeopleCount} affected`}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{c.department}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <SentimentTag sentiment={c.sentiment} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <PriorityTag priority={c.priority} />
                        <EscalationTag level={c.escalationLevel} />
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusTag status={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {c.incidentDate}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInspector(c);
                        }}
                        className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-800 hover:border-slate-400"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs">
          <span className="text-slate-600 tabular-nums">
            Showing page {page} of {totalPages} ({totalCount} records)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide-Over Complaint Inspector */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspector-title"
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="font-mono text-xs font-semibold text-slate-600">
                  {selected.id} · Language: {selected.language.toUpperCase()}
                </p>
                <h3
                  id="inspector-title"
                  className="font-display text-base font-bold text-slate-950 line-clamp-1"
                >
                  {selected.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                aria-label="Close Inspector"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-slate-500">
                  <span>{selected.category}</span>
                  <span>·</span>
                  <span>{selected.location}</span>
                  <span>·</span>
                  <span className="tabular-nums">{selected.incidentDate}</span>
                  <span>·</span>
                  <span>By {selected.submittedByName}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" aria-hidden="true" />
                    {selected.affectedPeopleCount} affected
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-800">
                  {selected.description}
                </p>

                {selected.translatedSummary && (
                  <div className="mt-3 rounded-md border border-sky-200 bg-sky-50 p-3 text-sky-950">
                    <p className="font-semibold">Translated English Summary</p>
                    <p className="mt-1">{selected.translatedSummary}</p>
                  </div>
                )}

                {selected.attachment && (
                  <div className="mt-3 flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <span className="inline-flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      {selected.attachment.name} (
                      {Math.max(1, Math.round(selected.attachment.size / 1024))} KB
                      {selected.attachment.compressed ? ' · compressed' : ''})
                    </span>
                    {selected.attachment.storageId && (
                      <button
                        type="button"
                        onClick={() => downloadAttachment(selected)}
                        className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    Sentiment, Priority &amp; Root Cause
                  </span>
                  <ProvenanceLabel source={selected.analysisSource} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SentimentTag
                    sentiment={selected.sentiment}
                    frustrationScore={selected.frustrationScore}
                  />
                  <EscalationTag level={selected.escalationLevel} />
                  {selected.reopenCount > 0 && (
                    <span className="font-semibold text-amber-800">
                      Reopened {selected.reopenCount}x
                    </span>
                  )}
                </div>
                <p className="text-slate-700">
                  {selected.verifiedRootCause || selected.aiRootCauseHypothesis}
                </p>
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                  <span>Confidence: {selected.aiConfidence}%</span>
                  {selected.clusterId && <span>Cluster: {selected.clusterId}</span>}
                  {selected.similarComplaintIds.length > 0 && (
                    <span>Similar IDs: {selected.similarComplaintIds.slice(0, 3).join(', ')}</span>
                  )}
                </div>
              </div>

              {selected.escalationHistory.length > 0 && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3.5 text-red-950">
                  <p className="font-semibold">Escalation History</p>
                  <ul className="mt-1.5 space-y-1">
                    {selected.escalationHistory.map((esc) => (
                      <li key={esc.id}>
                        <span className="font-semibold">{esc.escalatedTo}</span>: {esc.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Admin Mutation Form */}
              <form onSubmit={saveChanges} className="space-y-4 border-t border-slate-200 pt-5">
                <h4 className="font-display text-sm font-semibold text-slate-950">
                  Update Assignment, Status &amp; Root Cause
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="insp-status" className="block font-medium text-slate-700">
                      Status
                    </label>
                    <select
                      id="insp-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Under Prevention">Under Prevention</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="insp-priority" className="block font-medium text-slate-700">
                      Priority
                    </label>
                    <select
                      id="insp-priority"
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as ComplaintPriority)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="insp-dept" className="block font-medium text-slate-700">
                      Department
                    </label>
                    <select
                      id="insp-dept"
                      value={editDepartment}
                      onChange={(e) => setEditDepartment(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="insp-rc" className="block font-medium text-slate-700">
                    Verified Root Cause Statement
                  </label>
                  <textarea
                    id="insp-rc"
                    rows={2}
                    value={editRootCause}
                    onChange={(e) => setEditRootCause(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="insp-notes" className="block font-medium text-slate-700">
                    Resolution Notes
                  </label>
                  <textarea
                    id="insp-notes"
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Document corrective actions taken or handoff details..."
                    className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-slate-900"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save Update'}
                  </button>
                </div>
              </form>

              {selected.status === 'Resolved' && (
                <div className="flex flex-col gap-2 rounded border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    aria-label="Reason for administrator reopen"
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="Reason for admin reopen..."
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={adminReopen}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reopen
                  </button>
                </div>
              )}

              {/* Chronological Audit History */}
              <div className="border-t border-slate-200 pt-4">
                <h4 className="font-display text-xs font-semibold text-slate-900">
                  Complaint Lifecycle History
                </h4>
                <ul className="mt-3 space-y-2.5">
                  {selected.history.map((h) => (
                    <li
                      key={h.id}
                      className="rounded border border-slate-200 bg-slate-50 px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{h.action}</span>
                        <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                          {new Date(h.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{h.note}</p>
                      <p className="mt-0.5 text-[11px] text-slate-600">Actor: {h.actorName}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
