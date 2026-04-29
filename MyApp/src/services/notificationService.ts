/**
 * Bildirim Servisi
 * Yerel bildirimler göndermek için kullanılır
 */

import PushNotification from 'react-native-push-notification';
import { Platform, PermissionsAndroid } from 'react-native';

// Bildirim kanalı oluştur (Android 8.0+ için gerekli)
PushNotification.createChannel(
  {
    channelId: 'gas-sensor-alerts', // (required)
    channelName: 'Gaz Sensörü Uyarıları', // (required)
    channelDescription: 'Gaz sensörü uyarı ve tehlikeli durum bildirimleri', // (optional) default: undefined.
    playSound: true, // (optional) default: true
    soundName: 'default', // (optional) See `soundName` parameter of `localNotification` function
    importance: 4, // (optional) default: 4. Int value of the Android notification importance
    vibrate: true, // (optional) default: true. Creates the default vibration patten if true.
  },
  (created) => console.log(`Bildirim kanalı oluşturuldu: ${created}`), // (optional) callback returns whether the channel was created, false if it already existed.
);

// Hareket sensörü bildirim kanalı oluştur
PushNotification.createChannel(
  {
    channelId: 'motion-sensor-alerts', // (required)
    channelName: 'Hareket Sensörü Bildirimleri', // (required)
    channelDescription: 'Hareket sensörü algılama bildirimleri', // (optional) default: undefined.
    playSound: true, // (optional) default: true
    soundName: 'default', // (optional) See `soundName` parameter of `localNotification` function
    importance: 4, // (optional) default: 4. Int value of the Android notification importance
    vibrate: true, // (optional) default: true. Creates the default vibration patten if true.
  },
  (created) => console.log(`Hareket sensörü bildirim kanalı oluşturuldu: ${created}`), // (optional) callback returns whether the channel was created, false if it already existed.
);

// Deprem sensörü bildirim kanalı oluştur
PushNotification.createChannel(
  {
    channelId: 'earthquake-alerts', // (required)
    channelName: 'Deprem Uyarıları', // (required)
    channelDescription: 'Deprem algılama ve afet modu bildirimleri', // (optional) default: undefined.
    playSound: true, // (optional) default: true
    soundName: 'default', // (optional) See `soundName` parameter of `localNotification` function
    importance: 5, // (optional) default: 4. Int value of the Android notification importance (5 = URGENT)
    vibrate: true, // (optional) default: true. Creates the default vibration patten if true.
  },
  (created) => console.log(`Deprem bildirim kanalı oluşturuldu: ${created}`), // (optional) callback returns whether the channel was created, false if it already existed.
);

// Duman sensörü bildirim kanalı oluştur
PushNotification.createChannel(
  {
    channelId: 'smoke-sensor-alerts', // (required)
    channelName: 'Duman Sensörü Uyarıları', // (required)
    channelDescription: 'Duman sensörü uyarı ve tehlikeli durum bildirimleri', // (optional) default: undefined.
    playSound: true, // (optional) default: true
    soundName: 'default', // (optional) See `soundName` parameter of `localNotification` function
    importance: 4, // (optional) default: 4. Int value of the Android notification importance
    vibrate: true, // (optional) default: true. Creates the default vibration patten if true.
  },
  (created) => console.log(`Duman sensörü bildirim kanalı oluşturuldu: ${created}`), // (optional) callback returns whether the channel was created, false if it already existed.
);

/**
 * Android bildirim izni iste
 */
const requestAndroidNotificationPermission = async () => {
  if (Platform.OS === 'android') {
    try {
      // Android 13+ için POST_NOTIFICATIONS izni
      if (Platform.Version >= 33) {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          {
            title: 'Bildirim İzni',
            message: 'Gaz sensörü uyarıları için bildirim izni gerekiyor.',
            buttonNeutral: 'Daha Sonra',
            buttonNegative: 'İptal',
            buttonPositive: 'İzin Ver',
          }
        );
        
        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          console.log('✅ Bildirim izni verildi');
          return true;
        } else {
          console.log('❌ Bildirim izni reddedildi');
          return false;
        }
      }
      return true; // Android 13 altı için izin gerekmez
    } catch (err) {
      console.warn('Bildirim izni hatası:', err);
      return false;
    }
  }
  return true; // iOS için
};

/**
 * Bildirim servisini başlat
 */
