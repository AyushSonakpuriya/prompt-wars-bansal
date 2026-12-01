import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { useToast } from '@/app/providers/ToastContext';
import { getEffectiveDepartmentScope, hasPermission, PERMISSIONS } from '@/app/permissions/permissions';
import { INDORE_LOCALITIES } from '@/constants/indore';
import { INTERVENTION_STATUS_META } from '@/constants/status';
import { apiService } from '@/services/api';
import type {
  Department,
  Intervention,
  InterventionStatus,
  RootCauseHypothesis,
} from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';

export function InterventionsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const deptScope = getEffectiveDepartmentScope(user);
  const canManage = hasPermission(user, PERMISSIONS.MANAGE_INTERVENTION);

  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [hypotheses, setHypotheses] = useState<RootCauseHypothesis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InterventionStatus | ''>('');
  const [showCreate, setShowCreate] = useState(false);

  const loadData = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    Promise.all([
      apiService.getInterventions(deptScope, signal),
      apiService.getDepartments(signal),
      apiService.getHypotheses(deptScope, signal),
    ])
      .then(([ivs, depts, hyps]) => {
        setInterventions(ivs);
        setDepartments(depts);
        setHypotheses(hyps);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load interventions.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [deptScope]);

  const filtered = interventions.filter((iv) => {
    if (statusFilter && iv.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        iv.code.toLowerCase().includes(q) ||
        iv.title.toLowerCase().includes(q) ||
        iv.location.toLowerCase().includes(q) ||
        iv.responsibleOfficer.toLowerCase().includes(q) ||
        iv.departmentName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const columns: TableColumn<Intervention>[] = [
    {
      key: 'code',
      header: 'ID',
      render: (iv) => (
        <span className="font-mono text-xs font-semibold text-blue-900 whitespace-nowrap">
          {iv.code}
        </span>
      ),
    },
    {
      key: 'title',
      header: 'Intervention & Origin',
      render: (iv) => (
        <div className="max-w-sm">
          <p className="text-xs font-semibold text-slate-900">{iv.title}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {iv.originType === 'from_ai_recommendation'
              ? 'From AI Recommendation'
              : 'Officer-Initiated'}{' '}
            {iv.hypothesisTitle ? `• ${iv.hypothesisTitle}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'departmentName',
      header: 'Department & Location',
      render: (iv) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{iv.departmentName}</p>
          <p className="text-slate-500">{iv.location}</p>
        </div>
      ),
    },
    {
      key: 'responsibleOfficer',
      header: 'Responsible Officer',
      render: (iv) => <span className="text-xs text-slate-700">{iv.responsibleOfficer}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (iv) => {
        const meta = INTERVENTION_STATUS_META[iv.status];
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'dates',
      header: 'Schedule',
      render: (iv) => (
        <div className="text-xs text-slate-600 whitespace-nowrap">
          <p>Start: {iv.startDate}</p>
          <p>Target: {iv.targetCompletionDate}</p>
          {iv.actualCompletionDate && (
            <p className="text-emerald-700 font-medium">Done: {iv.actualCompletionDate}</p>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: '',
      render: (iv) => (
        <Link
          to={`/interventions/${iv.id}`}
          onClick={(e) => e.stopPropagation()}
          className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap"
        >
          Outcomes →
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Preventive Intervention Tracker"
        subtitle="Track officer-approved preventive works from proposal to completion and monitor before-and-after complaint trends."
        breadcrumbs={[{ label: 'Prevention & Action' }, { label: 'Intervention Tracker' }]}
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => setShowCreate(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Record Intervention
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-2.5 top-8 h-3.5 w-3.5 text-slate-400" />
          <Input
            label="Search Interventions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, title, locality, or officer..."
            className="pl-8"
          />
        </div>
        <Select
          label="Status Filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as InterventionStatus | '')}
        >
          <option value="">All Statuses</option>
          <option value="proposed">Proposed</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>

      {loading ? (
        <LoadingState label="Loading preventive interventions..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadData()} />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(iv) => iv.id}
          onRowClick={(iv) => navigate(`/interventions/${iv.id}`)}
          emptyTitle="No interventions found"
          emptyDescription="No preventive interventions match the selected status or search query."
        />
      )}

      {showCreate && (
        <CreateInterventionModal
          departments={departments}
          hypotheses={hypotheses}
          lockedDepartmentId={deptScope}
          defaultOfficer={user?.name ?? ''}
          onClose={() => setShowCreate(false)}
          onCreated={(created) => {
            setShowCreate(false);
            pushToast({
              title: `Intervention ${created.code} recorded`,
              variant: 'success',
            });
            navigate(`/interventions/${created.id}`);
          }}
        />
      )}
    </div>
  );
}

function CreateInterventionModal({
  departments,
  hypotheses,
  lockedDepartmentId,
  defaultOfficer,
  onClose,
  onCreated,
}: {
  departments: Department[];
  hypotheses: RootCauseHypothesis[];
  lockedDepartmentId?: string;
  defaultOfficer: string;
  onClose: () => void;
  onCreated: (item: Intervention) => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [departmentId, setDepartmentId] = useState(lockedDepartmentId ?? 'DEPT-WATER');
  const [hypothesisId, setHypothesisId] = useState('');
  const [location, setLocation] = useState(INDORE_LOCALITIES[0].name);
  const [responsibleOfficer, setResponsibleOfficer] = useState(defaultOfficer);
  const [startDate, setStartDate] = useState('2026-12-01');
  const [targetCompletionDate, setTargetCompletionDate] = useState('2026-12-15');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deptHypotheses = hypotheses.filter((h) => h.departmentId === departmentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 5 || description.trim().length < 10 || !responsibleOfficer.trim()) {
      setError('Please enter a descriptive title, action details, and responsible officer.');
      return;
    }
    if (targetCompletionDate < startDate) {
      setError('Target completion date must not precede start date.');
      return;
    }
    const chosenHyp = hypotheses.find((h) => h.id === hypothesisId);
    setSubmitting(true);
    try {
      const created = await apiService.createIntervention({
        title,
        description,
        departmentId,
        hypothesisId: hypothesisId || null,
        recommendationId: null,
        location,
        responsibleOfficer,
        startDate,
        targetCompletionDate,
        relatedComplaintIds: chosenHyp?.supportingComplaintIds ?? [],
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create intervention.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Record Preventive Intervention"
      subtitle="Associate preventive field action with a department, locality, and optional root-cause hypothesis."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="create-intervention-form" variant="primary" isLoading={submitting}>
            Save Intervention
          </Button>
        </>
      }
    >
      <form id="create-intervention-form" onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <Input
          label="Intervention Title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Replace 300mm Air-Release Valve at Vijay Nagar Feeder"
        />
        <Textarea
          label="Intervention Description"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe technical work, field team assignment, and expected coverage..."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Responsible Department"
            value={departmentId}
            disabled={Boolean(lockedDepartmentId)}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setHypothesisId('');
            }}
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>

          <Select
            label="Associated Root-Cause Hypothesis (Optional)"
            value={hypothesisId}
            onChange={(e) => setHypothesisId(e.target.value)}
          >
            <option value="">None / Direct Departmental Action</option>
            {deptHypotheses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.code} — {h.title}
              </option>
            ))}
          </Select>

          <Input
            label="Affected Location / Ward"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <Input
            label="Responsible Officer"
            required
            value={responsibleOfficer}
            onChange={(e) => setResponsibleOfficer(e.target.value)}
          />
          <Input
            label="Start Date"
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="Target Completion Date"
            type="date"
            required
            value={targetCompletionDate}
            onChange={(e) => setTargetCompletionDate(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
