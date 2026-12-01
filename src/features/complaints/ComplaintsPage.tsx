import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, RotateCcw, Search, X } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { useToast } from '@/app/providers/ToastContext';
import { getEffectiveDepartmentScope, hasPermission, PERMISSIONS } from '@/app/permissions/permissions';
import { INDORE_LOCALITIES } from '@/constants/indore';
import { COMPLAINT_STATUS_META, LANGUAGE_LABELS } from '@/constants/status';
import { apiService } from '@/services/api';
import type { ComplaintFilterParams } from '@/types/api';
import type { Complaint, ComplaintStatus, Department, LanguageCode } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { ComplaintDetailContent } from './ComplaintDetailContent';
import { formatDate } from '@/utils/formatters';

export function ComplaintsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const lockedDepartmentId = getEffectiveDepartmentScope(user);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [rows, setRows] = useState<Complaint[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [filters, setFilters] = useState<ComplaintFilterParams>(() => ({
    search: searchParams.get('search') ?? '',
    departmentId: lockedDepartmentId ?? searchParams.get('departmentId') ?? '',
    category: searchParams.get('category') ?? '',
    language: (searchParams.get('language') as LanguageCode | '') ?? '',
    locality: searchParams.get('locality') ?? '',
    status: (searchParams.get('status') as ComplaintStatus | '') ?? '',
    dateFrom: searchParams.get('dateFrom') ?? '',
    dateTo: searchParams.get('dateTo') ?? '',
    repeatOnly: searchParams.get('repeatOnly') === 'true',
    sortBy: 'submittedAt',
    sortOrder: 'desc',
    page: 1,
    pageSize: 8,
  }));

  // Sync URL search param if user searches from top header
  useEffect(() => {
    const q = searchParams.get('search') ?? '';
    const d = lockedDepartmentId ?? searchParams.get('departmentId') ?? '';
    setFilters((prev) => ({
      ...prev,
      search: q,
      departmentId: d,
      page: 1,
    }));
  }, [searchParams, lockedDepartmentId]);

  useEffect(() => {
    apiService.getDepartments().then(setDepartments).catch(() => {});
  }, []);

  const fetchComplaints = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getComplaints(
        {
          ...filters,
          departmentId: lockedDepartmentId ?? (filters.departmentId || undefined),
        },
        signal,
      )
      .then((res) => {
        setRows(res.items);
        setTotal(res.total);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Failed to load complaints.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchComplaints(controller.signal);
    return () => controller.abort();
  }, [filters, lockedDepartmentId]);

  const allCategories = Array.from(
    new Set(departments.flatMap((d) => d.categories)),
  ).sort();

  const clearAllFilters = () => {
    setSearchParams({});
    setFilters({
      search: '',
      departmentId: lockedDepartmentId ?? '',
      category: '',
      language: '',
      locality: '',
      status: '',
      dateFrom: '',
      dateTo: '',
      repeatOnly: false,
      sortBy: 'submittedAt',
      sortOrder: 'desc',
      page: 1,
      pageSize: 8,
    });
  };

  const handleSort = (key: string) => {
    const sortKey = key as ComplaintFilterParams['sortBy'];
    setFilters((prev) => ({
      ...prev,
      sortBy: sortKey,
      sortOrder: prev.sortBy === sortKey && prev.sortOrder === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  const columns: TableColumn<Complaint>[] = [
    {
      key: 'referenceCode',
      header: 'Complaint ID',
      render: (c) => (
        <div className="font-mono text-xs font-semibold text-blue-900 whitespace-nowrap">
          {c.referenceCode}
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Complaint Description',
      render: (c) => (
        <div className="max-w-md">
          <p
            lang={c.language === 'hi' ? 'hi' : 'en'}
            className="text-xs font-semibold text-slate-900 font-multilingual line-clamp-1"
          >
            {c.title}
          </p>
          <p
            lang={c.language === 'hi' ? 'hi' : 'en'}
            className="mt-0.5 text-xs text-slate-600 font-multilingual line-clamp-1"
          >
            {c.description}
          </p>
        </div>
      ),
    },
    {
      key: 'departmentName',
      header: 'Department',
      sortable: true,
      render: (c) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{c.departmentName}</p>
          <p className="text-slate-500">{c.category}</p>
        </div>
      ),
    },
    {
      key: 'locality',
      header: 'Locality',
      sortable: true,
      render: (c) => (
        <div className="text-xs whitespace-nowrap">
          <p className="font-medium text-slate-800">{c.locality}</p>
          <p className="text-slate-500">{c.ward}</p>
        </div>
      ),
    },
    {
      key: 'language',
      header: 'Language',
      render: (c) => (
        <span className="text-xs text-slate-700 whitespace-nowrap">
          {LANGUAGE_LABELS[c.language]}
        </span>
      ),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      sortable: true,
      render: (c) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {formatDate(c.submittedAt)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (c) => {
        const meta = COMPLAINT_STATUS_META[c.status];
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'repeat',
      header: 'Repeat Indicator',
      render: (c) =>
        c.isRepeatIndicator ? (
          <Badge tone="warning" icon={<RotateCcw className="h-3 w-3" />}>
            {c.isExactDuplicate ? 'Duplicate' : 'Repeat'}
          </Badge>
        ) : (
          <span className="text-xs text-slate-500">Standard</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="All Complaints"
        subtitle="Searchable municipal grievance intake across Hindi, English, and Hinglish with cluster & repeat indicators."
        breadcrumbs={[{ label: 'Complaint Intelligence' }, { label: 'All Complaints' }]}
        actions={
          hasPermission(user, PERMISSIONS.CREATE_COMPLAINT) && (
            <Button
              variant="primary"
              size="md"
              onClick={() => setShowCreateModal(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Internal Intake Record
            </Button>
          )
        }
      />

      {/* Filter Toolbar */}
      <div className="rounded-md border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-8 h-3.5 w-3.5 text-slate-400" />
            <Input
              label="Search Text / ID / Locality"
              value={filters.search ?? ''}
              onChange={(e) =>
                setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))
              }
              placeholder="Search Hindi, English, Hinglish..."
              className="pl-8"
            />
          </div>

          <Select
            label="Department"
            value={lockedDepartmentId ?? filters.departmentId ?? ''}
            disabled={Boolean(lockedDepartmentId)}
            onChange={(e) =>
              setFilters((p) => ({ ...p, departmentId: e.target.value, page: 1 }))
            }
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>

          <Select
            label="Category"
            value={filters.category ?? ''}
            onChange={(e) =>
              setFilters((p) => ({ ...p, category: e.target.value, page: 1 }))
            }
          >
            <option value="">All Categories</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>

          <Select
            label="Language"
            value={filters.language ?? ''}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                language: e.target.value as LanguageCode | '',
                page: 1,
              }))
            }
          >
            <option value="">All Languages</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="en">English</option>
            <option value="hinglish">Hinglish</option>
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <Select
            label="Indore Locality"
            value={filters.locality ?? ''}
            onChange={(e) =>
              setFilters((p) => ({ ...p, locality: e.target.value, page: 1 }))
            }
          >
            <option value="">All Localities</option>
            {INDORE_LOCALITIES.map((l) => (
              <option key={l.name} value={l.name}>
                {l.name} ({l.ward})
              </option>
            ))}
          </Select>

          <Select
            label="Status"
            value={filters.status ?? ''}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                status: e.target.value as ComplaintStatus | '',
                page: 1,
              }))
            }
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="reopened">Reopened</option>
            <option value="escalated">Escalated</option>
          </Select>

          <Input
            label="Submitted From"
            type="date"
            value={filters.dateFrom ?? ''}
            onChange={(e) =>
              setFilters((p) => ({ ...p, dateFrom: e.target.value, page: 1 }))
            }
          />

          <Input
            label="Submitted To"
            type="date"
            value={filters.dateTo ?? ''}
            onChange={(e) =>
              setFilters((p) => ({ ...p, dateTo: e.target.value, page: 1 }))
            }
          />

          <div className="flex items-center justify-between gap-2 pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filters.repeatOnly)}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, repeatOnly: e.target.checked, page: 1 }))
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-800"
              />
              Repeat / Reopened only
            </label>
            <Button
              size="sm"
              variant="ghost"
              onClick={clearAllFilters}
              leftIcon={<X className="h-3.5 w-3.5" />}
            >
              Clear
            </Button>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div aria-live="polite" className="flex items-center justify-between text-xs text-slate-600">
        <span>
          <strong>{total}</strong> complaint record(s) matching current filters
        </span>
        <span>Click any row to inspect multilingual details, semantic links, and history.</span>
      </div>

      {loading ? (
        <LoadingState label="Loading grievance records..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchComplaints()} />
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(c) => c.id}
            onRowClick={setSelectedComplaint}
            sortBy={filters.sortBy}
            sortOrder={filters.sortOrder}
            onSort={handleSort}
            emptyTitle="No complaints match your filters"
            emptyDescription="Try clearing the search query, locality, or date filters."
          />
          <Pagination
            page={filters.page ?? 1}
            pageSize={filters.pageSize ?? 8}
            total={total}
            onPageChange={(page) => setFilters((p) => ({ ...p, page }))}
          />
        </div>
      )}

      {/* Quick Detail Drawer */}
      <Drawer
        open={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
        title={selectedComplaint ? `Complaint ${selectedComplaint.referenceCode}` : ''}
        subtitle={
          selectedComplaint
            ? `${selectedComplaint.departmentName} • ${selectedComplaint.locality}`
            : undefined
        }
      >
        {selectedComplaint && (
          <ComplaintDetailContent
            complaint={selectedComplaint}
            onSelectRelatedComplaint={(peer) => setSelectedComplaint(peer)}
          />
        )}
      </Drawer>

      {/* Internal Grievance Data-Entry Modal (Authorized Staff Only) */}
      <InternalIntakeModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        departments={departments}
        lockedDepartmentId={lockedDepartmentId}
        onCreated={() => {
          setShowCreateModal(false);
          pushToast({
            title: 'Internal complaint record saved (Demo)',
            description: 'Semantic clustering and repeat-risk analysis marked pending.',
            variant: 'success',
          });
          fetchComplaints();
        }}
      />
    </div>
  );
}

