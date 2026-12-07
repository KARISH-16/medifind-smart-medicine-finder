import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  MapPin,
  SlidersHorizontal,
  Navigation,
  Phone,
  MessageSquare,
  ShieldCheck,
  AlertTriangle,
  Bookmark,
  CheckCircle,
  HelpCircle,
  ChevronRight,
  Send,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { TAMIL_NADU_DISTRICTS } from '../../data/tamilNaduLocations';
import { AvailabilityStatus, EnrichedInventoryItem, Pharmacy } from '../../types';
import { APP_STRINGS } from '../../data/translations';
import { MapModal } from '../common/MapModal';
import { RequestModal } from './RequestModal';

interface MedicineSearchProps {
  onRequireAuth?: () => void;
}

const PRESET_RADII = [1, 3, 5, 10, 15, 25];

export const MedicineSearch: React.FC<MedicineSearchProps> = ({ onRequireAuth }) => {
  const {
    currentUser,
    medicines,
    inventory,
    userLocation,
    updateUserLocation,
    requestGpsLocation,
    searchMedicinesLive,
    savedMedicineIds,
    toggleSaveMedicine,
    logSearchQuery,
  } = useDb();

  // Search input & filters
  const [query, setQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState(
    userLocation.isGps ? '' : userLocation.district || ''
  );
  const [selectedLocality, setSelectedLocality] = useState(
    userLocation.isGps ? '' : userLocation.locality || ''
  );
  const [selectedPharmacyId, setSelectedPharmacyId] = useState('all');
  const [selectedForm, setSelectedForm] = useState('all');
  const [selectedAvailability, setSelectedAvailability] = useState<string>('all');
  const [maxDistance, setMaxDistance] = useState<number>(25);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [rxOnly, setRxOnly] = useState<'all' | 'rx' | 'otc'>('all');
  const [sortBy, setSortBy] = useState<'distance' | 'price' | 'updated'>('distance');
  const [showFilters, setShowFilters] = useState(false);
  const [autocompleteSuggestions, setAutocompleteSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [filteredResults, setFilteredResults] = useState<EnrichedInventoryItem[]>([]);
  const [verifiedPharmacies, setVerifiedPharmacies] = useState<Pharmacy[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Sync local filter controls if userLocation changes via GPS or profile selection
  useEffect(() => {
    if (userLocation.isGps) {
      setSelectedDistrict('');
      setSelectedLocality('');
    } else if (userLocation.hasExplicitSelection) {
      setSelectedDistrict(userLocation.district);
      setSelectedLocality(userLocation.locality);
    }
  }, [userLocation.district, userLocation.locality, userLocation.hasExplicitSelection, userLocation.isGps]);

  // Active Modals
  const [selectedPharmacyForMap, setSelectedPharmacyForMap] = useState<Pharmacy | null>(null);
  const [requestModalData, setRequestModalData] = useState<{
    medicineName: string;
    genericName?: string;
    targetPharmacy?: Pharmacy | null;
  } | null>(null);

  const executeLiveSearch = useCallback(async () => {
    setIsSearching(true);
    try {
      const data = await searchMedicinesLive({
        q: query.trim() || undefined,
        district: selectedDistrict || undefined,
        locality:
          selectedLocality && selectedLocality !== 'Current GPS Location'
            ? selectedLocality
            : undefined,
        pharmacyId: selectedPharmacyId,
        form: selectedForm,
        availability: selectedAvailability,
        rx: rxOnly,
        maxPrice: maxPrice.trim() || undefined,
        lat: userLocation.hasExplicitSelection ? userLocation.lat : undefined,
        lng: userLocation.hasExplicitSelection ? userLocation.lng : undefined,
        radiusKm: userLocation.hasExplicitSelection ? maxDistance : undefined,
        sortBy,
      });
      setFilteredResults(data.results);
      setVerifiedPharmacies(data.verifiedPharmacies);
    } catch (err: any) {
      setFeedbackBanner({ type: 'error', text: err?.message || 'Unable to search medicines.' });
    } finally {
      setIsSearching(false);
    }
  }, [
    searchMedicinesLive,
    query,
    selectedDistrict,
    selectedLocality,
    selectedPharmacyId,
    selectedForm,
    selectedAvailability,
    rxOnly,
    maxPrice,
    userLocation.hasExplicitSelection,
    userLocation.lat,
    userLocation.lng,
    maxDistance,
    sortBy,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void executeLiveSearch();
    }, 220);
    return () => clearTimeout(timer);
  }, [executeLiveSearch, inventory.length]);

  // Search suggestions from medicines catalogue
  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val.trim().length > 1) {
      const q = val.toLowerCase();
      const matched = medicines
        .filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.genericName.toLowerCase().includes(q) ||
            m.composition.toLowerCase().includes(q) ||
            m.brandName.toLowerCase().includes(q) ||
            m.strength.toLowerCase().includes(q)
        )
        .slice(0, 6)
        .map((m) => m.name);
      setAutocompleteSuggestions(matched);
      setShowSuggestions(matched.length > 0);
    } else {
      setShowSuggestions(false);
    }
  };

  // Debounced logging of search queries to PostgreSQL search analytics
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const timer = setTimeout(() => {
      logSearchQuery(
        trimmed,
        selectedDistrict || 'All Districts',
        selectedLocality,
        filteredResults.length
      ).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [query, selectedDistrict, selectedLocality, filteredResults.length, logSearchQuery]);

  const formatUpdateTime = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      return `${day}/${month}/${year} at ${time}`;
    } catch {
      return 'Recently verified';
    }
  };

  const getStatusBadge = (status: AvailabilityStatus, qty: number) => {
    switch (status) {
      case 'in_stock':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            {APP_STRINGS.inStock} · <span className="font-mono-numbers">{qty}</span> available
          </span>
        );
      case 'limited_stock':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-md">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            {APP_STRINGS.limitedStock} · <span className="font-mono-numbers">{qty}</span> left
          </span>
        );
      case 'out_of_stock':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200/80 px-2.5 py-1 rounded-md">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            {APP_STRINGS.outOfStock} · 0 units
          </span>
        );
      case 'unconfirmed':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md">
            <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
            {APP_STRINGS.unconfirmed}
          </span>
        );
    }
  };

  const handleBookmarkClick = async (medicineId: string) => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    try {
      await toggleSaveMedicine(medicineId);
    } catch (err: any) {
      setFeedbackBanner({ type: 'error', text: err?.message || 'Unable to update saved medicine.' });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {feedbackBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedbackBanner.text}</span>
          </div>
          <button
            onClick={() => setFeedbackBanner(null)}
            className="text-slate-500 hover:text-slate-800 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Search Hero Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Check Live Medicine Availability
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Search verified pharmacies across all 38 districts in Tamil Nadu by brand, generic name, salt composition, strength, or dosage form.
          </p>
        </div>

        {/* Primary Search Bar with Autocomplete */}
        <div className="relative">
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onFocus={() => query.trim().length > 1 && setShowSuggestions(true)}
                placeholder={APP_STRINGS.searchPlaceholder}
                className="w-full pl-10 pr-16 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:bg-white transition"
              />
              {query && (
                <button
                  onClick={() => {
                    setQuery('');
                    setShowSuggestions(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs px-1.5 py-0.5 rounded"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`inline-flex items-center justify-center gap-2 px-4 py-3 border rounded-xl text-xs font-semibold transition ${
                showFilters ||
                selectedDistrict !== '' ||
                selectedForm !== 'all' ||
                selectedAvailability !== 'all' ||
                selectedPharmacyId !== 'all' ||
                maxPrice !== ''
                  ? 'border-teal-600 text-teal-700 bg-teal-50'
                  : 'border-slate-300 text-slate-700 bg-white hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters &amp; Sorting</span>
            </button>
          </div>

          {/* Autocomplete Suggestions Dropdown */}
          {showSuggestions && autocompleteSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-40">
              <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Matching Medicines
              </div>
              {autocompleteSuggestions.map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setQuery(item);
                    setShowSuggestions(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-800 hover:bg-teal-50 hover:text-teal-900 flex items-center justify-between transition"
                >
                  <span className="font-medium">{item}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Location & Radius selector strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              District:
            </span>

            <select
              value={selectedDistrict}
              onChange={(e) => {
                const dist = e.target.value;
                setSelectedDistrict(dist);
                const firstLoc =
                  TAMIL_NADU_DISTRICTS.find((d) => d.name === dist)?.popularLocalities[0] || '';
                setSelectedLocality(firstLoc);
                updateUserLocation(dist, firstLoc);
              }}
              className="bg-slate-100 hover:bg-slate-200 border-none rounded-lg px-2.5 py-1 font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
            >
              <option value="">All 38 Districts</option>
              {TAMIL_NADU_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            {selectedDistrict && (
              <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto max-w-md">
                {TAMIL_NADU_DISTRICTS.find((d) => d.name === selectedDistrict)
                  ?.popularLocalities.slice(0, 4)
                  .map((loc) => (
                    <button
                      key={loc}
                      onClick={() => {
                        setSelectedLocality(loc);
                        updateUserLocation(selectedDistrict, loc);
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] transition ${
                        selectedLocality === loc
                          ? 'bg-teal-100 text-teal-800 font-semibold'
                          : 'text-slate-600 hover:text-slate-900 bg-slate-50'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
              </div>
            )}
          </div>

          <button
            onClick={async () => {
              setFeedbackBanner(null);
              const gps = await requestGpsLocation();
              if (!gps.ok) {
                setFeedbackBanner({
                  type: 'error',
                  text:
                    gps.message ||
                    'Location permission was denied or unavailable. Please choose your district manually.',
                });
              } else {
                setSelectedDistrict('');
                setSelectedLocality('');
              }
            }}
            className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-800 font-semibold text-xs py-1"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{APP_STRINGS.useCurrentLocation}</span>
          </button>
        </div>

        {/* Preset Radius Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 font-medium mr-1">Search Radius:</span>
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
            <div className="inline-flex items-center gap-1 ml-1">
              <input
                type="number"
                min="1"
                max="500"
                value={maxDistance}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) setMaxDistance(Math.min(500, val));
                }}
                aria-label="Custom search radius in km"
                className="w-14 px-1.5 py-1 bg-slate-50 border border-slate-300 rounded text-center font-bold text-teal-700 font-mono-numbers"
              />
              <span className="text-slate-500">km</span>
            </div>
          </div>

          {userLocation.hasExplicitSelection && (
            <span className="text-slate-500 font-mono-numbers">
              {userLocation.isGps ? 'Live GPS' : userLocation.locality || userLocation.district}:{' '}
              {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
            </span>
          )}
        </div>

        {/* Expanded Filters Drawer */}
        {showFilters && (
          <div className="pt-4 mt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {APP_STRINGS.filterByAvailability}
              </label>
              <select
                value={selectedAvailability}
                onChange={(e) => setSelectedAvailability(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="all">All Statuses</option>
                <option value="in_stock">In Stock Only</option>
                <option value="limited_stock">Limited Stock</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {APP_STRINGS.filterByForm}
              </label>
              <select
                value={selectedForm}
                onChange={(e) => setSelectedForm(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="all">All Dosage Forms</option>
                <option value="tablet">Tablets</option>
                <option value="capsule">Capsules</option>
                <option value="syrup">Syrup</option>
                <option value="injection">Injections</option>
                <option value="ointment">Ointments</option>
                <option value="drops">Drops</option>
                <option value="sachet">Sachets / ORS</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pharmacy Filter</label>
              <select
                value={selectedPharmacyId}
                onChange={(e) => setSelectedPharmacyId(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="all">All Verified Pharmacies</option>
                {verifiedPharmacies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.district})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Locality Filter</label>
              <input
                type="text"
                value={selectedLocality}
                onChange={(e) => setSelectedLocality(e.target.value)}
                placeholder="e.g. Tambaram, RS Puram"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Price (₹)</label>
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Any price"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono-numbers focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700">{APP_STRINGS.radiusKm}</label>
                <span className="font-bold text-teal-700 font-mono-numbers">{maxDistance} km</span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                step="1"
                value={maxDistance}
                onChange={(e) => setMaxDistance(Number(e.target.value))}
                className="w-full accent-teal-600 cursor-pointer"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Prescription Type</label>
              <select
                value={rxOnly}
                onChange={(e) => setRxOnly(e.target.value as 'all' | 'rx' | 'otc')}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="all">All (Rx &amp; OTC)</option>
                <option value="rx">Prescription Required (Rx)</option>
                <option value="otc">Over-the-Counter (OTC)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">{APP_STRINGS.sortBy}</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'distance' | 'price' | 'updated')}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="distance">{APP_STRINGS.sortDistance}</option>
                <option value="price">{APP_STRINGS.sortPrice}</option>
                <option value="updated">{APP_STRINGS.sortUpdated}</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900 text-sm font-mono-numbers">
            {filteredResults.length}
          </span>
          <span className="text-slate-500">
            {filteredResults.length === 1 ? 'medicine listing found' : 'medicine listings found'}{' '}
            in {selectedDistrict || 'all Tamil Nadu districts'}
            {isSearching ? ' · updating...' : ''}
          </span>
        </div>

        <button
          onClick={() => setRequestModalData({ medicineName: query || '' })}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1.5 rounded-lg transition"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Can&apos;t find your medicine? Request it from local pharmacies</span>
        </button>
      </div>

      {/* Results List */}
      {filteredResults.length > 0 ? (
        <div className="space-y-4">
          {filteredResults.map((item) => {
            const isSaved = savedMedicineIds.includes(item.medicineId);
            const discountPct =
              item.mrp > 0 ? Math.round(((item.mrp - item.listedPrice) / item.mrp) * 100) : 0;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:border-teal-300 transition p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                {/* Left: Medicine info */}
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 tracking-tight">
                      {item.medicine.name}
                    </h3>

                    <span className="text-xs text-slate-500 capitalize bg-slate-100 px-2 py-0.5 rounded font-medium">
                      {item.medicine.form} · {item.medicine.strength}
                    </span>

                    {item.medicine.prescriptionRequired ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                        Rx Prescription Required
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        <CheckCircle className="w-3 h-3 text-emerald-600" />
                        OTC
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div>
                      <span className="text-slate-400">Brand / Generic: </span>
                      <span className="font-medium text-slate-800">
                        {item.medicine.brandName} · {item.medicine.genericName}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Composition: </span>
                      <span className="text-slate-700">{item.medicine.composition}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Manufacturer: </span>
                      <span className="text-slate-700">{item.medicine.manufacturer}</span>
                    </div>
                  </div>

                  {/* Pharmacy attribution and distance */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <span>{item.pharmacy.name}</span>
                      {item.pharmacy.verificationStatus === 'verified' && (
                        <span title="Verified Pharmacy">
                          <ShieldCheck className="w-4 h-4 text-teal-600" />
                        </span>
                      )}
                    </div>
                    <span>
                      {item.pharmacy.fullAddress} ({item.pharmacy.locality}, {item.pharmacy.district})
                    </span>
                    {item.distanceKm !== undefined && (
                      <span className="font-semibold text-teal-700 font-mono-numbers">
                        {item.distanceKm} km away
                      </span>
                    )}
                    <span className="text-slate-400 text-[11px] font-mono-numbers">
                      Updated: {formatUpdateTime(item.lastUpdated)}
                    </span>
                  </div>
                </div>

                {/* Right: Availability, Pricing, and Action buttons */}
                <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end justify-between md:justify-center gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                  <div>{getStatusBadge(item.availabilityStatus, item.quantity)}</div>

                  <div className="text-left md:text-right">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-extrabold text-slate-900 font-mono-numbers">
                        ₹{item.listedPrice.toFixed(2)}
                      </span>
                      {item.mrp > item.listedPrice && (
                        <span className="text-xs text-slate-400 line-through font-mono-numbers">
                          MRP ₹{item.mrp.toFixed(2)}
                        </span>
                      )}
                    </div>
                    {discountPct > 0 && (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Save {discountPct}% at pharmacy
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${item.pharmacy.phone}`}
                      className="p-2 border border-slate-300 hover:border-slate-400 text-slate-700 rounded-lg hover:bg-slate-50 transition"
                      title="Call Pharmacy"
                    >
                      <Phone className="w-4 h-4" />
                    </a>

                    {item.pharmacy.whatsappNumber && (
                      <a
                        href={`https://wa.me/${item.pharmacy.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `Hello, I saw ${item.medicine.name} listed at ${item.pharmacy.name} on MediFind. Is it currently in stock?`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 border border-emerald-300 hover:border-emerald-400 text-emerald-700 rounded-lg hover:bg-emerald-50 transition"
                        title="Chat on WhatsApp"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </a>
                    )}

                    <button
                      onClick={() => setSelectedPharmacyForMap(item.pharmacy)}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-xs transition flex items-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Directions</span>
                    </button>

                    {item.availabilityStatus === 'out_of_stock' && (
                      <button
                        onClick={() =>
                          setRequestModalData({
                            medicineName: item.medicine.name,
                            genericName: item.medicine.genericName,
                            targetPharmacy: item.pharmacy,
                          })
                        }
                        className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
                      >
                        Request Restock
                      </button>
                    )}

                    <button
                      onClick={() => handleBookmarkClick(item.medicineId)}
                      className={`p-2 rounded-lg border transition ${
                        isSaved
                          ? 'border-amber-300 bg-amber-50 text-amber-700'
                          : 'border-slate-200 text-slate-400 hover:text-slate-600'
                      }`}
                      title={isSaved ? 'Bookmarked' : 'Save Medicine'}
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Search className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">No matching medicines found</h3>
            <p className="text-xs text-slate-500 mt-1">
              No active listings matched &ldquo;{query || 'your filters'}&rdquo; in{' '}
              {selectedDistrict || 'Tamil Nadu'} within {maxDistance} km. Try expanding your radius, clearing filters, or submitting a request to local pharmacies.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                setQuery('');
                setSelectedDistrict('');
                setSelectedLocality('');
                setSelectedPharmacyId('all');
                setSelectedForm('all');
                setSelectedAvailability('all');
                setMaxPrice('');
                setRxOnly('all');
                setMaxDistance(100);
                updateUserLocation('', '');
              }}
              className="px-4 py-2 border border-slate-300 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 transition"
            >
              Reset All Filters
            </button>
            <button
              onClick={() => setRequestModalData({ medicineName: query || '' })}
              className="px-4 py-2 bg-teal-600 text-xs font-semibold text-white rounded-lg hover:bg-teal-700 transition flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Availability Request</span>
            </button>
          </div>
        </div>
      )}

      {/* Map Directions Modal */}
      {selectedPharmacyForMap && (
        <MapModal
          pharmacy={selectedPharmacyForMap}
          onClose={() => setSelectedPharmacyForMap(null)}
        />
      )}

      {/* Medicine Availability Request Modal */}
      {requestModalData && (
        <RequestModal
          initialMedicineName={requestModalData.medicineName}
          initialGenericName={requestModalData.genericName}
          targetPharmacy={requestModalData.targetPharmacy}
          onClose={() => setRequestModalData(null)}
          onRequireCustomerAuth={onRequireAuth}
          onSuccess={() => {
            setRequestModalData(null);
            setFeedbackBanner({
              type: 'success',
              text: 'Your medicine availability request has been submitted to nearby pharmacies. Check "My Requests" for responses.',
            });
          }}
        />
      )}
    </div>
  );
};
