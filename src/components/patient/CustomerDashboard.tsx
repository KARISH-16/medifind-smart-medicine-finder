import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Bookmark,
  FileText,
  Bell,
  Clock,
  CheckCircle2,
  User as UserIcon,
  Store,
  Lock,
  LogOut,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { SavedItems } from './SavedItems';
import { MedicineRequestsList } from './MedicineRequestsList';
import { PatientProfile } from './PatientProfile';

interface CustomerDashboardProps {
  onNavigateToSearch: () => void;
  onNavigateToPharmacies: () => void;
  onRequireAuth: () => void;
  onSignedOut?: () => void;
}

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  onNavigateToSearch,
  onNavigateToPharmacies,
  onRequireAuth,
  onSignedOut,
}) => {
  const {
    currentUser,
    savedMedicineIds,
    savedPharmacyIds,
    requests,
    notifications,
    searchLogs,
    reservationHistory,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    signOut,
  } = useDb();

  const [subTab, setSubTab] = useState<
    'overview' | 'saved' | 'requests' | 'history' | 'notifications' | 'profile'
  >('overview');
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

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

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Customer Dashboard</h2>
          <p className="text-xs text-slate-500">
            Please sign in with your customer account to view your saved medicines, requests, notifications, and search history.
          </p>
          <button
            onClick={onRequireAuth}
            className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl"
          >
            Sign In as Customer
          </button>
        </div>
      </div>
    );
  }

  const myRequests = requests.filter((r) => r.patientId === currentUser.id);
  const myNotifications = notifications.filter((n) => n.userId === currentUser.id);
  const unreadNotifications = myNotifications.filter((n) => !n.read);
  const mySearches = searchLogs.filter((s) => s.userId === currentUser.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Welcome back, {currentUser.name}
            </h1>
            <span className="text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 px-2.5 py-0.5 rounded">
              Customer Account
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-teal-600" />
            <span>
              {currentUser.locality}, {currentUser.district} · {currentUser.phone}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <button
            onClick={onNavigateToSearch}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl shadow-xs transition"
          >
            <Search className="w-4 h-4" />
            <span>Search Medicines</span>
          </button>
          <button
            onClick={onNavigateToPharmacies}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl shadow-xs transition"
          >
            <Store className="w-4 h-4" />
            <span>Nearby Pharmacies</span>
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Saved Medicines</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {savedMedicineIds.length}
          </div>
          <span className="text-[11px] text-slate-400">Bookmarked entries</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Saved Pharmacies</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {savedPharmacyIds.length}
          </div>
          <span className="text-[11px] text-slate-400">Preferred stores</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-teal-700">Medicine Requests</span>
          <div className="text-2xl font-black text-teal-700 mt-1 font-mono-numbers">
            {myRequests.length}
          </div>
          <span className="text-[11px] text-teal-600 font-medium">
            {myRequests.filter((r) => r.status === 'pending').length} pending replies
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Unread Alerts</span>
          <div className="text-2xl font-black text-slate-900 mt-1 font-mono-numbers">
            {unreadNotifications.length}
          </div>
          <span className="text-[11px] text-slate-400">
            {myNotifications.length} total notifications
          </span>
        </div>
      </div>

      {/* Dashboard Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-slate-200/70 p-1 rounded-xl w-fit text-xs font-semibold">
        <button
          onClick={() => setSubTab('overview')}
          className={`px-3.5 py-2 rounded-lg transition ${
            subTab === 'overview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Overview &amp; Recent Searches
        </button>
        <button
          onClick={() => setSubTab('saved')}
          className={`px-3.5 py-2 rounded-lg transition ${
            subTab === 'saved' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Saved ({savedMedicineIds.length + savedPharmacyIds.length})
        </button>
        <button
          onClick={() => setSubTab('requests')}
          className={`px-3.5 py-2 rounded-lg transition ${
            subTab === 'requests' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Requests ({myRequests.length})
        </button>
        <button
          onClick={() => setSubTab('history')}
          className={`px-3.5 py-2 rounded-lg transition ${
            subTab === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Reservation History ({reservationHistory.length})
        </button>
        <button
          onClick={() => setSubTab('notifications')}
          className={`px-3.5 py-2 rounded-lg transition ${
            subTab === 'notifications'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Notifications ({unreadNotifications.length})
        </button>
        <button
          onClick={() => setSubTab('profile')}
          className={`px-3.5 py-2 rounded-lg transition ${
            subTab === 'profile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Profile &amp; Location
        </button>
      </div>

      {/* Sub-tab views */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* Recent Searches */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-bold text-slate-900">Recent Medicine Searches</h2>
              </div>
              <button
                onClick={onNavigateToSearch}
                className="text-teal-700 font-semibold hover:underline"
              >
                New Search
              </button>
            </div>

            {mySearches.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {mySearches.slice(0, 8).map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{log.query}</p>
                      <p className="text-[11px] text-slate-500">
                        {log.locality ? `${log.locality}, ` : ''}
                        {log.district}
                      </p>
                    </div>
                    <div className="text-right font-mono-numbers">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          log.wasFound
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {log.resultsCount} results
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(log.timestamp).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 italic py-4">
                No recent searches recorded yet. Search for any medicine to track your queries here.
              </p>
            )}
          </div>

          {/* Account Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-bold text-slate-900">Saved Pickup Location</h2>
              </div>
              <button
                onClick={() => setSubTab('profile')}
                className="text-teal-700 font-semibold hover:underline"
              >
                Edit Profile
              </button>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Account Name:</span>
                <span className="font-semibold text-slate-900">{currentUser.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-medium text-slate-800">{currentUser.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mobile:</span>
                <span className="font-mono-numbers font-medium text-slate-800">{currentUser.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">District &amp; Locality:</span>
                <span className="font-semibold text-teal-800">
                  {currentUser.locality}, {currentUser.district}
                </span>
              </div>
              {currentUser.address && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 shrink-0">Address:</span>
                  <span className="text-slate-700 text-right">{currentUser.address}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'saved' && (
        <SavedItems onNavigateToSearch={onNavigateToSearch} onRequireAuth={onRequireAuth} />
      )}

      {subTab === 'requests' && <MedicineRequestsList onRequireAuth={onRequireAuth} />}

      {subTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Pharmacy Availability &amp; Reservation History
            </h2>
            <p className="text-slate-500 mt-0.5">
              Records created when a licensed pharmacy accepts or confirms availability for one of your medicine requests.
            </p>
          </div>

          {reservationHistory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Medicine</th>
                    <th className="py-2.5 px-3">Pharmacy</th>
                    <th className="py-2.5 px-3">Quantity</th>
                    <th className="py-2.5 px-3">Quoted Price</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reservationHistory.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono-numbers text-slate-500">
                        {new Date(rec.recordedAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">{rec.medicineName}</td>
                      <td className="py-3 px-3 text-slate-700">{rec.pharmacyName}</td>
                      <td className="py-3 px-3 font-mono-numbers">{rec.quantity}</td>
                      <td className="py-3 px-3 font-mono-numbers font-semibold">
                        {rec.quotedPrice !== undefined ? `₹${rec.quotedPrice.toFixed(2)}` : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold capitalize">
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-slate-400 italic py-6 text-center">
              No reservation or pickup confirmations recorded yet.
            </p>
          )}
        </div>
      )}

      {subTab === 'notifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-teal-600" />
              <h2 className="text-base font-bold text-slate-900">Your Notifications</h2>
            </div>
            {unreadNotifications.length > 0 && (
              <button
                onClick={() => markAllNotificationsAsRead()}
                className="text-teal-700 font-semibold hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>

          {myNotifications.length > 0 ? (
            <div className="space-y-2.5">
              {myNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markNotificationAsRead(n.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer flex items-start justify-between gap-3 ${
                    n.read ? 'bg-white border-slate-200 opacity-75' : 'bg-teal-50/60 border-teal-200'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                      <h4 className="font-bold text-slate-900">{n.title}</h4>
                    </div>
                    <p className="text-slate-600">{n.message}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono-numbers shrink-0">
                    {new Date(n.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-400 italic py-6 text-center">No notifications received yet.</p>
          )}
        </div>
      )}

      {subTab === 'profile' && <PatientProfile onRequireAuth={onRequireAuth} />}
    </div>
  );
};
