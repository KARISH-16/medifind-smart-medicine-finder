import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  XCircle,
  PlusCircle,
  Edit2,
  Trash2,
  Search,
  CheckCircle2,
  Phone,
  FileText,
  Send,
  History,
  Store,
  Navigation,
  Lock,
  ExternalLink,
  AlertCircle,
  LogOut,
  Upload,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { PharmacyInventory, MedicineForm } from '../../types';
import { TAMIL_NADU_DISTRICTS, getLocationCoordinates } from '../../data/tamilNaduLocations';
import { getProtectedDocumentUrl } from '../../services/dataService';

export type PharmacySection = 'dashboard' | 'inventory' | 'requests' | 'history' | 'profile';

interface PharmacyDashboardProps {
  section?: PharmacySection;
  onRequireAuth?: () => void;
  onSignedOut?: () => void;
}

export const PharmacyDashboard: React.FC<PharmacyDashboardProps> = ({
  section = 'dashboard',
  onRequireAuth,
  onSignedOut,
}) => {
  const {
    currentUser,
    currentRole,
    pharmacies,
    medicines,
    inventory,
    inventoryHistory,
    requests,
    responses,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    updateStockQuantity,
    bulkPreviewInventory,
    bulkImportInventory,
    respondToRequest,
    createPharmacyProfile,
    updatePharmacyProfile,
    updateOwnPassword,
    signOut,
  } = useDb();

  // Strictly match pharmacy owned by the authenticated pharmacy owner (NO fallback)
  const currentPharmacy = currentUser
    ? pharmacies.find((p) => p.ownerId === currentUser.id)
    : undefined;

  const mapSectionToTab = (
    sec: PharmacySection
  ): 'inventory' | 'requests' | 'alerts' | 'history' | 'profile' | 'bulk-upload' => {
    if (sec === 'requests') return 'requests';
    if (sec === 'history') return 'history';
    if (sec === 'profile') return 'profile';
    return 'inventory';
  };

  const [activeTab, setActiveTab] = useState<
    'inventory' | 'requests' | 'alerts' | 'history' | 'profile' | 'bulk-upload'
  >(() => mapSectionToTab(section));

  useEffect(() => {
    setActiveTab(mapSectionToTab(section));
  }, [section]);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      setConfirmSignOut(false);
      onSignedOut?.();
    } finally {
      setIsSigningOut(false);
    }
  };

  // Add / Edit Inventory Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PharmacyInventory | null>(null);
  const [entryMode, setEntryMode] = useState<'catalogue' | 'custom' | 'bulk'>('catalogue');
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>('');
  const [customMedName, setCustomMedName] = useState('');
  const [customGenericName, setCustomGenericName] = useState('');
  const [customComposition, setCustomComposition] = useState('');
  const [customStrength, setCustomStrength] = useState('');
  const [customForm, setCustomForm] = useState<MedicineForm>('tablet');
  const [customManufacturer, setCustomManufacturer] = useState('');
  const [customRxRequired, setCustomRxRequired] = useState(false);
  const [formQuantity, setFormQuantity] = useState<number>(20);
  const [formMrp, setFormMrp] = useState<number>(30);
  const [formListedPrice, setFormListedPrice] = useState<number>(27);
  const [formBatch, setFormBatch] = useState<string>('');
  const [formExpiry, setFormExpiry] = useState<string>('2027-12');
  const [formThreshold, setFormThreshold] = useState<number>(5);
  const [isSavingInventory, setIsSavingInventory] = useState(false);

  // Bulk upload state
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [defaultAction, setDefaultAction] = useState<string>('ADD');
  const [previewData, setPreviewData] = useState<any | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<any | null>(null);
  const [modalBulkError, setModalBulkError] = useState<string | null>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Respond to customer request state
  const [replyingRequestId, setReplyingRequestId] = useState<string | null>(null);
  const [replyStatus, setReplyStatus] = useState<'accepted' | 'rejected' | 'available'>('accepted');
  const [replyPrice, setReplyPrice] = useState<number>(100);
  const [replyTime, setReplyTime] = useState<string>('Available immediately for counter pickup');
  const [replyNotes, setReplyNotes] = useState<string>(
    'Please bring valid physical prescription for pharmacist verification.'
  );
  const [isSendingReply, setIsSendingReply] = useState(false);

  // Editable Pharmacy Profile form state
  const [profName, setProfName] = useState('');
  const [profContact, setProfContact] = useState('');
  const [profWhatsapp, setProfWhatsapp] = useState('');
  const [profHours, setProfHours] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [profDistrict, setProfDistrict] = useState('Chennai');
  const [profLocality, setProfLocality] = useState('');
  const [profPincode, setProfPincode] = useState('');
  const [profLat, setProfLat] = useState('13.0827');
  const [profLng, setProfLng] = useState('80.2707');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Inline setup state if pharmacy owner has no pharmacy row yet
  const [setupStoreName, setSetupStoreName] = useState('');
  const [setupOwnerName, setSetupOwnerName] = useState(currentUser?.name || '');
  const [setupContact, setSetupContact] = useState(currentUser?.phone || '+91');
  const [setupDrugLicense, setSetupDrugLicense] = useState('');
  const [setupPharmacistName, setSetupPharmacistName] = useState('');
  const [setupPharmacistReg, setSetupPharmacistReg] = useState('');
  const [setupAddress, setSetupAddress] = useState('');
  const [setupDistrict, setSetupDistrict] = useState(currentUser?.district || 'Chennai');
  const [setupLocality, setSetupLocality] = useState(currentUser?.locality || '');
  const [setupPincode, setSetupPincode] = useState('');
  const [setupLat, setSetupLat] = useState('13.0827');
  const [setupLng, setSetupLng] = useState('80.2707');
  const [setupHours, setSetupHours] = useState('08:30 AM - 10:30 PM (All Days)');
  const [setupLicenseFile, setSetupLicenseFile] = useState<File | null>(null);
  const [isCreatingPharmacy, setIsCreatingPharmacy] = useState(false);

  useEffect(() => {
    if (!currentPharmacy) return;
    setProfName(currentPharmacy.name);
    setProfContact(currentPharmacy.contactNumber);
    setProfWhatsapp(currentPharmacy.whatsappNumber || '');
    setProfHours(currentPharmacy.openingHours);
    setProfAddress(currentPharmacy.fullAddress);
    setProfDistrict(currentPharmacy.district);
    setProfLocality(currentPharmacy.locality);
    setProfPincode(currentPharmacy.pincode);
    setProfLat(String(currentPharmacy.lat));
    setProfLng(String(currentPharmacy.lng));
  }, [currentPharmacy]);

  if (!currentUser || currentRole !== 'pharmacy') {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Pharmacy Owner Portal</h2>
          <p className="text-xs text-slate-500">
            Please sign in with a licensed Pharmacy Owner account to manage store inventory, stock audit history, and customer requests.
          </p>
          {onRequireAuth && (
            <button
              onClick={onRequireAuth}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl"
            >
              Sign In to Pharmacy Portal
            </button>
          )}
        </div>
      </div>
    );
  }

  // If authenticated pharmacy owner hasn't completed pharmacy profile setup yet
  if (!currentPharmacy) {
    const handleCompleteSetup = async (e: React.FormEvent) => {
      e.preventDefault();
      setBanner(null);
      setIsCreatingPharmacy(true);
      try {
        await createPharmacyProfile({
          name: setupStoreName,
          ownerName: setupOwnerName || currentUser.name,
          email: currentUser.email,
          phone: currentUser.phone,
          contactNumber: setupContact || currentUser.phone,
          whatsappNumber: setupContact || currentUser.phone,
          fullAddress: setupAddress,
          district: setupDistrict,
          locality: setupLocality,
          pincode: setupPincode,
          lat: Number(setupLat) || 13.0827,
          lng: Number(setupLng) || 80.2707,
          drugLicenseNumber: setupDrugLicense,
          pharmacistName: setupPharmacistName,
          pharmacistRegNumber: setupPharmacistReg,
          openingHours: setupHours,
          licenseFile: setupLicenseFile,
        });
        setBanner({
          type: 'success',
          text: 'Pharmacy profile created and submitted for administrative verification.',
        });
      } catch (err: any) {
        setBanner({ type: 'error', text: err?.message || 'Failed to create pharmacy profile.' });
      } finally {
        setIsCreatingPharmacy(false);
      }
    };

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6 text-xs">
        {banner && (
          <div
            className={`p-3 rounded-xl border flex items-center gap-2 ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{banner.text}</span>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900">
                  Complete Your Pharmacy Profile
                </h1>
                <p className="text-slate-500">
                  Submit your Drug License and store location to appear on MediFind once verified.
                </p>
              </div>
            </div>
            {confirmSignOut ? (
              <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
                <span className="text-rose-800 font-semibold">Sign out?</span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold rounded-lg"
                >
                  {isSigningOut ? 'Signing out...' : 'Confirm Sign Out'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(false)}
                  className="px-2 py-1 border border-slate-300 bg-white text-slate-700 font-medium rounded-lg"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSignOut(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-xl transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            )}
          </div>

          <form onSubmit={handleCompleteSetup} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pharmacy Name *</label>
                <input
                  type="text"
                  required
                  value={setupStoreName}
                  onChange={(e) => setSetupStoreName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Owner Name *</label>
                <input
                  type="text"
                  required
                  value={setupOwnerName}
                  onChange={(e) => setSetupOwnerName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Drug License No *</label>
                <input
                  type="text"
                  required
                  value={setupDrugLicense}
                  onChange={(e) => setSetupDrugLicense(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pharmacist Name *</label>
                <input
                  type="text"
                  required
                  value={setupPharmacistName}
                  onChange={(e) => setSetupPharmacistName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pharmacist Reg No *</label>
                <input
                  type="text"
                  required
                  value={setupPharmacistReg}
                  onChange={(e) => setSetupPharmacistReg(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Store Address *</label>
              <input
                type="text"
                required
                value={setupAddress}
                onChange={(e) => setSetupAddress(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">District *</label>
                <select
                  value={setupDistrict}
                  onChange={(e) => {
                    setSetupDistrict(e.target.value);
                    const c = getLocationCoordinates(e.target.value);
                    setSetupLat(String(c.lat));
                    setSetupLng(String(c.lng));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {TAMIL_NADU_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Locality *</label>
                <input
                  type="text"
                  required
                  value={setupLocality}
                  onChange={(e) => setSetupLocality(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PIN Code *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={setupPincode}
                  onChange={(e) => setSetupPincode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Contact Phone *</label>
                <input
                  type="text"
                  required
                  value={setupContact}
                  onChange={(e) => setSetupContact(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Opening Hours *</label>
                <input
                  type="text"
                  required
                  value={setupHours}
                  onChange={(e) => setSetupHours(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">License Document</label>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(e) => setSetupLicenseFile(e.target.files?.[0] || null)}
                  className="w-full text-[11px]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreatingPharmacy}
              className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold rounded-xl"
            >
              {isCreatingPharmacy ? 'Submitting...' : 'Submit Pharmacy for Verification'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Scoped pharmacy inventory, history, and requests
  const pharmacyInventory = inventory.filter((i) => i.pharmacyId === currentPharmacy.id);
  const inStockItems = pharmacyInventory.filter((i) => i.availabilityStatus === 'in_stock');
  const lowStockItems = pharmacyInventory.filter((i) => i.availabilityStatus === 'limited_stock');
  const outOfStockItems = pharmacyInventory.filter((i) => i.availabilityStatus === 'out_of_stock');

  const pharmacyHistory = inventoryHistory.filter((h) => h.pharmacyId === currentPharmacy.id);

  const pharmacyRequests = requests.filter(
    (r) =>
      r.targetPharmacyId === currentPharmacy.id ||
      (!r.targetPharmacyId &&
        r.preferredDistrict.toLowerCase() === currentPharmacy.district.toLowerCase())
  );

  const filteredInventory = pharmacyInventory.filter((item) => {
    const med = medicines.find((m) => m.id === item.medicineId);
    if (!med) return false;
    if (filterStatus !== 'all' && item.availabilityStatus !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        med.name.toLowerCase().includes(q) ||
        med.genericName.toLowerCase().includes(q) ||
        item.batchNumber.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleOpenAddModal = () => {
    setEditingItem(null);
    const firstMed = medicines[0];
    setEntryMode(firstMed ? 'catalogue' : 'custom');
    setSelectedMedicineId(firstMed ? firstMed.id : '');
    setCustomMedName('');
    setCustomGenericName('');
    setCustomComposition('');
    setCustomStrength('');
    setCustomForm('tablet');
    setCustomManufacturer('');
    setCustomRxRequired(false);
    setFormQuantity(25);
    setFormMrp(firstMed ? firstMed.standardMrp : 30);
    setFormListedPrice(firstMed ? Math.round(firstMed.standardMrp * 0.9 * 100) / 100 : 27);
    setFormBatch('');
    setFormExpiry('2027-12');
    setFormThreshold(5);
    setIsEditModalOpen(true);
  };

  const handleOpenEditModal = (item: PharmacyInventory) => {
    setEditingItem(item);
    setEntryMode('catalogue');
    setSelectedMedicineId(item.medicineId);
    setFormQuantity(item.quantity);
    setFormMrp(item.mrp);
    setFormListedPrice(item.listedPrice);
    setFormBatch(item.batchNumber);
    setFormExpiry(item.expiryDate);
    setFormThreshold(item.lowStockThreshold || 5);
    setIsEditModalOpen(true);
  };

  const handleSaveInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem && entryMode === 'catalogue' && !selectedMedicineId) return;
    if (!editingItem && entryMode === 'custom' && (!customMedName.trim() || !customGenericName.trim())) {
      setBanner({ type: 'error', text: 'Medicine Name and Generic Name are required.' });
      return;
    }
    setBanner(null);
    setIsSavingInventory(true);
    try {
      if (editingItem) {
        await updateInventoryItem(editingItem.id, {
          quantity: Number(formQuantity),
          mrp: Number(formMrp),
          listedPrice: Number(formListedPrice),
          batchNumber: formBatch,
          expiryDate: formExpiry,
          lowStockThreshold: Number(formThreshold),
        });
        setBanner({ type: 'success', text: 'Inventory listing updated successfully.' });
      } else if (entryMode === 'custom') {
        await addInventoryItem({
          pharmacyId: currentPharmacy.id,
          customMedicine: {
            name: customMedName.trim(),
            brandName: customMedName.trim(),
            genericName: customGenericName.trim(),
            composition: customComposition.trim() || customGenericName.trim(),
            strength: customStrength.trim() || 'Standard',
            form: customForm,
            manufacturer: customManufacturer.trim() || 'Standard Pharma',
            prescriptionRequired: customRxRequired,
            standardMrp: Number(formMrp),
          },
          quantity: Number(formQuantity),
          mrp: Number(formMrp),
          listedPrice: Number(formListedPrice),
          batchNumber: formBatch,
          expiryDate: formExpiry,
          lowStockThreshold: Number(formThreshold),
        });
        setBanner({ type: 'success', text: 'Custom medicine added to inventory.' });
      } else {
        await addInventoryItem({
          pharmacyId: currentPharmacy.id,
          medicineId: selectedMedicineId,
          quantity: Number(formQuantity),
          mrp: Number(formMrp),
          listedPrice: Number(formListedPrice),
          batchNumber: formBatch,
          expiryDate: formExpiry,
          lowStockThreshold: Number(formThreshold),
        });
        setBanner({ type: 'success', text: 'New medicine listing added to inventory.' });
      }
      setIsEditModalOpen(false);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to save inventory item.' });
    } finally {
      setIsSavingInventory(false);
    }
  };

  const handleQuickStockChange = async (
    id: string,
    newQty: number,
    updateType: 'restock' | 'dispense' | 'correction',
    notes?: string
  ) => {
    setBanner(null);
    try {
      await updateStockQuantity(id, newQty, updateType, notes);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Unable to update stock count.' });
    }
  };

  const handleSendResponse = async (requestId: string) => {
    setBanner(null);
    setIsSendingReply(true);
    try {
      await respondToRequest({
        requestId,
        pharmacyId: currentPharmacy.id,
        status: replyStatus,
        quotedPrice: Number(replyPrice),
        estimatedAvailabilityTime: replyTime,
        notes: replyNotes,
      });
      setReplyingRequestId(null);
      setBanner({ type: 'success', text: 'Response transmitted to patient successfully.' });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to transmit response.' });
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleSavePharmacyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setIsSavingProfile(true);
    try {
      await updatePharmacyProfile(currentPharmacy.id, {
        name: profName.trim(),
        contactNumber: profContact.trim(),
        whatsappNumber: profWhatsapp.trim(),
        openingHours: profHours.trim(),
        fullAddress: profAddress.trim(),
        district: profDistrict,
        locality: profLocality.trim(),
        pincode: profPincode.trim(),
        lat: Number(profLat) || currentPharmacy.lat,
        lng: Number(profLng) || currentPharmacy.lng,
      });
      setBanner({ type: 'success', text: 'Pharmacy profile saved successfully.' });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update pharmacy profile.' });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleOpenPrescription = (path: string) => {
    setBanner(null);
    const url = getProtectedDocumentUrl(path);
    if (!url) {
      setBanner({ type: 'error', text: 'Unable to open prescription link.' });
      return;
    }
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      setBanner({ type: 'error', text: 'Popup blocked. Allow popups to view the prescription.' });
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

      {/* Verification Status Notice */}
      {currentPharmacy.verificationStatus !== 'verified' && (
        <div
          className={`rounded-xl border p-4 text-xs flex items-start gap-2.5 ${
            currentPharmacy.verificationStatus === 'pending'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {currentPharmacy.verificationStatus === 'pending'
                ? 'Verification Pending Administrative Review'
                : `Account Status: ${currentPharmacy.verificationStatus.toUpperCase()}`}
            </p>
            <p className="mt-0.5">
              {currentPharmacy.verificationStatus === 'pending'
                ? 'Your pharmacy and inventory will become visible in patient searches once an administrator verifies your Form 20/21 Drug License.'
                : currentPharmacy.verificationRemarks ||
                  'Please review your license remarks or contact administration.'}
            </p>
          </div>
        </div>
      )}

      {/* Pharmacy Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {currentPharmacy.name}
            </h1>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded ${
                currentPharmacy.verificationStatus === 'verified'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : currentPharmacy.verificationStatus === 'pending'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {currentPharmacy.verificationStatus === 'verified'
                ? 'Verified Licensed Pharmacy'
                : currentPharmacy.verificationStatus === 'pending'
                ? 'Pending Admin Verification'
                : currentPharmacy.verificationStatus.toUpperCase()}
            </span>
          </div>

          <p className="text-xs text-slate-500 mt-1">
            DL No:{' '}
            <span className="font-mono-numbers font-medium text-slate-700">
              {currentPharmacy.drugLicenseNumber}
            </span>{' '}
            · Pharmacist:{' '}
            <span className="font-medium text-slate-700">{currentPharmacy.pharmacistName}</span> ·{' '}
            {currentPharmacy.locality}, {currentPharmacy.district}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Medicine Listing</span>
          </button>
          <button
            onClick={() => setActiveTab('bulk-upload')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <Upload className="w-4 h-4" />
            <span>Bulk Upload Excel</span>
          </button>
          {confirmSignOut ? (
            <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
              <span className="text-rose-800 font-semibold">Sign out?</span>
              <button
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold rounded-lg"
              >
                {isSigningOut ? 'Signing out...' : 'Confirm Sign Out'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmSignOut(false)}
                className="px-2 py-1 border border-slate-300 bg-white text-slate-700 font-medium rounded-lg"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmSignOut(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-xl transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Total Listed</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {pharmacyInventory.length}
          </div>
          <span className="text-[11px] text-slate-400">Active batches</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-emerald-700">In Stock</span>
          <div className="text-2xl font-black text-emerald-700 mt-1 font-mono-numbers">
            {inStockItems.length}
          </div>
          <span className="text-[11px] text-emerald-600 font-medium">Ready to dispense</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-amber-700">Limited Stock</span>
          <div className="text-2xl font-black text-amber-700 mt-1 font-mono-numbers">
            {lowStockItems.length}
          </div>
          <span className="text-[11px] text-amber-600 font-medium">Restock suggested</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-rose-700">Out of Stock</span>
          <div className="text-2xl font-black text-rose-700 mt-1 font-mono-numbers">
            {outOfStockItems.length}
          </div>
          <span className="text-[11px] text-rose-600 font-medium">0 quantity</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-teal-700">Customer Requests</span>
          <div className="text-2xl font-black text-teal-700 mt-1 font-mono-numbers">
            {pharmacyRequests.length}
          </div>
          <span className="text-[11px] text-teal-600 font-medium">District demand</span>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="flex flex-wrap items-center gap-1 bg-slate-200/70 p-1 rounded-xl w-fit text-xs font-semibold">
        <button
          onClick={() => setActiveTab('inventory')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'inventory'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Inventory ({pharmacyInventory.length})
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'requests'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Patient Requests ({pharmacyRequests.length})
        </button>
        <button
          onClick={() => setActiveTab('alerts')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'alerts'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Restock Alerts ({lowStockItems.length + outOfStockItems.length})
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'history'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Stock History ({pharmacyHistory.length})
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'profile'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Pharmacy Profile
        </button>
        <button
          onClick={() => setActiveTab('bulk-upload')}
          className={`px-4 py-2 rounded-lg transition ${
            activeTab === 'bulk-upload'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Bulk Upload Inventory
        </button>
      </div>

      {/* Tab 1: Inventory Table */}
      {activeTab === 'inventory' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search inventory by medicine or batch..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-teal-600 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-700"
              >
                <option value="all">All Availability Statuses</option>
                <option value="in_stock">In Stock</option>
                <option value="limited_stock">Limited Stock</option>
                <option value="out_of_stock">Out of Stock (0)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Medicine Details</th>
                  <th className="py-3 px-4">Batch / Expiry</th>
                  <th className="py-3 px-4">Pricing (₹)</th>
                  <th className="py-3 px-4">Quantity Stepper</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInventory.length > 0 ? (
                  filteredInventory.map((item) => {
                    const med = medicines.find((m) => m.id === item.medicineId);
                    if (!med) return null;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{med.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {med.genericName} · {med.strength} · {med.form}
                          </div>
                        </td>

                        <td className="py-3 px-4 font-mono-numbers">
                          <div className="font-medium text-slate-800">{item.batchNumber}</div>
                          <div className="text-[11px] text-slate-400">Exp: {item.expiryDate}</div>
                        </td>

                        <td className="py-3 px-4 font-mono-numbers">
                          <div className="font-bold text-slate-900">₹{item.listedPrice.toFixed(2)}</div>
                          <div className="text-[11px] text-slate-400 line-through">
                            MRP: ₹{item.mrp.toFixed(2)}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 font-mono-numbers">
                            <button
                              onClick={() =>
                                handleQuickStockChange(
                                  item.id,
                                  Math.max(0, item.quantity - 1),
                                  'dispense',
                                  'Quick counter decrement'
                                )
                              }
                              className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition"
                            >
                              -
                            </button>
                            <span className="w-10 text-center font-bold text-slate-800">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() =>
                                handleQuickStockChange(
                                  item.id,
                                  item.quantity + 1,
                                  'restock',
                                  'Quick counter increment'
                                )
                              }
                              className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition"
                            >
                              +
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                              item.availabilityStatus === 'in_stock'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : item.availabilityStatus === 'limited_stock'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-rose-50 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {item.availabilityStatus === 'in_stock'
                              ? 'In Stock'
                              : item.availabilityStatus === 'limited_stock'
                              ? 'Limited Stock'
                              : 'Out of Stock'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-slate-400 font-mono-numbers text-[11px]">
                          {new Date(item.lastUpdated).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditModal(item)}
                              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded"
                              title="Edit item"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === item.id ? (
                              <>
                                <button
                                  onClick={async () => {
                                    setBanner(null);
                                    try {
                                      await deleteInventoryItem(item.id);
                                      setConfirmDeleteId(null);
                                      setBanner({
                                        type: 'success',
                                        text: 'Inventory listing deactivated.',
                                      });
                                    } catch (err: any) {
                                      setBanner({
                                        type: 'error',
                                        text: err?.message || 'Failed to deactivate listing.',
                                      });
                                    }
                                  }}
                                  className="px-2 py-1 bg-rose-600 text-white rounded text-[11px] font-semibold"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-1 border border-slate-300 text-slate-600 rounded text-[11px]"
                                >
                                  No
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded"
                                title="Deactivate listing"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No matching medicines in inventory. Click &ldquo;Add Medicine Listing&rdquo; to publish stock.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Customer Requests */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {pharmacyRequests.length > 0 ? (
            pharmacyRequests.map((req) => {
              const myResponse = responses.find(
                (r) => r.requestId === req.id && r.pharmacyId === currentPharmacy.id
              );

              return (
                <div
                  key={req.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{req.medicineName}</h3>
                        <span className="font-mono-numbers bg-slate-100 px-2 py-0.5 rounded font-medium text-slate-700">
                          Qty: {req.quantity} {req.form}
                        </span>
                      </div>
                      <p className="text-slate-500 mt-0.5">
                        Patient: <span className="font-semibold text-slate-800">{req.patientName}</span> ·
                        Locality:{' '}
                        <span className="text-slate-700 font-medium">
                          {req.preferredLocality}, {req.preferredDistrict}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${req.patientPhone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call Patient</span>
                      </a>
                    </div>
                  </div>

                  {req.prescriptionUploaded && (
                    <div className="bg-teal-50 border border-teal-200/80 p-3 rounded-xl flex items-center justify-between gap-2 text-teal-900">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>
                          Prescription Attached: <strong>{req.prescriptionFileName || 'Prescription'}</strong>
                        </span>
                      </div>
                      {req.prescriptionFilePath && (
                        <button
                          type="button"
                          onClick={() => handleOpenPrescription(req.prescriptionFilePath!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-teal-300 rounded font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          <span>Inspect File</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {req.notes && (
                    <p className="text-slate-600 bg-slate-50 p-3 rounded-xl italic">
                      &ldquo;{req.notes}&rdquo;
                    </p>
                  )}

                  {myResponse ? (
                    <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl space-y-1">
                      <div className="flex items-center gap-2 font-bold text-emerald-900">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>You responded: {myResponse.status.toUpperCase()}</span>
                      </div>
                      <p className="text-slate-700 font-mono-numbers">
                        Quoted: ₹{myResponse.quotedPrice?.toFixed(2)} · {myResponse.estimatedAvailabilityTime}
                      </p>
                      {myResponse.notes && (
                        <p className="text-slate-500 text-[11px]">Note sent: &ldquo;{myResponse.notes}&rdquo;</p>
                      )}
                    </div>
                  ) : replyingRequestId === req.id ? (
                    <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
                      <h4 className="font-bold text-slate-900">Respond to Patient Inquiry</h4>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-slate-600 font-semibold mb-1">Status</label>
                          <select
                            value={replyStatus}
                            onChange={(e) =>
                              setReplyStatus(e.target.value as 'accepted' | 'rejected' | 'available')
                            }
                            className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="accepted">Accepted / Sourced</option>
                            <option value="available">Already Available in Store</option>
                            <option value="rejected">Unavailable / Cannot Source</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-600 font-semibold mb-1">Quoted Price (₹)</label>
                          <input
                            type="number"
                            value={replyPrice}
                            onChange={(e) => setReplyPrice(Number(e.target.value))}
                            className="w-full p-2 bg-white border border-slate-300 rounded-lg font-mono-numbers"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">
                          Estimated Collection Time
                        </label>
                        <input
                          type="text"
                          value={replyTime}
                          onChange={(e) => setReplyTime(e.target.value)}
                          placeholder="e.g. Ready today by 4:00 PM"
                          className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">Note for Patient</label>
                        <input
                          type="text"
                          value={replyNotes}
                          onChange={(e) => setReplyNotes(e.target.value)}
                          className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleSendResponse(req.id)}
                          disabled={isSendingReply}
                          className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold rounded-lg shadow-xs"
                        >
                          {isSendingReply ? 'Sending...' : 'Send Response to Patient'}
                        </button>
                        <button
                          onClick={() => setReplyingRequestId(null)}
                          className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : req.status === 'cancelled' ? (
                    <div className="bg-slate-100 border border-slate-200 px-3 py-2 rounded-lg text-slate-600 font-medium inline-block">
                      Cancelled by Patient
                    </div>
                  ) : (
                    <button
                      onClick={() => setReplyingRequestId(req.id)}
                      className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-lg shadow-xs flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Respond with Availability &amp; Price</span>
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-xs">
              No customer medicine requests received yet for your area.
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Restock Alerts */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-amber-700 font-bold text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4" />
                <span>Low Stock Medicines</span>
              </div>

              {lowStockItems.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {lowStockItems.map((item) => {
                    const med = medicines.find((m) => m.id === item.medicineId);
                    return (
                      <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{med?.name}</p>
                          <p className="text-[11px] text-slate-400">Batch: {item.batchNumber}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-amber-700 font-mono-numbers">
                            {item.quantity} left
                          </span>
                          <button
                            onClick={() =>
                              handleQuickStockChange(
                                item.id,
                                item.quantity + 20,
                                'restock',
                                'Quick +20 restock from low-stock alert'
                              )
                            }
                            className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold rounded text-[11px]"
                          >
                            +20 Restock
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No low-stock items.</p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
                <XCircle className="w-4 h-4" />
                <span>Out of Stock Medicines (0 units)</span>
              </div>

              {outOfStockItems.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {outOfStockItems.map((item) => {
                    const med = medicines.find((m) => m.id === item.medicineId);
                    return (
                      <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{med?.name}</p>
                          <p className="text-[11px] text-slate-400">Batch: {item.batchNumber}</p>
                        </div>
                        <button
                          onClick={() =>
                            handleQuickStockChange(
                              item.id,
                              50,
                              'restock',
                              'Restocked 50 units from out-of-stock alert'
                            )
                          }
                          className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded text-[11px]"
                        >
                          Restock 50 Units
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No out-of-stock items.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Stock Update History Audit Trail */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center gap-2">
            <History className="w-4 h-4 text-teal-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Stock Update Audit History</h2>
              <p className="text-xs text-slate-500">
                Chronological log of every inventory addition, restock, dispense, or correction.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Previous Qty</th>
                  <th className="py-3 px-4">New Qty</th>
                  <th className="py-3 px-4">Change</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pharmacyHistory.length > 0 ? (
                  pharmacyHistory.map((h) => {
                    const med = medicines.find((m) => m.id === h.medicineId);
                    return (
                      <tr key={h.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono-numbers text-slate-500 text-[11px]">
                          {new Date(h.updatedAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {med?.name || 'Medicine'}
                        </td>
                        <td className="py-3 px-4 capitalize">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                            {h.updateType}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-numbers text-slate-600">
                          {h.previousQuantity}
                        </td>
                        <td className="py-3 px-4 font-mono-numbers font-bold text-slate-900">
                          {h.newQuantity}
                        </td>
                        <td
                          className={`py-3 px-4 font-mono-numbers font-bold ${
                            h.quantityChanged > 0
                              ? 'text-emerald-700'
                              : h.quantityChanged < 0
                              ? 'text-rose-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {h.quantityChanged > 0 ? `+${h.quantityChanged}` : h.quantityChanged}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{h.notes || '—'}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                      No stock updates logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: Editable Pharmacy Profile */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 text-xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Pharmacy Profile &amp; Store Location</h2>
            <p className="text-slate-500 mt-0.5">
              Update your public store contact details, operating hours, and GPS coordinates. Statutory license fields are locked after verification.
            </p>
          </div>

          <form onSubmit={handleSavePharmacyProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pharmacy Name</label>
                <input
                  type="text"
                  required
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Operating Hours</label>
                <input
                  type="text"
                  required
                  value={profHours}
                  onChange={(e) => setProfHours(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Store Contact Phone</label>
                <input
                  type="text"
                  required
                  value={profContact}
                  onChange={(e) => setProfContact(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">WhatsApp Number</label>
                <input
                  type="text"
                  value={profWhatsapp}
                  onChange={(e) => setProfWhatsapp(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Store Address</label>
              <input
                type="text"
                required
                value={profAddress}
                onChange={(e) => setProfAddress(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">District</label>
                <select
                  value={profDistrict}
                  onChange={(e) => setProfDistrict(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {TAMIL_NADU_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Locality</label>
                <input
                  type="text"
                  required
                  value={profLocality}
                  onChange={(e) => setProfLocality(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PIN Code</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={profPincode}
                  onChange={(e) => setProfPincode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Latitude</label>
                <input
                  type="text"
                  required
                  value={profLat}
                  onChange={(e) => setProfLat(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Longitude</label>
                <input
                  type="text"
                  required
                  value={profLng}
                  onChange={(e) => setProfLng(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!navigator.geolocation) return;
                  navigator.geolocation.getCurrentPosition((pos) => {
                    setProfLat(pos.coords.latitude.toFixed(6));
                    setProfLng(pos.coords.longitude.toFixed(6));
                  });
                }}
                className="py-2 px-3 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg font-semibold text-teal-800 inline-flex items-center justify-center gap-1.5"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Detect Store GPS</span>
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] text-slate-600">
              <div>
                <span className="text-slate-400 block">Drug License Number</span>
                <span className="font-mono-numbers font-bold text-slate-800">
                  {currentPharmacy.drugLicenseNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Registered Pharmacist</span>
                <span className="font-semibold text-slate-800">{currentPharmacy.pharmacistName}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Pharmacist Reg. No</span>
                <span className="font-mono-numbers font-semibold text-slate-800">
                  {currentPharmacy.pharmacistRegNumber}
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold rounded-xl shadow-xs"
              >
                {isSavingProfile ? 'Saving...' : 'Save Pharmacy Profile'}
              </button>
            </div>
          </form>

          {/* Change Password Section */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Change Owner Account Password</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBanner(null);
                if (newPassword.length < 8) {
                  setBanner({ type: 'error', text: 'New password must be at least 8 characters long.' });
                  return;
                }
                if (newPassword !== confirmNewPassword) {
                  setBanner({ type: 'error', text: 'New password and confirmation do not match.' });
                  return;
                }
                setIsChangingPassword(true);
                try {
                  const msg = await updateOwnPassword(currentPassword, newPassword);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                  setBanner({ type: 'success', text: msg });
                } catch (err: any) {
                  setBanner({ type: 'error', text: err?.message || 'Failed to update password.' });
                } finally {
                  setIsChangingPassword(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-semibold text-slate-700 mb-1">Confirm New</label>
                  <input
                    type="password"
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold rounded-lg whitespace-nowrap"
                >
                  {isChangingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tab 6: Bulk Upload Inventory */}
      {activeTab === 'bulk-upload' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Bulk Upload Inventory (Excel / CSV)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload an Excel (.xlsx, .xls) or CSV file to add new stock (ADD) or synchronize physical inventory counts (SET).
                </p>
              </div>
              <a
                href="/api/pharmacy/inventory/template"
                download="medifind_inventory_template.csv"
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition self-start"
              >
                Download Sample Excel / CSV Template
              </a>
            </div>

            {/* Upload Form */}
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center space-y-4 bg-slate-50/50">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-700">Select Spreadsheet File (.xlsx, .xls, .csv)</p>
                <p className="text-[11px] text-slate-500">Supports columns: Medicine Name, Brand Name, Generic Name, Batch Number, Expiry Date, Quantity, MRP, Listed Price, Action</p>
              </div>
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    setBulkFile(e.target.files[0]);
                    setPreviewData(null);
                    setImportResult(null);
                  }
                }}
                className="text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer"
              />

              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-700">Default Mode:</span>
                  <select
                    value={defaultAction}
                    onChange={(e) => setDefaultAction(e.target.value)}
                    className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  >
                    <option value="ADD">Add New Stock (ADD)</option>
                    <option value="SET">Synchronize Current Physical Stock (SET)</option>
                    <option value="REMOVE">Reduce Stock (REMOVE)</option>
                  </select>
                </div>

                <button
                  type="button"
                  disabled={!bulkFile || isPreviewing}
                  onClick={async () => {
                    if (!bulkFile) return;
                    setIsPreviewing(true);
                    setBanner(null);
                    try {
                      const res = await bulkPreviewInventory(bulkFile, defaultAction);
                      setPreviewData(res);
                    } catch (err: any) {
                      setBanner({ type: 'error', text: err?.message || 'Failed to preview uploaded file.' });
                    } finally {
                      setIsPreviewing(false);
                    }
                  }}
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition"
                >
                  {isPreviewing ? 'Analyzing File...' : 'Preview Upload Data'}
                </button>
              </div>
            </div>
          </div>

          {/* Preview Results Summary & Table */}
          {previewData && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Import Preview & Validation Summary</h3>
                <p className="text-xs text-slate-500 mt-0.5">Review the parsed records below before confirming database changes.</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-slate-500">Total Rows</span>
                  <div className="text-lg font-black text-slate-900 mt-0.5 font-mono-numbers">{previewData.summary.totalRows}</div>
                </div>
                <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                  <span className="text-emerald-700">Valid Rows</span>
                  <div className="text-lg font-black text-emerald-800 mt-0.5 font-mono-numbers">{previewData.summary.validRows}</div>
                </div>
                <div className="bg-rose-50 p-3 rounded-xl border border-rose-200">
                  <span className="text-rose-700">Invalid Rows</span>
                  <div className="text-lg font-black text-rose-800 mt-0.5 font-mono-numbers">{previewData.summary.invalidRows}</div>
                </div>
                <div className="bg-teal-50 p-3 rounded-xl border border-teal-200">
                  <span className="text-teal-700">Matched Meds</span>
                  <div className="text-lg font-black text-teal-800 mt-0.5 font-mono-numbers">{previewData.summary.matchedMedicines}</div>
                </div>
                <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                  <span className="text-amber-700">Unmatched</span>
                  <div className="text-lg font-black text-amber-800 mt-0.5 font-mono-numbers">{previewData.summary.unmatchedMedicines}</div>
                </div>
                <div className="bg-blue-50 p-3 rounded-xl border border-blue-200">
                  <span className="text-blue-700">Stock Increases</span>
                  <div className="text-lg font-black text-blue-800 mt-0.5 font-mono-numbers">+{previewData.summary.stockIncreases}</div>
                </div>
                <div className="bg-purple-50 p-3 rounded-xl border border-purple-200">
                  <span className="text-purple-700">Stock Decreases</span>
                  <div className="text-lg font-black text-purple-800 mt-0.5 font-mono-numbers">-{previewData.summary.stockDecreases}</div>
                </div>
              </div>

              {previewData.summary.alreadyImported && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs flex items-center gap-3 text-amber-900 font-semibold shadow-xs">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <div className="font-bold">Duplicate File Detected</div>
                    <div className="font-normal text-[11px] text-amber-800">
                      {previewData.summary.warning || 'This exact spreadsheet file has already been imported previously. Re-importing with ADD will duplicate stock increments.'}
                    </div>
                  </div>
                </div>
              )}

              {/* Rows table */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-96">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-100 text-slate-800 font-semibold sticky top-0">
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">Medicine</th>
                      <th className="p-3">Batch</th>
                      <th className="p-3">Expiry</th>
                      <th className="p-3">Action</th>
                      <th className="p-3">Prev Qty</th>
                      <th className="p-3">New Qty</th>
                      <th className="p-3">Price (₹)</th>
                      <th className="p-3">Status / Errors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {previewData.rows.map((r: any) => (
                      <tr key={r.rowNumber} className={r.errors.length > 0 ? 'bg-rose-50/50' : 'hover:bg-slate-50'}>
                        <td className="p-3 font-mono-numbers">{r.rowNumber}</td>
                        <td className="p-3 font-medium text-slate-900">
                          {r.medicineName}
                          <div className="text-[10px] text-slate-500">{r.strength} · {r.form}</div>
                        </td>
                        <td className="p-3 font-mono-numbers">{r.batchNumber}</td>
                        <td className="p-3 font-mono-numbers">{r.expiryDate}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 bg-slate-100 font-bold rounded text-[10px]">{r.action}</span>
                        </td>
                        <td className="p-3 font-mono-numbers">{r.previousQuantity}</td>
                        <td className="p-3 font-mono-numbers font-bold text-teal-700">{r.expectedFinalQuantity}</td>
                        <td className="p-3 font-mono-numbers">₹{r.listedPrice} (MRP: ₹{r.mrp})</td>
                        <td className="p-3">
                          {r.errors.length > 0 ? (
                            <span className="text-rose-700 font-semibold">{r.errors.join(', ')}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={previewData.summary.validRows === 0 || isImporting || Boolean(previewData.summary.alreadyImported)}
                  onClick={async () => {
                    setIsImporting(true);
                    setBanner(null);
                    try {
                      const res = await bulkImportInventory(
                        previewData.rows.filter((r: any) => r.errors.length === 0),
                        defaultAction,
                        previewData.fileHash,
                        previewData.fileName || bulkFile?.name || null
                      );
                      setImportResult(res.summary);
                      setPreviewData(null);
                      setBulkFile(null);
                      setBanner({ type: 'success', text: `Successfully imported ${res.summary.added + res.summary.updated} inventory items.` });
                    } catch (err: any) {
                      setBanner({ type: 'error', text: err?.message || 'Bulk import failed.' });
                    } finally {
                      setIsImporting(false);
                    }
                  }}
                  className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition"
                >
                  {isImporting
                    ? 'Executing Import...'
                    : previewData.summary.alreadyImported
                    ? 'Duplicate File Blocked'
                    : `Confirm & Import ${previewData.summary.validRows} Valid Records`}
                </button>
              </div>
            </div>
          )}

          {/* Import Result Banner */}
          {importResult && (
            <div className="bg-emerald-50 border border-emerald-200 p-6 rounded-2xl shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-emerald-900">Bulk Inventory Import Successful</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-medium text-emerald-800">
                <div>Processed: <span className="font-bold font-mono-numbers">{importResult.processed}</span></div>
                <div>Added: <span className="font-bold font-mono-numbers">{importResult.added}</span></div>
                <div>Updated: <span className="font-bold font-mono-numbers">{importResult.updated}</span></div>
                <div>Failed / Skipped: <span className="font-bold font-mono-numbers">{importResult.failed + importResult.skipped}</span></div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Inventory Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingItem ? 'Edit Medicine Listing' : 'Add Medicine to Inventory'}
              </h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveInventory} className="p-6 space-y-4 text-xs overflow-y-auto">
              {!editingItem && (
                <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl font-semibold">
                  <button
                    type="button"
                    onClick={() => setEntryMode('catalogue')}
                    className={`py-1.5 rounded-lg transition ${
                      entryMode === 'catalogue' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Catalogue
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('custom')}
                    className={`py-1.5 rounded-lg transition ${
                      entryMode === 'custom' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Custom Med
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('bulk')}
                    className={`py-1.5 rounded-lg transition ${
                      entryMode === 'bulk' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Bulk Upload Excel / CSV
                  </button>
                </div>
              )}

              {entryMode === 'bulk' ? (
                <div className="space-y-4 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">Excel / CSV Bulk Import</span>
                    <a
                      href="/api/pharmacy/inventory/template"
                      download="medifind_inventory_template.csv"
                      className="text-teal-700 hover:underline font-semibold"
                    >
                      Download Template
                    </a>
                  </div>

                  <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center space-y-3 bg-slate-50">
                    <input
                      type="file"
                      accept=".xlsx, .xls, .csv"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          setBulkFile(e.target.files[0]);
                          setPreviewData(null);
                          setImportResult(null);
                          setModalBulkError(null);
                        }
                      }}
                      className="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer"
                    />

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700">Mode:</span>
                      <select
                        value={defaultAction}
                        onChange={(e) => setDefaultAction(e.target.value)}
                        className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                      >
                        <option value="ADD">Add New Stock (ADD)</option>
                        <option value="SET">Synchronize Physical Stock (SET)</option>
                        <option value="REMOVE">Reduce Stock (REMOVE)</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={!bulkFile || isPreviewing}
                      onClick={async () => {
                        if (!bulkFile) return;
                        setIsPreviewing(true);
                        setModalBulkError(null);
                        try {
                          const res = await bulkPreviewInventory(bulkFile, defaultAction);
                          setPreviewData(res);
                        } catch (err: any) {
                          const msg = err?.message || 'Failed to preview file.';
                          setModalBulkError(msg);
                          setBanner({ type: 'error', text: msg });
                        } finally {
                          setIsPreviewing(false);
                        }
                      }}
                      className="w-full py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold rounded-lg shadow-xs"
                    >
                      {isPreviewing ? 'Analyzing...' : 'Preview Spreadsheet Data'}
                    </button>
                  </div>

                  {modalBulkError && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 font-semibold">
                      {modalBulkError}
                    </div>
                  )}

                  {previewData && (
                    <div className="space-y-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      {previewData.summary.alreadyImported && (
                        <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-lg text-[11px] text-amber-900 font-semibold flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Duplicate file detected: Already imported previously.</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between font-semibold">
                        <span>Valid: {previewData.summary.validRows}</span>
                        <span>Invalid: {previewData.summary.invalidRows}</span>
                        <span>Matched: {previewData.summary.matchedMedicines}</span>
                      </div>

                      <button
                        type="button"
                        disabled={previewData.summary.validRows === 0 || isImporting || Boolean(previewData.summary.alreadyImported)}
                        onClick={async () => {
                          setIsImporting(true);
                          setModalBulkError(null);
                          try {
                            const res = await bulkImportInventory(
                              previewData.rows.filter((r: any) => r.errors.length === 0),
                              defaultAction,
                              previewData.fileHash,
                              previewData.fileName || bulkFile?.name || null
                            );
                            setImportResult(res.summary);
                            setPreviewData(null);
                            setBulkFile(null);
                            setIsEditModalOpen(false);
                            setBanner({ type: 'success', text: `Successfully imported ${res.summary.added + res.summary.updated} items.` });
                          } catch (err: any) {
                            const msg = err?.message || 'Import failed.';
                            setModalBulkError(msg);
                            setBanner({ type: 'error', text: msg });
                          } finally {
                            setIsImporting(false);
                          }
                        }}
                        className="w-full py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-lg"
                      >
                        {isImporting
                          ? 'Importing...'
                          : previewData.summary.alreadyImported
                          ? 'Duplicate File Blocked'
                          : `Confirm & Import ${previewData.summary.validRows} Records`}
                      </button>
                    </div>
                  )}
                </div>
              ) : entryMode === 'catalogue' || editingItem ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Select Medicine</label>
                  <select
                    disabled={Boolean(editingItem)}
                    value={selectedMedicineId}
                    onChange={(e) => {
                      setSelectedMedicineId(e.target.value);
                      const selected = medicines.find((m) => m.id === e.target.value);
                      if (selected) {
                        setFormMrp(selected.standardMrp);
                        setFormListedPrice(Math.round(selected.standardMrp * 0.9 * 100) / 100);
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.genericName}) · {m.strength}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Brand / Medicine Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={customMedName}
                        onChange={(e) => setCustomMedName(e.target.value)}
                        placeholder="e.g. Dolo 650"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Generic Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={customGenericName}
                        onChange={(e) => setCustomGenericName(e.target.value)}
                        placeholder="e.g. Paracetamol"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Strength</label>
                      <input
                        type="text"
                        value={customStrength}
                        onChange={(e) => setCustomStrength(e.target.value)}
                        placeholder="650 mg"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Form</label>
                      <select
                        value={customForm}
                        onChange={(e) => setCustomForm(e.target.value as MedicineForm)}
                        className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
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
                      <label className="block font-semibold text-slate-700 mb-1">Manufacturer</label>
                      <input
                        type="text"
                        value={customManufacturer}
                        onChange={(e) => setCustomManufacturer(e.target.value)}
                        placeholder="Micro Labs"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <input
                      type="text"
                      value={customComposition}
                      onChange={(e) => setCustomComposition(e.target.value)}
                      placeholder="Composition (e.g. Paracetamol IP 650 mg)"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    />
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customRxRequired}
                        onChange={(e) => setCustomRxRequired(e.target.checked)}
                        className="w-4 h-4 text-teal-600 rounded"
                      />
                      <span>Prescription Required (Rx)</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formQuantity}
                    onChange={(e) => setFormQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Status:{' '}
                    {formQuantity > formThreshold
                      ? 'In Stock'
                      : formQuantity > 0
                      ? 'Limited Stock'
                      : 'Out of Stock'}
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Low Stock Alert Threshold
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formThreshold}
                    onChange={(e) => setFormThreshold(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={formMrp}
                    onChange={(e) => setFormMrp(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Listed Pharmacy Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={formListedPrice}
                    onChange={(e) => setFormListedPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch Number</label>
                  <input
                    type="text"
                    required
                    value={formBatch}
                    onChange={(e) => setFormBatch(e.target.value)}
                    placeholder="e.g. DL-2026-A1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Expiry Date (YYYY-MM)
                  </label>
                  <input
                    type="text"
                    required
                    pattern="\d{4}-\d{2}"
                    value={formExpiry}
                    onChange={(e) => setFormExpiry(e.target.value)}
                    placeholder="2027-12"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingInventory}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold rounded-lg shadow-xs"
                >
                  {isSavingInventory
                    ? 'Saving...'
                    : editingItem
                    ? 'Save Updates'
                    : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
