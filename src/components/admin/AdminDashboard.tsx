import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  FileText,
  Eye,
  PlusCircle,
  Edit2,
  Check,
  Lock,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { Pharmacy, Medicine, MedicineForm } from '../../types';
import { TAMIL_NADU_DISTRICTS } from '../../data/tamilNaduLocations';
import { getProtectedDocumentUrl } from '../../services/dataService';

export type AdminSection = 'verifications' | 'catalogue' | 'analytics' | 'complaints';

interface AdminDashboardProps {
  section?: AdminSection;
  onRequireAuth?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  section = 'verifications',
  onRequireAuth,
}) => {
  const {
    currentUser,
    currentRole,
    pharmacies,
    medicines,
    inventory,
    requests,
    complaints,
    searchLogs,
    approvePharmacy,
    rejectPharmacy,
    togglePharmacySuspension,
    addMedicineCatalog,
    updateMedicineCatalog,
    resolveComplaint,
  } = useDb();

  const [activeTab, setActiveTab] = useState<AdminSection>(section);

  useEffect(() => {
    setActiveTab(section);
  }, [section]);

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Verification inspection modal
  const [inspectingPharmacy, setInspectingPharmacy] = useState<Pharmacy | null>(null);
  const [approvalRemarks, setApprovalRemarks] = useState(
    'All statutory Form 20/21 documents verified under Tamil Nadu Drug Rules.'
  );
  const [isOpeningDoc, setIsOpeningDoc] = useState(false);

  // Catalogue edit modal
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [medName, setMedName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [composition, setComposition] = useState('');
  const [strength, setStrength] = useState('');
  const [form, setForm] = useState<MedicineForm>('tablet');
  const [manufacturer, setManufacturer] = useState('');
  const [prescriptionRequired, setPrescriptionRequired] = useState(false);
  const [standardMrp, setStandardMrp] = useState(50);
  const [category, setCategory] = useState('General Health');
  const [isSavingMed, setIsSavingMed] = useState(false);

  // Analytics computed strictly from live database state
  const liveTrendingSearches = useMemo(() => {
    const grouped: Record<string, { count: number; totalResults: number }> = {};
    for (const log of searchLogs) {
      const key = log.query.trim();
      if (!key) continue;
      if (!grouped[key]) grouped[key] = { count: 0, totalResults: 0 };
      grouped[key].count += 1;
      grouped[key].totalResults += log.resultsCount;
    }
    return Object.entries(grouped)
      .map(([term, stats]) => ({
        term,
        searches: stats.count,
        avgResults: Math.round((stats.totalResults / stats.count) * 10) / 10,
      }))
      .sort((a, b) => b.searches - a.searches)
      .slice(0, 10);
  }, [searchLogs]);

  if (!currentUser || currentRole !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Administrator Access Required</h2>
          <p className="text-xs text-slate-500">
            This oversight dashboard is restricted to authenticated platform administrators.
          </p>
          {onRequireAuth && (
            <button
              onClick={onRequireAuth}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl"
            >
              Sign In as Administrator
            </button>
          )}
        </div>
      </div>
    );
  }

  const pendingPharmacies = pharmacies.filter((p) => p.verificationStatus === 'pending');
  const verifiedPharmacies = pharmacies.filter((p) => p.verificationStatus === 'verified');
  const suspendedOrRejected = pharmacies.filter(
    (p) => p.verificationStatus === 'suspended' || p.verificationStatus === 'rejected'
  );

  const totalInStock = inventory.filter((i) => i.availabilityStatus === 'in_stock').length;
  const inStockPct = inventory.length > 0 ? Math.round((totalInStock / inventory.length) * 100) : 0;

  const districtDistribution = TAMIL_NADU_DISTRICTS.map((d) => {
    const count = pharmacies.filter(
      (p) => p.district.toLowerCase() === d.name.toLowerCase() && p.verificationStatus === 'verified'
    ).length;
    return { name: d.name, count };
  }).filter((d) => d.count > 0);

  const handleOpenLicenseDoc = (path?: string) => {
    if (!path) return;
    setIsOpeningDoc(true);
    setBanner(null);
    const url = getProtectedDocumentUrl(path);
    setIsOpeningDoc(false);
    if (!url) {
      setBanner({
        type: 'error',
        text: 'Unable to open license document from local document storage.',
      });
      return;
    }
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      setBanner({ type: 'error', text: 'Popup blocked. Allow popups to view the document.' });
    }
  };

  const handleOpenAddMedicine = () => {
    setEditingMedicine(null);
    setMedName('');
    setGenericName('');
    setComposition('');
    setStrength('');
    setForm('tablet');
    setManufacturer('');
    setPrescriptionRequired(false);
    setStandardMrp(50);
    setCategory('General Health');
    setIsCatalogModalOpen(true);
  };

  const handleOpenEditMedicine = (med: Medicine) => {
    setEditingMedicine(med);
    setMedName(med.name);
    setGenericName(med.genericName);
    setComposition(med.composition);
    setStrength(med.strength);
    setForm(med.form);
    setManufacturer(med.manufacturer);
    setPrescriptionRequired(med.prescriptionRequired);
    setStandardMrp(med.standardMrp);
    setCategory(med.category);
    setIsCatalogModalOpen(true);
  };

  const handleSaveMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !genericName.trim()) return;
    setBanner(null);
    setIsSavingMed(true);
    try {
      const payload = {
        name: medName.trim(),
        brandName: medName.trim(),
        genericName: genericName.trim(),
        composition: composition.trim(),
        strength: strength.trim(),
        form,
        manufacturer: manufacturer.trim(),
        prescriptionRequired,
        standardMrp: Number(standardMrp),
        category,
      };
      if (editingMedicine) {
        await updateMedicineCatalog(editingMedicine.id, payload);
        setBanner({ type: 'success', text: `Updated "${payload.name}" in master catalogue.` });
      } else {
        await addMedicineCatalog(payload);
        setBanner({ type: 'success', text: `Added "${payload.name}" to master catalogue.` });
      }
      setIsCatalogModalOpen(false);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to save medicine catalogue entry.' });
    } finally {
      setIsSavingMed(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            onClick={() => setBanner(null)}
            className="text-slate-500 hover:text-slate-800 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-teal-400" />
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              State Drug Administration &amp; Platform Oversight
            </h1>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Tamil Nadu Healthcare Portal · Regulating partner pharmacy licensures, master medicine catalogues, and patient consumer protection.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono-numbers">
          <span className="bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700">
            Admin: {currentUser.name}
          </span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Registered Pharmacies</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {pharmacies.length}
          </div>
          <span className="text-[11px] text-teal-600 font-medium">
            {verifiedPharmacies.length} Verified · {pendingPharmacies.length} Pending
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Master Catalogue Meds</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {medicines.length}
          </div>
          <span className="text-[11px] text-slate-500">
            {medicines.filter((m) => m.prescriptionRequired).length} Rx Controlled
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Total Live Listings</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {inventory.length}
          </div>
          <span className="text-[11px] text-emerald-600 font-medium">
            {totalInStock} In Stock ({inStockPct}%)
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Consumer Requests &amp; Logs</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {requests.length}
          </div>
          <span className="text-[11px] text-slate-500">
            {complaints.filter((c) => c.status === 'open').length} Open Grievances
          </span>
        </div>
      </div>

      {/* Admin Tab Selector */}
      <div className="flex flex-wrap items-center gap-1 bg-slate-200/70 p-1 rounded-xl w-fit text-xs font-semibold">
        <button
          onClick={() => setActiveTab('verifications')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'verifications'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Pharmacy Verifications ({pendingPharmacies.length})
        </button>
        <button
          onClick={() => setActiveTab('catalogue')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'catalogue'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Medicine Catalogue ({medicines.length})
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'analytics'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Analytics &amp; Search Trends
        </button>
        <button
          onClick={() => setActiveTab('complaints')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'complaints'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Grievances &amp; Complaints ({complaints.length})
        </button>
      </div>

      {/* Tab 1: Pharmacy Verifications */}
      {activeTab === 'verifications' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Pending Verification Applications ({pendingPharmacies.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Inspect drug licenses, uploaded certificates, and registered pharmacist credentials.
                </p>
              </div>
            </div>

            {pendingPharmacies.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {pendingPharmacies.map((ph) => (
                  <div
                    key={ph.id}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{ph.name}</span>
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-semibold px-2 py-0.5 rounded">
                          Action Required
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Owner: <strong>{ph.ownerName}</strong> · Phone: {ph.phone} · Locality:{' '}
                        {ph.locality}, {ph.district}
                      </p>
                      <p className="text-slate-500 font-mono-numbers">
                        Drug License:{' '}
                        <span className="font-semibold text-slate-700">{ph.drugLicenseNumber}</span> ·
                        Pharmacist: {ph.pharmacistName} ({ph.pharmacistRegNumber})
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setInspectingPharmacy(ph);
                          setApprovalRemarks(
                            'All statutory Form 20/21 documents verified under Tamil Nadu Drug Rules.'
                          );
                        }}
                        className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect &amp; Review</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-4">
                No pharmacy applications pending review right now.
              </p>
            )}
          </div>

          {/* Active Verified Pharmacies Directory */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Active Licensed Pharmacies ({verifiedPharmacies.length})
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Pharmacy Name</th>
                    <th className="py-2.5 px-3">District &amp; Locality</th>
                    <th className="py-2.5 px-3">License Number</th>
                    <th className="py-2.5 px-3">Pharmacist</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Oversight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {verifiedPharmacies.length > 0 ? (
                    verifiedPharmacies.map((ph) => (
                      <tr key={ph.id} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-bold text-slate-900">{ph.name}</td>
                        <td className="py-3 px-3 text-slate-600">
                          {ph.locality}, {ph.district}
                        </td>
                        <td className="py-3 px-3 font-mono-numbers">{ph.drugLicenseNumber}</td>
                        <td className="py-3 px-3 text-slate-700">{ph.pharmacistName}</td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                            <Check className="w-3 h-3 text-emerald-600" />
                            Verified
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={async () => {
                              try {
                                await togglePharmacySuspension(ph.id);
                                setBanner({
                                  type: 'success',
                                  text: `Suspended "${ph.name}" from public listings.`,
                                });
                              } catch (err: any) {
                                setBanner({ type: 'error', text: err?.message || 'Action failed.' });
                              }
                            }}
                            className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 hover:underline"
                          >
                            Suspend Account
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400 italic">
                        No verified pharmacies yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Suspended / Rejected Pharmacies */}
          {suspendedOrRejected.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Suspended &amp; Rejected Pharmacies ({suspendedOrRejected.length})
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {suspendedOrRejected.map((ph) => (
                  <div key={ph.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-slate-900">{ph.name}</span>
                      <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold uppercase">
                        {ph.verificationStatus}
                      </span>
                      <p className="text-slate-500 mt-0.5">
                        {ph.locality}, {ph.district} · {ph.verificationRemarks || 'No remarks'}
                      </p>
                    </div>
                    <button
                      onClick={async () => {
                        try {
                          await approvePharmacy(ph.id, 'Re-verified by Administrator');
                          setBanner({ type: 'success', text: `Restored "${ph.name}" to Verified.` });
                        } catch (err: any) {
                          setBanner({
                            type: 'error',
                            text: err?.message || `Unable to restore "${ph.name}".`,
                          });
                        }
                      }}
                      className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-lg"
                    >
                      Approve / Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Medicine Master Catalogue */}
      {activeTab === 'catalogue' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Official Medicine Master Catalogue ({medicines.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Standardized pharmaceutical index used by participating Tamil Nadu pharmacies.
              </p>
            </div>

            <button
              onClick={handleOpenAddMedicine}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl shadow-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add New Medicine Entry</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Brand &amp; Generic Name</th>
                  <th className="py-2.5 px-3">Composition &amp; Strength</th>
                  <th className="py-2.5 px-3">Dosage Form</th>
                  <th className="py-2.5 px-3">Rx Requirement</th>
                  <th className="py-2.5 px-3">Standard MRP</th>
                  <th className="py-2.5 px-3">Manufacturer</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.genericName}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-slate-800">{m.composition}</div>
                      <div className="text-[11px] text-slate-400">{m.strength}</div>
                    </td>
                    <td className="py-3 px-3 capitalize">{m.form}</td>
                    <td className="py-3 px-3">
                      {m.prescriptionRequired ? (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          Rx Required
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          OTC
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-numbers font-bold text-slate-900">
                      ₹{m.standardMrp.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{m.manufacturer}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => handleOpenEditMedicine(m)}
                        className="p-1 text-slate-500 hover:text-slate-800"
                        title="Edit entry"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Live Database Analytics & Search Trends */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Live Customer Search Queries</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Aggregated directly from verified search logs in PostgreSQL ({searchLogs.length} total queries recorded)
              </p>
            </div>

            {liveTrendingSearches.length > 0 ? (
              <div className="space-y-2.5">
                {liveTrendingSearches.map((s) => (
                  <div key={s.term} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                    <div>
                      <p className="font-bold text-slate-900">{s.term}</p>
                      <p className="text-[11px] text-slate-400 font-mono-numbers">
                        {s.searches} {s.searches === 1 ? 'query' : 'queries'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-bold text-teal-700 font-mono-numbers">
                        {s.avgResults} avg matches
                      </span>
                      <span className="block text-[10px] text-slate-400">Live inventory coverage</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 italic py-6 text-center">
                No search queries logged yet. Customer searches on the Search Medicines page are logged here automatically.
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">District-Wise Verified Coverage</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Verified pharmacies currently active across Tamil Nadu districts
              </p>
            </div>

            {districtDistribution.length > 0 ? (
              <div className="space-y-2">
                {districtDistribution.map((d) => (
                  <div key={d.name} className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="font-medium text-slate-800">{d.name}</span>
                    <div className="flex items-center gap-3">
                      <div className="w-32 bg-slate-100 rounded-full h-2 overflow-hidden hidden sm:block">
                        <div
                          className="bg-teal-600 h-2 rounded-full"
                          style={{ width: `${Math.min(100, d.count * 25)}%` }}
                        ></div>
                      </div>
                      <span className="font-bold text-slate-900 font-mono-numbers">
                        {d.count} {d.count === 1 ? 'pharmacy' : 'pharmacies'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 italic py-6 text-center">
                No verified pharmacies active across districts yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Complaints & Grievances */}
      {activeTab === 'complaints' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4 text-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900">Patient Feedback &amp; Grievances</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Reports regarding retail price discrepancies or inaccurate stock updates.
            </p>
          </div>

          {complaints.length > 0 ? (
            <div className="space-y-3">
              {complaints.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{c.subject}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          c.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.status.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono-numbers">
                      {new Date(c.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>

                  <p className="text-slate-600">
                    Reported by: <strong>{c.userName}</strong> against:{' '}
                    <strong>{c.pharmacyName || 'General'}</strong>
                  </p>
                  <p className="text-slate-700 italic">&ldquo;{c.description}&rdquo;</p>

                  {c.adminNotes && (
                    <p className="text-teal-800 text-[11px] bg-teal-50 p-2 rounded">
                      <strong>Admin Resolution:</strong> {c.adminNotes}
                    </p>
                  )}

                  {c.status !== 'resolved' && (
                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={async () => {
                          try {
                            await resolveComplaint(c.id);
                            setBanner({ type: 'success', text: 'Grievance marked as resolved.' });
                          } catch (err: any) {
                            setBanner({
                              type: 'error',
                              text: err?.message || 'Unable to resolve grievance.',
                            });
                          }
                        }}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs"
                      >
                        Mark as Investigated &amp; Resolved
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">No grievances logged.</p>
          )}
        </div>
      )}

      {/* Pharmacy Document Inspection Modal */}
      {inspectingPharmacy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Administrative License Inspection
              </h3>
              <button
                onClick={() => setInspectingPharmacy(null)}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">{inspectingPharmacy.name}</p>
                <p className="text-slate-600">
                  Owner: {inspectingPharmacy.ownerName} ({inspectingPharmacy.phone})
                </p>
                <p className="text-slate-600">
                  Address: {inspectingPharmacy.fullAddress}, {inspectingPharmacy.district} -{' '}
                  {inspectingPharmacy.pincode}
                </p>
                <p className="font-mono-numbers text-slate-800 pt-1">
                  Drug License: <strong>{inspectingPharmacy.drugLicenseNumber}</strong>
                </p>
                <p className="text-slate-700">
                  Pharmacist: <strong>{inspectingPharmacy.pharmacistName}</strong> (Reg No:{' '}
                  {inspectingPharmacy.pharmacistRegNumber})
                </p>
              </div>

              {/* Uploaded Certificate Preview / Signed URL */}
              <div className="border border-slate-200 rounded-xl p-4 bg-teal-50/50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-5 h-5 text-teal-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {inspectingPharmacy.licenseDocumentName || 'No license file uploaded'}
                    </p>
                    <p className="text-[11px] text-teal-700">
                      {inspectingPharmacy.licenseDocumentPath
                        ? 'Stored in private local document storage'
                        : 'Applicant registered without file attachment'}
                    </p>
                  </div>
                </div>

                {inspectingPharmacy.licenseDocumentPath ? (
                  <button
                    type="button"
                    disabled={isOpeningDoc}
                    onClick={() => handleOpenLicenseDoc(inspectingPharmacy.licenseDocumentPath)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-teal-300 text-teal-800 rounded font-semibold text-[11px] hover:bg-teal-100 shrink-0"
                  >
                    <span>{isOpeningDoc ? 'Loading...' : 'View Document'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                ) : (
                  <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded font-semibold text-[11px] shrink-0">
                    No File
                  </span>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Administrative Inspection Remarks
                </label>
                <textarea
                  rows={2}
                  value={approvalRemarks}
                  onChange={(e) => setApprovalRemarks(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await rejectPharmacy(
                        inspectingPharmacy.id,
                        approvalRemarks || 'License invalid or incomplete'
                      );
                      setBanner({
                        type: 'success',
                        text: `Rejected "${inspectingPharmacy.name}".`,
                      });
                      setInspectingPharmacy(null);
                    } catch (err: any) {
                      setBanner({ type: 'error', text: err?.message || 'Rejection failed.' });
                    }
                  }}
                  className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-lg"
                >
                  Reject Application
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await approvePharmacy(inspectingPharmacy.id, approvalRemarks);
                      setBanner({
                        type: 'success',
                        text: `Approved "${inspectingPharmacy.name}". It is now verified and publicly visible.`,
                      });
                      setInspectingPharmacy(null);
                    } catch (err: any) {
                      setBanner({ type: 'error', text: err?.message || 'Approval failed.' });
                    }
                  }}
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-lg shadow-xs"
                >
                  Approve &amp; Issue Verified Badge
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Catalogue Add / Edit Modal */}
      {isCatalogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingMedicine ? 'Edit Master Medicine' : 'Add New Medicine to Master Catalogue'}
              </h3>
              <button
                onClick={() => setIsCatalogModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveMedicine} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Brand Name</label>
                  <input
                    type="text"
                    required
                    value={medName}
                    onChange={(e) => setMedName(e.target.value)}
                    placeholder="e.g. Dolo 650"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Generic Name</label>
                  <input
                    type="text"
                    required
                    value={genericName}
                    onChange={(e) => setGenericName(e.target.value)}
                    placeholder="e.g. Paracetamol"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chemical Composition</label>
                <input
                  type="text"
                  required
                  value={composition}
                  onChange={(e) => setComposition(e.target.value)}
                  placeholder="e.g. Paracetamol IP 650 mg"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Strength</label>
                  <input
                    type="text"
                    required
                    value={strength}
                    onChange={(e) => setStrength(e.target.value)}
                    placeholder="650 mg"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Form</label>
                  <select
                    value={form}
                    onChange={(e) => setForm(e.target.value as MedicineForm)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="tablet">Tablet</option>
                    <option value="capsule">Capsule</option>
                    <option value="syrup">Syrup</option>
                    <option value="injection">Injection</option>
                    <option value="ointment">Ointment</option>
                    <option value="drops">Drops</option>
                    <option value="sachet">Sachet</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Standard MRP (₹)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={standardMrp}
                    onChange={(e) => setStandardMrp(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Manufacturer</label>
                <input
                  type="text"
                  required
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  placeholder="e.g. Micro Labs Ltd"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="rxReq"
                  checked={prescriptionRequired}
                  onChange={(e) => setPrescriptionRequired(e.target.checked)}
                  className="w-4 h-4 text-teal-600 rounded"
                />
                <label htmlFor="rxReq" className="font-semibold text-slate-800 cursor-pointer">
                  Prescription Required (Schedule H / H1 Drug)
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCatalogModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingMed}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold rounded-lg shadow-xs"
                >
                  {isSavingMed ? 'Saving...' : 'Save to Catalogue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
