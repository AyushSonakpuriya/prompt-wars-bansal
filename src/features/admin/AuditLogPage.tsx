import { useEffect, useState } from 'react';
import { ROLE_LABELS } from '@/constants/status';
import { apiService } from '@/services/api';
import type { AuditLogEntry } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { Input, Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { formatDateTime } from '@/utils/formatters';

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityFilter, setEntityFilter] = useState('');
  const [search, setSearch] = useState('');

  const loadLogs = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getAuditLogs(signal)
      .then(setLogs)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load audit log.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadLogs(controller.signal);
    return () => controller.abort();
  }, []);

  const filtered = logs.filter((l) => {
    if (entityFilter && l.entityType !== entityFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.entityId.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const columns: TableColumn<AuditLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (l) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {formatDateTime(l.timestamp)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (l) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-900">{l.actorName}</p>
          <p className="text-slate-500">{ROLE_LABELS[l.actorRole]}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (l) => (
        <span className="font-mono text-xs font-semibold text-blue-900">{l.action}</span>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (l) => (
        <div className="flex items-center gap-1.5 text-xs">
          <Badge tone="neutral">{l.entityType}</Badge>
          <span className="font-mono text-slate-700">{l.entityId}</span>
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (l) => <p className="text-xs text-slate-700 max-w-md">{l.details}</p>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="System Activity & Audit Log"
        subtitle="Chronological record of officer reviews, intervention updates, and administrative actions."
        breadcrumbs={[{ label: 'Administration' }, { label: 'System Activity / Audit Log' }]}
      />

      <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            label="Search Audit Records"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, action, entity ID, or details..."
          />
        </div>
        <Select
          label="Entity Type"
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
        >
          <option value="">All Entities</option>
          <option value="complaint">Complaint</option>
          <option value="hypothesis">Root-Cause Hypothesis</option>
          <option value="recommendation">Recommendation</option>
          <option value="intervention">Intervention</option>
          <option value="user">User Account</option>
          <option value="department">Department</option>
        </Select>
      </div>

      {loading ? (
        <LoadingState label="Loading audit log..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadLogs()} />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(l) => l.id}
          emptyTitle="No audit entries found"
          emptyDescription="No recorded activity matches the selected filters."
        />
      )}
    </div>
  );
}
