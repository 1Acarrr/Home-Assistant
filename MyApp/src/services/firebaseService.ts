/**
 * Firebase Realtime Database Servisi
 * ESP32 ve React Native arasında real-time veri senkronizasyonu
 */

import database from '@react-native-firebase/database';

// Firebase yapılandırması
const DB_PATH = '/smart_home';
const FIREBASE_API_KEY = 'AIzaSyCTVEG10YRuGnE0Wq_8jAI6YE6GEXn1Wjw';
const FIREBASE_DATABASE_URL = 'https://homeassistant-57acc-default-rtdb.firebaseio.com/';

/**
 * Cihaz durumunu Firebase'e yaz
 */
export const updateDeviceState = async (
  deviceId: string,
  state: any
): Promise<void> => {
  try {
    await database()
      .ref(`${DB_PATH}/devices/${deviceId}`)
      .set({
        ...state,
        timestamp: database.ServerValue.TIMESTAMP,
      });
    console.log(`✅ Firebase'e yazıldı: ${deviceId}`, state);
  } catch (error) {
    console.error(`❌ Firebase yazma hatası (${deviceId}):`, error);
    throw error;
  }
};

/**
 * Cihaz durumunu Firebase'den oku
 */
export const getDeviceState = async (deviceId: string): Promise<any> => {
  try {
    const fullPath = `${DB_PATH}/devices/${deviceId}`;
    const ref = database().ref(fullPath);
    
    console.log(`📖 Firebase'den okuma yapılıyor: ${fullPath}`);
    
    const snapshot = await ref.once('value');
    const data = snapshot.val();
    
    console.log(`📥 Firebase okuma sonucu (${deviceId}):`, {
      path: fullPath,
      data: data,
      exists: snapshot.exists(),
      key: snapshot.key
    });
    
    return data;
  } catch (error) {
    console.error(`❌ Firebase okuma hatası (${deviceId}):`, error);
    throw error;
  }
};

/**
 * Cihaz durumunu dinle (real-time)
 */
export const subscribeToDevice = (
  deviceId: string,
  callback: (data: any) => void
): (() => void) => {
  try {
    const fullPath = `${DB_PATH}/devices/${deviceId}`;
    const ref = database().ref(fullPath);
    
    console.log(`📡 Firebase dinleme başlatıldı: ${fullPath}`);
    
    const onValueChange = ref.on('value', (snapshot) => {
      try {
        const data = snapshot.val();
        console.log(`📥 Firebase'den veri alındı (${deviceId}):`, {
          path: fullPath,
          data: data,
          exists: snapshot.exists(),
          key: snapshot.key
        });
        callback(data);
      } catch (error) {
        console.error(`❌ Firebase callback hatası (${deviceId}):`, error);
      }
    }, (error) => {
      console.error(`❌ Firebase dinleme hatası (${deviceId}):`, error);
      console.error(`   Path: ${fullPath}`);
    });

    // Unsubscribe fonksiyonu
    return () => {
      try {
        console.log(`🔇 Firebase dinleme durduruldu: ${fullPath}`);
        ref.off('value', onValueChange);
      } catch (error) {
        console.error(`❌ Firebase unsubscribe hatası (${deviceId}):`, error);
      }
    };
  } catch (error) {
    console.error(`❌ Firebase subscribe başlatma hatası (${deviceId}):`, error);
    // Hata durumunda boş bir unsubscribe fonksiyonu döndür
    return () => {};
  }
};

/**
 * Tüm cihazları dinle
 */
export const subscribeToAllDevices = (
  callback: (devices: any) => void
): (() => void) => {
  const ref = database().ref(`${DB_PATH}/devices`);
  
  const onValueChange = ref.on('value', (snapshot) => {
    const devices = snapshot.val();
    callback(devices || {});
  });

  return () => {
    ref.off('value', onValueChange);
  };
};

/**
 * Aydınlatma durumunu güncelle (LED kontrolü için)
 */
