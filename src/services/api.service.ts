import axios, { AxiosInstance, AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api';

// Admin credentials - these should match what's in your database
const ADMIN_CREDENTIALS = {
  phone: '8248904924', // Admin phone from database
  password: 'admin123', // The PLAIN TEXT password (not the hash)
  // If the password is actually 'admin123', use that instead
};

class ApiService {
  private api: AxiosInstance;
  private isAuthenticating: boolean = false;
  private authenticationPromise: Promise<void> | null = null;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });

    this.api.interceptors.request.use(
      async (config) => {
        // Skip auth for login and refresh endpoints
        if (config.url?.includes('/auth/login') || config.url?.includes('/auth/refresh')) {
          return config;
        }

        // Wait if authentication is in progress
        if (this.isAuthenticating && this.authenticationPromise) {
          await this.authenticationPromise;
        }

        const token = await AsyncStorage.getItem('accessToken');
        if (!token) {
          // Authenticate if no token available
          await this.authenticateAdmin();
          const newToken = await AsyncStorage.getItem('accessToken');
          if (newToken) {
            config.headers.Authorization = `Bearer ${newToken}`;
          }
        } else {
          config.headers.Authorization = `Bearer ${token}`;
        }
        
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.api.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest: any = error.config;

        // Don't retry auth endpoints
        if (originalRequest.url?.includes('/auth/')) {
          return Promise.reject(error);
        }

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            console.log('Received 401, attempting to refresh token...');
            
            // Try to refresh the token
            const refreshed = await this.refreshToken();
            
            if (refreshed) {
              const token = await AsyncStorage.getItem('accessToken');
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return this.api(originalRequest);
            } else {
              // If refresh fails, re-authenticate from scratch
              console.log('Refresh failed, re-authenticating...');
              await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'user']);
              await this.authenticateAdmin();
              const token = await AsyncStorage.getItem('accessToken');
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return this.api(originalRequest);
            }
          } catch (authError: any) {
            console.error('Authentication recovery failed:', authError.message);
            return Promise.reject(authError);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private async authenticateAdmin(): Promise<void> {
    // Prevent multiple simultaneous authentication attempts
    if (this.isAuthenticating && this.authenticationPromise) {
      return this.authenticationPromise;
    }

    this.isAuthenticating = true;
    this.authenticationPromise = this.performAuthentication();

    try {
      await this.authenticationPromise;
    } finally {
      this.isAuthenticating = false;
      this.authenticationPromise = null;
    }
  }

  private async performAuthentication(): Promise<void> {
    try {
      console.log('🔐 Authenticating admin...');
      console.log('Phone:', ADMIN_CREDENTIALS.phone);
      
      // Use direct axios call to avoid interceptor loop
      const response = await axios.post(
        `${API_BASE_URL}/auth/login`,
        {
          phone: ADMIN_CREDENTIALS.phone,
          password: ADMIN_CREDENTIALS.password,
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('✅ Login successful');
      console.log('Response structure:', JSON.stringify(response.data, null, 2));

      // Handle different response structures
      let accessToken, refreshToken, user;
      
      if (response.data.data) {
        // Structure: { data: { accessToken, refreshToken, user } }
        ({ accessToken, refreshToken, user } = response.data.data);
      } else if (response.data.accessToken) {
        // Structure: { accessToken, refreshToken, user }
        ({ accessToken, refreshToken, user } = response.data);
      } else {
        throw new Error('Invalid response structure: no tokens found');
      }

      if (!accessToken || !refreshToken) {
        console.error('Missing tokens in response:', response.data);
        throw new Error('Invalid response: missing tokens');
      }

      await AsyncStorage.multiSet([
        ['accessToken', accessToken],
        ['refreshToken', refreshToken],
        ['user', JSON.stringify(user)],
      ]);

      console.log('✅ Tokens stored successfully');
    } catch (error: any) {
      console.error('❌ Admin authentication failed');
      console.error('Error details:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        url: error.config?.url,
      });
      throw error;
    }
  }

  private async refreshToken(): Promise<boolean> {
    try {
      const refreshToken = await AsyncStorage.getItem('refreshToken');
      
      if (!refreshToken) {
        console.log('❌ No refresh token available');
        return false;
      }

      console.log('🔄 Attempting token refresh...');
      
      // Use direct axios call to avoid interceptor loop
      const response = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('✅ Token refresh successful');

      // Handle different response structures
      let accessToken;
      
      if (response.data.data?.accessToken) {
        accessToken = response.data.data.accessToken;
      } else if (response.data.accessToken) {
        accessToken = response.data.accessToken;
      } else {
        throw new Error('Invalid refresh response: missing access token');
      }

      await AsyncStorage.setItem('accessToken', accessToken);
      
      return true;
    } catch (error: any) {
      console.error('❌ Token refresh failed:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
      });
      return false;
    }
  }

  async get<T>(url: string, params?: any) {
    const response = await this.api.get<T>(url, { params });
    return response.data;
  }

  async post<T>(url: string, data?: any) {
    const response = await this.api.post<T>(url, data);
    return response.data;
  }

  async put<T>(url: string, data?: any) {
    const response = await this.api.put<T>(url, data);
    return response.data;
  }

  async delete<T>(url: string) {
    const response = await this.api.delete<T>(url);
    return response.data;
  }

  // Public method to initialize authentication
  async initialize(): Promise<void> {
    try {
      console.log('🚀 Initializing API Service...');
      await this.authenticateAdmin();
      console.log('✅ API Service initialized');
    } catch (error) {
      console.error('❌ API Service initialization failed:', error);
      throw error;
    }
  }

  // Optional: Method to manually re-authenticate if needed
  async reAuthenticate(): Promise<void> {
    await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'user']);
    await this.authenticateAdmin();
  }

  // Optional: Check if authenticated
  async isAuthenticated(): Promise<boolean> {
    const token = await AsyncStorage.getItem('accessToken');
    return !!token;
  }
}

export default new ApiService();