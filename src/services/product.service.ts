import apiService from './api.service';
import { API_ENDPOINTS } from '../config/api';
import { Product, CreateProductRequest, UpdateProductRequest, ApiResponse } from '../types';

class ProductService {
  async getProducts(): Promise<Product[]> {
    const response = await apiService.get<ApiResponse<Product[]>>(
      API_ENDPOINTS.PRODUCTS.LIST
    );
    return response.data || [];
  }

  async getProductById(productId: string): Promise<Product> {
    const response = await apiService.get<ApiResponse<Product>>(
      API_ENDPOINTS.PRODUCTS.DETAILS(productId)
    );
    if (!response.data) {
      throw new Error('Product not found');
    }
    return response.data;
  }

  async createProduct(data: CreateProductRequest): Promise<Product> {
    const response = await apiService.post<ApiResponse<Product>>(
      API_ENDPOINTS.PRODUCTS.CREATE,
      data
    );
    if (!response.data) {
      throw new Error('Failed to create product');
    }
    return response.data;
  }

  async updateProduct(productId: string, data: UpdateProductRequest): Promise<Product> {
    const response = await apiService.put<ApiResponse<Product>>(
      API_ENDPOINTS.PRODUCTS.UPDATE(productId),
      data
    );
    if (!response.data) {
      throw new Error('Failed to update product');
    }
    return response.data;
  }

  async deleteProduct(productId: string): Promise<void> {
    await apiService.delete(API_ENDPOINTS.PRODUCTS.DELETE(productId));
  }
}

export default new ProductService();
