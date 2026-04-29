/**
 * Akıllı Ev Sistemi - Tam Kapsamlı Firebase Servisi
 * Veri Yolları ESP32 Kodu ile %100 Uyumludur.
 */

const FIREBASE_URL = "https://homeassistant-57acc-default-rtdb.firebaseio.com";

// Veri Tipleri
export interface HomeStatus {
  gas_ppm: number;
  gas_status: 'safe' | 'warning' | 'danger';
  motion: boolean;
  earthquake_detected: boolean;
  timestamp: number;
}

// Ortak Firebase İşlemcisi
const firebaseUpdate = async (path: string, value: any) => {
  try {
    const response = await fetch(`${FIREBASE_URL}${path}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
    return response.ok;
  } catch (error) {
    console.error(`Firebase İletişim Hatası (${path}):`, error);
    return false;
  }
};

// ESP32 IP adresini almak için
let esp32IP: string | null = null;

// ESP32 IP'yi Firebase'den al
const getESP32IPFromFirebase = async (): Promise<string | null> => {
  try {
    const response = await fetch(`${FIREBASE_URL}/smart_home/devices/esp32.json`);
    if (!response.ok) return null;
    const data = await response.json();
    return data?.ip || null;
  } catch (error) {
    console.error("ESP32 IP okuma hatası:", error);
    return null;
  }
};

// HTTP isteği gönder
const sendHTTPRequest = async (endpoint: string, method: string = 'GET', body?: any): Promise<any> => {
  if (!esp32IP) {
    esp32IP = await getESP32IPFromFirebase();
  }
  
  if (!esp32IP) {
    return { success: false, error: 'ESP32 IP adresi bulunamadı' };
  }
  
  try {
    const url = `http://${esp32IP}${endpoint}`;
    const options: RequestInit = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    
    if (body) {
      options.body = JSON.stringify(body);
    }
    
    const response = await fetch(url, options);
    const data = await response.json();
    
    return { success: response.ok, data };
  } catch (error: any) {
    console.error(`HTTP isteği hatası (${endpoint}):`, error);
    return { success: false, error: error?.message || 'Bağlantı hatası' };
  }
};

export const SmartHomeService = {
  
  // 💡 AYDINLATMA SİSTEMİ
  setMainLight: (state: 'on' | 'off') => 
    firebaseUpdate('/smart_home/control/led', state),

  setEmergencyLights: (state: 'on' | 'off') => 
    firebaseUpdate('/smart_home/control/emergency_led', state),

  // 🚪 GİRİŞ-ÇIKIŞ (SERVO) - DEVRE DIŞI
  // NOT: Servo motor kaldırıldı, bu fonksiyonlar çalışmıyor
  setDoorLock: (state: 'open' | 'locked') => {
    console.warn('⚠️ Kapı kontrolü devre dışı - Servo motor kaldırıldı');
    return Promise.resolve(false);
  },

  // 🪟 PANJUR SİSTEMİ (DC MOTOR)
  setBlinds: (command: 'open' | 'close' | 'stop') => 
    firebaseUpdate('/smart_home/control/blinds', command),

  // 🚨 AFET VE GÜVENLİK MODU
  // Tek tuşla tüm evi güvenli hale getirir
  setDisasterMode: (active: boolean) => 
    firebaseUpdate('/smart_home/control/disaster', active ? 'on' : 'off'),

  // Vana Kontrolleri
  setGasValve: (state: 'open' | 'closed') => 
    firebaseUpdate('/smart_home/control/gas_valve', state),

  setWaterValve: (state: 'open' | 'closed') => 
    firebaseUpdate('/smart_home/control/water_valve', state),

  setMainElectricity: (state: 'on' | 'off') => 
    firebaseUpdate('/smart_home/control/electricity', state),

  // ⚡ SENARYOLAR
  executeScene: (sceneName: 'cinema' | 'sleep' | 'away') => 
    firebaseUpdate('/smart_home/control/scene', sceneName),

  // 🔍 SENSÖR VERİLERİNİ OKUMA
  // Bu fonksiyonu uygulamanızda bir Interval (örn: 2 saniyede bir) içinde çağırın
  getHomeStatus: async (): Promise<HomeStatus | null> => {
    try {
      const response = await fetch(`${FIREBASE_URL}/smart_home/status.json`);
      if (!response.ok) return null;
      return await response.json();
    } catch (err) {
      console.error("Sensör okuma hatası:", err);
      return null;
    }
  }
};

// Eksik fonksiyonlar - Kapı kontrolü devre dışı
const esp32Service = {
  ...SmartHomeService,
  
  // Kapı kontrolü - DEVRE DIŞI
  lockDoor: async () => {
    console.warn('⚠️ Kapı kontrolü devre dışı - Servo motor kaldırıldı');
    return { success: false, error: 'Kapı kontrolü devre dışı' };
  },
  
  unlockDoor: async () => {
    console.warn('⚠️ Kapı kontrolü devre dışı - Servo motor kaldırıldı');
    return { success: false, error: 'Kapı kontrolü devre dışı' };
  },
  
  getDoorStatus: async () => {
    console.warn('⚠️ Kapı kontrolü devre dışı - Servo motor kaldırıldı');
    return { success: false, error: 'Kapı kontrolü devre dışı', data: null };
  },
  
  // Panjur kontrolü
  openBlinds: async () => {
    const result = await SmartHomeService.setBlinds('open');
    return { success: result, data: null };
  },
  
  closeBlinds: async () => {
    const result = await SmartHomeService.setBlinds('close');
    return { success: result, data: null };
  },
  
  // LED kontrolü
  controlLED: async (state: 'on' | 'off') => {
    const result = await SmartHomeService.setMainLight(state);
    return { success: result, data: null };
  },
  
  // Cihaz kontrolü
  turnOnDevice: async (deviceId: string) => {
    console.warn('⚠️ turnOnDevice fonksiyonu henüz implement edilmedi');
    return { success: false, error: 'Fonksiyon implement edilmedi' };
  },
  
  turnOffDevice: async (deviceId: string) => {
    console.warn('⚠️ turnOffDevice fonksiyonu henüz implement edilmedi');
    return { success: false, error: 'Fonksiyon implement edilmedi' };
  },
  
  // Hareket sensörü durumu
  getMotionStatus: async () => {
    try {
      const response = await fetch(`${FIREBASE_URL}/smart_home/devices/motion_sensor.json`);
      if (!response.ok) {
        return { success: false, error: 'Firebase okuma hatası', data: null };
      }
      const data = await response.json();
      return { 
        success: true, 
        data: {
          detected: data?.detected || false,
          enabled: data?.enabled !== false, // Default true
          connected: data?.connected !== false, // Default true
        }
      };
    } catch (error: any) {
      console.error('Hareket sensörü durumu okuma hatası:', error);
      return { success: false, error: error?.message || 'Bağlantı hatası', data: null };
    }
  },
};

export default esp32Service;