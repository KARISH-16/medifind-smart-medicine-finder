import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  User as UserIcon,
  LogOut,
  ChevronDown,
  Store,
  LogIn,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenNotifications: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onOpenNotifications,
}) => {
  const { currentUser, currentRole, notifications, userLocation, signOut } = useDb();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmMobileSignOut, setConfirmMobileSignOut] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const unreadCount = currentUser
    ? notifications.filter((n) => !n.read && n.userId === currentUser.id).length
    : 0;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
        setConfirmSignOut(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false);
        setConfirmSignOut(false);
        setConfirmMobileSignOut(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      setIsProfileOpen(false);
      setConfirmSignOut(false);
      setConfirmMobileSignOut(false);
      setActiveTab('home');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-6 h-16">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2.5 text-left group focus:outline-none"
            >
              <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold text-lg shadow-sm group-hover:bg-teal-700 transition">
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M19 10.5h-5.5V5c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v5.5H5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5h5.5V19c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-5.5H19c.83 0 1.5-.67 1.5-1.5s-.67-1.5-1.5-1.5z" />
                </svg>
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight text-slate-900 group-hover:text-teal-700 transition">
                  MediFind
                </span>
                <span className="hidden sm:inline-block ml-2 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  Smart Medicine Finder
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Role-Based Navigation Links (Strictly hidden before login) */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
            {currentRole === 'guest' && (
              <button
                onClick={() => setActiveTab('home')}
                className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'home' ? 'text-teal-700 font-semibold' : ''
                }`}
              >
                Home
              </button>
            )}

            {currentRole === 'patient' && (
              <>
                <button
                  onClick={() => setActiveTab('home')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'home' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Home
                </button>
                <button
                  onClick={() => setActiveTab('search')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'search' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Search Medicines
                </button>
                <button
                  onClick={() => setActiveTab('pharmacies')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'pharmacies' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Nearby Pharmacies
                </button>
                <button
                  onClick={() => setActiveTab('customer-dashboard')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'customer-dashboard' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('requests')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'requests' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  My Requests
                </button>
                <button
                  onClick={() => setActiveTab('saved')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'saved' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Saved
                </button>
              </>
            )}

            {currentRole === 'pharmacy' && (
              <>
                <button
                  onClick={() => setActiveTab('pharmacy-dashboard')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'pharmacy-dashboard' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('pharmacy-inventory')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'pharmacy-inventory' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Inventory
                </button>
                <button
                  onClick={() => setActiveTab('pharmacy-requests')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'pharmacy-requests' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Customer Requests
                </button>
                <button
                  onClick={() => setActiveTab('pharmacy-history')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'pharmacy-history' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Stock History
                </button>
                <button
                  onClick={() => setActiveTab('pharmacy-profile')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'pharmacy-profile' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Pharmacy Profile
                </button>
              </>
            )}

            {currentRole === 'admin' && (
              <>
                <button
                  onClick={() => setActiveTab('admin-dashboard')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'admin-dashboard' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('admin-verifications')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'admin-verifications' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Verifications
                </button>
                <button
                  onClick={() => setActiveTab('admin-catalogue')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'admin-catalogue' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Medicine Catalogue
                </button>
                <button
                  onClick={() => setActiveTab('admin-analytics')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'admin-analytics' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Analytics
                </button>
                <button
                  onClick={() => setActiveTab('admin-complaints')}
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'admin-complaints' ? 'text-teal-700 font-semibold' : ''
                  }`}
                >
                  Complaints
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Auth & Account Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {currentUser ? (
              <>
                <button
                  onClick={onOpenNotifications}
                  className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
                  title="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center font-mono-numbers">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <div className="relative" ref={profileMenuRef}>
                  <button
                    onClick={() => {
                      setIsProfileOpen((prev) => !prev);
                      setConfirmSignOut(false);
                    }}
                    className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white transition"
                  >
                    <div className="w-7 h-7 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs">
                      {currentUser.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="hidden sm:block text-left text-xs">
                      <div className="font-semibold text-slate-800 leading-tight truncate max-w-[120px]">
                        {currentUser.name}
                      </div>
                      <div className="text-slate-400 capitalize text-[10px]">
                        {currentUser.role === 'patient'
                          ? 'Customer'
                          : currentUser.role === 'pharmacy'
                          ? 'Pharmacy Owner'
                          : 'Administrator'}
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                  </button>

                  {isProfileOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900">{currentUser.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                        <p className="text-[11px] text-teal-700 mt-0.5 font-medium">
                          {currentUser.role === 'patient'
                            ? `Customer · ${userLocation.district || currentUser.district}`
                            : currentUser.role === 'pharmacy'
                            ? `Pharmacy Owner · ${currentUser.district}`
                            : 'Platform Administrator'}
                        </p>
                      </div>

                      <div className="py-1">
                        {currentRole === 'patient' && (
                          <>
                            <button
                              onClick={() => {
                                setActiveTab('customer-dashboard');
                                setIsProfileOpen(false);
                              }}
                              className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                            >
                              <UserIcon className="w-4 h-4 text-slate-400" />
                              <span>Customer Dashboard</span>
                            </button>
                            <button
                              onClick={() => {
                                setActiveTab('profile');
                                setIsProfileOpen(false);
                              }}
                              className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                            >
                              <UserIcon className="w-4 h-4 text-slate-400" />
                              <span>Profile &amp; Saved Location</span>
                            </button>
                          </>
                        )}

                        {currentRole === 'pharmacy' && (
                          <button
                            onClick={() => {
                              setActiveTab('pharmacy-profile');
                              setIsProfileOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                          >
                            <Store className="w-4 h-4 text-slate-400" />
                            <span>Pharmacy Profile</span>
                          </button>
                        )}

                        <div className="border-t border-slate-100 my-1"></div>

                        {confirmSignOut ? (
                          <div className="px-4 py-2 space-y-2">
                            <p className="text-[11px] font-semibold text-slate-700">
                              Sign out of your MediFind session?
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={handleLogout}
                                disabled={isSigningOut}
                                className="flex-1 px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg text-[11px] font-semibold"
                              >
                                {isSigningOut ? 'Signing out...' : 'Confirm Sign Out'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmSignOut(false)}
                                className="px-2.5 py-1.5 border border-slate-300 text-slate-600 rounded-lg text-[11px] font-medium"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmSignOut(true)}
                            className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-medium"
                          >
                            <LogOut className="w-4 h-4 text-rose-500" />
                            <span>Sign Out</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('customer-login')}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition border ${
                    activeTab === 'customer-login' || activeTab === 'customer-register'
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Customer Login</span>
                </button>
                <button
                  onClick={() => setActiveTab('pharmacy-login')}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    activeTab === 'pharmacy-login' || activeTab === 'pharmacy-register'
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Pharmacy Portal</span>
                  <span className="sm:hidden">Pharmacy</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Navigation Bar (Only show public Home for guest; full tabs once authenticated) */}
        <div className="md:hidden flex items-center justify-around py-2 border-t border-slate-100 text-xs font-medium text-slate-600 overflow-x-auto gap-2">
          {currentRole === 'guest' && (
            <>
              <button
                onClick={() => setActiveTab('home')}
                className={`py-1 whitespace-nowrap ${activeTab === 'home' ? 'text-teal-600 font-bold' : ''}`}
              >
                Home
              </button>
              <button
                onClick={() => setActiveTab('customer-login')}
                className={`py-1 whitespace-nowrap ${
                  activeTab === 'customer-login' || activeTab === 'customer-register'
                    ? 'text-teal-600 font-bold'
                    : ''
                }`}
              >
                Customer Sign In
              </button>
              <button
                onClick={() => setActiveTab('pharmacy-login')}
                className={`py-1 whitespace-nowrap ${
                  activeTab === 'pharmacy-login' || activeTab === 'pharmacy-register'
                    ? 'text-teal-600 font-bold'
                    : ''
                }`}
              >
                Pharmacy Sign In
              </button>
            </>
          )}

          {currentRole === 'patient' && (
            <>
              <button
                onClick={() => setActiveTab('home')}
                className={`py-1 whitespace-nowrap ${activeTab === 'home' ? 'text-teal-600 font-bold' : ''}`}
              >
                Home
              </button>
              <button
                onClick={() => setActiveTab('search')}
                className={`py-1 whitespace-nowrap ${activeTab === 'search' ? 'text-teal-600 font-bold' : ''}`}
              >
                Search Meds
              </button>
              <button
                onClick={() => setActiveTab('pharmacies')}
                className={`py-1 whitespace-nowrap ${activeTab === 'pharmacies' ? 'text-teal-600 font-bold' : ''}`}
              >
                Pharmacies
              </button>
              <button
                onClick={() => setActiveTab('customer-dashboard')}
                className={`py-1 whitespace-nowrap ${
                  activeTab === 'customer-dashboard' ? 'text-teal-600 font-bold' : ''
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('requests')}
                className={`py-1 whitespace-nowrap ${activeTab === 'requests' ? 'text-teal-600 font-bold' : ''}`}
              >
                Requests
              </button>
            </>
          )}

          {currentRole === 'pharmacy' && (
            <>
              <button
                onClick={() => setActiveTab('pharmacy-dashboard')}
                className={`py-1 whitespace-nowrap ${activeTab === 'pharmacy-dashboard' ? 'text-teal-600 font-bold' : ''}`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('pharmacy-inventory')}
                className={`py-1 whitespace-nowrap ${activeTab === 'pharmacy-inventory' ? 'text-teal-600 font-bold' : ''}`}
              >
                Inventory
              </button>
              <button
                onClick={() => setActiveTab('pharmacy-requests')}
                className={`py-1 whitespace-nowrap ${activeTab === 'pharmacy-requests' ? 'text-teal-600 font-bold' : ''}`}
              >
                Requests
              </button>
              <button
                onClick={() => setActiveTab('pharmacy-history')}
                className={`py-1 whitespace-nowrap ${activeTab === 'pharmacy-history' ? 'text-teal-600 font-bold' : ''}`}
              >
                History
              </button>
              <button
                onClick={() => setActiveTab('pharmacy-profile')}
                className={`py-1 whitespace-nowrap ${activeTab === 'pharmacy-profile' ? 'text-teal-600 font-bold' : ''}`}
              >
                Profile
              </button>
            </>
          )}

          {currentRole === 'admin' && (
            <>
              <button
                onClick={() => setActiveTab('admin-dashboard')}
                className={`py-1 whitespace-nowrap ${activeTab === 'admin-dashboard' ? 'text-teal-600 font-bold' : ''}`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('admin-verifications')}
                className={`py-1 whitespace-nowrap ${activeTab === 'admin-verifications' ? 'text-teal-600 font-bold' : ''}`}
              >
                Verifications
              </button>
              <button
                onClick={() => setActiveTab('admin-catalogue')}
                className={`py-1 whitespace-nowrap ${activeTab === 'admin-catalogue' ? 'text-teal-600 font-bold' : ''}`}
              >
                Catalogue
              </button>
              <button
                onClick={() => setActiveTab('admin-analytics')}
                className={`py-1 whitespace-nowrap ${activeTab === 'admin-analytics' ? 'text-teal-600 font-bold' : ''}`}
              >
                Analytics
              </button>
            </>
          )}

          {currentRole !== 'guest' && (
            confirmMobileSignOut ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleLogout}
                  disabled={isSigningOut}
                  className="px-2 py-1 bg-rose-600 text-white rounded text-[11px] font-semibold whitespace-nowrap"
                >
                  {isSigningOut ? 'Exiting...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmMobileSignOut(false)}
                  className="px-2 py-1 border border-slate-300 text-slate-600 rounded text-[11px] whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmMobileSignOut(true)}
                className="py-1 whitespace-nowrap text-rose-600 font-semibold flex items-center gap-1 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
};
