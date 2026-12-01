import { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Building2, Compass, MapPin, Navigation } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import type { PublicComplaintSummary } from '../types.ts';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const DEFAULT_CENTER = { lat: 17.385, lng: 78.4867 }; // Hyderabad region default when GPS not yet shared

interface NearbyOffice {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  mapsUri?: string;
}

function IssueMarker({ issue }: { issue: PublicComplaintSummary }) {
  const { t } = useApp();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  if (issue.latitude == null || issue.longitude == null) return null;

  const pinBg =
    issue.status === 'RESOLVED'
      ? '#059669'
      : issue.status === 'UNDER_CONSIDERATION'
        ? '#0284c7'
        : issue.status === 'REJECTED'
          ? '#e11d48'
          : '#d97706';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: issue.latitude, lng: issue.longitude }}
        onClick={() => setOpen(true)}
        title={issue.title}
      >
        <Pin background={pinBg} borderColor="#ffffff" glyphColor="#ffffff" />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={260}>
          <div className="p-1 text-slate-900 space-y-1">
            <div className="text-xs font-mono text-slate-500">{issue.complaintId}</div>
            <div className="text-sm font-semibold">{issue.title}</div>
            <div className="text-xs text-slate-600">
              {t.categories[issue.category]} · {t.statuses[issue.status]}
            </div>
            <div className="text-xs text-slate-500">
              {issue.area}, {issue.city}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function OfficeMarker({ office }: { office: NearbyOffice }) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: office.lat, lng: office.lng }}
        onClick={() => setOpen(true)}
        title={office.name}
      >
        <Pin background="#0f172a" borderColor="#38bdf8" glyphColor="#ffffff" />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={260}>
          <div className="p-1 text-slate-900 space-y-1">
            <div className="text-sm font-semibold">{office.name}</div>
            {office.address && <div className="text-xs text-slate-600">{office.address}</div>}
            {office.mapsUri && (
              <a
                href={office.mapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-medium text-sky-700 underline pt-1"
              >
                Open in Google Maps
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function NearbyServicesController({
  center,
  onOfficesFound,
  onError,
  onLoadingChange,
  triggerCount,
}: {
  center: { lat: number; lng: number };
  onOfficesFound: (offices: NearbyOffice[]) => void;
  onError: (msg: string | null) => void;
  onLoadingChange: (loading: boolean) => void;
  triggerCount: number;
}) {
  const placesLib = useMapsLibrary('places');
  const { language } = useApp();

  useEffect(() => {
    if (triggerCount === 0 || !placesLib) return;

    let cancelled = false;
    async function searchNearbyOffices() {
      onLoadingChange(true);
      onError(null);
      try {
        const PlaceCls = (placesLib as any).Place;
        if (!PlaceCls || typeof PlaceCls.searchNearby !== 'function') {
          throw new Error('Places Nearby Search is unavailable.');
        }

        const request = {
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          locationRestriction: {
            center: { lat: center.lat, lng: center.lng },
            radius: 5000,
          },
          includedTypes: ['local_government_office', 'city_hall'],
          maxResultCount: 8,
        };

        const { places } = await PlaceCls.searchNearby(request);
        if (cancelled) return;

        const mapped: NearbyOffice[] = (places || [])
          .filter((p: any) => p.location)
          .map((p: any) => ({
            id: p.id || String(Math.random()),
            name: p.displayName || 'Municipal Office',
            address: p.formattedAddress || '',
            lat: typeof p.location.lat === 'function' ? p.location.lat() : p.location.lat,
            lng: typeof p.location.lng === 'function' ? p.location.lng() : p.location.lng,
            mapsUri: p.googleMapsURI,
          }));

        onOfficesFound(mapped);
        if (mapped.length === 0) {
          onError(
            language === 'te'
              ? 'ఈ 5 కి.మీ పరిధిలో సమీప మున్సిపల్ కార్యాలయాలు కనుగొనబడలేదు.'
              : 'No municipal or government offices returned within 5 km of this point.'
          );
        }
      } catch (err: any) {
        if (cancelled) return;
        const msg = String(err?.message || err || '');
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onError(
          language === 'te'
            ? 'సమీప కార్యాలయాలను లోడ్ చేయడం సాధ్యం కాలేదు.'
            : 'Unable to fetch nearby municipal offices right now.'
        );
      } finally {
        if (!cancelled) onLoadingChange(false);
      }
    }

    searchNearbyOffices();
    return () => {
      cancelled = true;
    };
  }, [triggerCount, placesLib, center.lat, center.lng, language, onError, onLoadingChange, onOfficesFound]);

  return null;
}

interface CivicMapProps {
  mode: 'picker' | 'explorer';
  latitude?: number | null;
  longitude?: number | null;
  onSelectCoordinates?: (lat: number, lng: number) => void;
  issues?: PublicComplaintSummary[];
  heightClass?: string;
}

export function CivicMap({
  mode,
  latitude,
  longitude,
  onSelectCoordinates,
  issues = [],
  heightClass = 'h-[400px]',
}: CivicMapProps) {
  const { language } = useApp();
  const [center, setCenter] = useState<{ lat: number; lng: number }>(
    latitude != null && longitude != null ? { lat: latitude, lng: longitude } : DEFAULT_CENTER
  );
  const [offices, setOffices] = useState<NearbyOffice[]>([]);
  const [searchTrigger, setSearchTrigger] = useState(0);
  const [searchingOffices, setSearchingOffices] = useState(false);
  const [officeError, setOfficeError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (latitude != null && longitude != null) {
      setCenter({ lat: latitude, lng: longitude });
    }
  }, [latitude, longitude]);

  const handleDetectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoMsg(
        language === 'te'
          ? 'మీ బ్రౌజర్‌లో జియోలొకేషన్ అందుబాటులో లేదు.'
          : 'Geolocation is not supported by this browser.'
      );
      return;
    }
    setLocating(true);
    setGeoMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCenter(next);
        onSelectCoordinates?.(next.lat, next.lng);
        setLocating(false);
      },
      () => {
        setGeoMsg(
          language === 'te'
            ? 'స్థాన అనుమతి నిరాకరించబడింది. దయచేసి కోఆర్డినేట్లను మాన్యువల్‌గా నమోదు చేయండి.'
            : 'Location permission denied. Please enter coordinates manually or click on the map.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [language, onSelectCoordinates]);

  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 space-y-3">
        <div className="flex items-start gap-3">
          <MapPin className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              {language === 'te'
                ? 'Google Maps API కాన్ఫిగరేషన్ అందుబాటులో లేదు'
                : 'Google Maps Configuration Unavailable'}
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'te'
                ? 'మ్యాప్ వీక్షణ కోసం VITE_GOOGLE_MAPS_API_KEY అవసరం. మీరు ఇప్పటికీ GPS డిటెక్షన్ లేదా మాన్యువల్ అక్షాంశ/రేఖాంశ వివరాలను ఉపయోగించవచ్చు.'
                : 'Interactive map rendering requires VITE_GOOGLE_MAPS_API_KEY. You can still use GPS detection or manual latitude/longitude entry.'}
            </p>
          </div>
        </div>
        {mode === 'picker' && (
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={locating}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700"
          >
            <Compass className="w-4 h-4" />
            <span>
              {locating
                ? language === 'te'
                  ? 'గుర్తిస్తోంది...'
                  : 'Detecting...'
                : language === 'te'
                  ? 'ప్రస్తుత GPS స్థానాన్ని గుర్తించండి'
                  : 'Detect Current GPS Location'}
            </span>
          </button>
        )}
        {geoMsg && <p className="text-xs text-amber-700">{geoMsg}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {locating
                ? language === 'te'
                  ? 'స్థానం గుర్తిస్తోంది...'
                  : 'Detecting location...'
                : language === 'te'
                  ? 'నా ప్రస్తుత స్థానాన్ని చూపించు'
                  : 'Use My Current Location'}
            </span>
          </button>

          {mode === 'explorer' && (
            <button
              type="button"
              onClick={() => setSearchTrigger((c) => c + 1)}
              disabled={searchingOffices}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {searchingOffices
                  ? language === 'te'
                    ? 'వెతుకుతోంది...'
                    : 'Searching nearby offices...'
                  : language === 'te'
                    ? 'సమీప మున్సిపల్ కార్యాలయాలను కనుగొనండి'
                    : 'Find Nearby Municipal Offices'}
              </span>
            </button>
          )}
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-500">
          {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
        </div>
      </div>

      {geoMsg && <p className="text-xs text-amber-700">{geoMsg}</p>}
      {officeError && <p className="text-xs text-slate-600">{officeError}</p>}

      <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100`}>
        <APIProvider apiKey={MAPS_API_KEY} language={language} region="IN">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            center={center}
            defaultZoom={13}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
            onClick={(ev) => {
              if (mode === 'picker' && ev.detail.latLng) {
                const lat = Number(ev.detail.latLng.lat.toFixed(6));
                const lng = Number(ev.detail.latLng.lng.toFixed(6));
                setCenter({ lat, lng });
                onSelectCoordinates?.(lat, lng);
              }
            }}
          >
            {mode === 'picker' && latitude != null && longitude != null && (
              <AdvancedMarker position={{ lat: latitude, lng: longitude }} title="Selected issue location">
                <Pin background="#059669" borderColor="#ffffff" glyphColor="#ffffff" />
              </AdvancedMarker>
            )}

            {mode === 'explorer' &&
              issues.map((issue) => <IssueMarker key={issue.complaintId} issue={issue} />)}

            {mode === 'explorer' &&
              offices.map((office) => <OfficeMarker key={office.id} office={office} />)}

            {mode === 'explorer' && (
              <NearbyServicesController
                center={center}
                onOfficesFound={setOffices}
                onError={setOfficeError}
                onLoadingChange={setSearchingOffices}
                triggerCount={searchTrigger}
              />
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      {mode === 'explorer' && offices.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-semibold text-slate-700 mb-2">
            {language === 'te' ? 'సమీప మున్సిపల్ / ప్రభుత్వ కార్యాలయాలు' : 'Nearby Municipal & Government Offices'}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {offices.map((o) => (
              <div key={o.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 text-xs">
                <div className="font-semibold text-slate-900">{o.name}</div>
                {o.address && <div className="text-slate-600 mt-0.5">{o.address}</div>}
                {o.mapsUri && (
                  <a
                    href={o.mapsUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-1 text-sky-700 font-medium underline"
                  >
                    {language === 'te' ? 'Google Maps లో చూడండి' : 'View on Google Maps'}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
