import { Platform } from 'react-native';

const getLocalApiUrl = () => {
  if (Platform.OS === 'android') {
    return 'http://192.168.1.41:3000/api';
  }
  return 'http://192.168.1.41:3000/api';
};

export const API_BASE_URL = 'https://fresh-backend-avtq.onrender.com/api';

export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: '/auth/register',
    LOGIN: '/auth/login',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    FCM_TOKEN: '/auth/fcm-token',
  },
  PRODUCTS: {
    LIST: '/products',
    DETAILS: (id: string) => `/products/${id}`,
    CREATE: '/products',
    UPDATE: (id: string) => `/products/${id}`,
    DELETE: (id: string) => `/products/${id}`,
  },
  ADMIN: {
    ORDERS: '/admin/orders',
    ORDER_DETAILS: (id: string) => `/admin/orders/${id}`,
    UPDATE_STATUS: (id: string) => `/admin/orders/${id}/status`,
    DASHBOARD: '/admin/dashboard/stats',
  },
  NOTIFICATIONS: {
    LIST: '/notifications',
    MARK_READ: (id: string) => `/notifications/${id}/read`,
    MARK_ALL_READ: '/notifications/read-all',
  },
};
