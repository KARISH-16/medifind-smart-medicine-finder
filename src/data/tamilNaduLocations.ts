export interface DistrictInfo {
  name: string;
  lat: number;
  lng: number;
  popularLocalities: string[];
}

export const TAMIL_NADU_DISTRICTS: DistrictInfo[] = [
  {
    name: 'Ariyalur',
    lat: 11.1401,
    lng: 79.0786,
    popularLocalities: ['Ariyalur Town', 'Jayankondam', 'Sendurai', 'Udayarpalayam'],
  },
  {
    name: 'Chengalpattu',
    lat: 12.6841,
    lng: 79.9836,
    popularLocalities: ['Chengalpattu Town', 'Maraimalai Nagar', 'Mahabalipuram', 'Guduvanchery', 'Kelambakkam'],
  },
  {
    name: 'Chennai',
    lat: 13.0827,
    lng: 80.2707,
    popularLocalities: [
      'Tambaram',
      'Pallavaram',
      'Chromepet',
      'Velachery',
      'Guindy',
      'Anna Nagar',
      'Adyar',
      'Porur',
      'T. Nagar',
      'Mylapore',
      'Thiruvanmiyur',
      'Koyambedu',
      'Perambur',
      'Nungambakkam',
      'Sholinganallur',
    ],
  },
  {
    name: 'Coimbatore',
    lat: 11.0168,
    lng: 76.9558,
    popularLocalities: ['RS Puram', 'Gandhipuram', 'Peelamedu', 'Saibaba Colony', 'Singanallur', 'Ukkadam'],
  },
  {
    name: 'Cuddalore',
    lat: 11.748,
    lng: 79.7714,
    popularLocalities: ['Cuddalore Port', 'Chidambaram', 'Panruti', 'Vridhachalam', 'Neyveli'],
  },
  {
    name: 'Dharmapuri',
    lat: 12.1211,
    lng: 78.1582,
    popularLocalities: ['Dharmapuri Town', 'Harur', 'Palacode', 'Pennagaram'],
  },
  {
    name: 'Dindigul',
    lat: 10.3673,
    lng: 77.9803,
    popularLocalities: ['Dindigul Town', 'Palani', 'Kodaikanal', 'Oddanchatram', 'Natham'],
  },
  {
    name: 'Erode',
    lat: 11.341,
    lng: 77.7172,
    popularLocalities: ['Erode Fort', 'Perundurai', 'Bhavani', 'Gobichettipalayam', 'Sathyamangalam'],
  },
  {
    name: 'Kallakurichi',
    lat: 11.7383,
    lng: 78.9639,
    popularLocalities: ['Kallakurichi Town', 'Sankarapuram', 'Chinnasalem', 'Ulundurpet'],
  },
  {
    name: 'Kancheepuram',
    lat: 12.8342,
    lng: 79.7036,
    popularLocalities: ['Kancheepuram Town', 'Sriperumbudur', 'Walajabad', 'Uthiramerur'],
  },
  {
    name: 'Kanniyakumari',
    lat: 8.0883,
    lng: 77.5385,
    popularLocalities: ['Nagercoil', 'Kanyakumari Town', 'Thuckalay', 'Marthandam', 'Colachel'],
  },
  {
    name: 'Karur',
    lat: 10.9601,
    lng: 78.0766,
    popularLocalities: ['Karur Town', 'Kulithalai', 'Aravakurichi', 'Manmangalam'],
  },
  {
    name: 'Krishnagiri',
    lat: 12.5186,
    lng: 78.2137,
    popularLocalities: ['Krishnagiri Town', 'Hosur', 'Pochampalli', 'Bargur'],
  },
  {
    name: 'Madurai',
    lat: 9.9252,
    lng: 78.1198,
    popularLocalities: ['KK Nagar', 'Simmakkal', 'Anna Nagar', 'Goripalayam', 'Mattuthavani', 'Tallakulam'],
  },
  {
    name: 'Mayiladuthurai',
    lat: 11.1075,
    lng: 79.6524,
    popularLocalities: ['Mayiladuthurai Town', 'Sirkazhi', 'Tharangambadi', 'Kuthalam'],
  },
  {
    name: 'Nagapattinam',
    lat: 10.7672,
    lng: 79.8449,
    popularLocalities: ['Nagapattinam Town', 'Velankanni', 'Vedaranyam', 'Kilvelur'],
  },
  {
    name: 'Namakkal',
    lat: 11.2189,
    lng: 78.1674,
    popularLocalities: ['Namakkal Town', 'Tiruchengode', 'Rasipuram', 'Paramathi Velur', 'Kolli Hills'],
  },
  {
    name: 'Nilgiris',
    lat: 11.4102,
    lng: 76.695,
    popularLocalities: ['Ooty', 'Coonoor', 'Kotagiri', 'Gudalur'],
  },
  {
    name: 'Perambalur',
    lat: 11.2342,
    lng: 78.882,
    popularLocalities: ['Perambalur Town', 'Kunnam', 'Veppanthattai', 'Alathur'],
  },
  {
    name: 'Pudukkottai',
    lat: 10.3797,
    lng: 78.8208,
    popularLocalities: ['Pudukkottai Town', 'Aranthangi', 'Alangudi', 'Illuppur'],
  },
  {
    name: 'Ramanathapuram',
    lat: 9.3639,
    lng: 78.8395,
    popularLocalities: ['Ramanathapuram Town', 'Rameswaram', 'Paramakudi', 'Kilakarai'],
  },
  {
    name: 'Ranipet',
    lat: 12.9298,
    lng: 79.3333,
    popularLocalities: ['Ranipet Town', 'Walajah', 'Arcot', 'Arakkonam'],
  },
  {
    name: 'Salem',
    lat: 11.6643,
    lng: 78.146,
    popularLocalities: ['Fairlands', 'Hasthampatti', 'Suramangalam', 'Ammapet', 'Attur', 'Mettur'],
  },
  {
    name: 'Sivaganga',
    lat: 9.8433,
    lng: 78.4809,
    popularLocalities: ['Sivaganga Town', 'Karaikudi', 'Devakottai', 'Manamadurai'],
  },
  {
    name: 'Tenkasi',
    lat: 8.9594,
    lng: 77.3152,
    popularLocalities: ['Tenkasi Town', 'Courtallam', 'Sankarankovil', 'Kadayanallur'],
  },
  {
    name: 'Thanjavur',
    lat: 10.787,
    lng: 79.1378,
    popularLocalities: ['Thanjavur Town', 'Kumbakonam', 'Pattukkottai', 'Papanasam'],
  },
  {
    name: 'Theni',
    lat: 10.0104,
    lng: 77.4768,
    popularLocalities: ['Theni Town', 'Periyakulam', 'Bodinayakanur', 'Cumbum'],
  },
  {
    name: 'Thoothukudi',
    lat: 8.7642,
    lng: 78.1348,
    popularLocalities: ['Thoothukudi Port', 'Kovilpatti', 'Tiruchendur', 'Ettayapuram'],
  },
  {
    name: 'Tiruchirappalli',
    lat: 10.7905,
    lng: 78.7047,
    popularLocalities: ['Thillai Nagar', 'Cantonment', 'Srirangam', 'K.K. Nagar', 'Ponmalai'],
  },
  {
    name: 'Tirunelveli',
    lat: 8.7139,
    lng: 77.7567,
    popularLocalities: ['Tirunelveli Town', 'Palayamkottai', 'Ambasamudram', 'Valliyur'],
  },
  {
    name: 'Tirupathur',
    lat: 12.4934,
    lng: 78.5678,
    popularLocalities: ['Tirupathur Town', 'Vaniyambadi', 'Ambur', 'Natrampalli'],
  },
  {
    name: 'Tiruppur',
    lat: 11.1085,
    lng: 77.3411,
    popularLocalities: ['Tiruppur North', 'Tiruppur South', 'Avinashi', 'Dharapuram', 'Udumalaipettai'],
  },
  {
    name: 'Tiruvallur',
    lat: 13.1437,
    lng: 79.9079,
    popularLocalities: ['Tiruvallur Town', 'Avadi', 'Poonamallee', 'Tiruttani', 'Gummidipoondi'],
  },
  {
    name: 'Tiruvannamalai',
    lat: 12.2253,
    lng: 79.0747,
    popularLocalities: ['Tiruvannamalai Town', 'Arani', 'Chengam', 'Polur'],
  },
  {
    name: 'Tiruvarur',
    lat: 10.7725,
    lng: 79.6365,
    popularLocalities: ['Tiruvarur Town', 'Mannargudi', 'Thiruthuraipoondi', 'Nannilam'],
  },
  {
    name: 'Vellore',
    lat: 12.9165,
    lng: 79.1325,
    popularLocalities: ['Vellore Fort Area', 'Katpadi', 'Sathuvachari', 'Bagayam'],
  },
  {
    name: 'Viluppuram',
    lat: 11.9401,
    lng: 79.4861,
    popularLocalities: ['Viluppuram Town', 'Tindivanam', 'Gingee', 'Vanur'],
  },
  {
    name: 'Virudhunagar',
    lat: 9.5872,
    lng: 77.9579,
    popularLocalities: ['Virudhunagar Town', 'Sivakasi', 'Rajapalayam', 'Aruppukkottai'],
  },
];

