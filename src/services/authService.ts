import { Pharmacy, User, UserRole } from '../types';
import { apiRequest } from './api';

export interface CustomerRegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  district: string;
  locality: string;
  address: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
}

export interface PharmacyRegisterPayload {
  pharmacyName: string;
  ownerName: string;
  email: string;
  phone: string;
  contactNumber?: string;
  whatsappNumber?: string;
  password: string;
  drugLicenseNumber: string;
  pharmacistName: string;
  pharmacistRegNumber: string;
  fullAddress: string;
  district: string;
  locality: string;
  pincode: string;
  lat: number;
  lng: number;
  openingHours: string;
  licenseFile?: File | null;
}

export function validateIndianPhone(phone: string): boolean {
  return /^\+91[6-9]\d{9}$/.test(phone.replace(/\s+/g, ''));
}

export function normalizeIndianPhone(phone: string): string {
  const cleaned = phone.replace(/\s+/g, '');
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return cleaned;
}

export async function registerCustomer(payload: CustomerRegisterPayload): Promise<{
  user: User;
  requiresEmailConfirmation: boolean;
}> {
  const res = await apiRequest<{ user: User; requiresEmailConfirmation: boolean }>(
    '/api/auth/customer/register',
    {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        phone: normalizeIndianPhone(payload.phone),
      }),
    }
  );
  return res;
}

export async function registerPharmacyOwner(payload: PharmacyRegisterPayload): Promise<{
  user: User;
  pharmacy: Pharmacy;
  requiresEmailConfirmation: boolean;
}> {
  const formData = new FormData();
  formData.append('pharmacyName', payload.pharmacyName.trim());
  formData.append('ownerName', payload.ownerName.trim());
  formData.append('email', payload.email.trim().toLowerCase());
  formData.append('phone', normalizeIndianPhone(payload.phone));
  formData.append('contactNumber', (payload.contactNumber || payload.phone).trim());
  formData.append('whatsappNumber', (payload.whatsappNumber || payload.phone).trim());
  formData.append('password', payload.password);
  formData.append('drugLicenseNumber', payload.drugLicenseNumber.trim().toUpperCase());
  formData.append('pharmacistName', payload.pharmacistName.trim());
  formData.append('pharmacistRegNumber', payload.pharmacistRegNumber.trim().toUpperCase());
  formData.append('fullAddress', payload.fullAddress.trim());
  formData.append('district', payload.district);
  formData.append('locality', payload.locality.trim());
  formData.append('pincode', payload.pincode.trim());
  formData.append('lat', String(payload.lat));
  formData.append('lng', String(payload.lng));
  formData.append('openingHours', payload.openingHours.trim());
  if (payload.licenseFile) {
    formData.append('licenseFile', payload.licenseFile);
  }

  return apiRequest<{
    user: User;
    pharmacy: Pharmacy;
    requiresEmailConfirmation: boolean;
  }>('/api/auth/pharmacy/register', {
    method: 'POST',
    body: formData,
  });
}

export async function loginWithExpectedRole(
  email: string,
  password: string,
  expectedRole: UserRole
): Promise<{ user: User; pharmacy?: Pharmacy | null }> {
  const endpoint =
    expectedRole === 'patient'
      ? '/api/auth/customer/login'
      : expectedRole === 'pharmacy'
      ? '/api/auth/pharmacy/login'
      : '/api/auth/admin/login';

  return apiRequest<{ user: User; pharmacy?: Pharmacy | null }>(endpoint, {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  });
}

export async function checkAdminStatus(): Promise<{ needsSetup: boolean }> {
  return apiRequest<{ needsSetup: boolean }>('/api/auth/admin/status');
}

export async function setupFirstAdmin(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User }> {
  return apiRequest<{ user: User }>('/api/auth/admin/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logoutUser(): Promise<void> {
  await apiRequest('/api/auth/logout', { method: 'POST' });
}

export async function sendPasswordReset(email: string): Promise<string> {
  const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
  return res.message;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<string> {
  const res = await apiRequest<{ message: string }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return res.message;
}

export async function loadSessionProfile(): Promise<{
  user: User | null;
  pharmacy: Pharmacy | null;
}> {
  return apiRequest<{ user: User | null; pharmacy: Pharmacy | null }>('/api/auth/me');
}