export const initializeNotifications = async () => {
  // Android için izin iste
  await requestAndroidNotificationPermission();
  
  PushNotification.configure({
    // (optional) Called when Token is generated (iOS and Android)
    onRegister: function (token) {
      console.log('TOKEN:', token);
    },

    // (required) Called when a remote or local notification is opened or received
    onNotification: function (notification) {
      console.log('NOTIFICATION:', notification);
      // notification.finish(PushNotificationIOS.FetchResult.NoData);
    },

    // (optional) Called when Registered Action is pressed and invokeApp is false, if true onNotification will be called (Android)
    onAction: function (notification) {
      console.log('ACTION:', notification.action);
      console.log('NOTIFICATION:', notification);
    },

    // (optional) Called when the user fails to register for remote notifications. Typically occurs when APNS is having issues, or the device is a simulator. (iOS)
    onRegistrationError: function (err) {
      console.error('Bildirim kayıt hatası:', err.message, err);
    },

    // IOS ONLY (optional): default: all - Permissions to register.
    permissions: {
      alert: true,
      badge: true,
      sound: true,
    },

    // Should the initial notification be popped automatically
    // default: true
    popInitialNotification: true,

    /**
     * (optional) default: true
     * - Specified if permissions (ios) and token (android and ios) will requested or not,
     * - if not, you must call PushNotificationsHandler.requestPermissions() later
     */
    requestPermissions: Platform.OS === 'ios',
  });
};

/**
 * Gaz sensörü uyarı bildirimi gönder
 */
export const sendGasWarningNotification = (level: number, status: 'warning' | 'danger') => {
  const title = status === 'danger' 
    ? '🚨 TEHLİKE: Yüksek Gaz Seviyesi!' 
    : '⚠️ UYARI: Gaz Seviyesi Yükseldi';
  
  const message = status === 'danger'
    ? `Gaz seviyesi tehlikeli seviyede: ${level} PPM. Hemen havalandırın!`
    : `Gaz seviyesi yükseldi: ${level} PPM. Dikkatli olun.`;

  PushNotification.localNotification({
    channelId: 'gas-sensor-alerts',
    title: title,
    message: message,
    playSound: true,
    soundName: 'default',
    importance: status === 'danger' ? 'high' : 'default',
    priority: status === 'danger' ? 'high' : 'default',
    vibrate: true,
    vibration: status === 'danger' ? 1000 : 300,
    userInfo: {
      type: 'gas_sensor',
      level: level,
      status: status,
      timestamp: Date.now(),
    },
  });

  console.log(`📢 Bildirim gönderildi: ${title} - ${message}`);
};

/**
 * Hareket sensörü algılama bildirimi gönder
 */
export const sendMotionDetectionNotification = () => {
  const title = '🔔 Hareket Algılandı!';
  const message = 'Hareket sensörü hareket tespit etti.';

  PushNotification.localNotification({
    channelId: 'motion-sensor-alerts',
    title: title,
    message: message,
    playSound: true,
    soundName: 'default',
    importance: 'high',
    priority: 'high',
    vibrate: true,
    vibration: 500,
    userInfo: {
      type: 'motion_sensor',
      detected: true,
      timestamp: Date.now(),
    },
  });

  console.log(`📢 Hareket bildirimi gönderildi: ${title} - ${message}`);
};

/**
 * Deprem algılama bildirimi gönder
 */
export const sendEarthquakeNotification = (magnitude: number) => {
  const title = '🚨 DEPREM ALGILANDI!';
  const message = `Deprem tespit edildi! Büyüklük: ${magnitude.toFixed(2)}g\nAfet modu otomatik olarak aktif edildi.`;

  PushNotification.localNotification({
    channelId: 'earthquake-alerts',
    title: title,
    message: message,
    playSound: true,
    soundName: 'default',
    importance: 'max',
    priority: 'max',
    vibrate: true,
    vibration: 2000, // 2 saniye titreşim
    userInfo: {
      type: 'earthquake',
      magnitude: magnitude,
      timestamp: Date.now(),
    },
  });

  console.log(`📢 DEPREM BİLDİRİMİ GÖNDERİLDİ: ${title} - ${message}`);
};

/**
 * Genel bildirim gönder
 */
export const sendNotification = (
  title: string,
  message: string,
  options?: {
    priority?: 'low' | 'default' | 'high' | 'max';
    channelId?: string;
    userInfo?: any;
  }
) => {
  const channelId = options?.channelId || 'gas-sensor-alerts';
  const priority = options?.priority || 'default';
  const importance = priority === 'max' ? 'max' : priority === 'high' ? 'high' : 'default';

  PushNotification.localNotification({
    channelId: channelId,
    title: title,
    message: message,
    playSound: true,
    soundName: 'default',
    importance: importance,
    priority: priority,
    vibrate: true,
    vibration: priority === 'high' || priority === 'max' ? 1000 : 300,
    userInfo: options?.userInfo || {
      timestamp: Date.now(),
    },
  });

  console.log(`📢 Bildirim gönderildi: ${title} - ${message}`);
};

/**
 * Bildirimleri temizle
 */
export const clearAllNotifications = () => {
  PushNotification.cancelAllLocalNotifications();
};

/**
 * Belirli bir bildirimi iptal et
 */
export const cancelNotification = (notificationId: string) => {
  PushNotification.cancelLocalNotifications({ id: notificationId });
};

export default {
  initializeNotifications,
  sendNotification,
  sendGasWarningNotification,
  sendMotionDetectionNotification,
  sendEarthquakeNotification,
  clearAllNotifications,
  cancelNotification,
};

