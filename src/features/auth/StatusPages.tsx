import { Link } from 'react-router-dom';
import { ShieldAlert, FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-md border border-slate-200 bg-white p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-slate-900">Access Restricted</h1>
      <p className="mt-1.5 max-w-md text-sm text-slate-600">
        Your active role does not have permission to access this module. Contact a System
        Administrator if you require elevated privileges.
      </p>
      <div className="mt-5">
        <Link to="/dashboard">
          <Button variant="primary">Return to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-md border border-slate-200 bg-white p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
        <FileQuestion className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-slate-900">Page Not Found</h1>
      <p className="mt-1.5 max-w-md text-sm text-slate-600">
        The requested grievance intelligence route does not exist or may have moved.
      </p>
      <div className="mt-5">
        <Link to="/dashboard">
          <Button variant="primary">Go to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
