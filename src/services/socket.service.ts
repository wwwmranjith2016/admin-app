import { io, Socket } from 'socket.io-client';
import { Platform } from 'react-native';

const getSocketUrl = () => {
  if (Platform.OS === 'android') {
    return 'http://192.168.1.41:3000';
  }
  return 'http://192.168.1.41:3000';
};

const SOCKET_URL = 'https://fresh-backend-avtq.onrender.com';

class SocketService {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<Function>> = new Map();

  connect(userId: string) {
    if (this.socket?.connected) {
      return;
    }

    this.socket = io(SOCKET_URL, {
      transports: ['websocket'],
      query: { userId, userType: 'admin' },
    });

    this.socket.on('connect', () => {
      console.log('✅ Admin Socket connected');
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Admin Socket disconnected');
    });

    this.socket.on('order:new', (data) => {
      console.log('New order received:', data);
      this.emit('newOrder', data);
    });

    this.socket.on('order:status-changed', (data) => {
      console.log('Order status update received:', data);
      this.emit('orderStatusUpdate', data);
    });

    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.listeners.clear();
    }
  }

  on(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  off(event: string, callback?: Function) {
    if (!callback) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.get(event)?.delete(callback);
  }

  private emit(event: string, data: any) {
    this.listeners.get(event)?.forEach((callback) => {
      callback(data);
    });
  }

  joinOrderRoom(orderId: string) {
    this.socket?.emit('joinOrder', orderId);
  }

  leaveOrderRoom(orderId: string) {
    this.socket?.emit('leaveOrder', orderId);
  }
}

export default new SocketService();