export const updateLightingState = async (
  room: string,
  state: 'on' | 'off',
  brightness?: number
): Promise<void> => {
  await updateDeviceState(`lighting_${room}`, {
    state,
    brightness: brightness || (state === 'on' ? 100 : 0),
    room,
    type: 'lighting',
    command: state, // ESP32 için komut
    timestamp: Date.now(),
  });
};

// ESP32 IP cache (uygulama başlangıcında bir kez alınır)
let cachedESP32IP: string | null = null;

/**
 * ESP32 IP adresini başlangıçta yükle
 */
export const initializeESP32IP = (): (() => void) => {
  console.log('🔧 ESP32 IP yükleme başlatılıyor...');
  
  // Firebase'den ESP32 IP'sini dinle (real-time güncelleme)
  const unsubscribe = database()
    .ref(`${DB_PATH}/devices/esp32/ip`)
    .on('value', (snapshot) => {
      const ip = snapshot.val();
      if (ip) {
        cachedESP32IP = ip;
        console.log(`📡 ESP32 IP güncellendi: ${ip}`);
      } else {
        console.warn('⚠️ ESP32 IP Firebase\'de bulunamadı');
      }
    });
  
  // İlk değeri hemen al (timeout ile - daha uzun süre bekle)
  Promise.race([
    database()
      .ref(`${DB_PATH}/devices/esp32/ip`)
      .once('value')
      .then((snapshot) => {
        const ip = snapshot.val();
        if (ip) {
          cachedESP32IP = ip;
          console.log(`✅ ESP32 IP yüklendi: ${ip}`);
        } else {
          console.warn('⚠️ ESP32 IP Firebase\'de yok');
        }
      }),
    new Promise((resolve) => setTimeout(resolve, 5000)) // 5 saniye bekle
  ]).catch((error) => {
    console.error('❌ ESP32 IP yükleme hatası:', error);
  });
  
  return () => {
    database().ref(`${DB_PATH}/devices/esp32/ip`).off('value', unsubscribe);
  };
};

/**
 * ESP32 IP adresini al (cache'den)
 */
const getESP32IP = (): string | null => {
  return cachedESP32IP;
};

/**
 * LED kontrolü (ÖNCE ESP32 HTTP - ANINDA, sonra Firebase - senkronizasyon)
 */
export const controlLED = async (state: 'on' | 'off'): Promise<void> => {
  const startTime = Date.now();
  
  // 1. ESP32 IP adresini al (cache'den - anında)
  const esp32IP = getESP32IP();
  
  console.log(`🔍 ESP32 IP kontrolü: ${esp32IP || 'BULUNAMADI'}`);
  
  if (esp32IP) {
    // 2. ESP32'ye direkt HTTP isteği gönder (ANINDA YANIT - 2000ms timeout - daha uzun süre)
    try {
      const httpUrl = `http://${esp32IP}/api/led?state=${state}`;
      console.log(`🚀 ESP32'ye HTTP isteği gönderiliyor: ${httpUrl}`);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 500); // 500ms timeout (daha hızlı)
      
      const response = await fetch(httpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state }),
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const data = await response.json();
        const duration = Date.now() - startTime;
        console.log(`✅ LED ESP32'ye gönderildi: ${state} (${duration}ms)`, data);
        
        // Firebase'e de yaz (senkronizasyon - arka planda, await yok)
        database()
          .ref(`${DB_PATH}/devices/led`)
          .set({
            state,
            command: state,
            brightness: state === 'on' ? 100 : 0,
            type: 'led',
            timestamp: Date.now(),
          })
          .catch(() => {});
        
        return; // Başarılı - çık
      } else {
        console.warn(`⚠️ ESP32 HTTP yanıt hatası: ${response.status}`);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.warn('⚠️ ESP32 HTTP timeout (2000ms) - Firebase kullanılıyor');
      } else {
        console.error('❌ ESP32 HTTP hatası:', error.message || error);
      }
    }
  } else {
    console.warn('⚠️ ESP32 IP bulunamadı - Firebase kullanılıyor');
  }
  
  // 3. Fallback: Firebase'e yaz (ESP32 IP yoksa veya HTTP başarısızsa)
  // Non-blocking - await yok, arka planda çalışır
  console.log('📝 Firebase fallback kullanılıyor...');
  database()
    .ref(`${DB_PATH}/devices/led`)
    .set({
      state,
      command: state,
      brightness: state === 'on' ? 100 : 0,
      type: 'led',
      timestamp: Date.now(),
    })
    .then(() => {
      const duration = Date.now() - startTime;
      console.log(`✅ LED Firebase'e gönderildi: ${state} (${duration}ms)`);
    })
    .catch((error) => {
      console.error('❌ Firebase yazma hatası:', error);
    });
};

