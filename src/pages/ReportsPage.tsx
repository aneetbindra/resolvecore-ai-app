import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type {
  AnalyticsSummary,
  AuditLogEntry,
  Complaint,
  PreventiveAction,
  RootCauseCluster,
} from '../types';

type ReportType =
  | 'root_cause'
  | 'department_scorecard'
  | 'recurring_issues'
  | 'preventive_effectiveness';

const REPORT_LABELS: Record<ReportType, string> = {
  root_cause: 'Executive Root Cause Summary',
  department_scorecard: 'Department Performance Scorecard',
  recurring_issues: 'Recurring Issues & Predictive Risk Report',
  preventive_effectiveness: 'Preventive Action Effectiveness Report',
};

export function ReportsPage() {
  const { authFetch } = useAuth();
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [clusters, setClusters] = useState<RootCauseCluster[]>([]);
  const [actions, setActions] = useState<PreventiveAction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [reportType, setReportType] = useState<ReportType>('root_cause');
  const [deptFilter, setDeptFilter] = useState('All');
  const [activeTab, setActiveTab] = useState<'summary' | 'audit'>('summary');
  const [loading, setLoading] = useState(true);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [aRes, cRes, clRes, pRes, audRes] = await Promise.all([
          authFetch('/api/analytics'),
          authFetch('/api/complaints?limit=100'),
          authFetch('/api/clusters'),
          authFetch('/api/prevention'),
          authFetch('/api/audit-logs'),
        ]);
        const [aJson, cJson, clJson, pJson, audJson] = await Promise.all([
          aRes.json(),
          cRes.json(),
          clRes.json(),
          pRes.json(),
          audRes.json(),
        ]);
        if (aRes.ok) setAnalytics(aJson);
        if (cRes.ok) setComplaints(cJson.complaints ?? []);
        if (clRes.ok) setClusters(clJson.clusters ?? []);
        if (pRes.ok) setActions(pJson.preventiveActions ?? []);
        if (audRes.ok) setAuditLogs(audJson.auditLogs ?? []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [authFetch]);

  const filteredComplaints =
    deptFilter === 'All'
      ? complaints
      : complaints.filter((c) => c.department === deptFilter);

  const filteredClusters =
    deptFilter === 'All'
      ? clusters
      : clusters.filter((cl) => cl.department === deptFilter);

  async function exportPdf() {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 48;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(`GRIP AI — ${REPORT_LABELS[reportType]}`, 40, y);
    y += 18;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(
      `Generated: ${new Date().toLocaleString()} | Department Scope: ${deptFilter} | Records: ${filteredComplaints.length}`,
      40,
      y
    );
    y += 22;

    if (analytics) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text('Executive Platform Snapshot', 40, y);
      y += 15;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const lines = [
        `Total: ${analytics.kpis.totalComplaints}  |  Resolved: ${analytics.kpis.resolvedComplaints}  |  Pending: ${analytics.kpis.pendingComplaints}  |  Critical: ${analytics.kpis.criticalComplaints}`,
        `Repeat Rate: ${analytics.kpis.repeatRatePercent}%  |  Avg Resolution: ${analytics.kpis.avgResolutionHours}h  |  Satisfaction: ${analytics.kpis.userSatisfactionScore}/5`,
        `Verified Root Causes: ${analytics.kpis.verifiedRootCauses}  |  Prevention Effectiveness: ${analytics.kpis.overallPreventionEffectiveness}%`,
      ];
      for (const l of lines) {
        doc.text(l, 40, y);
        y += 13;
      }
      y += 12;
    }

    if (reportType === 'department_scorecard' && analytics) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text('Department Performance Scorecard', 40, y);
      y += 15;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      for (const row of analytics.departmentScorecard.filter(
        (d) => deptFilter === 'All' || d.department === deptFilter
      )) {
        doc.text(
          `${row.department} — Score: ${row.score}/100 | Pending: ${row.pending} | Avg: ${row.avgHours}h | Repeat: ${row.repeatFrequencyPercent}% | Prev: ${row.preventiveCompletionPercent}%`,
          40,
          y
        );
        y += 13;
      }
    } else if (reportType === 'preventive_effectiveness') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text('Preventive Action Effectiveness', 40, y);
      y += 15;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      for (const a of actions.filter((x) => deptFilter === 'All' || x.department === deptFilter)) {
        if (y > 750) {
          doc.addPage();
          y = 48;
        }
        doc.text(
          `${a.id} (${a.clusterId}) | ${a.status} | Efficacy: ${a.effectivenessRate}% | Pre: ${a.preActionComplaints} -> Post: ${a.postActionComplaints} | ${a.title.slice(0, 48)}`,
          40,
          y
        );
        y += 13;
      }
    } else if (reportType === 'recurring_issues' && analytics) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text('Recurring Issue Clusters & Predictive Risk Estimates (Estimates Only)', 40, y);
      y += 15;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      for (const p of analytics.predictiveAnalytics) {
        const line = `${p.category}: ${p.estimatedRiskLevel} (${p.estimatedRecurrenceProbability}% est. recurrence) — ${p.earlyWarning}`;
        const wrapped = doc.splitTextToSize(line, 510);
        doc.text(wrapped, 40, y);
        y += wrapped.length * 11 + 6;
      }
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text('Root Cause Clusters', 40, y);
      y += 15;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      for (const cl of filteredClusters) {
        if (y > 740) {
          doc.addPage();
          y = 48;
        }
        doc.setFont('helvetica', 'bold');
        doc.text(
          `${cl.id} [${cl.verificationStatus === 'admin_verified' ? 'Verified' : 'AI Hypothesis'}] ${cl.title.slice(0, 62)} (${cl.complaintIds.length} reports)`,
          40,
          y
        );
        y += 12;
        doc.setFont('helvetica', 'normal');
        const wrapped = doc.splitTextToSize(`Root Cause: ${cl.rootCauseStatement}`, 510);
        doc.text(wrapped, 40, y);
        y += wrapped.length * 11 + 8;
      }
    }

    doc.save(`grip-ai-${reportType}-${new Date().toISOString().slice(0, 10)}.pdf`);
    setExportNotice(`${REPORT_LABELS[reportType]} PDF downloaded.`);
  }

  function exportCsv() {
    const escape = (val: unknown) => {
      let str = String(val ?? '');
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };
    let header: string[] = [];
    let body: string[] = [];

    if (reportType === 'department_scorecard' && analytics) {
      header = [
        'Department',
        'Total',
        'Resolved',
        'Pending',
        'Repeated',
        'AvgHours',
        'RepeatFreqPercent',
        'PreventiveCompletionPercent',
        'Score',
      ];
      body = analytics.departmentScorecard
        .filter((d) => deptFilter === 'All' || d.department === deptFilter)
        .map((d) =>
          [
            d.department,
            d.total,
            d.resolved,
            d.pending,
            d.repeated,
            d.avgHours,
            d.repeatFrequencyPercent,
            d.preventiveCompletionPercent,
            d.score,
          ]
            .map(escape)
            .join(',')
        );
    } else if (reportType === 'preventive_effectiveness') {
      header = [
        'ActionID',
        'ClusterID',
        'Title',
        'Department',
        'Owner',
        'Status',
        'PreComplaints',
        'PostComplaints',
        'EffectivenessRate',
        'VerificationNote',
      ];
      body = actions
        .filter((a) => deptFilter === 'All' || a.department === deptFilter)
        .map((a) =>
          [
            a.id,
            a.clusterId,
            a.title,
            a.department,
            a.ownerName,
            a.status,
            a.preActionComplaints,
            a.postActionComplaints,
            a.effectivenessRate,
            a.verificationNote || '',
          ]
            .map(escape)
            .join(',')
        );
    } else {
      header = [
        'ID',
        'Title',
        'Category',
        'Department',
        'Location',
        'Priority',
        'Sentiment',
        'Status',
        'ClusterID',
        'IncidentDate',
        'RootCause',
      ];
      body = filteredComplaints.map((c) =>
        [
          c.id,
          c.title,
          c.category,
          c.department,
          c.location,
          c.priority,
          c.sentiment,
          c.status,
          c.clusterId || '',
          c.incidentDate,
          c.verifiedRootCause || c.aiRootCauseHypothesis,
        ]
          .map(escape)
          .join(',')
      );
    }

    const csv = [header.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grip-ai-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`${REPORT_LABELS[reportType]} CSV downloaded.`);
  }

  const departments = [
    'All',
    'Facilities & Engineering',
    'IT & Network Systems',
    'Campus & Fleet Transit',
    'Administration & Records',
    'Physical Security',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-950">
            AI Report Generator &amp; Security Audit Logs
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Generate root cause summaries, department scorecards, recurring risk reports, and
            preventive effectiveness exports in PDF and CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Report Template"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
          >
            <option value="root_cause">Executive Root Cause Summary</option>
            <option value="department_scorecard">Department Scorecard</option>
            <option value="recurring_issues">Recurring Issues &amp; Forecasts</option>
            <option value="preventive_effectiveness">Preventive Effectiveness</option>
          </select>

          <button
            type="button"
            onClick={exportPdf}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={exportCsv}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
        >
          {exportNotice}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-md bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'summary' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
            }`}
          >
            Analytical Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'audit' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
            }`}
          >
            Audit Logs ({auditLogs.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="rpt-dept" className="font-medium text-slate-600">
            Department Scope:
          </label>
          <select
            id="rpt-dept"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
          >
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activeTab === 'summary' ? (
        <div className="space-y-6">
          {/* Department Scorecard Table */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-950">
                Department Performance Scorecard
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-2.5 font-semibold">Department</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">Total</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">Pending</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">Repeat Freq</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">Prev. Completion</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">Avg Resolution</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-semibold">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics?.departmentScorecard
                    .filter((d) => deptFilter === 'All' || d.department === deptFilter)
                    .map((d) => (
                      <tr key={d.department}>
                        <td className="px-5 py-3 font-medium text-slate-900">{d.department}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{d.total}</td>
                        <td className="px-4 py-3 text-right font-mono text-orange-700 tabular-nums">
                          {d.pending}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-700 tabular-nums">
                          {d.repeatFrequencyPercent}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                          {d.preventiveCompletionPercent}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {d.avgHours}h
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold tabular-nums">
                          {d.score}/100
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Preventive Action Audit Summary */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-950">
                Preventive Actions &amp; Post-Fix Verification ({actions.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-2.5 font-semibold">Action ID</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Initiative</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Department</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-semibold">Effectiveness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {actions
                    .filter((a) => deptFilter === 'All' || a.department === deptFilter)
                    .map((a) => (
                      <tr key={a.id}>
                        <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                          {a.id}
                        </td>
                        <td className="px-4 py-3 text-slate-800">{a.title}</td>
                        <td className="px-4 py-3 text-slate-600">{a.department}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">{a.status}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                          {a.effectivenessRate}%
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">Timestamp</th>
                  <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">Actor</th>
                  <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">Action</th>
                  <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">Target</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {log.actorName} ({log.actorRole})
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap">{log.action}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      {log.targetId}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
