export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function computeAvailabilityStatus(
  quantity: number,
  threshold = 5
): 'in_stock' | 'limited_stock' | 'out_of_stock' {
  if (quantity <= 0) return 'out_of_stock';
  if (quantity <= threshold) return 'limited_stock';
  return 'in_stock';
}

export function isBatchExpired(expiryDate: string): boolean {
  if (!expiryDate || !/^\d{4}-\d{2}$/.test(expiryDate.trim())) {
    return false;
  }
  const now = new Date();
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return expiryDate.trim() < currentYm;
}

export function normalizeIndianPhone(phone: string): string {
  const cleaned = String(phone || '').replace(/\s+/g, '');
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return cleaned;
}

export function validateIndianPhone(phone: string): boolean {
  return /^\+91[6-9]\d{9}$/.test(String(phone || '').replace(/\s+/g, ''));
}

export function mapUserRow(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    state: row.state || 'Tamil Nadu',
    district: row.district,
    locality: row.locality,
    address: row.address ?? undefined,
    pincode: row.pincode ?? undefined,
    latitude: row.latitude ?? undefined,
    longitude: row.longitude ?? undefined,
    createdAt: row.created_at,
  };
}

export function mapPharmacyRow(row: Record<string, any>) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    ownerName: row.owner_name,
    email: row.email,
    phone: row.phone,
    contactNumber: row.contact_number,
    whatsappNumber: row.whatsapp_number ?? undefined,
    fullAddress: row.full_address,
    state: row.state || 'Tamil Nadu',
    district: row.district,
    locality: row.locality,
    pincode: row.pincode,
    lat: Number(row.lat),
    lng: Number(row.lng),
    drugLicenseNumber: row.drug_license_number,
    pharmacistName: row.pharmacist_name,
    pharmacistRegNumber: row.pharmacist_reg_number,
    openingHours: row.opening_hours,
    verificationStatus: row.verification_status,
    verificationRemarks: row.verification_remarks ?? undefined,
    licenseDocumentName: row.license_document_name ?? undefined,
    licenseDocumentPath: row.license_document_path ?? undefined,
    rating: Number(row.rating || 0),
    totalReviews: Number(row.total_reviews || 0),
    createdAt: row.created_at,
  };
}

export function mapMedicineRow(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    brandName: row.brand_name,
    genericName: row.generic_name,
    composition: row.composition,
    strength: row.strength,
    form: row.form,
    manufacturer: row.manufacturer,
    prescriptionRequired: Boolean(row.prescription_required),
    standardMrp: Number(row.standard_mrp),
    category: row.category,
    description: row.description ?? undefined,
    storageInstructions: row.storage_instructions ?? undefined,
  };
}

export function mapInventoryRow(row: Record<string, any>) {
  return {
    id: row.id,
    pharmacyId: row.pharmacy_id,
    medicineId: row.medicine_id,
    quantity: Number(row.quantity),
    mrp: Number(row.mrp),
    listedPrice: Number(row.listed_price),
    batchNumber: row.batch_number,
    expiryDate: row.expiry_date,
    availabilityStatus: row.availability_status,
    lastUpdated: row.last_updated,
    lowStockThreshold: Number(row.low_stock_threshold ?? 5),
    isActive: Boolean(row.is_active),
  };
}

export function mapInventoryHistoryRow(row: Record<string, any>) {
  return {
    id: row.id,
    inventoryId: row.inventory_id ?? null,
    pharmacyId: row.pharmacy_id,
    medicineId: row.medicine_id,
    previousQuantity: Number(row.previous_quantity),
    newQuantity: Number(row.new_quantity),
    quantityChanged: Number(row.quantity_changed),
    updateType: row.update_type,
    notes: row.notes ?? undefined,
    updatedBy: row.updated_by ?? null,
    updatedAt: row.updated_at,
  };
}

export function mapRequestRow(row: Record<string, any>) {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: row.patient_name,
    patientPhone: row.patient_phone,
    medicineName: row.medicine_name,
    genericName: row.generic_name ?? undefined,
    quantity: Number(row.quantity),
    form: row.form ?? undefined,
    preferredDistrict: row.preferred_district,
    preferredLocality: row.preferred_locality,
    prescriptionUploaded: Boolean(row.prescription_uploaded),
    prescriptionFileName: row.prescription_file_name ?? undefined,
    prescriptionFilePath: row.prescription_file_path ?? undefined,
    notes: row.notes ?? undefined,
    status: row.status,
    targetPharmacyId: row.target_pharmacy_id ?? undefined,
    responsesCount: Number(row.responses_count ?? 0),
    createdAt: row.created_at,
  };
}

export function mapResponseRow(row: Record<string, any>) {
  return {
    id: row.id,
    requestId: row.request_id,
    pharmacyId: row.pharmacy_id,
    pharmacyName: row.pharmacy_name,
    pharmacyPhone: row.pharmacy_phone,
    status: row.status,
    quotedPrice: row.quoted_price != null ? Number(row.quoted_price) : undefined,
    estimatedAvailabilityTime: row.estimated_availability_time ?? undefined,
    notes: row.notes ?? undefined,
    respondedAt: row.responded_at,
  };
}

export function mapNotificationRow(row: Record<string, any>) {
  return {
    id: row.id,
    userId: row.user_id,
    userRole: row.user_role,
    title: row.title,
    message: row.message,
    type: row.type,
    read: Boolean(row.read),
    createdAt: row.created_at,
    linkAction: row.link_action ?? undefined,
  };
}

export function mapComplaintRow(row: Record<string, any>) {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    pharmacyId: row.pharmacy_id ?? undefined,
    pharmacyName: row.pharmacy_name ?? undefined,
    subject: row.subject,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    adminNotes: row.admin_notes ?? undefined,
  };
}

export function mapSearchLogRow(row: Record<string, any>) {
  return {
    id: row.id,
    userId: row.user_id ?? undefined,
    query: row.query,
    district: row.district,
    locality: row.locality ?? undefined,
    resultsCount: Number(row.results_count ?? 0),
    wasFound: Boolean(row.was_found),
    timestamp: row.timestamp,
  };
}

export function mapReservationRow(row: Record<string, any>) {
  return {
    id: row.id,
    patientId: row.patient_id,
    pharmacyId: row.pharmacy_id ?? undefined,
    pharmacyName: row.pharmacy_name,
    medicineName: row.medicine_name,
    quantity: Number(row.quantity),
    quotedPrice: row.quoted_price != null ? Number(row.quoted_price) : undefined,
    requestId: row.request_id ?? undefined,
    status: row.status,
    notes: row.notes ?? undefined,
    recordedAt: row.recorded_at,
  };
}
