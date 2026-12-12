import axios from 'axios';
import { resolveAssetUrl } from '../utils/formatters';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || '';

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lostlink_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('lostlink_token');
    }
    return Promise.reject(error);
  }
);

export const resolveImageUrl = resolveAssetUrl;

export const CATEGORIES = [
  'Stationery',
  'Books',
  'Electronics',
  'Bags',
  'Clothing',
  'Accessories',
  'ID & Keys',
  'Sports Gear',
  'Other',
];

export default api;
