import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GitBranch, List, Map as MapIcon, MapPin, Network } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { getEffectiveDepartmentScope } from '@/app/permissions/permissions';
import { INDORE_LOCALITIES } from '@/constants/indore';
import { apiConfigSummary, apiService } from '@/services/api';
import type {
  Complaint,
  ComplaintCluster,
  Department,
  GeographicHotspot,
} from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { IndoreHotspotMap } from '@/components/maps/IndoreHotspotMap';
import { formatDate } from '@/utils/formatters';

export function GeographicIntelligencePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const lockedDept = getEffectiveDepartmentScope(user);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [clusters, setClusters] = useState<ComplaintCluster[]>([]);
  const [hotspots, setHotspots] = useState<GeographicHotspot[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [complaintsTruncated, setComplaintsTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [departmentId, setDepartmentId] = useState(lockedDept ?? '');
  const [category, setCategory] = useState('');
  const [locality, setLocality] = useState(searchParams.get('locality') ?? '');
  const [clusterId, setClusterId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedHotspot, setSelectedHotspot] = useState<GeographicHotspot | null>(null);

  useEffect(() => {
    Promise.all([
      apiService.getDepartments(),
      apiService.getClusters(lockedDept),
    ])
      .then(([depts, clus]) => {
        setDepartments(depts);
        setClusters(clus);
      })
      .catch(() => {});
  }, [lockedDept]);

  const loadGeospatial = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    const activeDept = lockedDept ?? (departmentId || undefined);
    Promise.all([
      apiService.getHotspots(
        {
          departmentId: activeDept,
          category: category || undefined,
          locality: locality || undefined,
          clusterId: clusterId || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        },
        signal,
      ),
      apiService.getComplaints(
        {
          departmentId: activeDept,
          category: category || undefined,
          locality: locality || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          page: 1,
          pageSize: 100,
        },
        signal,
      ),
    ])
      .then(([hs, cmpRes]) => {
        const filteredComplaints = clusterId
          ? cmpRes.items.filter((c) => c.clusterId === clusterId)
          : cmpRes.items;
        setHotspots(hs);
        setComplaints(filteredComplaints);
        setComplaintsTruncated(cmpRes.total > cmpRes.items.length);

        const paramHotspotId = searchParams.get('hotspotId');
        const initial =
          (paramHotspotId ? hs.find((h) => h.id === paramHotspotId) : null) ??
          hs[0] ??
          null;
        setSelectedHotspot(initial);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load geographic intelligence.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadGeospatial(controller.signal);
    return () => controller.abort();
  }, [lockedDept, departmentId, category, locality, clusterId, dateFrom, dateTo]);

  const allCategories = Array.from(new Set(departments.flatMap((d) => d.categories))).sort();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Geographic Complaint Intelligence — Indore"
        subtitle="Spatial hotspot circles, complaint markers, and cluster investigation across Indore municipal wards."
        breadcrumbs={[{ label: 'Complaint Intelligence' }, { label: 'Geographic Intelligence' }]}
        actions={
          <div role="group" aria-label="View mode" className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
            <button
              type="button"
              aria-pressed={viewMode === 'map'}
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Map View
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              List View
            </button>
          </div>
        }
      />

      {/* Geographic Source Disclosure */}
      <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
        {apiConfigSummary.isMockDataMode ? (
          <>
            <strong>Simulated Geographic Coordinates:</strong> Indore ward centroids and complaint
            markers shown in local demo mode use synthetic coordinates for spatial investigation.
          </>
        ) : (
          <>
            <strong>PostGIS Spatial Intelligence:</strong> Hotspot clusters and complaint markers
            are queried from PostgreSQL PostGIS (`Geography(POINT, 4326)`) ward coordinates across Indore.
          </>
        )}
        {complaintsTruncated && (
          <span className="ml-2 font-medium text-amber-800">
            (Showing the latest 100 matching complaint pins; narrow filters to inspect older records.)
          </span>
        )}
      </div>

      {/* Map Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Select
          label="Department"
          value={lockedDept ?? departmentId}
          disabled={Boolean(lockedDept)}
          onChange={(e) => setDepartmentId(e.target.value)}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>

        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {allCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </Select>

        <Select label="Locality" value={locality} onChange={(e) => setLocality(e.target.value)}>
          <option value="">All Localities</option>
          {INDORE_LOCALITIES.map((l) => (
            <option key={l.name} value={l.name}>
              {l.name}
            </option>
          ))}
        </Select>

        <Select label="Cluster" value={clusterId} onChange={(e) => setClusterId(e.target.value)}>
          <option value="">All Clusters</option>
          {clusters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.localities.join(', ')}
            </option>
          ))}
        </Select>

        <Input
          label="From Date"
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <Input
          label="To Date"
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
        />
      </div>

      {loading ? (
        <LoadingState label="Loading Indore geographic intelligence..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadGeospatial()} />
      ) : hotspots.length === 0 && complaints.length === 0 ? (
        <EmptyState
          title="No geographic hotspots match filters"
          description="Try clearing the locality, category, or cluster filters."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDepartmentId(lockedDept ?? '');
                setCategory('');
                setLocality('');
                setClusterId('');
                setDateFrom('');
                setDateTo('');
              }}
            >
              Reset Map Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Main Map or List Area */}
          <div className="space-y-3 lg:col-span-8">
            {viewMode === 'map' ? (
              <>
                <IndoreHotspotMap
                  hotspots={hotspots}
                  complaints={complaints}
                  selectedHotspotId={selectedHotspot?.id}
                  onSelectHotspot={setSelectedHotspot}
                  onSelectComplaint={(c) => navigate(`/complaints/${c.id}`)}
                  heightClass="h-[460px] lg:h-[520px]"
                />
                {/* Map Legend */}
                <div className="flex flex-wrap items-center gap-4 rounded-md border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Legend:</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full border border-red-700 bg-red-500/30" />
                    High-Severity Hotspot
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full border border-amber-700 bg-amber-500/30" />
                    Medium Hotspot
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full border border-blue-700 bg-blue-500/30" />
                    Low / Monitored Hotspot
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-700" />
                    Repeat / Reopened Complaint Marker
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-800" />
                    Standard Complaint Marker
                  </span>
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                {hotspots.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedHotspot(h)}
                    className={`w-full rounded-md border p-4 text-left transition-colors cursor-pointer ${
                      selectedHotspot?.id === h.id
                        ? 'border-blue-700 bg-blue-50/40'
                        : 'border-slate-200 bg-white hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-red-700" />
                        <span className="text-sm font-semibold text-slate-900">
                          {h.locality} ({h.ward})
                        </span>
                      </div>
                      <Badge
                        tone={
                          h.severity === 'high'
                            ? 'danger'
                            : h.severity === 'medium'
                              ? 'warning'
                              : 'info'
                        }
                      >
                        {h.severity} severity
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {h.departmentName} • {h.topCategories.join(', ')}
                    </p>
                    <p className="mt-1 text-xs text-slate-700">
                      {h.complaintCount} complaints ({h.repeatCount} repeat-flagged) • Updated{' '}
                      {formatDate(h.lastUpdatedAt)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Hotspot Investigation Panel */}
          <aside className="rounded-md border border-slate-200 bg-white p-4 lg:col-span-4 h-fit">
            {selectedHotspot ? (
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Hotspot Detail Panel
                    </span>
                    <Badge
                      tone={
                        selectedHotspot.severity === 'high'
                          ? 'danger'
                          : selectedHotspot.severity === 'medium'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {selectedHotspot.severity} density
                    </Badge>
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                    {selectedHotspot.locality} ({selectedHotspot.ward})
                  </h2>
                  <p className="text-xs text-slate-600">{selectedHotspot.departmentName}</p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-slate-500">Complaints</p>
                    <p className="mt-0.5 text-lg font-semibold text-slate-900">
                      {selectedHotspot.complaintCount}
                    </p>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-slate-500">Repeat-Flagged</p>
                    <p className="mt-0.5 text-lg font-semibold text-red-700">
                      {selectedHotspot.repeatCount}
                    </p>
                  </div>
                </div>

                <div className="text-xs space-y-1.5">
                  <p className="font-semibold text-slate-800">Primary Categories</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedHotspot.topCategories.map((cat) => (
                      <Badge key={cat} tone="neutral">
                        {cat}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="text-xs space-y-2 border-t border-slate-100 pt-3">
                  <p className="font-semibold text-slate-800">Linked Intelligence</p>
                  {selectedHotspot.clusterIds.map((cid) => (
                    <Link
                      key={cid}
                      to={`/clusters/${cid}`}
                      className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-blue-900 hover:bg-blue-50"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Network className="h-3.5 w-3.5" />
                        Cluster {cid}
                      </span>
                      <span>Inspect →</span>
                    </Link>
                  ))}

                  {selectedHotspot.hypothesisIds.length > 0 ? (
                    selectedHotspot.hypothesisIds.map((hid) => (
                      <Link
                        key={hid}
                        to={`/root-causes/${hid}`}
                        className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-blue-900 hover:bg-blue-50"
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <GitBranch className="h-3.5 w-3.5" />
                          Hypothesis {hid}
                        </span>
                        <span>Review →</span>
                      </Link>
                    ))
                  ) : (
                    <p className="text-slate-500 italic">
                      No root-cause hypothesis generated for this hotspot yet.
                    </p>
                  )}

                  <Link
                    to={`/complaints?locality=${encodeURIComponent(selectedHotspot.locality)}`}
                    className="block pt-1 text-center font-semibold text-blue-800 hover:underline"
                  >
                    Filter all complaints in {selectedHotspot.locality} →
                  </Link>
                </div>
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-slate-500">
                Select a hotspot circle or marker on the map to inspect its complaints, clusters,
                and root-cause hypotheses.
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
