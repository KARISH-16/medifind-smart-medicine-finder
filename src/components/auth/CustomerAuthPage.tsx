import React, { useState } from 'react';
import {
  User as UserIcon,
  Mail,
  Lock,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { TAMIL_NADU_DISTRICTS, getLocationCoordinates } from '../../data/tamilNaduLocations';
import { validateIndianPhone, normalizeIndianPhone } from '../../services/authService';

interface CustomerAuthPageProps {
  initialMode?: 'login' | 'register' | 'forgot';
  onSuccess: () => void;
  onBackHome: () => void;
  onSwitchToPharmacyLogin: () => void;
}

export const CustomerAuthPage: React.FC<CustomerAuthPageProps> = ({
  initialMode = 'login',
  onSuccess,
  onBackHome,
  onSwitchToPharmacyLogin,
}) => {
  const { loginCustomer, registerCustomerAccount, requestPasswordReset } = useDb();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [district, setDistrict] = useState('Chennai');
  const [locality, setLocality] = useState('Anna Nagar');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(() =>
    getLocationCoordinates('Chennai', 'Anna Nagar')
  );
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleDistrictChange = (newDistrict: string) => {
    setDistrict(newDistrict);
    const distInfo = TAMIL_NADU_DISTRICTS.find((d) => d.name === newDistrict);
    const firstLoc = distInfo?.popularLocalities[0] || '';
    setLocality(firstLoc);
    setCoords(getLocationCoordinates(newDistrict, firstLoc));
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser.');
      return;
    }
    setGpsStatus('Detecting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setGpsStatus(`GPS captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('Location permission denied. You can choose your district and locality manually.');
        } else if (err.code === err.TIMEOUT) {
          setGpsStatus('Location request timed out. Using selected district coordinates.');
        } else {
          setGpsStatus('Unable to determine GPS position right now. Using selected district coordinates.');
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
        setErrorMsg('Please enter a valid 10-digit Indian mobile number starting with +91 (e.g., +919840123456).');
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
      if (!address.trim()) {
        setErrorMsg('Please enter your street address.');
        return;
      }

      setIsSubmitting(true);
      try {
        const result = await registerCustomerAccount({
          fullName,
          email,
          phone: normalized,
          password,
          district,
          locality,
          address,
          pincode,
          latitude: coords.lat,
          longitude: coords.lng,
        });

        if (result.requiresEmailConfirmation) {
          setSuccessMsg(
            'Account created! Please verify your email address using the link sent to your inbox, then sign in below.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        } else {
          onSuccess();
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Customer registration failed.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login
    setIsSubmitting(true);
    try {
      await loginCustomer(email, password);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedDistrictObj = TAMIL_NADU_DISTRICTS.find((d) => d.name === district);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10">
      <button
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Home</span>
      </button>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Top Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center">
                <UserIcon className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
                  {mode === 'login' && 'Customer Sign In'}
                  {mode === 'register' && 'Customer Registration'}
                  {mode === 'forgot' && 'Reset Customer Password'}
                </h1>
                <p className="text-xs text-slate-500">
                  Patient & Caregiver Account · Tamil Nadu Medicine Finder
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md">
              Customer Portal
            </span>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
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
                Customer Login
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
                New Customer Register
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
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
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Karthik Subramanian"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Phone Number (+91 Indian Mobile) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919840123456"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono-numbers focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    District (Tamil Nadu) <span className="text-rose-500">*</span>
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
                    Locality / Area <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    list="customer-localities"
                    required
                    value={locality}
                    onChange={(e) => {
                      setLocality(e.target.value);
                      setCoords(getLocationCoordinates(district, e.target.value));
                    }}
                    placeholder="e.g. Anna Nagar, RS Puram"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                  <datalist id="customer-localities">
                    {selectedDistrictObj?.popularLocalities.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Street Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Door No, Street, Landmark"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PIN Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="600040"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono-numbers"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-800">Saved Coordinates: </span>
                  <span className="font-mono-numbers">
                    {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </span>
                  {gpsStatus && <span className="block text-teal-700 mt-0.5">{gpsStatus}</span>}
                </div>
                <button
                  type="button"
                  onClick={handleDetectGps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg font-semibold text-teal-700 transition"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Capture Current GPS</span>
                </button>
              </div>
            </>
          )}

          {mode !== 'forgot' && (
            <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-2'}>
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
            className="w-full py-3 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold rounded-xl shadow-xs transition"
          >
            {isSubmitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In to Customer Dashboard'
              : mode === 'register'
              ? 'Create Customer Account'
              : 'Send Password Reset Link'}
          </button>

          {mode === 'forgot' && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="font-semibold text-teal-700 hover:underline"
              >
                Back to Customer Sign In
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Are you a pharmacy owner?</span>
            <button
              type="button"
              onClick={onSwitchToPharmacyLogin}
              className="font-semibold text-slate-900 hover:text-teal-700 underline"
            >
              Go to Pharmacy Owner Portal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
