import apiService from './api.service';
import { API_ENDPOINTS } from '../config/api';
import { Order, OrderStatus, DashboardStats, ApiResponse } from '../types';

class AdminService {
  async getAllOrders(status?: OrderStatus): Promise<Order[]> {
    const params = status ? { status } : {};
    const response = await apiService.get<ApiResponse<Order[]>>(
      API_ENDPOINTS.ADMIN.ORDERS,
      params
    );
    return response.data || [];
  }

  async getOrderById(orderId: string): Promise<Order> {
    const response = await apiService.get<ApiResponse<Order>>(
      API_ENDPOINTS.ADMIN.ORDER_DETAILS(orderId)
    );
    if (!response.data) {
      throw new Error('Order not found');
    }
    return response.data;
  }

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
    const response = await apiService.put<ApiResponse<Order>>(
      API_ENDPOINTS.ADMIN.UPDATE_STATUS(orderId),
      { status }
    );
    if (!response.data) {
      throw new Error('Failed to update order status');
    }
    return response.data;
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const response = await apiService.get<ApiResponse<DashboardStats>>(
      API_ENDPOINTS.ADMIN.DASHBOARD
    );
    if (!response.data) {
      throw new Error('Failed to fetch dashboard stats');
    }
    return response.data;
  }
}

export default new AdminService();
