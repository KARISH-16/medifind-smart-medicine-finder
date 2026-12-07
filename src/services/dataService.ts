import {
  AppNotification,
  AvailabilityStatus,
  Complaint,
  CustomerReservationRecord,
  EnrichedInventoryItem,
  InventoryUpdateHistory,
  Medicine,
  MedicineRequest,
  Pharmacy,
  PharmacyInventory,
  RequestResponse,
  SearchQueryLog,
  User,
} from '../types';
import { apiRequest } from './api';

export interface PublicStatistics {
  verifiedPharmaciesCount: number;
  verifiedStockListingsCount: number;
  districtsCovered: number;
  featuredPharmacy: {
    name: string;
    locality: string;
    district: string;
    inStockCount: number;
  } | null;
  updatedAt: string;
}

export interface NearbyPharmacyItem {
  pharmacy: Pharmacy;
  distanceKm?: number;
  listedMedsCount: number;
  inStockCount: number;
}

export function computeAvailabilityStatus(quantity: number, threshold = 5): AvailabilityStatus {
  if (quantity <= 0) return 'out_of_stock';
  if (quantity <= threshold) return 'limited_stock';
  return 'in_stock';
}

export async function fetchPublicStatisticsApi(): Promise<PublicStatistics> {
  return apiRequest<PublicStatistics>('/api/public/statistics');
}

export async function fetchMedicineCatalogueApi(): Promise<Medicine[]> {
  const res = await apiRequest<{ medicines: Medicine[] }>('/api/medicines/catalogue');
  return res.medicines;
}

export async function searchMedicinesApi(params: {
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
}): Promise<{
  results: EnrichedInventoryItem[];
  verifiedPharmacies: Pharmacy[];
}> {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.district) sp.set('district', params.district);
  if (params.locality) sp.set('locality', params.locality);
  if (params.pharmacyId && params.pharmacyId !== 'all') sp.set('pharmacyId', params.pharmacyId);
  if (params.form && params.form !== 'all') sp.set('form', params.form);
  if (params.availability && params.availability !== 'all') sp.set('availability', params.availability);
  if (params.rx && params.rx !== 'all') sp.set('rx', params.rx);
  if (params.maxPrice) sp.set('maxPrice', params.maxPrice);
  if (params.lat !== undefined && params.lng !== undefined) {
    sp.set('lat', String(params.lat));
    sp.set('lng', String(params.lng));
  }
  if (params.radiusKm !== undefined && params.radiusKm > 0) {
    sp.set('radiusKm', String(params.radiusKm));
  }
  if (params.sortBy) sp.set('sortBy', params.sortBy);

  return apiRequest<{
    results: EnrichedInventoryItem[];
    verifiedPharmacies: Pharmacy[];
  }>(`/api/medicines/search?${sp.toString()}`);
}

export async function fetchNearbyPharmaciesApi(params: {
  q?: string;
  district?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
}): Promise<NearbyPharmacyItem[]> {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.district) sp.set('district', params.district);
  if (params.lat !== undefined && params.lng !== undefined) {
    sp.set('lat', String(params.lat));
    sp.set('lng', String(params.lng));
  }
  if (params.radiusKm !== undefined && params.radiusKm > 0) {
    sp.set('radiusKm', String(params.radiusKm));
  }

  const res = await apiRequest<{ pharmacies: NearbyPharmacyItem[] }>(
    `/api/pharmacies/nearby?${sp.toString()}`
  );
  return res.pharmacies;
}

export async function fetchCustomerWorkspaceApi(): Promise<{
  requests: MedicineRequest[];
  responses: RequestResponse[];
  complaints: Complaint[];
  savedMedicineIds: string[];
  savedPharmacyIds: string[];
  searchLogs: SearchQueryLog[];
  reservationHistory: CustomerReservationRecord[];
}> {
  return apiRequest('/api/customer/workspace');
}

export async function fetchPharmacyWorkspaceApi(): Promise<{
  pharmacy: Pharmacy | null;
  medicines: Medicine[];
  inventory: PharmacyInventory[];
  inventoryHistory: InventoryUpdateHistory[];
  requests: MedicineRequest[];
  responses: RequestResponse[];
}> {
  return apiRequest('/api/pharmacy/workspace');
}

export async function fetchAdminOverviewApi(): Promise<{
  pharmacies: Pharmacy[];
  medicines: Medicine[];
  inventory: PharmacyInventory[];
  inventoryHistory: InventoryUpdateHistory[];
  requests: MedicineRequest[];
  responses: RequestResponse[];
  complaints: Complaint[];
  searchLogs: SearchQueryLog[];
}> {
  return apiRequest('/api/admin/overview');
}