/**
 * Kapı durumunu güncelle
 */
export const updateDoorState = async (
  state: 'locked' | 'unlocked'
): Promise<void> => {
  await updateDeviceState('door', {
    state,
    type: 'door',
  });
};

/**
 * Panjur durumunu güncelle
 */
export const updateBlindsState = async (
  position: number // 0-100 arası
): Promise<void> => {
  await updateDeviceState('blinds', {
    position,
    state: position > 0 ? 'open' : 'closed',
    type: 'blinds',
  });
};

/**
 * Hareket sensörü durumunu güncelle
 */
export const updateMotionSensorState = async (
  detected: boolean,
  enabled?: boolean,
  timestamp?: number
): Promise<void> => {
  await updateDeviceState('motion_sensor', {
    detected,
    enabled: enabled !== undefined ? enabled : true,
    lastDetection: timestamp || Date.now(),
    type: 'motion_sensor',
  });
};

/**
 * ESP32 durumunu güncelle
 */
export const updateESP32Status = async (
  connected: boolean,
  ip?: string
): Promise<void> => {
  await updateDeviceState('esp32', {
    connected,
    ip,
    lastSeen: Date.now(),
    type: 'controller',
  });
};

/**
 * Gaz sensörü verilerini güncelle
 */
export const updateGasSensorData = async (
  level: number, // PPM değeri
  status?: 'safe' | 'warning' | 'danger'
): Promise<void> => {
  const gasStatus = status || (level >= 1000 ? 'danger' : level >= 500 ? 'warning' : 'safe');
  
  await updateDeviceState('gas_sensor', {
    level,
    ppm: level,
    status: gasStatus,
    type: 'gas_sensor',
    timestamp: Date.now(),
  });
  console.log(`✅ Gaz sensörü verisi Firebase'e gönderildi: ${level} PPM (${gasStatus})`);
};

/**
 * Senaryo durumunu güncelle
 */
export const updateSceneState = async (
  sceneName: string,
  active: boolean
): Promise<void> => {
  await updateDeviceState(`scene_${sceneName}`, {
    active,
    name: sceneName,
    type: 'scene',
  });
};

/**
 * Firebase'deki tüm cihazları listele (debug için)
 */
export const listAllDevices = async (): Promise<void> => {
  try {
    const ref = database().ref(`${DB_PATH}/devices`);
    const snapshot = await ref.once('value');
    const devices = snapshot.val();
    
    console.log('📋 Firebase\'deki tüm cihazlar:');
    console.log('   Path:', `${DB_PATH}/devices`);
    console.log('   Veri:', JSON.stringify(devices, null, 2));
    
    if (devices) {
      Object.keys(devices).forEach((deviceId) => {
        console.log(`   - ${deviceId}:`, devices[deviceId]);
      });
    } else {
      console.log('   ⚠️ Hiç cihaz bulunamadı!');
    }
  } catch (error) {
    console.error('❌ Cihaz listesi alınamadı:', error);
  }
};

export default {
  updateDeviceState,
  getDeviceState,
  subscribeToDevice,
  subscribeToAllDevices,
  updateLightingState,
  controlLED,
  updateDoorState,
  updateBlindsState,
  updateMotionSensorState,
  updateESP32Status,
  updateSceneState,
  updateGasSensorData,
  listAllDevices,
};

