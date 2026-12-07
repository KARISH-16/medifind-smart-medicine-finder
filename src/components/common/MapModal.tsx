import React, { useState, useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from 'react-leaflet';
import {
  X,
  Phone,
  ExternalLink,
  Clock,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { Pharmacy } from '../../types';
import { useDb } from '../../context/DbContext';
import { calculateDistanceKm } from '../../data/tamilNaduLocations';
import {
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  ComputedOsmRoute,
  fetchOsmRoadRoute,
  getOpenStreetMapDirectionsUrl,
  getPharmacyMarkerIcon,
  getUserLocationMarkerIcon,
  isValidCoordinate,
} from '../../lib/osmMaps';

interface MapBoundsControllerProps {
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number };
  routeCoordinates: Array<[number, number]> | null;
}

const MapBoundsController: React.FC<MapBoundsControllerProps> = ({
  origin,
  destination,
  routeCoordinates,
}) => {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      if (routeCoordinates && routeCoordinates.length >= 2) {
        const bounds = L.latLngBounds(routeCoordinates);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
      } else if (origin) {
        const bounds = L.latLngBounds([
          [origin.lat, origin.lng],
          [destination.lat, destination.lng],
        ]);
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
      } else {
        map.setView([destination.lat, destination.lng], 15);
      }
    }, 80);

    return () => window.clearTimeout(timer);
  }, [map, origin, destination, routeCoordinates]);

  return null;
};

interface MapModalProps {
  pharmacy: Pharmacy;
  onClose: () => void;
}

