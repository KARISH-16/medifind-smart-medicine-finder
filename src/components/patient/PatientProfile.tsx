import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Navigation, Lock } from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { TAMIL_NADU_DISTRICTS, getLocationCoordinates } from '../../data/tamilNaduLocations';
import { validateIndianPhone, normalizeIndianPhone } from '../../services/authService';

interface PatientProfileProps {
  onRequireAuth?: () => void;
}

export const PatientProfile: React.FC<PatientProfileProps> = ({ onRequireAuth }) => {
  const {
    currentUser,
    updateCustomerProfile,
    updateOwnPassword,
    submitComplaint,
    pharmacies,
  } = useDb();

  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '+91');
  const [district, setDistrict] = useState(currentUser?.district || 'Chennai');
  const [locality, setLocality] = useState(currentUser?.locality || '');
  const [address, setAddress] = useState(currentUser?.address || '');
  const [pincode, setPincode] = useState(currentUser?.pincode || '');
  const [coords, setCoords] = useState<{ lat?: number; lng?: number }>({
    lat: currentUser?.latitude,
    lng: currentUser?.longitude,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Complaint modal
  const [isComplaintOpen, setIsComplaintOpen] = useState(false);
  const [complaintPharmacyId, setComplaintPharmacyId] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('Inaccurate stock listed at pharmacy');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [isSubmittingComplaint, setIsSubmittingComplaint] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setName(currentUser.name);
    setPhone(currentUser.phone);
    setDistrict(currentUser.district || 'Chennai');
    setLocality(currentUser.locality || '');
    setAddress(currentUser.address || '');
    setPincode(currentUser.pincode || '');
    setCoords({ lat: currentUser.latitude, lng: currentUser.longitude });
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Customer Sign-In Required</h2>
          <p className="text-xs text-slate-500">
            Please sign in to view and manage your customer profile and saved pickup locality.
          </p>
          {onRequireAuth && (
            <button
              onClick={onRequireAuth}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl"
            >
              Go to Customer Login
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setSaveMessage({ type: 'error', text: 'Geolocation is not supported by your browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setSaveMessage({
          type: 'success',
          text: 'GPS coordinates captured. Click "Update Profile Information" to save.',
        });
      },
      () => {
        setSaveMessage({
          type: 'error',
          text: 'Location access denied. Select your district and locality manually.',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);

    const normalized = normalizeIndianPhone(phone);
    if (!validateIndianPhone(normalized)) {
      setSaveMessage({
        type: 'error',
        text: 'Please enter a valid 10-digit Indian mobile number starting with +91.',
      });
      return;
    }

    const fallbackCoords = getLocationCoordinates(district, locality.trim());
    setIsSaving(true);
    try {
      await updateCustomerProfile({
        name: name.trim(),
        phone: normalized,
        district,
        locality: locality.trim(),
        address: address.trim(),
        pincode: pincode.trim(),
        latitude: coords.lat ?? fallbackCoords.lat,
        longitude: coords.lng ?? fallbackCoords.lng,
      });
      setSaveMessage({ type: 'success', text: 'Profile and location preferences updated successfully.' });
    } catch (err: any) {
      setSaveMessage({ type: 'error', text: err?.message || 'Failed to update profile.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ph = pharmacies.find((p) => p.id === complaintPharmacyId);

    setIsSubmittingComplaint(true);
    try {
      await submitComplaint({
        pharmacyId: ph?.id,
        pharmacyName: ph?.name || 'General Platform Issue',
        subject: complaintSubject,
        description: complaintDesc,
      });
      setIsComplaintOpen(false);
      setComplaintDesc('');
      setSaveMessage({
        type: 'success',
        text: 'Your grievance has been logged with the Platform Oversight Desk.',
      });
    } catch (err: any) {
      setSaveMessage({ type: 'error', text: err?.message || 'Failed to submit grievance.' });
    } finally {
      setIsSubmittingComplaint(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-xs">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Customer Profile &amp; Preferences
        </h1>
        <p className="text-slate-500 mt-1">
          Manage your contact details, default pickup locality in Tamil Nadu, and report listing issues.
        </p>
      </div>

      {saveMessage && (
        <div
          className={`p-3 rounded-xl border flex items-center gap-2 ${
            saveMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {saveMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{saveMessage.text}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                disabled
                value={currentUser.email}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-600 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Indian Mobile Number (+91)
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono-numbers"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">State</label>
              <input
                type="text"
                disabled
                value="Tamil Nadu, India"
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-600 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary District</label>
              <select
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  const firstLoc =
                    TAMIL_NADU_DISTRICTS.find((d) => d.name === e.target.value)?.popularLocalities[0] ||
                    '';
                  setLocality(firstLoc);
                  const c = getLocationCoordinates(e.target.value, firstLoc);
                  setCoords({ lat: c.lat, lng: c.lng });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
              >
                {TAMIL_NADU_DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Locality / Area</label>
              <input
                type="text"
                required
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">PIN Code</label>
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono-numbers"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Street Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-slate-600 font-mono-numbers">
              Coordinates:{' '}
              {coords.lat && coords.lng ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'District default'}
            </div>
            <button
              type="button"
              onClick={handleCaptureGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg font-semibold text-teal-700"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Update GPS Pin</span>
            </button>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsComplaintOpen(true)}
              className="text-rose-600 hover:text-rose-800 font-semibold"
            >
              Report an Issue / Lodge Grievance
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold rounded-xl shadow-xs"
            >
              {isSaving ? 'Saving...' : 'Update Profile Information'}
            </button>
          </div>
        </form>
      </div>

      {/* Change Password Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Change Account Password</h2>
          <p className="text-slate-500 mt-0.5">
            Update your MediFind login password stored securely in the server database.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaveMessage(null);
            if (newPassword.length < 8) {
              setSaveMessage({ type: 'error', text: 'New password must be at least 8 characters long.' });
              return;
            }
            if (newPassword !== confirmNewPassword) {
              setSaveMessage({ type: 'error', text: 'New password and confirmation do not match.' });
              return;
            }
            setIsChangingPassword(true);
            try {
              const msg = await updateOwnPassword(currentPassword, newPassword);
              setCurrentPassword('');
              setNewPassword('');
              setConfirmNewPassword('');
              setSaveMessage({ type: 'success', text: msg });
            } catch (err: any) {
              setSaveMessage({ type: 'error', text: err?.message || 'Failed to update password.' });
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
              placeholder="••••••••"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block font-semibold text-slate-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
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

      {/* Grievance Modal */}
      {isComplaintOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Report Inaccurate Listing or Pricing Grievance
            </h3>
            <p className="text-slate-500">
              Submitted grievances are reviewed by the Platform Oversight Administration desk.
            </p>

            <form onSubmit={handleComplaintSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Related Pharmacy</label>
                <select
                  value={complaintPharmacyId}
                  onChange={(e) => setComplaintPharmacyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">General Platform Issue</option>
                  {pharmacies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.locality}, {p.district})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Grievance Subject</label>
                <select
                  value={complaintSubject}
                  onChange={(e) => setComplaintSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Inaccurate stock listed at pharmacy">
                    Medicine showed in-stock on app, but was unavailable at store
                  </option>
                  <option value="Price discrepancy above MRP">
                    Pharmacy charged more than listed price / MRP
                  </option>
                  <option value="Refusal to accept valid prescription">
                    Pharmacist refused to dispense against valid prescription
                  </option>
                  <option value="Other grievance">Other issue</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Detailed Explanation</label>
                <textarea
                  rows={3}
                  required
                  value={complaintDesc}
                  onChange={(e) => setComplaintDesc(e.target.value)}
                  placeholder="Explain what occurred, medicine name, and time of visit..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsComplaintOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingComplaint}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold rounded-lg"
                >
                  {isSubmittingComplaint ? 'Submitting...' : 'Submit Grievance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
