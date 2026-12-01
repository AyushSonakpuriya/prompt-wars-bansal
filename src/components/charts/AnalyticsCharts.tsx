import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InterventionMetrics, TrendPoint } from '@/types/domain';

export function ComplaintTrendChart({
  data,
  height = 260,
}: {
  data: TrendPoint[];
  height?: number;
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#cbd5e1',
              fontSize: '12px',
              borderRadius: '6px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Line
            type="monotone"
            dataKey="totalComplaints"
            name="Total Complaints"
            stroke="#1e40af"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="repeatComplaints"
            name="Repeat-Flagged"
            stroke="#b91c1c"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="resolvedComplaints"
            name="Resolved"
            stroke="#15803d"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DepartmentBarChart({
  data,
  height = 260,
  onSelectDepartment,
}: {
  data: Array<{
    departmentId: string;
    departmentName: string;
    total: number;
    repeatCount: number;
    reopenedCount: number;
  }>;
  height?: number;
  onSelectDepartment?: (departmentId: string) => void;
}) {
  const shortData = data.map((d) => ({
    ...d,
    shortName:
      d.departmentName.length > 22
        ? `${d.departmentName.slice(0, 20)}…`
        : d.departmentName,
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={shortData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#cbd5e1',
              fontSize: '12px',
              borderRadius: '6px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="total"
            name="Total Complaints"
            fill="#1e40af"
            radius={[3, 3, 0, 0]}
            onClick={(entry) => {
              if (onSelectDepartment && entry?.departmentId) {
                onSelectDepartment(entry.departmentId as string);
              }
            }}
          />
          <Bar
            dataKey="repeatCount"
            name="Repeat-Indicator"
            fill="#d97706"
            radius={[3, 3, 0, 0]}
          />
          <Bar
            dataKey="reopenedCount"
            name="Reopened"
            fill="#b91c1c"
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BeforeAfterInterventionChart({
  series,
  height = 220,
}: {
  series: InterventionMetrics['dailySeries'];
  height?: number;
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#cbd5e1',
              fontSize: '12px',
              borderRadius: '6px',
            }}
          />
          <Bar dataKey="complaintCount" name="Complaint Count" radius={[3, 3, 0, 0]}>
            {series.map((entry, idx) => (
              <Cell
                key={`cell-${idx}`}
                fill={entry.phase === 'before' ? '#64748b' : '#1e40af'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleDistributionChart({
  data,
  nameKey,
  valueKey,
  color = '#1e40af',
  height = 240,
}: {
  data: Array<Record<string, string | number>>;
  nameKey: string;
  valueKey: string;
  color?: string;
  height?: number;
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis
            type="category"
            dataKey={nameKey}
            width={130}
            tick={{ fontSize: 11, fill: '#334155' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#cbd5e1',
              fontSize: '12px',
              borderRadius: '6px',
            }}
          />
          <Bar dataKey={valueKey} name="Records" fill={color} radius={[0, 3, 3, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
