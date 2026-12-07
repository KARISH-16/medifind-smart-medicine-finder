import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Navigation, ShieldCheck, Package, Clock, MapPin } from 'lucide-react';
import { Pharmacy } from '../../types';
import {
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  TAMIL_NADU_OVERVIEW_CENTER,
  getPharmacyMarkerIcon,
  getUserLocationMarkerIcon,
  isValidCoordinate,
} from '../../lib/osmMaps';

export interface MappedPharmacy extends Pharmacy {
  distanceKm?: number;
  listedMedsCount: number;
  inStockCount: number;
}

interface FitBoundsHelperProps {
  userLat: number;
  userLng: number;
  hasUserLocation: boolean;
  pharmacies: MappedPharmacy[];
}

const FitBoundsHelper: React.FC<FitBoundsHelperProps> = ({
  userLat,
  userLng,
  hasUserLocation,
  pharmacies,
}) => {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 60);

    const points: Array<[number, number]> = pharmacies.map((p) => [p.lat, p.lng]);
    if (hasUserLocation && isValidCoordinate(userLat, userLng)) {
      points.push([userLat, userLng]);
    }

    if (points.length === 0) {
      map.setView(TAMIL_NADU_OVERVIEW_CENTER, 7);
    } else if (points.length === 1) {
      map.setView(points[0], hasUserLocation && pharmacies.length === 0 ? 12 : 14);
    } else {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
    }

    return () => window.clearTimeout(timer);
  }, [map, userLat, userLng, hasUserLocation, pharmacies]);

  return null;
};

interface NearbyPharmaciesMapProps {
  userLat: number;
  userLng: number;
  hasUserLocation?: boolean;
  isGpsLocation?: boolean;
  userLabel: string;
  pharmacies: MappedPharmacy[];
  onDirections: (pharmacy: Pharmacy) => void;
}

export const NearbyPharmaciesMap: React.FC<NearbyPharmaciesMapProps> = ({
  userLat,
  userLng,
  hasUserLocation = false,
  isGpsLocation = false,
  userLabel,
  pharmacies,
  onDirections,
}) => {
  const validPharmacies = useMemo(
    () => pharmacies.filter((p) => isValidCoordinate(p.lat, p.lng)),
    [pharmacies]
  );

  const missingCoordsCount = pharmacies.length - validPharmacies.length;
  const userHasValidCoords = hasUserLocation && isValidCoordinate(userLat, userLng);

  const initialCenter: [number, number] = userHasValidCoords
    ? [userLat, userLng]
    : validPharmacies.length > 0
    ? [validPharmacies[0].lat, validPharmacies[0].lng]
    : TAMIL_NADU_OVERVIEW_CENTER;

  const pharmacyIcon = useMemo(() => getPharmacyMarkerIcon(), []);
  const userIcon = useMemo(() => getUserLocationMarkerIcon(), []);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50">
        <span className="font-semibold text-slate-700">
          Interactive OpenStreetMap ({validPharmacies.length} verified within range)
          {missingCoordsCount > 0 && (
            <span className="ml-1.5 text-[11px] font-normal text-slate-500">
              · {missingCoordsCount} without map coordinates
            </span>
          )}
        </span>
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          {userHasValidCoords && (
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
              {isGpsLocation ? 'Your GPS Location' : 'Selected Location'}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600"></span>
            Verified Pharmacy
          </span>
        </div>
      </div>

      <div className="w-full h-[380px] relative z-0">
        <MapContainer
          center={initialCenter}
          zoom={userHasValidCoords || validPharmacies.length > 0 ? 12 : 7}
          zoomControl={true}
          scrollWheelZoom={true}
          className="w-full h-full"
        >
          <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} maxZoom={19} />

          <FitBoundsHelper
            userLat={userLat}
            userLng={userLng}
            hasUserLocation={userHasValidCoords}
            pharmacies={validPharmacies}
          />

          {userHasValidCoords && (
            <Marker position={[userLat, userLng]} icon={userIcon}>
              <Popup>
                <div className="text-xs text-slate-800 space-y-0.5">
                  <p className="font-bold text-slate-900">{userLabel}</p>
                  <p className="text-[11px] text-slate-500 font-mono-numbers">
                    {userLat.toFixed(4)}, {userLng.toFixed(4)}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {validPharmacies.map((ph) => (
            <Marker key={ph.id} position={[ph.lat, ph.lng]} icon={pharmacyIcon}>
              <Popup maxWidth={270}>
                <div className="p-0.5 space-y-1.5 text-xs text-slate-800 min-w-[200px]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-900">{ph.name}</span>
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {ph.fullAddress || `${ph.locality}, ${ph.district}`}
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{ph.openingHours}</span>
                  </p>
                  <div className="flex items-center justify-between text-[11px] font-mono-numbers pt-0.5">
                    <span className="inline-flex items-center gap-1 text-teal-700 font-semibold">
                      <Package className="w-3 h-3" />
                      {ph.inStockCount} in stock ({ph.listedMedsCount} listed)
                    </span>
                    {ph.distanceKm !== undefined && (
                      <span className="font-bold text-slate-700">{ph.distanceKm} km</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDirections(ph)}
                    className="w-full mt-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold rounded-md"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>Route &amp; Directions</span>
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {validPharmacies.length === 0 && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 sm:right-auto z-[450] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-700 shadow-sm flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              {pharmacies.length === 0
                ? 'No verified pharmacies match the active district or radius filters.'
                : 'Verified pharmacies found have no valid map coordinates.'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
