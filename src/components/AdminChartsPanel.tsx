import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary } from '../types';
import type { AppRoute } from './LayoutShell';

export default function AdminChartsPanel({
  data,
  onNavigate,
}: {
  data: AnalyticsSummary;
  onNavigate: (route: AppRoute) => void;
}) {
  return (
    <>
      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-950">
              Monthly Complaint Trends
            </h2>
            <p className="text-xs text-slate-500">
              Total grievances vs. repeat-cluster incidents and resolved cases
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.monthlyTrends}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total Complaints"
                  stroke="#0f172a"
                  fill="#cbd5e1"
                  fillOpacity={0.45}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="repeated"
                  name="Repeated / Clustered"
                  stroke="#dc2626"
                  fill="#fecaca"
                  fillOpacity={0.5}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#15803d"
                  fill="#bbf7d0"
                  fillOpacity={0.35}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-950">
              Department Performance & Backlog
            </h2>
            <p className="text-xs text-slate-500">
              Resolved vs. pending and repeated complaints by department
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.departmentDistribution}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="department"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  interval={0}
                  tickFormatter={(v: string) => v.split(' ')[0]}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="resolved" name="Resolved" fill="#15803d" radius={[3, 3, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#ea580c" radius={[3, 3, 0, 0]} />
                <Bar dataKey="repeated" name="Repeated" fill="#0f172a" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-950">
                Top Five Root Causes
              </h2>
              <p className="text-xs text-slate-500">
                Ranked systemic drivers by linked complaint count
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('root-causes')}
              className="text-xs font-medium text-slate-700 hover:text-slate-950 hover:underline"
            >
              Inspect Map
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.rootCauseFrequency.slice(0, 5)}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="clusterId"
                  width={68}
                  tick={{ fontSize: 11, fill: '#0f172a', fontFamily: 'IBM Plex Mono' }}
                />
                <Tooltip
                  formatter={(value) => [`${value} complaints`, 'Volume']}
                  labelFormatter={(label) => {
                    const found = data.rootCauseFrequency.find((r) => r.clusterId === label);
                    return found ? `${found.clusterId}: ${found.title}` : String(label);
                  }}
                  contentStyle={{
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Complaints" fill="#1e3a5f" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-950">
                Prevention Effectiveness (Before vs. After)
              </h2>
              <p className="text-xs text-slate-500">
                Pre-action vs. post-action recurring complaints
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('prevention')}
              className="text-xs font-medium text-slate-700 hover:text-slate-950 hover:underline"
            >
              Prevention Center
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.preventionEffectivenessSeries}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="actionTitle"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  tickFormatter={(v: string) => v.slice(0, 14)}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="beforeCount" name="Before Action" fill="#64748b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="afterCount" name="After Action" fill="#15803d" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </>
  );
}
