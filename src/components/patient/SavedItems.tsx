import React, { useState } from 'react';
import { Store, Pill, Trash2, Navigation, ExternalLink, Lock } from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { MapModal } from '../common/MapModal';
import { Pharmacy } from '../../types';

interface SavedItemsProps {
  onNavigateToSearch: () => void;
  onRequireAuth?: () => void;
}

export const SavedItems: React.FC<SavedItemsProps> = ({
  onNavigateToSearch,
  onRequireAuth,
}) => {
  const {
    currentUser,
    savedPharmacyIds,
    savedMedicineIds,
    pharmacies,
    medicines,
    toggleSavePharmacy,
    toggleSaveMedicine,
  } = useDb();
  const [selectedPharmacyForMap, setSelectedPharmacyForMap] = useState<Pharmacy | null>(null);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Sign In to View Saved Items</h2>
          <p className="text-xs text-slate-500">
            Bookmark your preferred community pharmacies and recurring medicines in your customer account.
          </p>
          {onRequireAuth && (
            <button
              onClick={onRequireAuth}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl"
            >
              Sign In as Customer
            </button>
          )}
        </div>
      </div>
    );
  }

  const bookmarkedPharmacies = pharmacies.filter((p) => savedPharmacyIds.includes(p.id));
  const bookmarkedMedicines = medicines.filter((m) => savedMedicineIds.includes(m.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Saved Pharmacies &amp; Medicines
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Quickly access your frequent healthcare providers and regular prescriptions.
        </p>
      </div>

      {/* Saved Pharmacies */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <Store className="w-5 h-5 text-teal-600" />
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Saved Pharmacies ({bookmarkedPharmacies.length})
          </h2>
        </div>

        {bookmarkedPharmacies.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookmarkedPharmacies.map((ph) => (
              <div
                key={ph.id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex items-start justify-between gap-4 shadow-xs"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">{ph.name}</h3>
                  <p className="text-xs text-slate-500">{ph.fullAddress}</p>
                  <p className="text-xs text-slate-600 font-mono-numbers pt-1">
                    Phone: {ph.contactNumber} · Hours: {ph.openingHours}
                  </p>
                </div>

                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    onClick={() => setSelectedPharmacyForMap(ph)}
                    className="p-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition"
                    title="Directions"
                  >
                    <Navigation className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => toggleSavePharmacy(ph.id)}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition"
                    title="Remove from saved"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">No pharmacies bookmarked yet.</p>
        )}
      </div>

      {/* Saved Medicines */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <Pill className="w-5 h-5 text-teal-600" />
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Saved Medicines ({bookmarkedMedicines.length})
          </h2>
        </div>

        {bookmarkedMedicines.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bookmarkedMedicines.map((m) => (
              <div
                key={m.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between space-y-3 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{m.name}</h3>
                    <button
                      onClick={() => toggleSaveMedicine(m.id)}
                      className="text-rose-500 hover:text-rose-700"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    {m.genericName} · {m.strength}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">{m.composition}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="font-semibold text-slate-800 font-mono-numbers">
                    MRP: ₹{m.standardMrp.toFixed(2)}
                  </span>
                  <button
                    onClick={onNavigateToSearch}
                    className="text-teal-700 font-semibold hover:underline flex items-center gap-1"
                  >
                    <span>Check Availability</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">No medicines saved yet.</p>
        )}
      </div>

      {selectedPharmacyForMap && (
        <MapModal
          pharmacy={selectedPharmacyForMap}
          onClose={() => setSelectedPharmacyForMap(null)}
        />
      )}
    </div>
  );
};
