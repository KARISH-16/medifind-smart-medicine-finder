export const APP_STRINGS = {
  brandName: 'MediFind',
  tagline: 'Find Your Medicine. Find Your Pharmacy. Save Your Time.',
  subheading:
    'MediFind helps you discover nearby pharmacies, check verified medicine availability, and contact pharmacies before you travel.',
  safetyNotice:
    'MediFind is an availability discovery platform, not an online pharmacy or medical consultation service. Prescription medicines require pharmacist verification.',

  // Navigation
  navHome: 'Home',
  navSearch: 'Search Medicines',
  navPharmacies: 'Nearby Pharmacies',
  navRequests: 'My Requests',
  navDashboard: 'Dashboard',
  navInventory: 'Inventory',
  navVerification: 'Verification',
  navAnalytics: 'Analytics',
  navLogin: 'Login',
  navRegister: 'Register',
  navLogout: 'Sign Out',
  rolePatient: 'Patient / Customer',
  rolePharmacy: 'Pharmacy Owner',
  roleAdmin: 'Administrator',

  // Search
  searchPlaceholder:
    'Search by brand (e.g., Dolo 650), generic name (Paracetamol), composition, strength, or form...',
  searchBtn: 'Search',
  filterByDistrict: 'District',
  filterByLocality: 'Locality',
  filterByForm: 'Dosage Form',
  filterByAvailability: 'Availability',
  filterByPrescription: 'Prescription Requirement',
  allDistricts: 'All 38 Districts',
  allForms: 'All Forms',
  allAvailability: 'All Statuses',
  useCurrentLocation: 'Use Current Location',
  locationDetected: 'Location Detected',
  manualLocation: 'Set Location Manually',
  radiusKm: 'Search Radius',
  maxPrice: 'Max Price',
  sortBy: 'Sort By',
  sortDistance: 'Nearest First',
  sortPrice: 'Lowest Price',
  sortUpdated: 'Recently Verified',

  // Stock status labels
  inStock: 'In Stock',
  limitedStock: 'Limited Stock',
  outOfStock: 'Out of Stock',
  unconfirmed: 'Availability Not Confirmed',
} as const;

export function getTranslation() {
  return APP_STRINGS;
}
