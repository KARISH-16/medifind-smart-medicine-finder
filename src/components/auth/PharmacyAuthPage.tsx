import React, { useState } from 'react';
import {
  Store,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  FileText,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { TAMIL_NADU_DISTRICTS, getLocationCoordinates } from '../../data/tamilNaduLocations';
import { validateIndianPhone, normalizeIndianPhone } from '../../services/authService';

interface PharmacyAuthPageProps {
  initialMode?: 'login' | 'register' | 'forgot';
  onSuccess: () => void;
  onBackHome: () => void;
  onSwitchToCustomerLogin: () => void;
}

export const PharmacyAuthPage: React.FC<PharmacyAuthPageProps> = ({
  initialMode = 'login',
  onSuccess,
  onBackHome,
  onSwitchToCustomerLogin,
}) => {
  const { loginPharmacyOwner, registerPharmacyAccount, requestPasswordReset } = useDb();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);

  // Auth fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Pharmacy registration fields
  const [pharmacyName, setPharmacyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [contactNumber, setContactNumber] = useState('');
  const [drugLicenseNumber, setDrugLicenseNumber] = useState('');
  const [pharmacistName, setPharmacistName] = useState('');
  const [pharmacistRegNumber, setPharmacistRegNumber] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [district, setDistrict] = useState('Chennai');
  const [locality, setLocality] = useState('Tambaram');
  const [pincode, setPincode] = useState('');
  const [lat, setLat] = useState<string>('12.9249');
  const [lng, setLng] = useState<string>('80.1278');
  const [openingHours, setOpeningHours] = useState('08:30 AM - 10:30 PM (All Days)');
  const [licenseFile, setLicenseFile] = useState<File | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleDistrictChange = (newDist: string) => {
    setDistrict(newDist);
    const distInfo = TAMIL_NADU_DISTRICTS.find((d) => d.name === newDist);
    const firstLoc = distInfo?.popularLocalities[0] || '';
    setLocality(firstLoc);
    const c = getLocationCoordinates(newDist, firstLoc);
    setLat(String(c.lat));
    setLng(String(c.lng));
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setErrorMsg('Location permission denied. Please enter Latitude and Longitude manually.');
        } else if (err.code === err.TIMEOUT) {
          setErrorMsg('Location request timed out. You can enter Latitude and Longitude manually.');
        } else {
          setErrorMsg('Unable to fetch GPS location. You can enter Latitude and Longitude manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode === 'forgot') {
      setIsSubmitting(true);
      try {
        const msg = await requestPasswordReset(email);
        setSuccessMsg(msg);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Failed to process password reset request.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      const normalized = normalizeIndianPhone(phone);
      if (!validateIndianPhone(normalized)) {
        setErrorMsg('Please enter a valid 10-digit Indian phone number starting with +91.');
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Password and Confirm Password do not match.');
        return;
      }
      if (!/^\d{6}$/.test(pincode.trim())) {
        setErrorMsg('Please enter a valid 6-digit Indian PIN code.');
        return;
      }
      const parsedLat = Number(lat);
      const parsedLng = Number(lng);
      if (Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) {
        setErrorMsg('Please provide valid Latitude and Longitude coordinates.');
        return;
      }
      if (!drugLicenseNumber.trim() || !pharmacistName.trim() || !pharmacistRegNumber.trim()) {
        setErrorMsg('Drug License Number, Registered Pharmacist Name, and Pharmacist Registration Number are required.');
        return;
      }

      setIsSubmitting(true);
      try {
        const result = await registerPharmacyAccount({
          pharmacyName,
          ownerName,
          email,
          phone: normalized,
          contactNumber: contactNumber.trim() || normalized,
          whatsappNumber: normalized,
          password,
          drugLicenseNumber,
          pharmacistName,
          pharmacistRegNumber,
          fullAddress,
          district,
          locality,
          pincode,
          lat: parsedLat,
          lng: parsedLng,
          openingHours,
          licenseFile,
        });

        if (result.requiresEmailConfirmation) {
          setSuccessMsg(
            'Pharmacy Owner account registered! Please confirm your email from your inbox, then sign in below to view your Pending Verification status.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        } else {
          onSuccess();
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Pharmacy registration failed.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login
    setIsSubmitting(true);
    try {
      await loginPharmacyOwner(email, password);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Invalid pharmacy owner credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedDistrictObj = TAMIL_NADU_DISTRICTS.find((d) => d.name === district);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <button
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Home</span>
      </button>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">
                {mode === 'login' && 'Pharmacy Owner Sign In'}
                {mode === 'register' && 'Pharmacy Partner Registration'}
                {mode === 'forgot' && 'Reset Pharmacy Account Password'}
              </h1>
              <p className="text-xs text-slate-300">
                Licensed Retail Pharmacy Portal · Inventory & Customer Request Desk
              </p>
            </div>
          </div>

          <span className="text-[11px] font-semibold text-teal-300 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-md">
            Pharmacy Portal
          </span>
        </div>

        {/* Mode Tabs */}
        {mode !== 'forgot' && (
          <div className="px-6 pt-5">
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`py-2 rounded-lg transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pharmacy Owner Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`py-2 rounded-lg transition ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register New Pharmacy
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {mode === 'register' && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                All newly registered pharmacies start with status <strong>Pending Verification</strong> and become visible to patients once an administrator reviews your Drug License and Pharmacist credentials.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-xl flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pharmacy Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    placeholder="e.g. Sri Murugan Medicals & Healthcare"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Owner Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Sundaram Natarajan"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="pharmacy@example.com"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Owner Mobile (+91) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+919841234567"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Store Contact Phone
                  </label>
                  <input
                    type="text"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="+91 44 2226 7890"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
              </div>

              {/* Licensure details */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Drug License Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={drugLicenseNumber}
                    onChange={(e) => setDrugLicenseNumber(e.target.value)}
                    placeholder="TN-CHE-2026-DL-10492"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono-numbers"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Registered Pharmacist Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={pharmacistName}
                    onChange={(e) => setPharmacistName(e.target.value)}
                    placeholder="K. Senthil Nathan, B.Pharm"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Pharmacist Reg. Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={pharmacistRegNumber}
                    onChange={(e) => setPharmacistRegNumber(e.target.value)}
                    placeholder="TN-PC-48291"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono-numbers"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pharmacy Full Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="Door No, Street, Landmark"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    District <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {TAMIL_NADU_DISTRICTS.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Locality <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    list="pharmacy-localities"
                    required
                    value={locality}
                    onChange={(e) => {
                      setLocality(e.target.value);
                      const c = getLocationCoordinates(district, e.target.value);
                      setLat(String(c.lat));
                      setLng(String(c.lng));
                    }}
                    placeholder="e.g. Tambaram"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                  <datalist id="pharmacy-localities">
                    {selectedDistrictObj?.popularLocalities.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    PIN Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="600045"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Latitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Longitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg font-semibold text-teal-800 inline-flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Detect Store GPS</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Opening Hours <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    placeholder="08:00 AM - 10:30 PM (All 7 Days)"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    License Document Upload (PDF / Image)
                  </label>
                  <div className="border border-dashed border-slate-300 rounded-lg px-3 py-2 bg-slate-50 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                      <span className="truncate text-slate-700">
                        {licenseFile ? licenseFile.name : 'Select Form 20/21 document'}
                      </span>
                    </div>
                    <label className="cursor-pointer px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded font-semibold text-slate-700 shrink-0">
                      <span>Browse</span>
                      <input
                        type="file"
                        accept="application/pdf,image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) setLicenseFile(e.target.files[0]);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </>
          )}

          {mode !== 'register' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pharmacy Owner Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@pharmacy.com"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'space-y-2'}>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">
                    Password <span className="text-rose-500">*</span>
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className="text-[11px] text-teal-700 hover:underline font-medium"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Confirm Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-xl shadow-xs transition"
          >
            {isSubmitting
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In to Pharmacy Dashboard'
              : mode === 'register'
              ? 'Register Pharmacy & Submit for Verification'
              : 'Send Password Reset Link'}
          </button>

          {mode === 'forgot' && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="font-semibold text-teal-700 hover:underline"
              >
                Back to Pharmacy Owner Login
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Looking for medicines as a patient?</span>
            <button
              type="button"
              onClick={onSwitchToCustomerLogin}
              className="font-semibold text-teal-700 hover:underline"
            >
              Go to Customer Login
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