function InternalIntakeModal({
  open,
  onClose,
  departments,
  lockedDepartmentId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  departments: Department[];
  lockedDepartmentId?: string;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<LanguageCode>('hi');
  const [departmentId, setDepartmentId] = useState(lockedDepartmentId ?? 'DEPT-WATER');
  const [category, setCategory] = useState('No Water Supply');
  const [locality, setLocality] = useState(INDORE_LOCALITIES[0].name);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [channel, setChannel] = useState<Complaint['channel']>('Helpline 181');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (lockedDepartmentId) {
      setDepartmentId(lockedDepartmentId);
    }
  }, [lockedDepartmentId]);

  const activeDept = departments.find((d) => d.id === departmentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 6 || description.trim().length < 12) {
      setFormError('Please provide a clear title (min 6 chars) and description (min 12 chars).');
      return;
    }
    const loc = INDORE_LOCALITIES.find((l) => l.name === locality);
    setSubmitting(true);
    try {
      await apiService.createComplaint({
        title,
        description,
        language,
        departmentId,
        category: activeDept?.categories.includes(category)
          ? category
          : (activeDept?.categories[0] ?? category),
        locality,
        ward: loc?.ward ?? 'Ward 01',
        priority,
        channel,
      });
      setTitle('');
      setDescription('');
      onCreated();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Internal Grievance Record"
      subtitle="Authorized internal staff intake (Helpline 181 / Ward Office sync). Not a public citizen form."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="internal-intake-form" variant="primary" isLoading={submitting}>
            Save Record
          </Button>
        </>
      }
    >
      <form id="internal-intake-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {formError}
          </div>
        )}

        <Input
          label="Summary Title (Hindi, English, or Hinglish)"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. पिछले दो दिनों से पानी नहीं आ रहा"
        />

        <Textarea
          label="Detailed Complaint Text"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Preserve original citizen phrasing in Devanagari Hindi, English, or Hinglish..."
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Department"
            value={departmentId}
            disabled={Boolean(lockedDepartmentId)}
            onChange={(e) => {
              const nextId = e.target.value;
              setDepartmentId(nextId);
              const nextDept = departments.find((d) => d.id === nextId);
              if (nextDept?.categories[0]) setCategory(nextDept.categories[0]);
            }}
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>

          <Select
            label="Normalized Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {(activeDept?.categories ?? [category]).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>

          <Select
            label="Indore Locality"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
          >
            {INDORE_LOCALITIES.map((l) => (
              <option key={l.name} value={l.name}>
                {l.name} ({l.ward})
              </option>
            ))}
          </Select>

          <Select
            label="Complaint Language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          >
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="en">English</option>
            <option value="hinglish">Hinglish</option>
          </Select>

          <Select
            label="Intake Channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value as Complaint['channel'])}
          >
            <option value="Helpline 181">Helpline 181</option>
            <option value="Ward Office">Ward Office</option>
            <option value="Field Inspection">Field Inspection</option>
            <option value="Portal Intake">Portal Intake</option>
          </Select>

          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </Select>
        </div>
      </form>
    </Modal>
  );
}
