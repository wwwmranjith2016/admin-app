import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from './api.service';
import { API_ENDPOINTS, API_BASE_URL } from '../config/api';
import { AuthResponse, User, ApiResponse } from '../types';

class AuthService {
  private authListeners: ((authenticated: boolean) => void)[] = [];

  subscribe(listener: (authenticated: boolean) => void) {
    this.authListeners.push(listener);
    return () => {
      this.authListeners = this.authListeners.filter(l => l !== listener);
    };
  }

  private notify(authenticated: boolean) {
    this.authListeners.forEach(listener => listener(authenticated));
  }

  async login(phone: string, password: string): Promise<AuthResponse> {
    console.log('Login attempt with:', { phone, password });
    console.log('API Endpoint:', API_ENDPOINTS.AUTH.LOGIN);
    console.log('Full API URL:', API_BASE_URL + API_ENDPOINTS.AUTH.LOGIN);
    try {
      const response = await apiService.post<ApiResponse<AuthResponse>>(
        API_ENDPOINTS.AUTH.LOGIN,
        { phone, password }
      );
      console.log('Login response:', response);

      if (response.success && response.data) {
        await this.saveAuthData(response.data);
        await this.registerFCMToken();
        this.notify(true);
        return response.data;
      }

      throw new Error(response.error || 'Login failed');
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  async registerFCMToken(): Promise<void> {
    try {
      const notificationService = (await import('./notification.service')).default;
      const fcmToken = await notificationService.getFCMToken();
      if (fcmToken) {
        await this.updateFcmToken(fcmToken);
        await notificationService.subscribeToTopic('admin_notifications');
      }
    } catch (error) {
      console.log('FCM token registration skipped:', error);
    }
  }

  async logout(): Promise<void> {
    try {
      await apiService.post(API_ENDPOINTS.AUTH.LOGOUT);
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      await this.clearAuthData();
      this.notify(false);
    }
  }

  async loginAsDefaultAdmin(): Promise<AuthResponse> {
    // Default admin credentials
    const defaultAdmin: AuthResponse = {
      accessToken: 'default-admin-token',
      refreshToken: 'default-admin-refresh-token',
      user: {
        id: 'admin-123',
        phone: '9999999999',
        role: 'ADMIN',
        name: 'Default Admin',
        email: 'admin@example.com'
      }
    };
    
    await this.saveAuthData(defaultAdmin);
    await this.registerFCMToken();
    this.notify(true);
    return defaultAdmin;
  }

  async saveAuthData(authData: AuthResponse): Promise<void> {
    await AsyncStorage.multiSet([
      ['accessToken', authData.accessToken],
      ['refreshToken', authData.refreshToken],
      ['user', JSON.stringify(authData.user)],
    ]);
  }

  async clearAuthData(): Promise<void> {
    await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'user']);
  }

  async getCurrentUser(): Promise<User | null> {
    const userJson = await AsyncStorage.getItem('user');
    return userJson ? JSON.parse(userJson) : null;
  }

  async isAuthenticated(): Promise<boolean> {
    const token = await AsyncStorage.getItem('accessToken');
    const user = await this.getCurrentUser();
    return !!token && user?.role === 'ADMIN';
  }

  async updateFcmToken(fcmToken: string): Promise<void> {
    await apiService.put(API_ENDPOINTS.AUTH.FCM_TOKEN, { fcmToken });
  }
}

export default new AuthService();
