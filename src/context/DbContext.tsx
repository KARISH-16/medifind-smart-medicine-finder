import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import {
  User,
  UserRole,
  UserLocation,
  Pharmacy,
  Medicine,
  PharmacyInventory,
  InventoryUpdateHistory,
  MedicineRequest,
  RequestResponse,
  AppNotification,
  Complaint,
  SearchQueryLog,
  CustomerReservationRecord,
  EnrichedInventoryItem,
} from '../types';
import {
  calculateDistanceKm,
  findNearestDistrict,
  getLocationCoordinates,
} from '../data/tamilNaduLocations';
import {
  CustomerRegisterPayload,
  PharmacyRegisterPayload,
  changePassword,
  loadSessionProfile,
  loginWithExpectedRole,
  logoutUser,
  registerCustomer,
  registerPharmacyOwner,
  sendPasswordReset,
  setupFirstAdmin,
} from '../services/authService';
import {
  NearbyPharmacyItem,
  PublicStatistics,
  addInventoryItemApi,
  cancelMedicineRequestApi,
  createMedicineRequestApi,
  createPharmacyProfileApi,
  deactivateInventoryItemApi,
  fetchAdminOverviewApi,
  fetchCustomerWorkspaceApi,
  fetchMedicineCatalogueApi,
  fetchNearbyPharmaciesApi,
  fetchNotificationsApi,
  fetchPharmacyWorkspaceApi,
  fetchPublicStatisticsApi,
  logSearchQueryApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  resolveComplaintApi,
  respondToRequestApi,
  searchMedicinesApi,
  submitComplaintApi,
  toggleSavedMedicineApi,
  toggleSavedPharmacyApi,
  updateCustomerProfileApi,
  updateInventoryDetailsApi,
  updateInventoryStockAtomicApi,
  updatePharmacyProfileApi,
  updatePharmacyVerificationApi,
  upsertMedicineCatalogApi,
  bulkPreviewInventoryApi,
  bulkImportInventoryApi,
} from '../services/dataService';
import { isBatchExpired } from '../services/mappers';

export interface GpsResult {
  ok: boolean;
  lat?: number;
  lng?: number;
  nearestDistrict?: string;
  errorType?: 'unsupported' | 'denied' | 'unavailable' | 'timeout';
  message?: string;
}

interface DbContextType {
  authLoading: boolean;
  dataLoading: boolean;
  currentUser: User | null;
  currentRole: UserRole | 'guest';
  publicStats: PublicStatistics;
  userLocation: UserLocation;
  pharmacies: Pharmacy[];
  medicines: Medicine[];
  inventory: PharmacyInventory[];
  inventoryHistory: InventoryUpdateHistory[];
  requests: MedicineRequest[];
  responses: RequestResponse[];
  notifications: AppNotification[];
  complaints: Complaint[];
  searchLogs: SearchQueryLog[];
  reservationHistory: CustomerReservationRecord[];
  savedPharmacyIds: string[];
  savedMedicineIds: string[];

