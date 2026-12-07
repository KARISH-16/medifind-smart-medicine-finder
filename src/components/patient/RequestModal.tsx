import React, { useState } from 'react';
import { X, Send, FileText, AlertCircle, Lock } from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { TAMIL_NADU_DISTRICTS } from '../../data/tamilNaduLocations';
import { Pharmacy } from '../../types';

interface RequestModalProps {
  initialMedicineName?: string;
  initialGenericName?: string;
  targetPharmacy?: Pharmacy | null;
  onClose: () => void;
  onSuccess: () => void;
  onRequireCustomerAuth?: () => void;
}

export const RequestModal: React.FC<RequestModalProps> = ({
  initialMedicineName = '',
  initialGenericName = '',
  targetPharmacy = null,
  onClose,
  onSuccess,
  onRequireCustomerAuth,
}) => {
  const { currentUser, userLocation, createMedicineRequest } = useDb();

  const [medName, setMedName] = useState(initialMedicineName);
  const [genericName] = useState(initialGenericName);
  const [quantity, setQuantity] = useState(10);
  const [form, setForm] = useState('tablet');
  const [district, setDistrict] = useState(
    userLocation.district || targetPharmacy?.district || 'Chennai'
  );
  const [locality, setLocality] = useState(
    userLocation.locality || targetPharmacy?.locality || ''
  );
  const [notes, setNotes] = useState('');
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentUser) {
      setErrorMsg('Please sign in with a customer account to submit a medicine request.');
      return;
    }

    if (!medName.trim()) {
      setErrorMsg('Please enter the medicine name.');
      return;
    }

    setIsSubmitting(true);
    try {
      await createMedicineRequest({
        medicineName: medName.trim(),
        genericName: genericName.trim() || undefined,
        quantity: Number(quantity) || 1,
        form,
        preferredDistrict: district,
        preferredLocality: locality.trim() || 'Main Area',
        prescriptionFile,
        notes: notes.trim() || undefined,
        targetPharmacyId: targetPharmacy?.id || undefined,
      });
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit medicine availability request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900">Request Medicine Availability</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Notify authorized pharmacies nearby to source your required medicine.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        {!currentUser ? (
          <div className="p-6 space-y-4 text-xs">
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-xl flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Customer Account Required</p>
                <p>
                  Sign in as a customer so pharmacies can reply to your request with price quotes and pickup availability.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700"
              >
                Cancel
              </button>
              {onRequireCustomerAuth && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireCustomerAuth();
                  }}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-lg"
                >
                  Sign In / Register as Customer
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {targetPharmacy && (
              <div className="bg-teal-50 border border-teal-200 p-3 rounded-xl flex items-center gap-2 text-teal-900">
                <span className="font-semibold">Direct Request to:</span>
                <span className="font-bold text-teal-800">{targetPharmacy.name}</span> ({targetPharmacy.locality})
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Medicine Name &amp; Strength <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                placeholder="e.g. Azithromycin 500 mg, Dolo 650"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Required Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 text-xs font-mono-numbers"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Dosage Form</label>
                <select
                  value={form}
                  onChange={(e) => setForm(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 text-xs bg-white"
                >
                  <option value="tablet">Tablets</option>
                  <option value="capsule">Capsules</option>
                  <option value="syrup">Syrup (Bottle)</option>
                  <option value="injection">Injection / Vial</option>
                  <option value="ointment">Ointment / Gel</option>
                  <option value="sachet">Sachet / Powder</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Preferred District</label>
                <select
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    const firstLoc =
                      TAMIL_NADU_DISTRICTS.find((d) => d.name === e.target.value)?.popularLocalities[0] ||
                      'Main Town';
                    setLocality(firstLoc);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 text-xs bg-white"
                >
                  {TAMIL_NADU_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Preferred Locality</label>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Tambaram, RS Puram"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 text-xs"
                />
              </div>
            </div>

            {/* Upload Prescription */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Upload Doctor&apos;s Prescription (Optional / Confidential)
              </label>
              <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-5 h-5 text-teal-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 truncate">
                      {prescriptionFile ? prescriptionFile.name : 'Select PDF or Photo (Max 5MB)'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Stored privately and accessible only to reviewing pharmacists
                    </p>
                  </div>
                </div>
                <label className="cursor-pointer px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg font-semibold text-slate-700 transition shrink-0">
                  <span>Browse</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setPrescriptionFile(e.target.files[0]);
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes for Pharmacist</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Needed today; will collect at pharmacy counter before 7 PM."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 text-xs resize-none"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold rounded-xl shadow-xs transition"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSubmitting ? 'Submitting Request...' : 'Submit Request to Verified Pharmacies'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
