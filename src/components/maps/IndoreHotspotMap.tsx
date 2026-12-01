import { useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import { INDORE_CENTER } from '@/constants/indore';
import type { Complaint, GeographicHotspot } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/utils/formatters';

interface IndoreHotspotMapProps {
  hotspots: GeographicHotspot[];
  complaints: Complaint[];
  selectedHotspotId?: string | null;
  onSelectHotspot: (hotspot: GeographicHotspot) => void;
  onSelectComplaint?: (complaint: Complaint) => void;
  heightClass?: string;
}

const SEVERITY_COLORS: Record<GeographicHotspot['severity'], { stroke: string; fill: string }> = {
  high: { stroke: '#b91c1c', fill: '#ef4444' },
  medium: { stroke: '#b45309', fill: '#f59e0b' },
  low: { stroke: '#1d4ed8', fill: '#3b82f6' },
};

function MapFocusController({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.setView(target, 13, { animate: true });
    }
  }, [map, target]);
  return null;
}

export function IndoreHotspotMap({
  hotspots,
  complaints,
  selectedHotspotId,
  onSelectHotspot,
  onSelectComplaint,
  heightClass = 'h-[480px]',
}: IndoreHotspotMapProps) {
  const selectedHotspot = hotspots.find((h) => h.id === selectedHotspotId);
  const focusCenter: [number, number] | null = selectedHotspot
    ? [selectedHotspot.latitude, selectedHotspot.longitude]
    : null;

  return (
    <div
      role="region"
      aria-label="Interactive Indore grievance hotspot map showing ward density circles and complaint markers"
      className={`relative w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100 ${heightClass}`}
    >
      <MapContainer
        center={INDORE_CENTER}
        zoom={12}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapFocusController target={focusCenter} />

        {/* Hotspot density circles */}
        {hotspots.map((hotspot) => {
          const palette = SEVERITY_COLORS[hotspot.severity];
          const isSelected = hotspot.id === selectedHotspotId;
          return (
            <Circle
              key={hotspot.id}
              center={[hotspot.latitude, hotspot.longitude]}
              radius={hotspot.radiusMeters}
              pathOptions={{
                color: palette.stroke,
                fillColor: palette.fill,
                fillOpacity: isSelected ? 0.28 : 0.16,
                weight: isSelected ? 2.5 : 1.5,
              }}
              eventHandlers={{
                click: () => onSelectHotspot(hotspot),
              }}
            >
              <Popup>
                <div className="min-w-[180px] text-xs space-y-1">
                  <p className="font-semibold text-slate-900">
                    {hotspot.locality} ({hotspot.ward})
                  </p>
                  <p className="text-slate-600">{hotspot.departmentName}</p>
                  <p className="text-slate-700">
                    <strong>{hotspot.complaintCount}</strong> complaints •{' '}
                    <strong>{hotspot.repeatCount}</strong> repeat-flagged
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectHotspot(hotspot)}
                    className="mt-1 font-medium text-blue-800 hover:underline cursor-pointer"
                  >
                    Inspect hotspot panel →
                  </button>
                </div>
              </Popup>
            </Circle>
          );
        })}

        {/* Individual complaint markers */}
        {complaints.map((c) => {
          const isAlert = c.status === 'reopened' || c.isRepeatIndicator;
          return (
            <CircleMarker
              key={c.id}
              center={[c.latitude, c.longitude]}
              radius={6}
              pathOptions={{
                color: '#ffffff',
                weight: 1.5,
                fillColor: isAlert ? '#b91c1c' : '#1e40af',
                fillOpacity: 0.9,
              }}
              eventHandlers={{
                click: () => onSelectComplaint?.(c),
              }}
            >
              <Popup>
                <div className="min-w-[200px] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900">
                      {c.referenceCode}
                    </span>
                    <Badge tone={isAlert ? 'danger' : 'info'}>
                      {c.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="font-medium text-slate-900 font-multilingual">{c.title}</p>
                  <p className="text-slate-600">
                    {c.locality} • {c.category}
                  </p>
                  <p className="text-slate-500">Submitted {formatDate(c.submittedAt)}</p>
                  {onSelectComplaint && (
                    <button
                      type="button"
                      onClick={() => onSelectComplaint(c)}
                      className="font-medium text-blue-800 hover:underline cursor-pointer"
                    >
                      Open complaint detail →
                    </button>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
