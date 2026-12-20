import { AppDataState } from './types';

export const EMPTY_APP_DATA: AppDataState = {
  farmerProfile: {
    id: '',
    role: 'farmer',
    name: '',
    businessOrVillage: '',
    district: '',
    phone: '',
    email: '',
    language: 'en',
  },
  lands: [],
  crops: [],
  diseaseReports: [],
  batches: [],
  listings: [],
  requests: [],
  orders: [],
  notifications: [],
  activities: [],
};
