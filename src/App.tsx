/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { DbProvider, useDb } from './context/DbContext';
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { LandingPage } from './components/patient/LandingPage';
import { MedicineSearch } from './components/patient/MedicineSearch';
import { NearbyPharmacies } from './components/patient/NearbyPharmacies';
import { CustomerDashboard } from './components/patient/CustomerDashboard';
import { MedicineRequestsList } from './components/patient/MedicineRequestsList';
import { SavedItems } from './components/patient/SavedItems';
import { PatientProfile } from './components/patient/PatientProfile';
import { PharmacyDashboard, PharmacySection } from './components/pharmacy/PharmacyDashboard';
import { AdminDashboard, AdminSection } from './components/admin/AdminDashboard';
import { NotificationsModal } from './components/common/NotificationsModal';
import { CustomerAuthPage } from './components/auth/CustomerAuthPage';
import { PharmacyAuthPage } from './components/auth/PharmacyAuthPage';
import { AdminAuthPage } from './components/auth/AdminAuthPage';

const PATIENT_ONLY_TABS = new Set([
  'search',
  'pharmacies',
  'customer-dashboard',
  'requests',
  'saved',
  'profile',
]);

const PHARMACY_ONLY_TABS = new Set([
  'pharmacy-dashboard',
  'pharmacy-inventory',
  'pharmacy-requests',
  'pharmacy-history',
  'pharmacy-profile',
]);

const ADMIN_ONLY_TABS = new Set([
  'admin-dashboard',
  'admin-verifications',
  'admin-catalogue',
  'admin-analytics',
  'admin-complaints',
]);

