import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Search, ShieldCheck } from 'lucide-react';
import { useToast } from '@/app/providers/ToastContext';
import { ROLE_LABELS } from '@/constants/status';
import { apiService } from '@/services/api';
import type { Department, User, UserRole } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { Input, Select } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { formatDateTime } from '@/utils/formatters';

export function UsersManagementPage() {
  const { pushToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [deptFilter, setDeptFilter] = useState('');

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<User | null>(null);
  const [savingToggle, setSavingToggle] = useState(false);

  const loadData = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    Promise.all([apiService.getUsers(signal), apiService.getDepartments(signal)])
      .then(([usrs, depts]) => {
        setUsers(usrs);
        setDepartments(depts);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load users.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, []);

  const filtered = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (deptFilter && u.departmentId !== deptFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.designation.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    setSavingToggle(true);
    try {
      const updated = await apiService.updateUser(toggleTarget.id, {
        isActive: !toggleTarget.isActive,
      });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      pushToast({
        title: `Account ${updated.isActive ? 'activated' : 'deactivated'}`,
        description: `${updated.name} (${updated.email})`,
        variant: 'success',
      });
      setToggleTarget(null);
    } catch (err) {
      pushToast({
        title: 'Failed to update status',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSavingToggle(false);
    }
  };

  const columns: TableColumn<User>[] = [
    {
      key: 'name',
      header: 'Officer / User',
      render: (u) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-900">{u.name}</p>
          <p className="text-slate-500">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role & Designation',
      render: (u) => (
        <div className="text-xs space-y-1">
          <Badge tone={u.role === 'system_admin' ? 'info' : 'neutral'}>
            {ROLE_LABELS[u.role]}
          </Badge>
          <p className="text-slate-600">{u.designation}</p>
        </div>
      ),
    },
    {
      key: 'departmentName',
      header: 'Department Scope',
      render: (u) => (
        <span className="text-xs text-slate-700">
          {u.departmentName ?? (u.role === 'department_officer' ? 'Unassigned' : 'Cross-Department')}
        </span>
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (u) => (
        <Badge tone={u.isActive ? 'success' : 'danger'}>
          {u.isActive ? 'Active' : 'Deactivated'}
        </Badge>
      ),
    },
    {
      key: 'lastLoginAt',
      header: 'Last Login',
      render: (u) => <span className="text-xs text-slate-500">{formatDateTime(u.lastLoginAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Edit2 className="h-3 w-3" />}
            onClick={() => setEditingUser(u)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant={u.isActive ? 'ghost' : 'outline'}
            onClick={() => setToggleTarget(u)}
          >
            {u.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="User & Role Management"
        subtitle="Create platform accounts, assign roles and department scope, and manage account activation status."
        breadcrumbs={[{ label: 'Administration' }, { label: 'User Management' }]}
        actions={
          <Button
            variant="primary"
            onClick={() => setShowCreate(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Create User Account
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-8 h-3.5 w-3.5 text-slate-400" />
          <Input
            label="Search Users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, email, or designation..."
            className="pl-8"
          />
        </div>
        <Select
          label="Filter by Role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
        >
          <option value="">All Roles</option>
          <option value="system_admin">System Administrator</option>
          <option value="department_officer">Department Officer</option>
          <option value="analyst">Analyst / Senior Officer</option>
        </Select>
        <Select
          label="Filter by Department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 text-blue-800 shrink-0" />
        <span>
          Role and department assignments updated here modify local demo state. Production RBAC
          enforcement runs inside FastAPI & Supabase policies.
        </span>
      </div>

      {loading ? (
        <LoadingState label="Loading system accounts..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadData()} />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(u) => u.id}
          emptyTitle="No matching users"
          emptyDescription="No accounts match the selected search or role filter."
        />
      )}

      {(showCreate || editingUser) && (
        <UserFormModal
          user={editingUser}
          departments={departments}
          onClose={() => {
            setShowCreate(false);
            setEditingUser(null);
          }}
          onSaved={(saved, isEdit) => {
            setUsers((prev) =>
              isEdit ? prev.map((u) => (u.id === saved.id ? saved : u)) : [saved, ...prev],
            );
            setShowCreate(false);
            setEditingUser(null);
            pushToast({
              title: isEdit ? 'User account updated' : 'User account created',
              description: `${saved.name} (${ROLE_LABELS[saved.role]})`,
              variant: 'success',
            });
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleActive}
        isLoading={savingToggle}
        title={toggleTarget?.isActive ? 'Deactivate User Account' : 'Activate User Account'}
        description={`Are you sure you want to ${
          toggleTarget?.isActive ? 'deactivate' : 'reactivate'
        } ${toggleTarget?.name ?? ''} (${toggleTarget?.email ?? ''})?`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        confirmVariant={toggleTarget?.isActive ? 'danger' : 'primary'}
      />
    </div>
  );
}

function UserFormModal({
  user,
  departments,
  onClose,
  onSaved,
}: {
  user: User | null;
  departments: Department[];
  onClose: () => void;
  onSaved: (saved: User, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(user);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'department_officer');
  const [departmentId, setDepartmentId] = useState<string>(
    user?.departmentId ?? departments[0]?.id ?? '',
  );
  const [designation, setDesignation] = useState(user?.designation ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || (!isEdit && !email.includes('@')) || !designation.trim()) {
      setError('Please provide a valid name, official email, and designation.');
      return;
    }
    if (role === 'department_officer' && !departmentId) {
      setError('Department Officers must be assigned to a department.');
      return;
    }
    setSubmitting(true);
    try {
      if (isEdit && user) {
        const saved = await apiService.updateUser(user.id, {
          name,
          role,
          departmentId: role === 'department_officer' ? departmentId : null,
          designation,
        });
        onSaved(saved, true);
      } else {
        const saved = await apiService.createUser({
          name,
          email,
          role,
          departmentId: role === 'department_officer' ? departmentId : null,
          designation,
        });
        onSaved(saved, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save user.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={isEdit ? `Edit Account: ${user?.name}` : 'Create System User'}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="user-admin-form" variant="primary" isLoading={submitting}>
            {isEdit ? 'Save Changes' : 'Create Account'}
          </Button>
        </>
      }
    >
      <form id="user-admin-form" onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          label="Official Email"
          type="email"
          required
          disabled={isEdit}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Designation / Title"
          required
          value={designation}
          onChange={(e) => setDesignation(e.target.value)}
          placeholder="e.g. Executive Engineer (Zone 3)"
        />
        <Select
          label="Assigned Role"
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
        >
          <option value="system_admin">System Administrator</option>
          <option value="department_officer">Department Officer</option>
          <option value="analyst">Analyst / Senior Officer</option>
        </Select>
        {role === 'department_officer' && (
          <Select
            label="Assigned Department"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        )}
      </form>
    </Modal>
  );
}
