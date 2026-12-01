import { useState } from 'react';
import type { RootCauseCluster } from '../types';

export function RootCauseMap({
  clusters,
  onSelectCluster,
}: {
  clusters: RootCauseCluster[];
  onSelectCluster?: (clusterId: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(clusters[0]?.id ?? null);

  if (clusters.length === 0) return null;

  const visibleClusters = clusters.slice(0, 5);
  const departments = Array.from(new Set(visibleClusters.map((c) => c.department)));
  const locations = Array.from(
    new Set(visibleClusters.flatMap((c) => c.affectedLocations.slice(0, 2)))
  ).slice(0, 6);

  const width = 920;
  const height = Math.max(300, Math.max(visibleClusters.length, locations.length) * 62 + 40);

  const locPos = new Map<string, { x: number; y: number }>();
  locations.forEach((loc, i) => {
    const step = (height - 60) / Math.max(1, locations.length - 1 || 1);
    locPos.set(loc, { x: 110, y: locations.length === 1 ? height / 2 : 35 + i * step });
  });

  const deptPos = new Map<string, { x: number; y: number }>();
  departments.forEach((dept, i) => {
    const step = (height - 80) / Math.max(1, departments.length - 1 || 1);
    deptPos.set(dept, { x: 430, y: departments.length === 1 ? height / 2 : 45 + i * step });
  });

  const cluPos = new Map<string, { x: number; y: number }>();
  visibleClusters.forEach((cl, i) => {
    const step = (height - 70) / Math.max(1, visibleClusters.length - 1 || 1);
    cluPos.set(cl.id, { x: 760, y: visibleClusters.length === 1 ? height / 2 : 40 + i * step });
  });

  const activeCluster = visibleClusters.find((c) => c.id === selectedId) ?? visibleClusters[0];

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-950">
            Root Cause Relationship Map (Locations → Departments → Underlying Causes)
          </h3>
          <p className="text-xs text-slate-500">
            Click any root cause node to inspect connected sites, responsible department, and linked
            complaint IDs.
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
          className="h-auto w-full min-w-[680px]"
          role="img"
          aria-label="Root Cause Relationship Network Graph"
        >
          {/* Column Headings */}
          <text x="110" y="16" textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
            Affected Locations
          </text>
          <text x="430" y="16" textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
            Departments
          </text>
          <text x="760" y="16" textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
            Root Cause Clusters
          </text>

          {/* Edges: Location -> Department & Department -> Cluster */}
          {visibleClusters.map((cl) => {
            const cPos = cluPos.get(cl.id);
            const dPos = deptPos.get(cl.department);
            const isActive = cl.id === activeCluster?.id;

            return (
              <g key={`edges-${cl.id}`}>
                {cl.affectedLocations.slice(0, 2).map((loc) => {
                  const lPos = locPos.get(loc);
                  if (!lPos || !dPos) return null;
                  return (
                    <path
                      key={`${cl.id}-${loc}`}
                      d={`M ${lPos.x + 85} ${lPos.y} C ${lPos.x + 170} ${lPos.y}, ${
                        dPos.x - 160
                      } ${dPos.y}, ${dPos.x - 95} ${dPos.y}`}
                      fill="none"
                      stroke={isActive ? '#0f172a' : '#cbd5e1'}
                      strokeWidth={isActive ? 2 : 1.25}
                      strokeOpacity={isActive ? 0.9 : 0.65}
                    />
                  );
                })}
                {dPos && cPos && (
                  <path
                    d={`M ${dPos.x + 95} ${dPos.y} C ${dPos.x + 175} ${dPos.y}, ${
                      cPos.x - 185
                    } ${cPos.y}, ${cPos.x - 120} ${cPos.y}`}
                    fill="none"
                    stroke={cl.recurrenceAlert ? (isActive ? '#b91c1c' : '#fca5a5') : isActive ? '#0f172a' : '#cbd5e1'}
                    strokeWidth={isActive ? 2.5 : 1.5}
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
              <g key={loc} transform={`translate(${pos.x - 85}, ${pos.y - 16})`}>
                <rect
                  width="170"
                  height="32"
                  rx="6"
                  fill={highlighted ? '#f1f5f9' : '#ffffff'}
                  stroke={highlighted ? '#0f172a' : '#cbd5e1'}
                  strokeWidth={highlighted ? 1.5 : 1}
                />
                <text
                  x="85"
                  y="20"
                  textAnchor="middle"
                  className="fill-slate-800 text-[11px] font-medium"
                >
                  {loc.length > 22 ? `${loc.slice(0, 20)}…` : loc}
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
              <g key={dept} transform={`translate(${pos.x - 95}, ${pos.y - 18})`}>
                <rect
                  width="190"
                  height="36"
                  rx="6"
                  fill={highlighted ? '#0f172a' : '#f8fafc'}
                  stroke={highlighted ? '#0f172a' : '#94a3b8'}
                  strokeWidth="1.2"
                />
                <text
                  x="95"
                  y="22"
                  textAnchor="middle"
                  className={highlighted ? 'fill-white text-[11px] font-semibold' : 'fill-slate-800 text-[11px] font-medium'}
                >
                  {dept.length > 25 ? `${dept.slice(0, 23)}…` : dept}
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
                transform={`translate(${pos.x - 120}, ${pos.y - 20})`}
                className="cursor-pointer"
                onClick={() => {
                  setSelectedId(cl.id);
                  onSelectCluster?.(cl.id);
                }}
              >
                <rect
                  width="240"
                  height="40"
                  rx="6"
                  fill={isSelected ? '#0f172a' : '#ffffff'}
                  stroke={cl.recurrenceAlert ? '#dc2626' : isSelected ? '#0f172a' : '#cbd5e1'}
                  strokeWidth={isSelected || cl.recurrenceAlert ? 1.8 : 1}
                />
                <text
                  x="12"
                  y="17"
                  className={isSelected ? 'fill-slate-200 font-mono text-[10px]' : 'fill-slate-500 font-mono text-[10px]'}
                >
                  {cl.id} · {cl.complaintIds.length} complaints
                </text>
                <text
                  x="12"
                  y="31"
                  className={isSelected ? 'fill-white text-[11px] font-semibold' : 'fill-slate-900 text-[11px] font-medium'}
                >
                  {cl.title.length > 31 ? `${cl.title.slice(0, 29)}…` : cl.title}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
