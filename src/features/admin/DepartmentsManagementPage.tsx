import React, { useEffect, useState } from 'react';
import { Building2, Edit2, Plus } from 'lucide-react';
import { useToast } from '@/app/providers/ToastContext';
import { apiService } from '@/services/api';
import type { Department } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';

export function DepartmentsManagementPage() {
  const { pushToast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Department | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const loadDepartments = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getDepartments(signal)
      .then(setDepartments)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load departments.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadDepartments(controller.signal);
    return () => controller.abort();
  }, []);

  const toggleActive = async (dept: Department) => {
    try {
      const updated = await apiService.updateDepartment(dept.id, { isActive: !dept.isActive });
      setDepartments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      pushToast({
        title: `${updated.name} ${updated.isActive ? 'activated' : 'deactivated'}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Department Management"
        subtitle="Configure municipal departments, grievance categories, nodal officers, and active status."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Department Management' }]}
        actions={
          <Button
            variant="primary"
            onClick={() => setShowCreate(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Create Department
          </Button>
        }
      />

      {loading ? (
        <LoadingState label="Loading department registry..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadDepartments()} />
      ) : (
        <div className="space-y-3">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="rounded-md border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-blue-900">
                      <Building2 className="h-3.5 w-3.5" />
                      {dept.code}
                    </span>
                    <Badge tone={dept.isActive ? 'success' : 'neutral'}>
                      {dept.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {dept.assignedUserCount} assigned user(s)
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">{dept.name}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{dept.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Edit2 className="h-3 w-3" />}
                    onClick={() => setEditing(dept)}
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleActive(dept)}>
                    {dept.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500 mr-1">Categories:</span>
                  {dept.categories.map((cat) => (
                    <Badge key={cat} tone="neutral">
                      {cat}
                    </Badge>
                  ))}
                </div>
                <span className="text-slate-600">
                  Nodal Officer: <strong className="text-slate-900">{dept.headOfficerName}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {(showCreate || editing) && (
        <DepartmentFormModal
          department={editing}
          onClose={() => {
            setShowCreate(false);
            setEditing(null);
          }}
          onSaved={(saved, isEdit) => {
            setDepartments((prev) =>
              isEdit ? prev.map((d) => (d.id === saved.id ? saved : d)) : [...prev, saved],
            );
            setShowCreate(false);
            setEditing(null);
            pushToast({
              title: isEdit ? 'Department updated' : 'Department created',
              description: saved.name,
              variant: 'success',
            });
          }}
        />
      )}
    </div>
  );
}

function DepartmentFormModal({
  department,
  onClose,
  onSaved,
}: {
  department: Department | null;
  onClose: () => void;
  onSaved: (dept: Department, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(department);
  const [code, setCode] = useState(department?.code ?? '');
  const [name, setName] = useState(department?.name ?? '');
  const [description, setDescription] = useState(department?.description ?? '');
  const [categoriesText, setCategoriesText] = useState(
    department?.categories.join(', ') ?? '',
  );
  const [headOfficerName, setHeadOfficerName] = useState(department?.headOfficerName ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const categories = categoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!name.trim() || (!isEdit && !code.trim()) || categories.length === 0 || !headOfficerName.trim()) {
      setError('Code, name, nodal officer, and at least one category are required.');
      return;
    }
    setSubmitting(true);
    try {
      if (isEdit && department) {
        const saved = await apiService.updateDepartment(department.id, {
          name,
          description,
          categories,
          headOfficerName,
        });
        onSaved(saved, true);
      } else {
        const saved = await apiService.createDepartment({
          code,
          name,
          description,
          categories,
          headOfficerName,
        });
        onSaved(saved, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save department.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={isEdit ? `Edit Department: ${department?.code}` : 'Create Department'}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="dept-form" variant="primary" isLoading={submitting}>
            {isEdit ? 'Save Changes' : 'Create Department'}
          </Button>
        </>
      }
    >
      <form id="dept-form" onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <Input
          label="Department Code"
          required
          disabled={isEdit}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. TRF"
        />
        <Input
          label="Department Name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Textarea
          label="Description"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Input
          label="Complaint Categories (comma-separated)"
          required
          value={categoriesText}
          onChange={(e) => setCategoriesText(e.target.value)}
          placeholder="Signal Outage, Junction Bottleneck"
        />
        <Input
          label="Nodal Officer Name"
          required
          value={headOfficerName}
          onChange={(e) => setHeadOfficerName(e.target.value)}
        />
      </form>
    </Modal>
  );
}
