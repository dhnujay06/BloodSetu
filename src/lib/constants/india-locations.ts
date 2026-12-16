export interface StateDistrictEntry {
  state: string;
  type: "State" | "Union Territory";
  districts: {
    name: string;
    cities: string[];
    samplePincode: string;
    lat: number;
    lng: number;
  }[];
}

// Complete list of all 28 Indian States and 8 Union Territories with key operational districts & coordinates.
// The database also accepts custom district/city/PIN inputs for full pan-India expansion.
export const INDIA_STATES_AND_UTS: StateDistrictEntry[] = [
  {
    state: "Andhra Pradesh",
    type: "State",
    districts: [
      { name: "Visakhapatnam", cities: ["Visakhapatnam", "Gajuwaka"], samplePincode: "530001", lat: 17.6868, lng: 83.2185 },
      { name: "Vijayawada (NTR)", cities: ["Vijayawada", "Mangalagiri"], samplePincode: "520001", lat: 16.5062, lng: 80.648 },
      { name: "Guntur", cities: ["Guntur", "Tenali"], samplePincode: "522001", lat: 16.3067, lng: 80.4365 },
      { name: "Tirupati", cities: ["Tirupati", "Srikalahasti"], samplePincode: "517501", lat: 13.6288, lng: 79.4192 },
    ],
  },
  {
    state: "Arunachal Pradesh",
    type: "State",
    districts: [
      { name: "Papum Pare", cities: ["Itanagar", "Naharlagun"], samplePincode: "791111", lat: 27.0844, lng: 93.6053 },
      { name: "Tawang", cities: ["Tawang"], samplePincode: "790104", lat: 27.5861, lng: 91.8594 },
    ],
  },
  {
    state: "Assam",
    type: "State",
    districts: [
      { name: "Kamrup Metropolitan", cities: ["Guwahati", "Dispur"], samplePincode: "781001", lat: 26.1445, lng: 91.7362 },
      { name: "Dibrugarh", cities: ["Dibrugarh"], samplePincode: "786001", lat: 27.4728, lng: 94.912 },
      { name: "Cachar", cities: ["Silchar"], samplePincode: "788001", lat: 24.8333, lng: 92.7789 },
    ],
  },
  {
    state: "Bihar",
    type: "State",
    districts: [
      { name: "Patna", cities: ["Patna", "Danapur"], samplePincode: "800001", lat: 25.5941, lng: 85.1376 },
      { name: "Gaya", cities: ["Gaya", "Bodh Gaya"], samplePincode: "823001", lat: 24.7914, lng: 85.0002 },
      { name: "Muzaffarpur", cities: ["Muzaffarpur"], samplePincode: "842001", lat: 26.1209, lng: 85.3647 },
      { name: "Bhagalpur", cities: ["Bhagalpur"], samplePincode: "812001", lat: 25.2425, lng: 86.9842 },
    ],
  },
  {
    state: "Chhattisgarh",
    type: "State",
    districts: [
      { name: "Raipur", cities: ["Raipur", "Naya Raipur"], samplePincode: "492001", lat: 21.2514, lng: 81.6296 },
      { name: "Bilaspur", cities: ["Bilaspur"], samplePincode: "495001", lat: 22.0797, lng: 82.1409 },
      { name: "Durg", cities: ["Durg", "Bhilai"], samplePincode: "491001", lat: 21.1904, lng: 81.2849 },
    ],
  },
  {
    state: "Goa",
    type: "State",
    districts: [
      { name: "North Goa", cities: ["Panaji", "Mapusa"], samplePincode: "403001", lat: 15.4909, lng: 73.8278 },
      { name: "South Goa", cities: ["Margao", "Vasco da Gama"], samplePincode: "403601", lat: 15.2832, lng: 73.9862 },
    ],
  },
  {
    state: "Gujarat",
    type: "State",
    districts: [
      { name: "Ahmedabad", cities: ["Ahmedabad", "Gandhinagar"], samplePincode: "380001", lat: 23.0225, lng: 72.5714 },
      { name: "Surat", cities: ["Surat", "Navsari"], samplePincode: "395003", lat: 21.1702, lng: 72.8311 },
      { name: "Vadodara", cities: ["Vadodara"], samplePincode: "390001", lat: 22.3072, lng: 73.1812 },
      { name: "Rajkot", cities: ["Rajkot"], samplePincode: "360001", lat: 22.3039, lng: 70.8022 },
    ],
  },
  {
    state: "Haryana",
    type: "State",
    districts: [
      { name: "Gurugram", cities: ["Gurugram", "Sohna"], samplePincode: "122001", lat: 28.4595, lng: 77.0266 },
      { name: "Faridabad", cities: ["Faridabad"], samplePincode: "121001", lat: 28.4089, lng: 77.3178 },
      { name: "Rohtak", cities: ["Rohtak"], samplePincode: "124001", lat: 28.8955, lng: 76.6066 },
    ],
  },
  {
    state: "Himachal Pradesh",
    type: "State",
    districts: [
      { name: "Shimla", cities: ["Shimla"], samplePincode: "171001", lat: 31.1048, lng: 77.1734 },
      { name: "Kangra", cities: ["Dharamshala", "Kangra"], samplePincode: "176215", lat: 32.219, lng: 76.3234 },
    ],
  },
  {
    state: "Jharkhand",
    type: "State",
    districts: [
      { name: "Ranchi", cities: ["Ranchi"], samplePincode: "834001", lat: 23.3441, lng: 85.3096 },
      { name: "East Singhbhum", cities: ["Jamshedpur"], samplePincode: "831001", lat: 22.8046, lng: 86.2029 },
      { name: "Dhanbad", cities: ["Dhanbad"], samplePincode: "826001", lat: 23.7957, lng: 86.4304 },
    ],
  },
  {
    state: "Karnataka",
    type: "State",
    districts: [
      { name: "Bengaluru Urban", cities: ["Bengaluru", "Yelahanka", "Whitefield"], samplePincode: "560001", lat: 12.9716, lng: 77.5946 },
      { name: "Mysuru", cities: ["Mysuru"], samplePincode: "570001", lat: 12.2958, lng: 76.6394 },
      { name: "Dakshina Kannada", cities: ["Mangaluru"], samplePincode: "575001", lat: 12.9141, lng: 74.856 },
      { name: "Hubballi-Dharwad", cities: ["Hubballi", "Dharwad"], samplePincode: "580020", lat: 15.3647, lng: 75.124 },
    ],
  },
  {
    state: "Kerala",
    type: "State",
    districts: [
      { name: "Thiruvananthapuram", cities: ["Thiruvananthapuram"], samplePincode: "695001", lat: 8.5241, lng: 76.9366 },
      { name: "Ernakulam", cities: ["Kochi", "Aluva"], samplePincode: "682001", lat: 9.9312, lng: 76.2673 },
      { name: "Kozhikode", cities: ["Kozhikode"], samplePincode: "673001", lat: 11.2588, lng: 75.7804 },
    ],
  },
  {
    state: "Madhya Pradesh",
    type: "State",
    districts: [
      { name: "Bhopal", cities: ["Bhopal"], samplePincode: "462001", lat: 23.2599, lng: 77.4126 },
      { name: "Indore", cities: ["Indore"], samplePincode: "452001", lat: 22.7196, lng: 75.8577 },
      { name: "Jabalpur", cities: ["Jabalpur"], samplePincode: "482001", lat: 23.1815, lng: 79.9864 },
      { name: "Gwalior", cities: ["Gwalior"], samplePincode: "474001", lat: 26.2183, lng: 78.1828 },
    ],
  },
  {
    state: "Maharashtra",
    type: "State",
    districts: [
      { name: "Mumbai", cities: ["Mumbai", "Andheri", "Bandra", "Dadar"], samplePincode: "400001", lat: 19.076, lng: 72.8777 },
      { name: "Pune", cities: ["Pune", "Pimpri-Chinchwad"], samplePincode: "411001", lat: 18.5204, lng: 73.8567 },
      { name: "Nagpur", cities: ["Nagpur"], samplePincode: "440001", lat: 21.1458, lng: 79.0882 },
      { name: "Thane", cities: ["Thane", "Kalyan", "Navi Mumbai"], samplePincode: "400601", lat: 19.2183, lng: 72.9781 },
    ],
  },
  {
    state: "Manipur",
    type: "State",
    districts: [
      { name: "Imphal West", cities: ["Imphal"], samplePincode: "795001", lat: 24.817, lng: 93.9368 },
    ],
  },
  {
    state: "Meghalaya",
    type: "State",
    districts: [
      { name: "East Khasi Hills", cities: ["Shillong"], samplePincode: "793001", lat: 25.5788, lng: 91.8933 },
    ],
  },
  {
    state: "Mizoram",
    type: "State",
    districts: [
      { name: "Aizawl", cities: ["Aizawl"], samplePincode: "796001", lat: 23.7271, lng: 92.7176 },
    ],
  },
  {
    state: "Nagaland",
    type: "State",
    districts: [
      { name: "Kohima", cities: ["Kohima"], samplePincode: "797001", lat: 25.6751, lng: 94.1086 },
      { name: "Dimapur", cities: ["Dimapur"], samplePincode: "797112", lat: 25.9091, lng: 93.7266 },
    ],
  },
  {
    state: "Odisha",
    type: "State",
    districts: [
      { name: "Khordha", cities: ["Bhubaneswar"], samplePincode: "751001", lat: 20.2961, lng: 85.8245 },
      { name: "Cuttack", cities: ["Cuttack"], samplePincode: "753001", lat: 20.4625, lng: 85.883 },
      { name: "Sambalpur", cities: ["Sambalpur"], samplePincode: "768001", lat: 21.4669, lng: 83.9812 },
    ],
  },
  {
    state: "Punjab",
    type: "State",
    districts: [
      { name: "Ludhiana", cities: ["Ludhiana"], samplePincode: "141001", lat: 30.901, lng: 75.8573 },
      { name: "Amritsar", cities: ["Amritsar"], samplePincode: "143001", lat: 31.634, lng: 74.8723 },
      { name: "Jalandhar", cities: ["Jalandhar"], samplePincode: "144001", lat: 31.326, lng: 75.5762 },
    ],
  },
  {
    state: "Rajasthan",
    type: "State",
    districts: [
      { name: "Jaipur", cities: ["Jaipur"], samplePincode: "302001", lat: 26.9124, lng: 75.7873 },
      { name: "Jodhpur", cities: ["Jodhpur"], samplePincode: "342001", lat: 26.2389, lng: 73.0243 },
      { name: "Udaipur", cities: ["Udaipur"], samplePincode: "313001", lat: 24.5854, lng: 73.7125 },
      { name: "Kota", cities: ["Kota"], samplePincode: "324001", lat: 25.2138, lng: 75.8648 },
    ],
  },
  {
    state: "Sikkim",
    type: "State",
    districts: [
      { name: "Gangtok", cities: ["Gangtok"], samplePincode: "737101", lat: 27.3314, lng: 88.6138 },
    ],
  },
  {
    state: "Tamil Nadu",
    type: "State",
    districts: [
      { name: "Chennai", cities: ["Chennai", "Adyar", "Anna Nagar"], samplePincode: "600001", lat: 13.0827, lng: 80.2707 },
      { name: "Coimbatore", cities: ["Coimbatore"], samplePincode: "641001", lat: 11.0168, lng: 76.9558 },
      { name: "Madurai", cities: ["Madurai"], samplePincode: "625001", lat: 9.9252, lng: 78.1198 },
    ],
  },
  {
    state: "Telangana",
    type: "State",
    districts: [
      { name: "Hyderabad", cities: ["Hyderabad", "Secunderabad"], samplePincode: "500001", lat: 17.385, lng: 78.4867 },
      { name: "Rangareddy", cities: ["Gachibowli", "Madhapur"], samplePincode: "500032", lat: 17.4401, lng: 78.3489 },
      { name: "Warangal", cities: ["Warangal"], samplePincode: "506002", lat: 17.9689, lng: 79.5941 },
    ],
  },
  {
    state: "Tripura",
    type: "State",
    districts: [
      { name: "West Tripura", cities: ["Agartala"], samplePincode: "799001", lat: 23.8315, lng: 91.2868 },
    ],
  },
  {
    state: "Uttar Pradesh",
    type: "State",
    districts: [
      { name: "Lucknow", cities: ["Lucknow", "Gomti Nagar"], samplePincode: "226001", lat: 26.8467, lng: 80.9462 },
      { name: "Kanpur Nagar", cities: ["Kanpur"], samplePincode: "208001", lat: 26.4499, lng: 80.3319 },
      { name: "Varanasi", cities: ["Varanasi"], samplePincode: "221001", lat: 25.3176, lng: 82.9739 },
      { name: "Gautam Buddha Nagar", cities: ["Noida", "Greater Noida"], samplePincode: "201301", lat: 28.5355, lng: 77.391 },
    ],
  },
  {
    state: "Uttarakhand",
    type: "State",
    districts: [
      { name: "Dehradun", cities: ["Dehradun", "Rishikesh"], samplePincode: "248001", lat: 30.3165, lng: 78.0322 },
      { name: "Nainital", cities: ["Haldwani", "Nainital"], samplePincode: "263139", lat: 29.2183, lng: 79.513 },
    ],
  },
  {
    state: "West Bengal",
    type: "State",
    districts: [
      { name: "Kolkata", cities: ["Kolkata", "Salt Lake"], samplePincode: "700001", lat: 22.5726, lng: 88.3639 },
      { name: "Howrah", cities: ["Howrah"], samplePincode: "711101", lat: 22.5958, lng: 88.2636 },
      { name: "Darjeeling", cities: ["Siliguri", "Darjeeling"], samplePincode: "734001", lat: 26.7271, lng: 88.3953 },
    ],
  },
  // 8 Union Territories
  {
    state: "Andaman and Nicobar Islands",
    type: "Union Territory",
    districts: [
      { name: "South Andaman", cities: ["Sri Vijaya Puram (Port Blair)"], samplePincode: "744101", lat: 11.6234, lng: 92.7265 },
    ],
  },
  {
    state: "Chandigarh",
    type: "Union Territory",
    districts: [
      { name: "Chandigarh", cities: ["Chandigarh"], samplePincode: "160001", lat: 30.7333, lng: 76.7794 },
    ],
  },
  {
    state: "Dadra and Nagar Haveli and Daman and Diu",
    type: "Union Territory",
    districts: [
      { name: "Dadra and Nagar Haveli", cities: ["Silvassa"], samplePincode: "396230", lat: 20.2737, lng: 73.0192 },
      { name: "Daman", cities: ["Daman"], samplePincode: "396210", lat: 20.3974, lng: 72.8328 },
    ],
  },
  {
    state: "Delhi",
    type: "Union Territory",
    districts: [
      { name: "New Delhi", cities: ["New Delhi", "Connaught Place", "AIIMS Zone"], samplePincode: "110029", lat: 28.5672, lng: 77.21 },
      { name: "Central Delhi", cities: ["Central Delhi", "Karol Bagh"], samplePincode: "110005", lat: 28.6517, lng: 77.1905 },
      { name: "South Delhi", cities: ["Saket", "Hauz Khas"], samplePincode: "110017", lat: 28.5245, lng: 77.2066 },
      { name: "East Delhi", cities: ["Preet Vihar", "Patparganj"], samplePincode: "110092", lat: 28.6366, lng: 77.2952 },
    ],
  },
  {
    state: "Jammu and Kashmir",
    type: "Union Territory",
    districts: [
      { name: "Srinagar", cities: ["Srinagar"], samplePincode: "190001", lat: 34.0837, lng: 74.7973 },
      { name: "Jammu", cities: ["Jammu"], samplePincode: "180001", lat: 32.7266, lng: 74.857 },
    ],
  },
  {
    state: "Ladakh",
    type: "Union Territory",
    districts: [
      { name: "Leh", cities: ["Leh"], samplePincode: "194101", lat: 34.1526, lng: 77.5771 },
      { name: "Kargil", cities: ["Kargil"], samplePincode: "194103", lat: 34.5539, lng: 76.1349 },
    ],
  },
  {
    state: "Lakshadweep",
    type: "Union Territory",
    districts: [
      { name: "Lakshadweep", cities: ["Kavaratti"], samplePincode: "682555", lat: 10.5593, lng: 72.6358 },
    ],
  },
  {
    state: "Puducherry",
    type: "Union Territory",
    districts: [
      { name: "Puducherry", cities: ["Puducherry"], samplePincode: "605001", lat: 11.9416, lng: 79.8083 },
    ],
  },
];

export function getDistrictsForState(stateName: string) {
  return INDIA_STATES_AND_UTS.find((s) => s.state === stateName)?.districts ?? [];
}

export function findCoordinatesForLocation(state?: string, district?: string): { lat: number; lng: number } | null {
  if (!state && !district) return null;
  for (const s of INDIA_STATES_AND_UTS) {
    if (state && s.state.toLowerCase() !== state.toLowerCase()) continue;
    for (const d of s.districts) {
      if (!district || d.name.toLowerCase() === district.toLowerCase()) {
        return { lat: d.lat, lng: d.lng };
      }
    }
    if (s.districts[0]) return { lat: s.districts[0].lat, lng: s.districts[0].lng };
  }
  return null;
}

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