export const LOCALITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Tambaram: { lat: 12.9249, lng: 80.1278 },
  Pallavaram: { lat: 12.9675, lng: 80.1491 },
  Chromepet: { lat: 12.9516, lng: 80.1462 },
  Velachery: { lat: 12.9756, lng: 80.2206 },
  Guindy: { lat: 13.0067, lng: 80.2026 },
  'Anna Nagar': { lat: 13.085, lng: 80.2101 },
  Adyar: { lat: 13.0012, lng: 80.2565 },
  Porur: { lat: 13.0382, lng: 80.1565 },
  'T. Nagar': { lat: 13.0418, lng: 80.2341 },
  Mylapore: { lat: 13.0368, lng: 80.2676 },
  Thiruvanmiyur: { lat: 12.983, lng: 80.2594 },
  Koyambedu: { lat: 13.0694, lng: 80.1948 },
  Sholinganallur: { lat: 12.901, lng: 80.2279 },
  'RS Puram': { lat: 11.0089, lng: 76.9497 },
  Gandhipuram: { lat: 11.0183, lng: 76.9664 },
  Peelamedu: { lat: 11.0264, lng: 77.0125 },
  'KK Nagar': { lat: 9.9234, lng: 78.1487 },
  Simmakkal: { lat: 9.9281, lng: 78.1182 },
  'Thillai Nagar': { lat: 10.8285, lng: 78.6865 },
  Cantonment: { lat: 10.8037, lng: 78.6872 },
  Fairlands: { lat: 11.6749, lng: 78.1465 },
  Hasthampatti: { lat: 11.6791, lng: 78.161 },
};

export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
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

export function getLocationCoordinates(district: string, locality?: string): { lat: number; lng: number } {
  if (locality && LOCALITY_COORDINATES[locality]) {
    return LOCALITY_COORDINATES[locality];
  }
  const dist = TAMIL_NADU_DISTRICTS.find((d) => d.name.toLowerCase() === district.toLowerCase());
  if (dist) {
    return { lat: dist.lat, lng: dist.lng };
  }
  return { lat: 13.0827, lng: 80.2707 };
}

export function findNearestDistrict(lat: number, lng: number): DistrictInfo {
  let closest = TAMIL_NADU_DISTRICTS[2]; // Chennai fallback only if closest mathematically
  let minDistance = Number.POSITIVE_INFINITY;
  for (const district of TAMIL_NADU_DISTRICTS) {
    const d = calculateDistanceKm(lat, lng, district.lat, district.lng);
    if (d < minDistance) {
      minDistance = d;
      closest = district;
    }
  }
  return closest;
}
