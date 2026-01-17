import messaging from '@react-native-firebase/messaging';
import { Platform, PermissionsAndroid, Alert, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { AndroidImportance, AndroidVisibility } from '@notifee/react-native';

class NotificationService {
  async createNotificationChannels() {
    if (Platform.OS === 'android') {
      await notifee.createChannel({
        id: 'new_orders',
        name: 'New Orders',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibration: true,
        vibrationPattern: [500, 1000, 500, 1000],
        visibility: AndroidVisibility.PUBLIC,
        badge: true,
      });

      await notifee.createChannel({
        id: 'order_updates',
        name: 'Order Updates',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibration: true,
        vibrationPattern: [300, 500],
        visibility: AndroidVisibility.PUBLIC,
        badge: true,
      });
    }
  }

  async requestPermission(): Promise<boolean> {
    try {
      await this.createNotificationChannels();
      
      if (Platform.OS === 'android') {
        if (Platform.Version >= 33) {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
          );
          return granted === PermissionsAndroid.RESULTS.GRANTED;
        }
        return true;
      } else {
        const authStatus = await messaging().requestPermission();
        return (
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL
        );
      }
    } catch (error) {
      console.error('Permission request failed:', error);
      return false;
    }
  }

  async getFCMToken(): Promise<string | null> {
    try {
      const hasPermission = await this.requestPermission();
      if (!hasPermission) {
        console.log('Notification permission not granted');
        return null;
      }

      const token = await messaging().getToken();
      console.log('FCM Token:', token);
      await AsyncStorage.setItem('fcm_token', token);
      return token;
    } catch (error) {
      console.error('Failed to get FCM token:', error);
      return null;
    }
  }

  setupNotificationHandlers(navigation: any) {
    messaging().onNotificationOpenedApp((remoteMessage) => {
      console.log('Notification opened app:', remoteMessage);
      this.handleNotification(remoteMessage, navigation);
    });

    messaging()
      .getInitialNotification()
      .then((remoteMessage) => {
        if (remoteMessage) {
          console.log('App opened from quit state:', remoteMessage);
          this.handleNotification(remoteMessage, navigation);
        }
      });

    const unsubscribe = messaging().onMessage(async (remoteMessage) => {
      console.log('Foreground notification:', remoteMessage);
      
      if (remoteMessage.notification) {
        const isNewOrder = remoteMessage.data?.type === 'new_order';
        
        if (isNewOrder) {
          Vibration.vibrate([500, 1000, 500, 1000]);
        }
        
        await notifee.displayNotification({
          title: remoteMessage.notification.title,
          body: remoteMessage.notification.body,
          android: {
            channelId: isNewOrder ? 'new_orders' : 'order_updates',
            importance: AndroidImportance.HIGH,
            pressAction: {
              id: 'default',
            },
            vibrationPattern: [500, 1000, 500, 1000],
            sound: 'default',
          },
        });
        
        Alert.alert(
          remoteMessage.notification.title || 'Notification',
          remoteMessage.notification.body || '',
          [
            { text: 'Dismiss', style: 'cancel' },
            {
              text: 'View',
              onPress: () => this.handleNotification(remoteMessage, navigation),
            },
          ],
          { cancelable: isNewOrder ? false : true }
        );
      }
    });

    return unsubscribe;
  }

  private handleNotification(remoteMessage: any, navigation: any) {
    const data = remoteMessage.data;
    
    if (data?.orderId) {
      navigation.navigate('OrderDetail', { orderId: data.orderId });
    } else if (data?.type === 'new_order') {
      navigation.navigate('Orders');
    } else {
      navigation.navigate('Dashboard');
    }
  }

  async subscribeToTopic(topic: string) {
    try {
      await messaging().subscribeToTopic(topic);
      console.log(`Subscribed to topic: ${topic}`);
    } catch (error) {
      console.error('Failed to subscribe to topic:', error);
    }
  }

  async unsubscribeFromTopic(topic: string) {
    try {
      await messaging().unsubscribeFromTopic(topic);
      console.log(`Unsubscribed from topic: ${topic}`);
    } catch (error) {
      console.error('Failed to unsubscribe from topic:', error);
    }
  }
}

export default new NotificationService();
