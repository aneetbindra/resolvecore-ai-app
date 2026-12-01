import React, { useEffect, useState } from 'react';
import { Lock, Search, X } from 'lucide-react';
import { PriorityTag, StatusTag } from './StatusIndicators';
import type { ComplaintHistoryEntry, ComplaintPriority, ComplaintStatus } from '../types';

interface TrackedResult {
  id: string;
  title: string;
  category: string;
  department: string;
  location: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  incidentDate: string;
  clusterId?: string;
  resolutionNotes?: string;
  reopenCount: number;
  history: ComplaintHistoryEntry[];
}

export function TrackReferenceModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [complaintId, setComplaintId] = useState('GRV-2026-0116');
  const [trackingCode, setTrackingCode] = useState('TRK-849210');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedResult | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch('/api/complaints/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complaintId, trackingCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tracking lookup failed.');
      setResult(data as TrackedResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate complaint.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="track-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h2 id="track-modal-title" className="font-display text-base font-bold text-slate-950">
              Track Confidential Grievance
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-600 hover:bg-slate-100"
            aria-label="Close confidential tracking dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2.5 text-xs text-slate-600">
          Enter your Grievance Reference ID and private Tracking Code to view real-time status
          without exposing personal identity. (Demo confidential ticket pre-filled.)
        </p>

        <form onSubmit={handleLookup} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="track-ref-id" className="block text-xs font-medium text-slate-700">
              Reference ID
            </label>
            <input
              id="track-ref-id"
              type="text"
              required
              value={complaintId}
              onChange={(e) => setComplaintId(e.target.value)}
              placeholder="GRV-2026-0116"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs focus:border-slate-900"
            />
          </div>
          <div>
            <label htmlFor="track-secret-code" className="block text-xs font-medium text-slate-700">
              Confidential Tracking Code
            </label>
            <input
              id="track-secret-code"
              type="text"
              required
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
              placeholder="TRK-849210"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs focus:border-slate-900"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              {loading ? 'Checking…' : 'Check Status'}
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            {error}
          </div>
        )}

        {result && (
          <div
            aria-live="polite"
            className="mt-5 space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-semibold text-slate-900">{result.id}</span>
              <div className="flex items-center gap-2">
                <PriorityTag priority={result.priority} />
                <StatusTag status={result.status} />
              </div>
            </div>
            <p className="text-sm font-semibold text-slate-950">{result.title}</p>
            <p className="text-slate-600">
              {result.category} · {result.department} · {result.location} ·{' '}
              <span className="tabular-nums">{result.incidentDate}</span>
            </p>
            {result.resolutionNotes && (
              <p className="rounded border border-slate-200 bg-white p-2.5 text-slate-700">
                <span className="font-semibold">Resolution Note:</span> {result.resolutionNotes}
              </p>
            )}
            <div>
              <p className="font-semibold text-slate-800">Timeline</p>
              <ul className="mt-1.5 max-h-36 space-y-1.5 overflow-y-auto">
                {result.history.map((h) => (
                  <li key={h.id} className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
                    <span className="font-semibold text-slate-900">{h.action}</span> —{' '}
                    <span className="text-slate-600">{h.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
