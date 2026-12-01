import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiService } from '@/services/api';
import type { Complaint } from '@/types/domain';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { ComplaintDetailContent } from './ComplaintDetailContent';

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiService
      .getComplaintById(id, controller.signal)
      .then(setComplaint)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load complaint.');
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id]);

  if (loading) return <LoadingState label="Loading complaint record..." />;
  if (error || !complaint) {
    return (
      <div className="space-y-4">
        <Link to="/complaints">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to All Complaints
          </Button>
        </Link>
        <ErrorState message={error ?? 'Complaint not found.'} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Complaint ${complaint.referenceCode}`}
        subtitle={`${complaint.departmentName} • ${complaint.locality} (${complaint.ward})`}
        breadcrumbs={[
          { label: 'Complaint Intelligence' },
          { label: 'All Complaints', to: '/complaints' },
          { label: complaint.referenceCode },
        ]}
        actions={
          <Link to="/complaints">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Back to List
            </Button>
          </Link>
        }
      />
      <ComplaintDetailContent complaint={complaint} />
    </div>
  );
}
