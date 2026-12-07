import React, { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  Phone,
  MessageSquare,
  Navigation,
  Clock,
  ShieldCheck,
  Bookmark,
  Search,
  Package,
  AlertCircle,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { Pharmacy } from '../../types';
import { TAMIL_NADU_DISTRICTS, calculateDistanceKm } from '../../data/tamilNaduLocations';
import { isValidCoordinate } from '../../lib/osmMaps';
import { MapModal } from '../common/MapModal';
import { NearbyPharmaciesMap } from '../common/NearbyPharmaciesMap';
import { NearbyPharmacyItem } from '../../services/dataService';

interface NearbyPharmaciesProps {
  onRequireAuth?: () => void;
}

const PRESET_RADII = [1, 3, 5, 10, 15, 25];

export const NearbyPharmacies: React.FC<NearbyPharmaciesProps> = ({ onRequireAuth }) => {
  const {
    currentUser,
    pharmacies,
    inventory,
    userLocation,
    updateUserLocation,
    requestGpsLocation,
    fetchNearbyPharmaciesLive,
    savedPharmacyIds,
    toggleSavePharmacy,
  } = useDb();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState(
    userLocation.isGps ? '' : userLocation.district || ''
  );
  const [maxDistance, setMaxDistance] = useState<number>(10);
  const [selectedPharmacyForMap, setSelectedPharmacyForMap] = useState<Pharmacy | null>(null);
  const [showMap, setShowMap] = useState(true);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [nearbyItems, setNearbyItems] = useState<NearbyPharmacyItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (userLocation.isGps) {
      setSelectedDistrict('');
    } else if (userLocation.hasExplicitSelection) {
      setSelectedDistrict(userLocation.district);
    }
  }, [userLocation.district, userLocation.hasExplicitSelection, userLocation.isGps]);

  const loadNearby = useCallback(async () => {
    setIsLoading(true);
    try {
      const rows = await fetchNearbyPharmaciesLive({
        q: searchQuery.trim() || undefined,
        district: selectedDistrict || undefined,
        lat: userLocation.hasExplicitSelection ? userLocation.lat : undefined,
        lng: userLocation.hasExplicitSelection ? userLocation.lng : undefined,
        radiusKm: userLocation.hasExplicitSelection ? maxDistance : undefined,
      });
      setNearbyItems(rows);
    } catch (err: any) {
      setLocationNotice(err?.message || 'Unable to load nearby verified pharmacies.');
    } finally {
      setIsLoading(false);
    }
  }, [
    fetchNearbyPharmaciesLive,
    searchQuery,
    selectedDistrict,
    userLocation.hasExplicitSelection,
    userLocation.lat,
    userLocation.lng,
    maxDistance,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadNearby();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadNearby, pharmacies.length, inventory.length]);

  const mapPharmacies = nearbyItems.map((item) => ({
    ...item.pharmacy,
    distanceKm:
      item.distanceKm ??
      (userLocation.hasExplicitSelection && isValidCoordinate(item.pharmacy.lat, item.pharmacy.lng)
        ? calculateDistanceKm(userLocation.lat, userLocation.lng, item.pharmacy.lat, item.pharmacy.lng)
        : undefined),
    listedMedsCount: item.listedMedsCount,
    inStockCount: item.inStockCount,
  }));

  const handleBookmarkClick = async (pharmacyId: string) => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    try {
      await toggleSavePharmacy(pharmacyId);
    } catch (err: any) {
      setLocationNotice(err?.message || 'Unable to save pharmacy.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {locationNotice && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{locationNotice}</span>
          </div>
          <button
            onClick={() => setLocationNotice(null)}
            className="font-semibold text-amber-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Nearby Community Pharmacies
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Browse verified licensed pharmacies, view operating hours, inspect map locations, and verify stock before traveling.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={async () => {
                setLocationNotice(null);
                const gps = await requestGpsLocation();
                if (!gps.ok) {
                  setLocationNotice(
                    gps.message ||
                      'Location access was denied or unavailable. Please choose your district manually.'
                  );
                } else {
                  setSelectedDistrict('');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 font-semibold rounded-lg transition"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Use Current GPS</span>
            </button>
            <button
              onClick={() => setShowMap(!showMap)}
              className="px-3 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg transition"
            >
              {showMap ? 'Hide Map' : 'Show Map'}
            </button>
          </div>
        </div>

        {/* Filters bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by pharmacy name or locality..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-teal-600 text-xs"
            />
          </div>

          <div>
            <select
              value={selectedDistrict}
              onChange={(e) => {
                const dist = e.target.value;
                setSelectedDistrict(dist);
                const firstLoc =
                  TAMIL_NADU_DISTRICTS.find((d) => d.name === dist)?.popularLocalities[0] || '';
                updateUserLocation(dist, firstLoc);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              <option value="">All 38 Districts</option>
              {TAMIL_NADU_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-300">
            <span className="text-slate-500 whitespace-nowrap">Radius (km):</span>
            <input
              type="range"
              min="1"
              max="100"
              step="1"
              value={maxDistance}
              onChange={(e) => setMaxDistance(Number(e.target.value))}
              className="w-full accent-teal-600 cursor-pointer"
            />
            <input
              type="number"
              min="1"
              max="500"
              value={maxDistance}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val > 0) setMaxDistance(Math.min(500, val));
              }}
              aria-label="Custom search radius in kilometers"
              className="w-14 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-center font-bold text-teal-700 font-mono-numbers"
            />
          </div>
        </div>

        {/* Preset radius pills + active coordinate indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 font-medium mr-1">Quick Radius:</span>
            {PRESET_RADII.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setMaxDistance(km)}
                className={`px-2.5 py-1 rounded-md font-semibold font-mono-numbers border transition ${
                  maxDistance === km
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>

          <span className="text-slate-500 font-mono-numbers">
            {userLocation.hasExplicitSelection
              ? `${userLocation.isGps ? 'Live GPS' : userLocation.locality || userLocation.district}: ${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`
              : 'Showing all verified pharmacies'}
          </span>
        </div>
      </div>

      {/* Interactive OpenStreetMap */}
      {showMap && (
        <NearbyPharmaciesMap
          userLat={userLocation.lat}
          userLng={userLocation.lng}
          hasUserLocation={userLocation.hasExplicitSelection}
          isGpsLocation={userLocation.isGps}
          userLabel={
            userLocation.hasExplicitSelection
              ? `${userLocation.isGps ? 'Current GPS Location' : userLocation.locality || userLocation.district}`
              : 'No location selected'
          }
          pharmacies={mapPharmacies}
          onDirections={(ph) => setSelectedPharmacyForMap(ph)}
        />
      )}

      {/* Pharmacies List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {isLoading && nearbyItems.length === 0 ? (
          <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            Loading verified pharmacies...
          </div>
        ) : mapPharmacies.length > 0 ? (
          mapPharmacies.map((ph) => {
            const isSaved = savedPharmacyIds.includes(ph.id);

            return (
              <div
                key={ph.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:border-teal-300 transition p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{ph.name}</h3>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Verified
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {ph.fullAddress} · PIN: {ph.pincode}
                        </span>
                      </p>
                    </div>

                    <button
                      onClick={() => handleBookmarkClick(ph.id)}
                      className={`p-2 rounded-lg border transition ${
                        isSaved
                          ? 'border-amber-300 bg-amber-50 text-amber-700'
                          : 'border-slate-200 text-slate-400 hover:text-slate-600'
                      }`}
                      title={isSaved ? 'Bookmarked Pharmacy' : 'Save Pharmacy'}
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Drug License No:</span>
                      <span className="font-mono-numbers font-semibold text-slate-800">
                        {ph.drugLicenseNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Registered Pharmacist:</span>
                      <span className="text-slate-800 font-medium">
                        {ph.pharmacistName} ({ph.pharmacistRegNumber})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-md">
                        <Package className="w-3.5 h-3.5 text-teal-600" />
                        {ph.inStockCount} medicines in stock
                      </span>
                      <span className="text-slate-400 text-[11px]">({ph.listedMedsCount} listed)</span>
                    </div>

                    {ph.distanceKm !== undefined && (
                      <div className="font-bold text-teal-700 font-mono-numbers text-xs bg-slate-100 px-2.5 py-1 rounded-md">
                        {ph.distanceKm} km away
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{ph.openingHours}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <a
                    href={`tel:${ph.phone}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-600" />
                    <span>Call ({ph.contactNumber})</span>
                  </a>

                  {ph.whatsappNumber && (
                    <a
                      href={`https://wa.me/${ph.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                        `Hello ${ph.name}, I found your pharmacy on MediFind. I would like to inquire about medicine availability.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  <button
                    onClick={() => setSelectedPharmacyForMap(ph)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition shadow-xs"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Directions</span>
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <MapPin className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">
              No verified pharmacies found within this radius.
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              No verified pharmacies found within this radius. Try increasing your search radius.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setMaxDistance((prev) => Math.min(100, prev < 25 ? 25 : prev + 25))}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition"
              >
                Increase Search Radius
              </button>
              <button
                onClick={() => {
                  setMaxDistance(100);
                  setSearchQuery('');
                  setSelectedDistrict('');
                  updateUserLocation('', '');
                }}
                className="px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded-lg hover:bg-teal-700 transition"
              >
                Show All Tamil Nadu Pharmacies
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Directions Modal */}
      {selectedPharmacyForMap && (
        <MapModal
          pharmacy={selectedPharmacyForMap}
          onClose={() => setSelectedPharmacyForMap(null)}
        />
      )}
    </div>
  );
};
