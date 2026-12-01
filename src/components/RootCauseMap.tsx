import { useState } from 'react';
import type { PreventiveAction, RootCauseCluster } from '../types';

export function RootCauseMap({
  clusters,
  preventiveActions = [],
  onSelectCluster,
}: {
  clusters: RootCauseCluster[];
  preventiveActions?: PreventiveAction[];
  onSelectCluster?: (clusterId: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(clusters[0]?.id ?? null);

  if (clusters.length === 0) return null;

  const visibleClusters = clusters.slice(0, 5);
  const departments = Array.from(new Set(visibleClusters.map((c) => c.department)));
  const locations = Array.from(
    new Set(visibleClusters.flatMap((c) => c.affectedLocations.slice(0, 2)))
  ).slice(0, 6);

  const actionByCluster = new Map<string, PreventiveAction>();
  for (const pa of preventiveActions) {
    if (!actionByCluster.has(pa.clusterId)) {
      actionByCluster.set(pa.clusterId, pa);
    }
  }

  const width = 1040;
  const height = Math.max(310, Math.max(visibleClusters.length, locations.length) * 64 + 44);

  const locPos = new Map<string, { x: number; y: number }>();
  locations.forEach((loc, i) => {
    const step = (height - 64) / Math.max(1, locations.length - 1 || 1);
    locPos.set(loc, { x: 96, y: locations.length === 1 ? height / 2 : 38 + i * step });
  });

  const deptPos = new Map<string, { x: number; y: number }>();
  departments.forEach((dept, i) => {
    const step = (height - 84) / Math.max(1, departments.length - 1 || 1);
    deptPos.set(dept, { x: 345, y: departments.length === 1 ? height / 2 : 48 + i * step });
  });

  const cluPos = new Map<string, { x: number; y: number }>();
  visibleClusters.forEach((cl, i) => {
    const step = (height - 72) / Math.max(1, visibleClusters.length - 1 || 1);
    cluPos.set(cl.id, { x: 635, y: visibleClusters.length === 1 ? height / 2 : 42 + i * step });
  });

  const fixPos = new Map<string, { x: number; y: number }>();
  visibleClusters.forEach((cl, i) => {
    const step = (height - 72) / Math.max(1, visibleClusters.length - 1 || 1);
    fixPos.set(cl.id, { x: 925, y: visibleClusters.length === 1 ? height / 2 : 42 + i * step });
  });

  const activeCluster = visibleClusters.find((c) => c.id === selectedId) ?? visibleClusters[0];

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-950">
            Root Cause Relationship Graph (Locations → Departments → Root Causes → Fix Tracker)
          </h3>
          <p className="text-xs text-slate-500">
            Click any cluster node to trace affected locations, accountable department, root cause
            verification, and post-fix monitoring status.
          </p>
        </div>
        {activeCluster && (
          <span className="font-mono text-xs font-semibold text-slate-700">
            Focus: {activeCluster.id} ({activeCluster.complaintIds.length} reports)
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[780px]"
          role="img"
          aria-label="Root Cause Relationship Network Graph"
        >
          {/* Column Headings */}
          <text x="96" y="16" textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
            Affected Locations
          </text>
          <text x="345" y="16" textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
            Departments
          </text>
          <text x="635" y="16" textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
            Root Cause Clusters
          </text>
          <text x="925" y="16" textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
            Fix Tracker Outcome
          </text>

          {/* Edges: Location -> Department -> Cluster -> Fix */}
          {visibleClusters.map((cl) => {
            const cPos = cluPos.get(cl.id);
            const dPos = deptPos.get(cl.department);
            const fPos = fixPos.get(cl.id);
            const isActive = cl.id === activeCluster?.id;
            const linkedAction = actionByCluster.get(cl.id);

            return (
              <g key={`edges-${cl.id}`}>
                {cl.affectedLocations.slice(0, 2).map((loc) => {
                  const lPos = locPos.get(loc);
                  if (!lPos || !dPos) return null;
                  return (
                    <path
                      key={`${cl.id}-${loc}`}
                      d={`M ${lPos.x + 80} ${lPos.y} C ${lPos.x + 130} ${lPos.y}, ${
                        dPos.x - 140
                      } ${dPos.y}, ${dPos.x - 86} ${dPos.y}`}
                      fill="none"
                      stroke={isActive ? '#0f172a' : '#cbd5e1'}
                      strokeWidth={isActive ? 2 : 1.2}
                      strokeOpacity={isActive ? 0.9 : 0.65}
                    />
                  );
                })}
                {dPos && cPos && (
                  <path
                    d={`M ${dPos.x + 86} ${dPos.y} C ${dPos.x + 140} ${dPos.y}, ${
                      cPos.x - 160
                    } ${cPos.y}, ${cPos.x - 115} ${cPos.y}`}
                    fill="none"
                    stroke={
                      cl.recurrenceAlert
                        ? isActive
                          ? '#b91c1c'
                          : '#fca5a5'
                        : isActive
                        ? '#0f172a'
                        : '#cbd5e1'
                    }
                    strokeWidth={isActive ? 2.4 : 1.4}
                  />
                )}
                {cPos && fPos && (
                  <path
                    d={`M ${cPos.x + 115} ${cPos.y} L ${fPos.x - 95} ${fPos.y}`}
                    fill="none"
                    stroke={
                      linkedAction?.status === 'Verified Effective'
                        ? '#047857'
                        : linkedAction?.recurrenceDetectedAfterAction
                        ? '#dc2626'
                        : isActive
                        ? '#0f172a'
                        : '#cbd5e1'
                    }
                    strokeWidth={isActive ? 2.2 : 1.4}
                    strokeDasharray={linkedAction ? undefined : '4 3'}
                  />
                )}
              </g>
            );
          })}

          {/* Location Nodes */}
          {locations.map((loc) => {
            const pos = locPos.get(loc);
            if (!pos) return null;
            const highlighted = activeCluster?.affectedLocations.includes(loc);
            return (
              <g key={loc} transform={`translate(${pos.x - 80}, ${pos.y - 16})`}>
                <rect
                  width="160"
                  height="32"
                  rx="6"
                  fill={highlighted ? '#f1f5f9' : '#ffffff'}
                  stroke={highlighted ? '#0f172a' : '#cbd5e1'}
                  strokeWidth={highlighted ? 1.5 : 1}
                />
                <text
                  x="80"
                  y="20"
                  textAnchor="middle"
                  className="fill-slate-800 text-[10.5px] font-medium"
                >
                  {loc.length > 21 ? `${loc.slice(0, 19)}…` : loc}
                </text>
              </g>
            );
          })}

          {/* Department Nodes */}
          {departments.map((dept) => {
            const pos = deptPos.get(dept);
            if (!pos) return null;
            const highlighted = activeCluster?.department === dept;
            return (
              <g key={dept} transform={`translate(${pos.x - 86}, ${pos.y - 18})`}>
                <rect
                  width="172"
                  height="36"
                  rx="6"
                  fill={highlighted ? '#0f172a' : '#f8fafc'}
                  stroke={highlighted ? '#0f172a' : '#94a3b8'}
                  strokeWidth="1.2"
                />
                <text
                  x="86"
                  y="22"
                  textAnchor="middle"
                  className={
                    highlighted
                      ? 'fill-white text-[10.5px] font-semibold'
                      : 'fill-slate-800 text-[10.5px] font-medium'
                  }
                >
                  {dept.length > 23 ? `${dept.slice(0, 21)}…` : dept}
                </text>
              </g>
            );
          })}

          {/* Root Cause Cluster Nodes */}
          {visibleClusters.map((cl) => {
            const pos = cluPos.get(cl.id);
            if (!pos) return null;
            const isSelected = cl.id === activeCluster?.id;
            return (
              <g
                key={cl.id}
                transform={`translate(${pos.x - 115}, ${pos.y - 20})`}
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
                aria-label={`Focus root cause cluster ${cl.id}: ${cl.title} (${cl.complaintIds.length} reports)`}
                onClick={() => {
                  setSelectedId(cl.id);
                  onSelectCluster?.(cl.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(cl.id);
                    onSelectCluster?.(cl.id);
                  }
                }}
              >
                <rect
                  width="230"
                  height="40"
                  rx="6"
                  fill={isSelected ? '#0f172a' : '#ffffff'}
                  stroke={cl.recurrenceAlert ? '#dc2626' : isSelected ? '#0f172a' : '#cbd5e1'}
                  strokeWidth={isSelected || cl.recurrenceAlert ? 1.8 : 1}
                />
                <text
                  x="10"
                  y="16"
                  className={
                    isSelected
                      ? 'fill-slate-200 font-mono text-[9.5px]'
                      : 'fill-slate-500 font-mono text-[9.5px]'
                  }
                >
                  {cl.id} · {cl.complaintIds.length} reports ·{' '}
                  {cl.verificationStatus === 'admin_verified' ? 'Verified' : 'AI Hypothesis'}
                </text>
                <text
                  x="10"
                  y="31"
                  className={
                    isSelected
                      ? 'fill-white text-[10.5px] font-semibold'
                      : 'fill-slate-900 text-[10.5px] font-medium'
                  }
                >
                  {cl.title.length > 30 ? `${cl.title.slice(0, 28)}…` : cl.title}
                </text>
              </g>
            );
          })}

          {/* Fix Tracker Outcome Nodes */}
          {visibleClusters.map((cl) => {
            const pos = fixPos.get(cl.id);
            if (!pos) return null;
            const pa = actionByCluster.get(cl.id);
            const isVerified = pa?.status === 'Verified Effective';
            const isRecurred = pa?.status === 'Ineffective - Recurred';
            return (
              <g key={`fix-${cl.id}`} transform={`translate(${pos.x - 95}, ${pos.y - 18})`}>
                <rect
                  width="190"
                  height="36"
                  rx="6"
                  fill={isVerified ? '#ecfdf5' : isRecurred ? '#fef2f2' : '#f8fafc'}
                  stroke={isVerified ? '#10b981' : isRecurred ? '#ef4444' : '#cbd5e1'}
                  strokeWidth="1.2"
                />
                <text
                  x="10"
                  y="15"
                  className={`font-mono text-[9.5px] font-semibold ${
                    isVerified
                      ? 'fill-emerald-800'
                      : isRecurred
                      ? 'fill-red-800'
                      : 'fill-slate-600'
                  }`}
                >
                  {pa ? `${pa.id} · ${pa.effectivenessRate}% PES` : 'No Preventive Task'}
                </text>
                <text
                  x="10"
                  y="28"
                  className={`text-[10px] font-medium ${
                    isVerified
                      ? 'fill-emerald-900'
                      : isRecurred
                      ? 'fill-red-900'
                      : 'fill-slate-700'
                  }`}
                >
                  {pa ? pa.status : 'Awaiting Assignment'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
