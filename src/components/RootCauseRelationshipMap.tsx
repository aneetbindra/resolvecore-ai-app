import { useState } from 'react';
import type { RootCauseCluster } from '../types';

export function RootCauseRelationshipMap({
  clusters,
}: {
  clusters: RootCauseCluster[];
}) {
  const [selectedClusterId, setSelectedClusterId] = useState<string>(
    clusters[0]?.id ?? ''
  );

  if (clusters.length === 0) {
    return null;
  }

  const activeCluster =
    clusters.find((c) => c.id === selectedClusterId) ?? clusters[0];

  // Collect unique departments & top locations for structured 4-column relationship map
  const departments = Array.from(new Set(clusters.map((c) => c.department)));
  const locations = Array.from(
    new Set(clusters.flatMap((c) => c.affectedLocations))
  ).slice(0, 6);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-950">
            Root Cause Relationship Map
          </h3>
          <p className="text-xs text-slate-500">
            Click any root cause cluster to trace connected locations, responsible department, and
            linked grievance IDs.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-600 tabular-nums">
          Focused: {activeCluster.id} ({activeCluster.complaintIds.length} complaints)
        </span>
      </div>

      {/* Interactive 4-Column Structural Relationship Graph */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Column 1: Locations */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-slate-500">01. Locations</p>
          <div className="space-y-1.5">
            {locations.map((loc) => {
              const linked = activeCluster.affectedLocations.includes(loc);
              return (
                <div
                  key={loc}
                  className={`rounded border px-3 py-2 text-xs transition-colors ${
                    linked
                      ? 'border-slate-900 bg-slate-900 font-medium text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  {loc}
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 2: Departments */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-slate-500">02. Departments</p>
          <div className="space-y-1.5">
            {departments.map((dept) => {
              const linked = activeCluster.department === dept;
              return (
                <div
                  key={dept}
                  className={`rounded border px-3 py-2 text-xs transition-colors ${
                    linked
                      ? 'border-slate-900 bg-slate-900 font-medium text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  {dept}
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 3: Root Cause Clusters (Interactive Selector) */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-slate-500">
            03. Root Cause Clusters
          </p>
          <div className="space-y-1.5">
            {clusters.slice(0, 6).map((cl) => {
              const selected = cl.id === activeCluster.id;
              return (
                <button
                  key={cl.id}
                  type="button"
                  onClick={() => setSelectedClusterId(cl.id)}
                  className={`w-full rounded border px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold">{cl.id}</span>
                    <span className="font-mono tabular-nums">
                      {cl.complaintIds.length} reports
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 opacity-90">{cl.title}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 4: Linked Complaints */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-slate-500">
            04. Linked Grievances ({activeCluster.complaintIds.length})
          </p>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-900">{activeCluster.title}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              {activeCluster.rootCauseStatement}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[11px]">
              {activeCluster.complaintIds.map((cid) => (
                <span
                  key={cid}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-900"
                >
                  {cid}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Lightweight Visual SVG Path Bar */}
      <div className="mt-4 hidden items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-600 sm:flex">
        <span>
          Locations ({activeCluster.affectedLocations.length})
        </span>
        <svg className="h-3 w-20 text-slate-400" viewBox="0 0 80 12" aria-hidden="true">
          <line x1="0" y1="6" x2="72" y2="6" stroke="currentColor" strokeWidth="1.5" />
          <polygon points="72,2 80,6 72,10" fill="currentColor" />
        </svg>
        <span className="font-medium text-slate-900">{activeCluster.department}</span>
        <svg className="h-3 w-20 text-slate-400" viewBox="0 0 80 12" aria-hidden="true">
          <line x1="0" y1="6" x2="72" y2="6" stroke="currentColor" strokeWidth="1.5" />
          <polygon points="72,2 80,6 72,10" fill="currentColor" />
        </svg>
        <span className="font-mono font-semibold text-slate-900">{activeCluster.id}</span>
        <svg className="h-3 w-20 text-slate-400" viewBox="0 0 80 12" aria-hidden="true">
          <line x1="0" y1="6" x2="72" y2="6" stroke="currentColor" strokeWidth="1.5" />
          <polygon points="72,2 80,6 72,10" fill="currentColor" />
        </svg>
        <span className="font-mono tabular-nums">
          {activeCluster.complaintIds.length} Recurring Incidents
        </span>
      </div>
    </section>
  );
}