  // Auth actions
  loginCustomer: (email: string, password: string) => Promise<User>;
  loginPharmacyOwner: (email: string, password: string) => Promise<User>;
  loginAdmin: (email: string, password: string) => Promise<User>;
  claimFirstAdmin: (payload: { name: string; email: string; password: string }) => Promise<User>;
  registerCustomerAccount: (
    payload: CustomerRegisterPayload
  ) => Promise<{ requiresEmailConfirmation: boolean }>;
  registerPharmacyAccount: (
    payload: PharmacyRegisterPayload
  ) => Promise<{ requiresEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<string>;
  updateOwnPassword: (currentPassword: string, newPassword: string) => Promise<string>;

  // Profile & location
  updateCustomerProfile: (updates: {
    name: string;
    phone: string;
    district: string;
    locality: string;
    address?: string;
    pincode?: string;
    latitude?: number;
    longitude?: number;
  }) => Promise<void>;
  updateUserLocation: (
    district: string,
    locality?: string,
    lat?: number,
    lng?: number,
    isGps?: boolean,
    address?: string,
    pincode?: string
  ) => Promise<void>;
  requestGpsLocation: () => Promise<GpsResult>;

  // Search & Retrieval
  getEnrichedInventory: () => EnrichedInventoryItem[];
  searchMedicinesLive: (params: {
    q?: string;
    district?: string;
    locality?: string;
    pharmacyId?: string;
    form?: string;
    availability?: string;
    rx?: string;
    maxPrice?: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
    sortBy?: string;
  }) => Promise<{ results: EnrichedInventoryItem[]; verifiedPharmacies: Pharmacy[] }>;
  fetchNearbyPharmaciesLive: (params: {
    q?: string;
    district?: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
  }) => Promise<NearbyPharmacyItem[]>;
  getPharmacyById: (id: string) => Pharmacy | undefined;
  getMedicineById: (id: string) => Medicine | undefined;
  logSearchQuery: (
    query: string,
    district: string,
    locality: string,
    resultsCount: number
  ) => Promise<void>;
  refreshPublicStats: () => Promise<void>;
  refreshAllData: () => Promise<void>;

  // Pharmacy inventory actions
  addInventoryItem: (item: {
    pharmacyId: string;
    medicineId?: string;
    customMedicine?: {
      name: string;
      brandName?: string;
      genericName: string;
      composition?: string;
      strength?: string;
      form?: string;
      manufacturer?: string;
      prescriptionRequired?: boolean;
      standardMrp?: number;
      category?: string;
    };
    quantity: number;
    mrp: number;
    listedPrice: number;
    batchNumber: string;
    expiryDate: string;
    lowStockThreshold: number;
  }) => Promise<void>;
  updateInventoryItem: (
    id: string,
    updates: {
      quantity: number;
      mrp: number;
      listedPrice: number;
      batchNumber: string;
      expiryDate: string;
      lowStockThreshold: number;
    }
  ) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  updateStockQuantity: (
    id: string,
    newQuantity: number,
    updateType?: 'restock' | 'dispense' | 'correction',
    notes?: string
  ) => Promise<void>;
  bulkPreviewInventory: (file: File, defaultAction?: string) => Promise<any>;
  bulkImportInventory: (
    rows: any[],
    defaultAction: string,
    fileHash?: string | null,
    fileName?: string | null
  ) => Promise<any>;

  // Pharmacy management
  createPharmacyProfile: (payload: {
    name: string;
    ownerName: string;
    email: string;
    phone: string;
    contactNumber: string;
    whatsappNumber?: string;
    fullAddress: string;
    district: string;
    locality: string;
    pincode: string;
    lat: number;
    lng: number;
    drugLicenseNumber: string;
    pharmacistName: string;
    pharmacistRegNumber: string;
    openingHours: string;
    licenseFile?: File | null;
  }) => Promise<Pharmacy>;
  updatePharmacyProfile: (
    pharmacyId: string,
    updates: Partial<{
      name: string;
      contactNumber: string;
      whatsappNumber: string;
      fullAddress: string;
      district: string;
      locality: string;
      pincode: string;
      lat: number;
      lng: number;
      openingHours: string;
    }>
  ) => Promise<void>;
  approvePharmacy: (id: string, remarks?: string) => Promise<void>;
  rejectPharmacy: (id: string, remarks?: string) => Promise<void>;
  togglePharmacySuspension: (id: string) => Promise<void>;

  // Catalog actions
  addMedicineCatalog: (medicine: Omit<Medicine, 'id'>) => Promise<void>;
  updateMedicineCatalog: (id: string, updates: Omit<Medicine, 'id'>) => Promise<void>;

  // Medicine requests
  createMedicineRequest: (req: {
    medicineName: string;
    genericName?: string;
    quantity: number;
    form?: string;
    preferredDistrict: string;
    preferredLocality: string;
    prescriptionFile?: File | null;
    notes?: string;
    targetPharmacyId?: string;
  }) => Promise<void>;
  cancelMedicineRequest: (id: string) => Promise<void>;
  respondToRequest: (resp: {
    requestId: string;
    pharmacyId: string;
    status: 'accepted' | 'rejected' | 'available';
    quotedPrice?: number;
    estimatedAvailabilityTime?: string;
    notes?: string;
  }) => Promise<void>;

  // Saved items
  toggleSavePharmacy: (id: string) => Promise<void>;
  toggleSaveMedicine: (id: string) => Promise<void>;

  // Complaints & Notifications
  submitComplaint: (c: {
    pharmacyId?: string;
    pharmacyName?: string;
    subject: string;
    description: string;
  }) => Promise<void>;
  resolveComplaint: (id: string, notes?: string) => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
}

const DEFAULT_TN_CENTER = { lat: 11.1271, lng: 78.6569 };

const EMPTY_PUBLIC_STATS: PublicStatistics = {
  verifiedPharmaciesCount: 0,
  verifiedStockListingsCount: 0,
  districtsCovered: 38,
  featuredPharmacy: null,
  updatedAt: new Date().toISOString(),
};

const DbContext = createContext<DbContextType | undefined>(undefined);

export const DbProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [publicStats, setPublicStats] = useState<PublicStatistics>(EMPTY_PUBLIC_STATS);

