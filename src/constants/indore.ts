export interface IndoreLocalityInfo {
  name: string;
  ward: string;
  latitude: number;
  longitude: number;
}

export const INDORE_CENTER: [number, number] = [22.7196, 75.8577];

export const INDORE_LOCALITIES: IndoreLocalityInfo[] = [
  { name: 'Vijay Nagar', ward: 'Ward 54', latitude: 22.7533, longitude: 75.8937 },
  { name: 'Nipania', ward: 'Ward 36', latitude: 22.7676, longitude: 75.9182 },
  { name: 'Palasia', ward: 'Ward 47', latitude: 22.7244, longitude: 75.8839 },
  { name: 'Rajwada', ward: 'Ward 68', latitude: 22.7185, longitude: 75.8545 },
  { name: 'Malharganj', ward: 'Ward 10', latitude: 22.7212, longitude: 75.8408 },
  { name: 'Bhawarkuan', ward: 'Ward 62', latitude: 22.6927, longitude: 75.8672 },
  { name: 'Sudama Nagar', ward: 'Ward 82', latitude: 22.6956, longitude: 75.8331 },
  { name: 'Khajrana', ward: 'Ward 38', latitude: 22.7297, longitude: 75.9082 },
  { name: 'Rau', ward: 'Ward 79', latitude: 22.6396, longitude: 75.8114 },
  { name: 'Pardesipura', ward: 'Ward 24', latitude: 22.7429, longitude: 75.8693 },
];
