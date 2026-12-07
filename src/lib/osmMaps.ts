import L from 'leaflet';

export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export const TAMIL_NADU_OVERVIEW_CENTER: [number, number] = [11.1271, 78.6569];

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface ComputedOsmRoute {
  coordinates: Array<[number, number]>;
  distanceKm: number;
  durationMin: number;
}

export function isValidCoordinate(lat: unknown, lng: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

let cachedPharmacyIcon: L.DivIcon | null = null;
let cachedUserIcon: L.DivIcon | null = null;

export function getPharmacyMarkerIcon(): L.DivIcon {
  if (!cachedPharmacyIcon) {
    cachedPharmacyIcon = L.divIcon({
      className: 'medifind-pharmacy-pin',
      html: `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40" viewBox="0 0 30 40" aria-hidden="true">
        <path d="M15 1C7.268 1 1 7.268 1 15c0 9.6 12.1 22.3 13.35 23.6a.9.9 0 0 0 1.3 0C16.9 37.3 29 24.6 29 15 29 7.268 22.732 1 15 1z" fill="#0d9488" stroke="#115e59" stroke-width="2"/>
        <circle cx="15" cy="14.5" r="8.5" fill="#ffffff"/>
        <path d="M13.75 10.25h2.5v3h3v2.5h-3v3h-2.5v-3h-3v-2.5h3v-3z" fill="#0d9488"/>
      </svg>`,
      iconSize: [30, 40],
      iconAnchor: [15, 40],
      popupAnchor: [0, -36],
    });
  }
  return cachedPharmacyIcon;
}

export function getUserLocationMarkerIcon(): L.DivIcon {
  if (!cachedUserIcon) {
    cachedUserIcon = L.divIcon({
      className: 'medifind-user-pin',
      html: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#2563eb" fill-opacity="0.22"/>
        <circle cx="12" cy="12" r="6.5" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/>
      </svg>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      popupAnchor: [0, -12],
    });
  }
  return cachedUserIcon;
}

export function getOpenStreetMapDirectionsUrl(params: {
  origin?: LatLngPoint | null;
  destination: LatLngPoint;
  travelMode: 'DRIVING' | 'WALKING';
}): string {
  const { origin, destination, travelMode } = params;
  if (
    origin &&
    isValidCoordinate(origin.lat, origin.lng) &&
    isValidCoordinate(destination.lat, destination.lng)
  ) {
    const engine = travelMode === 'WALKING' ? 'fossgis_osrm_foot' : 'fossgis_osrm_car';
    return `https://www.openstreetmap.org/directions?engine=${engine}&route=${origin.lat}%2C${origin.lng}%3B${destination.lat}%2C${destination.lng}`;
  }
  return `https://www.openstreetmap.org/?mlat=${destination.lat}&mlon=${destination.lng}#map=16/${destination.lat}/${destination.lng}`;
}

const routeCache = new Map<string, ComputedOsmRoute>();
const MAX_ROUTE_CACHE = 50;

function makeRouteCacheKey(
  origin: LatLngPoint,
  destination: LatLngPoint,
  travelMode: 'DRIVING' | 'WALKING'
): string {
  return `${travelMode}:${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(
    4
  )},${destination.lng.toFixed(4)}`;
}

async function queryOsrmEndpoint(
  url: string,
  externalSignal?: AbortSignal
): Promise<ComputedOsmRoute | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6500);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timer);
      return null;
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    const coords = route?.geometry?.coordinates;
    if (data?.code !== 'Ok' || !Array.isArray(coords) || coords.length < 2) {
      return null;
    }

    const latLngCoords: Array<[number, number]> = [];
    for (const pair of coords) {
      if (Array.isArray(pair) && pair.length >= 2) {
        const lng = Number(pair[0]);
        const lat = Number(pair[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          latLngCoords.push([lat, lng]);
        }
      }
    }
    if (latLngCoords.length < 2) return null;

    const distanceKm =
      typeof route.distance === 'number'
        ? Math.round((route.distance / 1000) * 10) / 10
        : 0;
    const durationMin =
      typeof route.duration === 'number' ? Math.max(1, Math.round(route.duration / 60)) : 1;

    return {
      coordinates: latLngCoords,
      distanceKm,
      durationMin,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function fetchOsmRoadRoute(
  origin: LatLngPoint,
  destination: LatLngPoint,
  travelMode: 'DRIVING' | 'WALKING',
  signal?: AbortSignal
): Promise<ComputedOsmRoute | null> {
  if (
    !isValidCoordinate(origin.lat, origin.lng) ||
    !isValidCoordinate(destination.lat, destination.lng)
  ) {
    return null;
  }

  const cacheKey = makeRouteCacheKey(origin, destination, travelMode);
  const cached = routeCache.get(cacheKey);
  if (cached) return cached;

  const coordsPath = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
  const primaryUrl =
    travelMode === 'WALKING'
      ? `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coordsPath}`
      : `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsPath}`;

  let result = await queryOsrmEndpoint(primaryUrl, signal);
  if (!result && travelMode === 'DRIVING' && !signal?.aborted) {
    result = await queryOsrmEndpoint(
      `https://router.project-osrm.org/route/v1/driving/${coordsPath}`,
      signal
    );
  }

  if (result) {
    if (routeCache.size >= MAX_ROUTE_CACHE) {
      const oldestKey = routeCache.keys().next().value;
      if (oldestKey) routeCache.delete(oldestKey);
    }
    routeCache.set(cacheKey, result);
  }

  return result;
}