  const [userLocation, setUserLocation] = useState<UserLocation>({
    district: '',
    locality: '',
    lat: DEFAULT_TN_CENTER.lat,
    lng: DEFAULT_TN_CENTER.lng,
    isGps: false,
    hasExplicitSelection: false,
  });

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [inventory, setInventory] = useState<PharmacyInventory[]>([]);
  const [inventoryHistory, setInventoryHistory] = useState<InventoryUpdateHistory[]>([]);
  const [requests, setRequests] = useState<MedicineRequest[]>([]);
  const [responses, setResponses] = useState<RequestResponse[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [searchLogs, setSearchLogs] = useState<SearchQueryLog[]>([]);
  const [reservationHistory, setReservationHistory] = useState<CustomerReservationRecord[]>([]);
  const [savedPharmacyIds, setSavedPharmacyIds] = useState<string[]>([]);
  const [savedMedicineIds, setSavedMedicineIds] = useState<string[]>([]);

  const clearAuthenticatedState = useCallback(() => {
    setPharmacies([]);
    setMedicines([]);
    setInventory([]);
    setInventoryHistory([]);
    setRequests([]);
    setResponses([]);
    setNotifications([]);
    setComplaints([]);
    setSearchLogs([]);
    setReservationHistory([]);
    setSavedPharmacyIds([]);
    setSavedMedicineIds([]);
  }, []);

  const refreshPublicStats = useCallback(async () => {
    try {
      const stats = await fetchPublicStatisticsApi();
      setPublicStats(stats);
    } catch (err) {
      console.error('Failed to load public statistics:', err);
    }
  }, []);

  const applyUserLocationFromProfile = useCallback((user: User) => {
    if (user.role !== 'patient') return;
    const coords =
      user.latitude && user.longitude
        ? { lat: user.latitude, lng: user.longitude }
        : getLocationCoordinates(user.district, user.locality);
    setUserLocation({
      district: user.district,
      locality: user.locality,
      address: user.address,
      pincode: user.pincode,
      lat: coords.lat,
      lng: coords.lng,
      isGps: false,
      hasExplicitSelection: Boolean(user.district),
    });
  }, []);

  const loadRoleWorkspace = useCallback(async (user: User) => {
    setDataLoading(true);
    try {
      if (user.role === 'patient') {
        const [catalogue, searchRes, workspace, notifs] = await Promise.all([
          fetchMedicineCatalogueApi(),
          searchMedicinesApi({}),
          fetchCustomerWorkspaceApi(),
          fetchNotificationsApi(),
        ]);
        setMedicines(catalogue);
        setPharmacies(searchRes.verifiedPharmacies);
        setInventory(
          searchRes.results.map(({ medicine: _m, pharmacy: _p, distanceKm: _d, ...inv }) => inv)
        );
        setRequests(workspace.requests);
        setResponses(workspace.responses);
        setComplaints(workspace.complaints);
        setSavedMedicineIds(workspace.savedMedicineIds);
        setSavedPharmacyIds(workspace.savedPharmacyIds);
        setSearchLogs(workspace.searchLogs);
        setReservationHistory(workspace.reservationHistory);
        setInventoryHistory([]);
        setNotifications(notifs);
      } else if (user.role === 'pharmacy') {
        const [ws, notifs] = await Promise.all([
          fetchPharmacyWorkspaceApi(),
          fetchNotificationsApi(),
        ]);
        setPharmacies(ws.pharmacy ? [ws.pharmacy] : []);
        setMedicines(ws.medicines);
        setInventory(ws.inventory);
        setInventoryHistory(ws.inventoryHistory);
        setRequests(ws.requests);
        setResponses(ws.responses);
        setNotifications(notifs);
        setComplaints([]);
        setSavedMedicineIds([]);
        setSavedPharmacyIds([]);
        setSearchLogs([]);
        setReservationHistory([]);
      } else if (user.role === 'admin') {
        const [overview, notifs] = await Promise.all([
          fetchAdminOverviewApi(),
          fetchNotificationsApi(),
        ]);
        setPharmacies(overview.pharmacies);
        setMedicines(overview.medicines);
        setInventory(overview.inventory);
        setInventoryHistory(overview.inventoryHistory);
        setRequests(overview.requests);
        setResponses(overview.responses);
        setComplaints(overview.complaints);
        setSearchLogs(overview.searchLogs);
        setNotifications(notifs);
        setSavedMedicineIds([]);
        setSavedPharmacyIds([]);
        setReservationHistory([]);
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    await refreshPublicStats();
    if (currentUser) {
      try {
        await loadRoleWorkspace(currentUser);
      } catch (err: any) {
        if (err?.status === 401) {
          setCurrentUser(null);
          clearAuthenticatedState();
          return;
        }
        throw err;
      }
    }
  }, [clearAuthenticatedState, currentUser, loadRoleWorkspace, refreshPublicStats]);

  // Initial load: public statistics + current session
  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        await refreshPublicStats();
        const session = await loadSessionProfile();
        if (!isMounted) return;
        if (session.user) {
          setCurrentUser(session.user);
          applyUserLocationFromProfile(session.user);
          await loadRoleWorkspace(session.user);
        }
      } catch (err) {
        console.error('Failed to initialize MediFind session:', err);
      } finally {
        if (isMounted) setAuthLoading(false);
      }
    }
    init();
    return () => {
      isMounted = false;
    };
  }, [applyUserLocationFromProfile, loadRoleWorkspace, refreshPublicStats]);

  // Real-time Server-Sent Events subscription + 20s polling fallback for dynamic stats
  useEffect(() => {
    const es = new EventSource('/api/events');

    const handleStatsUpdate = (evt: MessageEvent) => {
      try {
        const parsed = JSON.parse(evt.data);
        if (typeof parsed.verifiedPharmaciesCount === 'number') {
          setPublicStats(parsed);
        }
      } catch {
        refreshPublicStats();
      }
      if (currentUser) {
        loadRoleWorkspace(currentUser).catch(() => {});
      }
    };

    const handleWorkspaceEvent = () => {
      if (currentUser) {
        loadRoleWorkspace(currentUser).catch(() => {});
      }
    };

    es.addEventListener('connected', handleStatsUpdate as EventListener);
    es.addEventListener('stats_updated', handleStatsUpdate as EventListener);
    es.addEventListener('request_created', handleWorkspaceEvent);
    es.addEventListener('request_responded', handleWorkspaceEvent);
    es.addEventListener('request_updated', handleWorkspaceEvent);
    es.addEventListener('complaint_created', handleWorkspaceEvent);

    const pollTimer = setInterval(() => {
      refreshPublicStats();
    }, 20000);

    return () => {
      es.close();
      clearInterval(pollTimer);
    };
  }, [currentUser, loadRoleWorkspace, refreshPublicStats]);

  // Sync auth state if any protected API request returns 401 (expired or revoked session)
  useEffect(() => {
    const handleUnauthorized = () => {
      setCurrentUser(null);
      clearAuthenticatedState();
      setUserLocation({
        district: '',
        locality: '',
        lat: DEFAULT_TN_CENTER.lat,
        lng: DEFAULT_TN_CENTER.lng,
        isGps: false,
        hasExplicitSelection: false,
      });
    };
    window.addEventListener('medifind-unauthorized', handleUnauthorized);
    return () => window.removeEventListener('medifind-unauthorized', handleUnauthorized);
  }, [clearAuthenticatedState]);

  // Auth methods
  const loginCustomer = async (email: string, password: string): Promise<User> => {
    const { user } = await loginWithExpectedRole(email, password, 'patient');
    clearAuthenticatedState();
    setCurrentUser(user);
    applyUserLocationFromProfile(user);
    await loadRoleWorkspace(user);
    return user;
  };

  const loginPharmacyOwner = async (email: string, password: string): Promise<User> => {
    const { user } = await loginWithExpectedRole(email, password, 'pharmacy');
    clearAuthenticatedState();
    setCurrentUser(user);
    await loadRoleWorkspace(user);
    return user;
  };

  const loginAdmin = async (email: string, password: string): Promise<User> => {
    const { user } = await loginWithExpectedRole(email, password, 'admin');
    clearAuthenticatedState();
    setCurrentUser(user);
    await loadRoleWorkspace(user);
    return user;
  };

  const claimFirstAdmin = async (payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<User> => {
    const { user } = await setupFirstAdmin(payload);
    clearAuthenticatedState();
    setCurrentUser(user);
    await loadRoleWorkspace(user);
    return user;
  };

  const registerCustomerAccount = async (payload: CustomerRegisterPayload) => {
    const res = await registerCustomer(payload);
    if (res.user) {
      clearAuthenticatedState();
      setCurrentUser(res.user);
      applyUserLocationFromProfile(res.user);
      await loadRoleWorkspace(res.user);
    }
    return { requiresEmailConfirmation: res.requiresEmailConfirmation };
  };

  const registerPharmacyAccount = async (payload: PharmacyRegisterPayload) => {
    const res = await registerPharmacyOwner(payload);
    if (res.user) {
      clearAuthenticatedState();
      setCurrentUser(res.user);
      await loadRoleWorkspace(res.user);
      await refreshPublicStats();
    }
    return { requiresEmailConfirmation: res.requiresEmailConfirmation };
  };

  const signOut = async () => {
    try {
      await logoutUser();
    } finally {
      setCurrentUser(null);
      clearAuthenticatedState();
      setUserLocation({
        district: '',
        locality: '',
        lat: DEFAULT_TN_CENTER.lat,
        lng: DEFAULT_TN_CENTER.lng,
        isGps: false,
        hasExplicitSelection: false,
      });
      await refreshPublicStats().catch(() => {});
    }
  };

  const requestPasswordReset = async (email: string) => {
    return sendPasswordReset(email);
  };

  const updateOwnPassword = async (currentPassword: string, newPassword: string) => {
    return changePassword(currentPassword, newPassword);
  };

  // Location & Profile
  const updateCustomerProfile = async (updates: {
    name: string;
    phone: string;
    district: string;
    locality: string;
    address?: string;
    pincode?: string;
    latitude?: number;
    longitude?: number;
  }) => {
    if (!currentUser) throw new Error('Authentication required.');
    const updated = await updateCustomerProfileApi(updates);
    setCurrentUser(updated);
    applyUserLocationFromProfile(updated);
  };

  const updateUserLocation = async (
    district: string,
    locality = '',
    lat?: number,
    lng?: number,
    isGps = false,
    address?: string,
    pincode?: string
  ) => {
    const hasDistrict = Boolean(district.trim());
    const coords =
      lat !== undefined && lng !== undefined
        ? { lat, lng }
        : hasDistrict
        ? getLocationCoordinates(district, locality)
        : DEFAULT_TN_CENTER;

    setUserLocation({
      district: district.trim(),
      locality: locality.trim(),
      address,
      pincode,
      lat: coords.lat,
      lng: coords.lng,
      isGps,
      hasExplicitSelection: hasDistrict || (lat !== undefined && lng !== undefined),
    });

    if (currentUser && currentUser.role === 'patient' && hasDistrict) {
      try {
        const updated = await updateCustomerProfileApi({
          name: currentUser.name,
          phone: currentUser.phone,
          district: district.trim(),
          locality: locality.trim() || 'Main Area',
          address: address ?? currentUser.address,
          pincode: pincode ?? currentUser.pincode,
          latitude: coords.lat,
          longitude: coords.lng,
        });
        setCurrentUser(updated);
      } catch (err) {
        console.error('Failed to persist location to profile:', err);
      }
    }
  };

  const requestGpsLocation = async (): Promise<GpsResult> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return {
        ok: false,
        errorType: 'unsupported',
        message: 'GPS geolocation is not supported by your browser. Please select your district manually.',
      };
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const userLat = pos.coords.latitude;
          const userLng = pos.coords.longitude;
          const nearest = findNearestDistrict(userLat, userLng);
          // Leave district filter empty when GPS is active so cross-border pharmacies within radius are included
          await updateUserLocation('', `GPS (${nearest.name})`, userLat, userLng, true);
          resolve({
            ok: true,
            lat: userLat,
            lng: userLng,
            nearestDistrict: nearest.name,
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            resolve({
              ok: false,
              errorType: 'denied',
              message:
                'Location permission was denied. Allow browser location access or select your Tamil Nadu district manually.',
            });
          } else if (err.code === err.TIMEOUT) {
            resolve({
              ok: false,
              errorType: 'timeout',
              message:
                'Location request timed out. Please try again or select your district manually.',
            });
          } else {
            resolve({
              ok: false,
              errorType: 'unavailable',
              message:
                'Your device location is currently unavailable. Please choose your district manually.',
            });
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  };

  // Enriched inventory (excludes expired batches and unverified pharmacies)
  const getEnrichedInventory = (): EnrichedInventoryItem[] => {
    const medicineLookup: Record<string, Medicine> = {};
    for (const m of medicines) {
      medicineLookup[m.id] = m;
    }

    const pharmacyLookup: Record<string, Pharmacy> = {};
    for (const p of pharmacies) {
      pharmacyLookup[p.id] = p;
    }

    const results: EnrichedInventoryItem[] = [];
    for (const item of inventory) {
      if (item.isActive === false) continue;
      if (isBatchExpired(item.expiryDate)) continue;

      const medicine = medicineLookup[item.medicineId];
      const pharmacy = pharmacyLookup[item.pharmacyId];
      if (!medicine || !pharmacy) continue;
      if (pharmacy.verificationStatus !== 'verified') continue;

      const distanceKm = userLocation.hasExplicitSelection
        ? calculateDistanceKm(userLocation.lat, userLocation.lng, pharmacy.lat, pharmacy.lng)
        : undefined;

      results.push({
        ...item,
        medicine,
        pharmacy,
        distanceKm,
      });
    }

    return results;
  };

  const searchMedicinesLive = useCallback(
    async (params: {
      q?: string;
      district?: string;
      locality?: string;
      pharmacyId?: string;
      form?: string;
      availability?: string;
      rx?: string;
      maxPrice?: string;
      lat?: number;
      lng?: number;
      radiusKm?: number;
      sortBy?: string;
    }) => {
      return searchMedicinesApi(params);
    },
    []
  );

  const fetchNearbyPharmaciesLive = useCallback(
    async (params: {
      q?: string;
      district?: string;
      lat?: number;
      lng?: number;
      radiusKm?: number;
    }) => {
      return fetchNearbyPharmaciesApi(params);
    },
    []
  );

  const getPharmacyById = (id: string) => pharmacies.find((p) => p.id === id);
  const getMedicineById = (id: string) => medicines.find((m) => m.id === id);

  const logSearchQuery = async (
    query: string,
    district: string,
    locality: string,
    resultsCount: number
  ) => {
    if (!currentUser || currentUser.role !== 'patient') return;
    const saved = await logSearchQueryApi({
      query,
      district: district || 'All Districts',
      locality,
      resultsCount,
    });
    if (saved) {
      setSearchLogs((prev) => [saved, ...prev]);
    }
  };

  // Inventory actions
  const addInventoryItem = async (item: {
    pharmacyId: string;
    medicineId?: string;
    customMedicine?: {
      name: string;
      brandName?: string;
      genericName: string;
      composition?: string;
      strength?: string;
      form?: string;
      manufacturer?: string;
      prescriptionRequired?: boolean;
      standardMrp?: number;
      category?: string;
    };
    quantity: number;
    mrp: number;
    listedPrice: number;
    batchNumber: string;
    expiryDate: string;
    lowStockThreshold: number;
  }) => {
    if (!currentUser) throw new Error('Authentication required.');
    const res = await addInventoryItemApi(item);
    setInventory((prev) => [res.item, ...prev]);
    if (res.medicine) {
      setMedicines((prev) => [...prev, res.medicine!]);
    }
    await loadRoleWorkspace(currentUser);
    await refreshPublicStats();
  };

  const updateInventoryItem = async (
    id: string,
    updates: {
      quantity: number;
      mrp: number;
      listedPrice: number;
      batchNumber: string;
      expiryDate: string;
      lowStockThreshold: number;
    }
  ) => {
    if (!currentUser) throw new Error('Authentication required.');
    const updated = await updateInventoryDetailsApi(id, updates);
    setInventory((prev) => prev.map((i) => (i.id === id ? updated : i)));
    await loadRoleWorkspace(currentUser);
    await refreshPublicStats();
  };

  const deleteInventoryItem = async (id: string) => {
    if (!currentUser) throw new Error('Authentication required.');
    await deactivateInventoryItemApi(id);
    setInventory((prev) => prev.filter((i) => i.id !== id));
    await loadRoleWorkspace(currentUser);
    await refreshPublicStats();
  };

  const updateStockQuantity = async (
    id: string,
    newQuantity: number,
    updateType: 'restock' | 'dispense' | 'correction' = 'correction',
    notes?: string
  ) => {
    if (!currentUser) throw new Error('Authentication required.');
    const updated = await updateInventoryStockAtomicApi(id, newQuantity, updateType, notes);
    setInventory((prev) => prev.map((i) => (i.id === id ? updated : i)));
    await loadRoleWorkspace(currentUser);
    await refreshPublicStats();
  };

  const bulkPreviewInventory = async (file: File, defaultAction = 'ADD') => {
    if (!currentUser) throw new Error('Authentication required.');
    return bulkPreviewInventoryApi(file, defaultAction);
  };

  const bulkImportInventory = async (
    rows: any[],
    defaultAction: string,
    fileHash?: string | null,
    fileName?: string | null
  ) => {
    if (!currentUser) throw new Error('Authentication required.');
    const res = await bulkImportInventoryApi(rows, defaultAction, fileHash, fileName);
    await loadRoleWorkspace(currentUser);
    await refreshPublicStats();
    return res;
  };

  // Pharmacy profile management
  const createPharmacyProfile = async (payload: {
    name: string;
    ownerName: string;
    email: string;
    phone: string;
    contactNumber: string;
    whatsappNumber?: string;
    fullAddress: string;
    district: string;
    locality: string;
    pincode: string;
    lat: number;
    lng: number;
    drugLicenseNumber: string;
    pharmacistName: string;
    pharmacistRegNumber: string;
    openingHours: string;
    licenseFile?: File | null;
  }) => {
    if (!currentUser) throw new Error('Authentication required.');
    const created = await createPharmacyProfileApi(payload);
    setPharmacies([created]);
    await refreshPublicStats();
    return created;
  };

  const updatePharmacyProfile = async (
    pharmacyId: string,
    updates: Partial<{
      name: string;
      contactNumber: string;
      whatsappNumber: string;
      fullAddress: string;
      district: string;
      locality: string;
      pincode: string;
      lat: number;
      lng: number;
      openingHours: string;
    }>
  ) => {
    const updated = await updatePharmacyProfileApi(updates);
    setPharmacies((prev) => prev.map((p) => (p.id === pharmacyId ? updated : p)));
    await refreshPublicStats();
  };

  // Admin actions
  const approvePharmacy = async (id: string, remarks = 'Verified under Tamil Nadu Drug Rules') => {
    const updated = await updatePharmacyVerificationApi(id, 'verified', remarks);
    setPharmacies((prev) => prev.map((p) => (p.id === id ? updated : p)));
    await refreshPublicStats();
  };

  const rejectPharmacy = async (id: string, remarks = 'License document rejected') => {
    const updated = await updatePharmacyVerificationApi(id, 'rejected', remarks);
    setPharmacies((prev) => prev.map((p) => (p.id === id ? updated : p)));
    await refreshPublicStats();
  };

  const togglePharmacySuspension = async (id: string) => {
    const ph = pharmacies.find((p) => p.id === id);
    if (!ph) return;
    const nextStatus = ph.verificationStatus === 'suspended' ? 'verified' : 'suspended';
    const updated = await updatePharmacyVerificationApi(
      id,
      nextStatus,
      nextStatus === 'suspended' ? 'Suspended by Administrator' : 'Re-activated by Administrator'
    );
    setPharmacies((prev) => prev.map((p) => (p.id === id ? updated : p)));
    await refreshPublicStats();
  };

  const addMedicineCatalog = async (medicine: Omit<Medicine, 'id'>) => {
    const created = await upsertMedicineCatalogApi(medicine);
    setMedicines((prev) => [created, ...prev]);
    await refreshPublicStats();
  };

  const updateMedicineCatalog = async (id: string, updates: Omit<Medicine, 'id'>) => {
    const updated = await upsertMedicineCatalogApi(updates, id);
    setMedicines((prev) => prev.map((m) => (m.id === id ? updated : m)));
    await refreshPublicStats();
  };

  // Medicine requests
  const createMedicineRequest = async (reqData: {
    medicineName: string;
    genericName?: string;
    quantity: number;
    form?: string;
    preferredDistrict: string;
    preferredLocality: string;
    prescriptionFile?: File | null;
    notes?: string;
    targetPharmacyId?: string;
  }) => {
    if (!currentUser) throw new Error('Please sign in as a customer to submit a medicine request.');
    const created = await createMedicineRequestApi(reqData);
    setRequests((prev) => [created, ...prev]);
  };

  const cancelMedicineRequest = async (id: string) => {
    await cancelMedicineRequestApi(id);
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'cancelled' } : r)));
  };

  const respondToRequest = async (respData: {
    requestId: string;
    pharmacyId: string;
    status: 'accepted' | 'rejected' | 'available';
    quotedPrice?: number;
    estimatedAvailabilityTime?: string;
    notes?: string;
  }) => {
    const created = await respondToRequestApi(respData.requestId, {
      status: respData.status,
      quotedPrice: respData.quotedPrice,
      estimatedAvailabilityTime: respData.estimatedAvailabilityTime,
      notes: respData.notes,
    });
    setResponses((prev) => [created, ...prev]);
    setRequests((prev) =>
      prev.map((r) =>
        r.id === respData.requestId
          ? {
              ...r,
              status:
                respData.status === 'accepted'
                  ? 'accepted'
                  : respData.status === 'available'
                  ? 'available'
                  : 'rejected',
              responsesCount: r.responsesCount + 1,
            }
          : r
      )
    );
  };

  // Saved items
  const toggleSavePharmacy = async (id: string) => {
    if (!currentUser) throw new Error('Please sign in as a customer to bookmark pharmacies.');
    const saved = await toggleSavedPharmacyApi(id);
    setSavedPharmacyIds((prev) =>
      saved ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)
    );
  };

  const toggleSaveMedicine = async (id: string) => {
    if (!currentUser) throw new Error('Please sign in as a customer to bookmark medicines.');
    const saved = await toggleSavedMedicineApi(id);
    setSavedMedicineIds((prev) =>
      saved ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)
    );
  };

  // Complaints & Notifications
  const submitComplaint = async (cData: {
    pharmacyId?: string;
    pharmacyName?: string;
    subject: string;
    description: string;
  }) => {
    if (!currentUser) throw new Error('Please sign in to submit a grievance.');
    const created = await submitComplaintApi(cData);
    setComplaints((prev) => [created, ...prev]);
  };

  const resolveComplaint = async (id: string, notes = 'Reviewed and resolved by Administrator.') => {
    const updated = await resolveComplaintApi(id, notes);
    setComplaints((prev) => prev.map((c) => (c.id === id ? updated : c)));
  };

  const markNotificationAsRead = async (id: string) => {
    await markNotificationReadApi(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsAsRead = async () => {
    if (!currentUser) return;
    await markAllNotificationsReadApi();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <DbContext.Provider
      value={{
        authLoading,
        dataLoading,
        currentUser,
        currentRole: currentUser ? currentUser.role : 'guest',
        publicStats,
        userLocation,
        pharmacies,
        medicines,
        inventory,
        inventoryHistory,
        requests,
        responses,
        notifications,
        complaints,
        searchLogs,
        reservationHistory,
        savedPharmacyIds,
        savedMedicineIds,
        loginCustomer,
        loginPharmacyOwner,
        loginAdmin,
        claimFirstAdmin,
        registerCustomerAccount,
        registerPharmacyAccount,
        signOut,
        requestPasswordReset,
        updateOwnPassword,
        updateCustomerProfile,
        updateUserLocation,
        requestGpsLocation,
        getEnrichedInventory,
        searchMedicinesLive,
        fetchNearbyPharmaciesLive,
        getPharmacyById,
        getMedicineById,
        logSearchQuery,
        refreshPublicStats,
        refreshAllData,
        addInventoryItem,
        updateInventoryItem,
        deleteInventoryItem,
        updateStockQuantity,
        bulkPreviewInventory,
        bulkImportInventory,
        createPharmacyProfile,
        updatePharmacyProfile,
        approvePharmacy,
        rejectPharmacy,
        togglePharmacySuspension,
        addMedicineCatalog,
        updateMedicineCatalog,
        createMedicineRequest,
        cancelMedicineRequest,
        respondToRequest,
        toggleSavePharmacy,
        toggleSaveMedicine,
        submitComplaint,
        resolveComplaint,
        markNotificationAsRead,
        markAllNotificationsAsRead,
      }}
    >
      {children}
    </DbContext.Provider>
  );
};

export const useDb = () => {
  const context = useContext(DbContext);
  if (!context) {
    throw new Error('useDb must be used within a DbProvider');
  }
  return context;
};