function MainLayout() {
  const { authLoading, currentUser, currentRole } = useDb();
  const [activeTab, setActiveTabState] = useState<string>('home');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // Strict route guard wrapper for all navigation clicks
  const setActiveTab = (nextTab: string) => {
    if (PATIENT_ONLY_TABS.has(nextTab) && currentRole !== 'patient') {
      if (currentRole === 'pharmacy') {
        setActiveTabState('pharmacy-dashboard');
      } else if (currentRole === 'admin') {
        setActiveTabState('admin-dashboard');
      } else {
        setActiveTabState('customer-login');
      }
      return;
    }

    if (PHARMACY_ONLY_TABS.has(nextTab) && currentRole !== 'pharmacy') {
      setActiveTabState('pharmacy-login');
      return;
    }

    if (ADMIN_ONLY_TABS.has(nextTab) && currentRole !== 'admin') {
      setActiveTabState('admin-login');
      return;
    }

    setActiveTabState(nextTab);
  };

  // Redirect authenticated users away from login/register tabs automatically
  useEffect(() => {
    if (!currentUser) return;
    if (
      activeTab === 'customer-login' ||
      activeTab === 'customer-register' ||
      activeTab === 'pharmacy-login' ||
      activeTab === 'pharmacy-register' ||
      activeTab === 'admin-login'
    ) {
      if (currentRole === 'patient') setActiveTabState('customer-dashboard');
      else if (currentRole === 'pharmacy') setActiveTabState('pharmacy-dashboard');
      else if (currentRole === 'admin') setActiveTabState('admin-dashboard');
    }
  }, [currentUser, currentRole, activeTab]);

  // Ensure pharmacy/admin users land on their portal on initial session load, and unauthenticated users never remain on protected tabs
  useEffect(() => {
    if (authLoading) return;
    if (!currentUser) {
      setIsNotificationsOpen(false);
      if (
        PATIENT_ONLY_TABS.has(activeTab) ||
        PHARMACY_ONLY_TABS.has(activeTab) ||
        ADMIN_ONLY_TABS.has(activeTab)
      ) {
        if (PHARMACY_ONLY_TABS.has(activeTab)) setActiveTabState('pharmacy-login');
        else if (ADMIN_ONLY_TABS.has(activeTab)) setActiveTabState('admin-login');
        else setActiveTabState('customer-login');
      }
      return;
    }
    if (currentRole === 'pharmacy' && activeTab === 'home') {
      setActiveTabState('pharmacy-dashboard');
    } else if (currentRole === 'admin' && activeTab === 'home') {
      setActiveTabState('admin-dashboard');
    }
  }, [authLoading, currentUser, currentRole, activeTab]);

  const getPharmacySection = (): PharmacySection => {
    if (activeTab === 'pharmacy-inventory') return 'inventory';
    if (activeTab === 'pharmacy-requests') return 'requests';
    if (activeTab === 'pharmacy-history') return 'history';
    if (activeTab === 'pharmacy-profile') return 'profile';
    return 'dashboard';
  };

  const getAdminSection = (): AdminSection => {
    if (activeTab === 'admin-catalogue') return 'catalogue';
    if (activeTab === 'admin-analytics') return 'analytics';
    if (activeTab === 'admin-complaints') return 'complaints';
    return 'verifications';
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Main Navigation Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <LandingPage
            onSearchClick={() =>
              setActiveTab(currentRole === 'patient' ? 'search' : 'customer-login')
            }
            onRegisterPharmacyClick={() => setActiveTab('pharmacy-register')}
          />
        )}

        {/* Protected Customer Views (Strictly gated behind customer authentication) */}
        {activeTab === 'search' && currentRole === 'patient' && (
          <MedicineSearch onRequireAuth={() => setActiveTab('customer-login')} />
        )}

        {activeTab === 'pharmacies' && currentRole === 'patient' && (
          <NearbyPharmacies onRequireAuth={() => setActiveTab('customer-login')} />
        )}

        {activeTab === 'customer-dashboard' && currentRole === 'patient' && (
          <CustomerDashboard
            onNavigateToSearch={() => setActiveTab('search')}
            onNavigateToPharmacies={() => setActiveTab('pharmacies')}
            onRequireAuth={() => setActiveTab('customer-login')}
            onSignedOut={() => setActiveTabState('home')}
          />
        )}

        {activeTab === 'requests' && currentRole === 'patient' && (
          <MedicineRequestsList onRequireAuth={() => setActiveTab('customer-login')} />
        )}

        {activeTab === 'saved' && currentRole === 'patient' && (
          <SavedItems
            onNavigateToSearch={() => setActiveTab('search')}
            onRequireAuth={() => setActiveTab('customer-login')}
          />
        )}

        {activeTab === 'profile' && currentRole === 'patient' && (
          <PatientProfile onRequireAuth={() => setActiveTab('customer-login')} />
        )}

        {/* Separate Authentication Routes */}
        {activeTab === 'customer-login' && (
          <CustomerAuthPage
            initialMode="login"
            onSuccess={() => setActiveTabState('customer-dashboard')}
            onBackHome={() => setActiveTabState('home')}
            onSwitchToPharmacyLogin={() => setActiveTabState('pharmacy-login')}
          />
        )}

        {activeTab === 'customer-register' && (
          <CustomerAuthPage
            initialMode="register"
            onSuccess={() => setActiveTabState('customer-dashboard')}
            onBackHome={() => setActiveTabState('home')}
            onSwitchToPharmacyLogin={() => setActiveTabState('pharmacy-login')}
          />
        )}

        {activeTab === 'pharmacy-login' && (
          <PharmacyAuthPage
            initialMode="login"
            onSuccess={() => setActiveTabState('pharmacy-dashboard')}
            onBackHome={() => setActiveTabState('home')}
            onSwitchToCustomerLogin={() => setActiveTabState('customer-login')}
          />
        )}

        {activeTab === 'pharmacy-register' && (
          <PharmacyAuthPage
            initialMode="register"
            onSuccess={() => setActiveTabState('pharmacy-dashboard')}
            onBackHome={() => setActiveTabState('home')}
            onSwitchToCustomerLogin={() => setActiveTabState('customer-login')}
          />
        )}

        {activeTab === 'admin-login' && (
          <AdminAuthPage
            onSuccess={() => setActiveTabState('admin-dashboard')}
            onBackHome={() => setActiveTabState('home')}
          />
        )}

        {/* Pharmacy Owner Views */}
        {PHARMACY_ONLY_TABS.has(activeTab) && currentRole === 'pharmacy' && (
          <PharmacyDashboard
            section={getPharmacySection()}
            onRequireAuth={() => setActiveTabState('pharmacy-login')}
            onSignedOut={() => setActiveTabState('home')}
          />
        )}

        {/* Administrator Views */}
        {ADMIN_ONLY_TABS.has(activeTab) && currentRole === 'admin' && (
          <AdminDashboard
            section={getAdminSection()}
            onRequireAuth={() => setActiveTabState('admin-login')}
          />
        )}
      </main>

      {/* Footer */}
      <Footer onNavigate={(tab) => setActiveTab(tab)} currentRole={currentRole} />

      {isNotificationsOpen && currentUser && (
        <NotificationsModal
          onClose={() => setIsNotificationsOpen(false)}
          onNavigateToRequests={() => {
            setActiveTab(currentRole === 'pharmacy' ? 'pharmacy-requests' : 'requests');
            setIsNotificationsOpen(false);
          }}
          onNavigateToInventory={() => {
            setActiveTab('pharmacy-inventory');
            setIsNotificationsOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <DbProvider>
      <MainLayout />
    </DbProvider>
  );
}
