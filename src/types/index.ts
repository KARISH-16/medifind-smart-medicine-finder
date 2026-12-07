export type UserRole = 'patient' | 'pharmacy' | 'admin';

export type AvailabilityStatus =
  | 'in_stock'
  | 'limited_stock'
  | 'out_of_stock'
  | 'unconfirmed';

export type MedicineForm =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'injection'
  | 'ointment'
  | 'drops'
  | 'sachet';

export interface UserLocation {
  district: string;
  locality: string;
  address?: string;
  pincode?: string;
  lat: number;
  lng: number;
  isGps: boolean;
  hasExplicitSelection: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string; // Indian +91 format
  role: UserRole;
  state: string;
  district: string;
  locality: string;
  address?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  avatar?: string;
  createdAt: string;
}

export interface Pharmacy {
  id: string;
  ownerId: string;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  fullAddress: string;
  state: string;
  district: string;
  locality: string;
  pincode: string;
  lat: number;
  lng: number;
  drugLicenseNumber: string;
  pharmacistName: string;
  pharmacistRegNumber: string;
  openingHours: string;
  contactNumber: string;
  whatsappNumber?: string;
  verificationStatus: 'verified' | 'pending' | 'rejected' | 'suspended';
  verificationRemarks?: string;
  licenseDocumentName?: string;
  licenseDocumentPath?: string;
  licenseDocumentUrl?: string;
  rating: number;
  totalReviews: number;
  createdAt: string;
}

export interface Medicine {
  id: string;
  name: string;
  brandName: string;
  genericName: string;
  composition: string;
  strength: string;
  form: MedicineForm;
  manufacturer: string;
  prescriptionRequired: boolean;
  standardMrp: number;
  category: string;
  description?: string;
  storageInstructions?: string;
}

export interface PharmacyInventory {
  id: string;
  pharmacyId: string;
  medicineId: string;
  quantity: number;
  mrp: number;
  listedPrice: number;
  batchNumber: string;
  expiryDate: string; // YYYY-MM
  availabilityStatus: AvailabilityStatus;
  lastUpdated: string; // ISO string
  lowStockThreshold: number;
  isActive?: boolean;
}

export interface InventoryUpdateHistory {
  id: string;
  inventoryId: string | null;
  pharmacyId: string;
  medicineId: string;
  previousQuantity: number;
  newQuantity: number;
  quantityChanged: number;
  updateType: 'add' | 'restock' | 'dispense' | 'correction' | 'deactivate';
  notes?: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface EnrichedInventoryItem extends PharmacyInventory {
  medicine: Medicine;
  pharmacy: Pharmacy;
  distanceKm?: number;
}

export type RequestStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'available'
  | 'completed'
  | 'cancelled';

export interface MedicineRequest {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  medicineName: string;
  genericName?: string;
  quantity: number;
  form?: string;
  preferredDistrict: string;
  preferredLocality: string;
  prescriptionUploaded: boolean;
  prescriptionFileName?: string;
  prescriptionFilePath?: string;
  notes?: string;
  status: RequestStatus;
  targetPharmacyId?: string;
  responsesCount: number;
  createdAt: string;
}

export interface RequestResponse {
  id: string;
  requestId: string;
  pharmacyId: string;
  pharmacyName: string;
  pharmacyPhone: string;
  status: 'accepted' | 'rejected' | 'available';
  quotedPrice?: number;
  estimatedAvailabilityTime?: string;
  notes?: string;
  respondedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  userRole: UserRole;
  title: string;
  message: string;
  type: 'request' | 'stock' | 'verification' | 'system';
  read: boolean;
  createdAt: string;
  linkAction?: string;
}

export interface CustomerReservationRecord {
  id: string;
  patientId: string;
  pharmacyId?: string;
  pharmacyName: string;
  medicineName: string;
  quantity: number;
  quotedPrice?: number;
  requestId?: string;
  status: 'reserved' | 'collected' | 'cancelled';
  notes?: string;
  recordedAt: string;
}

export interface Complaint {
  id: string;
  userId: string;
  userName: string;
  pharmacyId?: string;
  pharmacyName?: string;
  subject: string;
  description: string;
  status: 'open' | 'investigating' | 'resolved';
  createdAt: string;
  adminNotes?: string;
}

export interface SearchQueryLog {
  id: string;
  userId?: string;
  query: string;
  district: string;
  locality?: string;
  timestamp: string;
  resultsCount: number;
  wasFound: boolean;
}