export async function fetchNotificationsApi(): Promise<AppNotification[]> {
  const res = await apiRequest<{ notifications: AppNotification[] }>('/api/notifications');
  return res.notifications;
}

export async function updateCustomerProfileApi(updates: {
  name: string;
  phone: string;
  district: string;
  locality: string;
  address?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
}): Promise<User> {
  const res = await apiRequest<{ user: User }>('/api/customer/profile', {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return res.user;
}

export async function createPharmacyProfileApi(payload: {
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
}): Promise<Pharmacy> {
  const formData = new FormData();
  formData.append('name', payload.name.trim());
  formData.append('ownerName', payload.ownerName.trim());
  formData.append('email', payload.email.trim().toLowerCase());
  formData.append('phone', payload.phone.trim());
  formData.append('contactNumber', payload.contactNumber.trim() || payload.phone.trim());
  formData.append('whatsappNumber', payload.whatsappNumber?.trim() || payload.phone.trim());
  formData.append('fullAddress', payload.fullAddress.trim());
  formData.append('district', payload.district);
  formData.append('locality', payload.locality.trim());
  formData.append('pincode', payload.pincode.trim());
  formData.append('lat', String(payload.lat));
  formData.append('lng', String(payload.lng));
  formData.append('drugLicenseNumber', payload.drugLicenseNumber.trim().toUpperCase());
  formData.append('pharmacistName', payload.pharmacistName.trim());
  formData.append('pharmacistRegNumber', payload.pharmacistRegNumber.trim().toUpperCase());
  formData.append('openingHours', payload.openingHours.trim());
  if (payload.licenseFile) {
    formData.append('licenseFile', payload.licenseFile);
  }

  const res = await apiRequest<{ pharmacy: Pharmacy }>('/api/pharmacy/profile', {
    method: 'POST',
    body: formData,
  });
  return res.pharmacy;
}

export async function updatePharmacyProfileApi(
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
): Promise<Pharmacy> {
  const res = await apiRequest<{ pharmacy: Pharmacy }>('/api/pharmacy/profile', {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return res.pharmacy;
}

export async function addInventoryItemApi(item: {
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
}): Promise<{ item: PharmacyInventory; medicine?: Medicine }> {
  return apiRequest<{ item: PharmacyInventory; medicine?: Medicine }>('/api/pharmacy/inventory', {
    method: 'POST',
    body: JSON.stringify(item),
  });
}

export async function updateInventoryDetailsApi(
  inventoryId: string,
  updates: {
    quantity: number;
    mrp: number;
    listedPrice: number;
    batchNumber: string;
    expiryDate: string;
    lowStockThreshold: number;
  }
): Promise<PharmacyInventory> {
  const res = await apiRequest<{ item: PharmacyInventory }>(
    `/api/pharmacy/inventory/${inventoryId}`,
    {
      method: 'PUT',
      body: JSON.stringify(updates),
    }
  );
  return res.item;
}

export async function updateInventoryStockAtomicApi(
  inventoryId: string,
  quantity: number,
  updateType: 'restock' | 'dispense' | 'correction' = 'correction',
  notes?: string
): Promise<PharmacyInventory> {
  const res = await apiRequest<{ item: PharmacyInventory }>(
    `/api/pharmacy/inventory/${inventoryId}/stock`,
    {
      method: 'PATCH',
      body: JSON.stringify({ quantity: Math.max(0, quantity), updateType, notes }),
    }
  );
  return res.item;
}

export async function deactivateInventoryItemApi(inventoryId: string): Promise<void> {
  await apiRequest(`/api/pharmacy/inventory/${inventoryId}`, { method: 'DELETE' });
}

export async function createMedicineRequestApi(payload: {
  medicineName: string;
  genericName?: string;
  quantity: number;
  form?: string;
  preferredDistrict: string;
  preferredLocality: string;
  prescriptionFile?: File | null;
  notes?: string;
  targetPharmacyId?: string;
}): Promise<MedicineRequest> {
  const formData = new FormData();
  formData.append('medicineName', payload.medicineName.trim());
  if (payload.genericName) formData.append('genericName', payload.genericName.trim());
  formData.append('quantity', String(payload.quantity));
  formData.append('form', payload.form || 'tablet');
  formData.append('preferredDistrict', payload.preferredDistrict);
  formData.append('preferredLocality', payload.preferredLocality);
  if (payload.notes) formData.append('notes', payload.notes.trim());
  if (payload.targetPharmacyId) formData.append('targetPharmacyId', payload.targetPharmacyId);
  if (payload.prescriptionFile) {
    formData.append('prescriptionFile', payload.prescriptionFile);
  }

  const res = await apiRequest<{ request: MedicineRequest }>('/api/customer/requests', {
    method: 'POST',
    body: formData,
  });
  return res.request;
}

export async function cancelMedicineRequestApi(requestId: string): Promise<void> {
  await apiRequest(`/api/customer/requests/${requestId}/cancel`, { method: 'PUT' });
}

export async function respondToRequestApi(
  requestId: string,
  payload: {
    status: 'accepted' | 'rejected' | 'available';
    quotedPrice?: number;
    estimatedAvailabilityTime?: string;
    notes?: string;
  }
): Promise<RequestResponse> {
  const res = await apiRequest<{ response: RequestResponse }>(
    `/api/pharmacy/requests/${requestId}/respond`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return res.response;
}

export async function toggleSavedMedicineApi(medicineId: string): Promise<boolean> {
  const res = await apiRequest<{ saved: boolean }>('/api/customer/saved-medicines', {
    method: 'POST',
    body: JSON.stringify({ medicineId }),
  });
  return res.saved;
}

export async function toggleSavedPharmacyApi(pharmacyId: string): Promise<boolean> {
  const res = await apiRequest<{ saved: boolean }>('/api/customer/saved-pharmacies', {
    method: 'POST',
    body: JSON.stringify({ pharmacyId }),
  });
  return res.saved;
}

export async function logSearchQueryApi(payload: {
  query: string;
  district: string;
  locality?: string;
  resultsCount: number;
}): Promise<SearchQueryLog | null> {
  if (!payload.query.trim()) return null;
  const res = await apiRequest<{ log: SearchQueryLog | null }>('/api/customer/search-logs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.log;
}

export async function submitComplaintApi(payload: {
  pharmacyId?: string;
  pharmacyName?: string;
  subject: string;
  description: string;
}): Promise<Complaint> {
  const res = await apiRequest<{ complaint: Complaint }>('/api/customer/complaints', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.complaint;
}

export async function markNotificationReadApi(id: string): Promise<void> {
  await apiRequest(`/api/notifications/${id}/read`, { method: 'PUT' });
}

export async function markAllNotificationsReadApi(): Promise<void> {
  await apiRequest('/api/notifications/read-all', { method: 'PUT' });
}

export async function updatePharmacyVerificationApi(
  pharmacyId: string,
  status: 'verified' | 'rejected' | 'suspended',
  remarks: string
): Promise<Pharmacy> {
  const res = await apiRequest<{ pharmacy: Pharmacy }>(
    `/api/admin/pharmacies/${pharmacyId}/verify`,
    {
      method: 'PUT',
      body: JSON.stringify({ status, remarks }),
    }
  );
  return res.pharmacy;
}

export async function upsertMedicineCatalogApi(
  medicine: Omit<Medicine, 'id'>,
  editingId?: string
): Promise<Medicine> {
  if (editingId) {
    const res = await apiRequest<{ medicine: Medicine }>(`/api/admin/medicines/${editingId}`, {
      method: 'PUT',
      body: JSON.stringify(medicine),
    });
    return res.medicine;
  }
  const res = await apiRequest<{ medicine: Medicine }>('/api/admin/medicines', {
    method: 'POST',
    body: JSON.stringify(medicine),
  });
  return res.medicine;
}

export async function resolveComplaintApi(complaintId: string, notes: string): Promise<Complaint> {
  const res = await apiRequest<{ complaint: Complaint }>(
    `/api/admin/complaints/${complaintId}/resolve`,
    {
      method: 'PUT',
      body: JSON.stringify({ notes }),
    }
  );
  return res.complaint;
}

export function getProtectedDocumentUrl(storedPath?: string): string | null {
  if (!storedPath) return null;
  const clean = storedPath.replace(/^\/+/, '');
  return `/api/uploads/${clean}`;
}

export async function bulkPreviewInventoryApi(
  file: File,
  defaultAction = 'ADD'
): Promise<{
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    matchedMedicines: number;
    unmatchedMedicines: number;
    stockIncreases: number;
    stockDecreases: number;
    alreadyImported?: boolean;
    warning?: string | null;
  };
  fileHash?: string;
  fileName?: string;
  rows: any[];
}> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('defaultAction', defaultAction);
  return apiRequest('/api/pharmacy/inventory/bulk-preview', {
    method: 'POST',
    body: formData,
  });
}

export async function bulkImportInventoryApi(
  rows: any[],
  defaultAction: string,
  fileHash?: string | null,
  fileName?: string | null
): Promise<{
  success: boolean;
  summary: {
    processed: number;
    added: number;
    updated: number;
    skipped: number;
    failed: number;
  };
}> {
  return apiRequest('/api/pharmacy/inventory/bulk-import', {
    method: 'POST',
    body: JSON.stringify({ rows, defaultAction, fileHash, fileName }),
  });
}
