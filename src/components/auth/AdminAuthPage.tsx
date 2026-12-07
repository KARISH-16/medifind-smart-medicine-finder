import React, { useState, useEffect } from 'react';
import { ShieldCheck, AlertCircle, ArrowLeft, Lock } from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { checkAdminStatus } from '../../services/authService';

interface AdminAuthPageProps {
  onSuccess: () => void;
  onBackHome: () => void;
}

export const AdminAuthPage: React.FC<AdminAuthPageProps> = ({ onSuccess, onBackHome }) => {
  const { loginAdmin, claimFirstAdmin } = useDb();
  const [needsSetup, setNeedsSetup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    checkAdminStatus()
      .then((res) => {
        if (active) setNeedsSetup(Boolean(res.needsSetup));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (needsSetup) {
      if (password.length < 8) {
        setErrorMsg('Administrator password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Password and Confirm Password do not match.');
        return;
      }
      setIsSubmitting(true);
      try {
        await claimFirstAdmin({ name: name.trim(), email: email.trim(), password });
        onSuccess();
      } catch (err: any) {
        setErrorMsg(err?.message || 'First-run administrator setup failed.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await loginAdmin(email, password);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Administrator sign-in failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12">
      <button
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Home</span>
      </button>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 bg-slate-900 text-white flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight">
              {needsSetup ? 'Initialize Platform Administrator' : 'Administrator Sign In'}
            </h1>
            <p className="text-xs text-slate-300">State Drug Control &amp; Platform Oversight</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-600 flex items-start gap-2">
            <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              {needsSetup
                ? 'No administrator account exists yet. Create the primary administrator account for this local SQLite database.'
                : 'Restricted portal. Only accounts provisioned with the admin role in the database can sign in here.'}
            </span>
          </div>

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {needsSetup && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Administrator Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. State Drug Oversight Officer"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Administrator Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@medifind.example.com"
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg"
            />
          </div>

          {needsSetup && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Confirm Password</label>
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

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-xl transition"
          >
            {isSubmitting
              ? 'Verifying...'
              : needsSetup
              ? 'Create Administrator Account'
              : 'Sign In as Administrator'}
          </button>
        </form>
      </div>
    </div>
  );
};