export const MapModal: React.FC<MapModalProps> = ({ pharmacy, onClose }) => {
  const { userLocation } = useDb();
  const [activeMode, setActiveMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [routeState, setRouteState] = useState<
    'idle' | 'loading' | 'ready' | 'unavailable'
  >('idle');
  const [routeData, setRouteData] = useState<ComputedOsmRoute | null>(null);

  const hasPharmacyCoords = isValidCoordinate(pharmacy.lat, pharmacy.lng);
  const hasUserCoords =
    userLocation.hasExplicitSelection && isValidCoordinate(userLocation.lat, userLocation.lng);

  const originCoord = useMemo(
    () => (hasUserCoords ? { lat: userLocation.lat, lng: userLocation.lng } : null),
    [hasUserCoords, userLocation.lat, userLocation.lng]
  );

  const destCoord = useMemo(
    () => ({ lat: pharmacy.lat, lng: pharmacy.lng }),
    [pharmacy.lat, pharmacy.lng]
  );

  const haversineKm =
    hasUserCoords && hasPharmacyCoords
      ? calculateDistanceKm(userLocation.lat, userLocation.lng, pharmacy.lat, pharmacy.lng)
      : null;

  useEffect(() => {
    if (!originCoord || !hasPharmacyCoords) {
      setRouteData(null);
      setRouteState('idle');
      return;
    }

    const controller = new AbortController();
    setRouteState('loading');
    setRouteData(null);

    fetchOsmRoadRoute(originCoord, destCoord, activeMode, controller.signal)
      .then((computed) => {
        if (controller.signal.aborted) return;
        if (computed) {
          setRouteData(computed);
          setRouteState('ready');
        } else {
          setRouteData(null);
          setRouteState('unavailable');
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setRouteData(null);
        setRouteState('unavailable');
      });

    return () => {
      controller.abort();
    };
  }, [originCoord, destCoord, hasPharmacyCoords, activeMode]);

  const osmDirectionsUrl = getOpenStreetMapDirectionsUrl({
    origin: originCoord,
    destination: destCoord,
    travelMode: activeMode,
  });

  const pharmacyIcon = useMemo(() => getPharmacyMarkerIcon(), []);
  const userIcon = useMemo(() => getUserLocationMarkerIcon(), []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">{pharmacy.name}</h3>
              {pharmacy.verificationStatus === 'verified' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  Verified Pharmacy
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {pharmacy.fullAddress} · PIN: {pharmacy.pincode}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Map & Controls */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Interactive OpenStreetMap Canvas */}
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <div className="px-3.5 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-slate-500">Origin: </span>
                <span className="font-semibold text-slate-800">
                  {hasUserCoords
                    ? userLocation.isGps
                      ? 'Current GPS Location'
                      : userLocation.locality || userLocation.district
                    : 'Not selected (enable GPS or choose a district)'}
                </span>
              </div>
              <div className="font-mono-numbers">
                {routeState === 'loading' && (
                  <span className="text-slate-500">Calculating road route...</span>
                )}
                {routeState === 'ready' && routeData && (
                  <>
                    <span className="text-slate-500">Road Route: </span>
                    <span className="font-bold text-teal-700">
                      {routeData.distanceKm} km (~{routeData.durationMin} mins)
                    </span>
                  </>
                )}
                {routeState === 'unavailable' && haversineKm !== null && (
                  <>
                    <span className="text-slate-500">Straight-line: </span>
                    <span className="font-bold text-slate-800">{haversineKm} km</span>
                  </>
                )}
                {routeState === 'idle' && (
                  <span className="text-slate-500">Destination pin ready</span>
                )}
              </div>
            </div>

            {hasPharmacyCoords ? (
              <div className="w-full h-72 relative z-0">
                <MapContainer
                  center={[destCoord.lat, destCoord.lng]}
                  zoom={14}
                  zoomControl={true}
                  scrollWheelZoom={true}
                  className="w-full h-full"
                >
                  <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} maxZoom={19} />

                  <MapBoundsController
                    origin={originCoord}
                    destination={destCoord}
                    routeCoordinates={routeData?.coordinates ?? null}
                  />

                  {originCoord && (
                    <Marker position={[originCoord.lat, originCoord.lng]} icon={userIcon}>
                      <Popup>
                        <div className="text-xs text-slate-800">
                          <p className="font-bold text-slate-900">
                            {userLocation.isGps
                              ? 'Your GPS Location'
                              : userLocation.locality || userLocation.district}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono-numbers">
                            {originCoord.lat.toFixed(4)}, {originCoord.lng.toFixed(4)}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  )}

                  <Marker position={[destCoord.lat, destCoord.lng]} icon={pharmacyIcon}>
                    <Popup>
                      <div className="text-xs text-slate-800 space-y-0.5">
                        <p className="font-bold text-slate-900">{pharmacy.name}</p>
                        <p className="text-[11px] text-slate-600">{pharmacy.fullAddress}</p>
                      </div>
                    </Popup>
                  </Marker>

                  {routeData && routeData.coordinates.length >= 2 && (
                    <Polyline
                      positions={routeData.coordinates}
                      pathOptions={{ color: '#0d9488', weight: 5, opacity: 0.9 }}
                    />
                  )}
                </MapContainer>
              </div>
            ) : (
              <div className="h-56 flex flex-col items-center justify-center p-6 text-center text-xs space-y-2">
                <MapPin className="w-7 h-7 text-slate-400" />
                <p className="font-semibold text-slate-800">
                  Map coordinates are unavailable for this pharmacy.
                </p>
                <p className="text-slate-500 max-w-sm">
                  Use the full address or direct phone/WhatsApp contact details below.
                </p>
              </div>
            )}

            {routeState === 'unavailable' && hasPharmacyCoords && (
              <div className="px-3.5 py-2 bg-amber-50 border-t border-amber-200 text-amber-900 text-[11px] flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>
                  Live OpenStreetMap road routing is temporarily unavailable. Straight-line distance is shown instead — use Open in OpenStreetMap for turn-by-turn directions.
                </span>
              </div>
            )}

            <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveMode('DRIVING')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                    activeMode === 'DRIVING'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Driving
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode('WALKING')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                    activeMode === 'WALKING'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Walking
                </button>
              </div>

              {hasPharmacyCoords && (
                <a
                  href={osmDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                >
                  <span>
                    {originCoord ? 'Open in OpenStreetMap' : 'View on OpenStreetMap'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* Practical Pharmacy Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-1.5">
              <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                <Clock className="w-4 h-4 text-slate-400" />
                <span>Operating Hours</span>
              </div>
              <p className="font-semibold text-slate-800 text-xs">{pharmacy.openingHours}</p>
              <p className="text-[11px] text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                In-person dispensing at counter
              </p>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-1.5">
              <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                <Phone className="w-4 h-4 text-slate-400" />
                <span>Direct Contact</span>
              </div>
              <p className="font-semibold text-slate-800 font-mono-numbers">
                {pharmacy.contactNumber}
              </p>
              <p className="text-[11px] text-slate-500">
                Registered Pharmacist: {pharmacy.pharmacistName} ({pharmacy.pharmacistRegNumber})
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={`tel:${pharmacy.phone}`}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
            >
              <Phone className="w-4 h-4" />
              <span>Call Pharmacy Directly</span>
            </a>

            {pharmacy.whatsappNumber && (
              <a
                href={`https://wa.me/${pharmacy.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Hello ${pharmacy.name}, I am contacting you via MediFind regarding medicine availability.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
              >
                <span>WhatsApp Pharmacy</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
