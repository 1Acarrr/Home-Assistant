import React, { createContext, useContext, useState, useEffect } from 'react';
import firebaseService from '../services/firebaseService';
import notificationService from '../services/notificationService';

interface DisasterModeContextType {
  isDisasterModeActive: boolean;
  setIsDisasterModeActive: (active: boolean) => void;
  earthquakeData: {
    detected: boolean;
    magnitude: number;
    x: number;
    y: number;
    z: number;
  } | null;
}

const DisasterModeContext = createContext<DisasterModeContextType>({
  isDisasterModeActive: false,
  setIsDisasterModeActive: () => {},
  earthquakeData: null,
});

export const useDisasterMode = () => useContext(DisasterModeContext);

export const DisasterModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDisasterModeActive, setIsDisasterModeActive] = useState(false);
  const [earthquakeData, setEarthquakeData] = useState<{
    detected: boolean;
    magnitude: number;
    x: number;
    y: number;
    z: number;
  } | null>(null);
  const previousDetectedRef = React.useRef(false);
  const previousGasEmergencyRef = React.useRef(false);
  const isFirstLoadRef = React.useRef(true); // İlk yükleme kontrolü

  // Afet modu aktivasyon fonksiyonu
  const activateDisasterModeActions = async () => {
    try {
      console.log('🚨 AFET MODU ÖNLEMLERİ ALINIYOR...');
      
      // Tüm işlemleri paralel yap (await yok - hızlı)
      // 1. Ana elektriği kes (Röle ile)
      firebaseService.updateDeviceState('disaster_mode', {
        powerCut: true,
        type: 'disaster_mode',
      });
      
      // 2. Tüm ışıkları kapat
      firebaseService.controlLED('off');
      
      // 3. Kapıları kilitle
      firebaseService.updateDoorState('locked');
      
      // 4. Panjurları kapat
      firebaseService.updateBlindsState(0);
      
      // 5. Hareket sensörünü açık tut (güvenlik için)
      firebaseService.updateDeviceState('motion_sensor', {
        enabled: true,
        type: 'motion_sensor',
        timestamp: Date.now(),
      });
      
      console.log('⚡ Afet modu önlemleri başlatıldı (paralel)');
      
      console.log('✅ AFET MODU ÖNLEMLERİ ALINDI!');
    } catch (error) {
      console.error('❌ Afet modu önlemleri hatası:', error);
    }
  };

  useEffect(() => {
    let unsubscribeDisasterMode: (() => void) | null = null;
    let unsubscribeEarthquake: (() => void) | null = null;
    let unsubscribeGas: (() => void) | null = null;

    try {
      // Firebase'den afet modu durumunu dinle
      unsubscribeDisasterMode = firebaseService.subscribeToDevice('disaster_mode', (data) => {
        try {
          if (data) {
            const active = data.active === true;
            setIsDisasterModeActive(active);
            console.log('🔥 Global afet modu durumu:', active);
          }
        } catch (error) {
          console.error('❌ Disaster mode subscription hatası:', error);
        }
      });

      // Firebase'den deprem sensörü verilerini dinle
      unsubscribeEarthquake = firebaseService.subscribeToDevice('earthquake_sensor', (data) => {
        try {
          if (data) {
            const detected = data.detected === true || data.detected === 1;
            const magnitude = data.magnitude || 0;
            const x = data.x || 0;
            const y = data.y || 0;
            const z = data.z || 0;

            // Deprem verilerini güncelle (her zaman)
            setEarthquakeData({
              detected,
              magnitude,
              x,
              y,
              z,
            });

            // Sensör bağlı mı kontrol et
            // connected alanı yoksa veya undefined ise false kabul et
            // Sıkı kontrol: connected === true olmalı
            const isSensorConnected = data.connected === true;
            
            if (!isSensorConnected) {
              console.log('⚠️ Deprem sensörü bağlı değil (connected:', data.connected, ') - Bildirim gönderilmeyecek');
              setEarthquakeData({ detected: false, magnitude: 0, x: 0, y: 0, z: 0 });
              return; // Bağlı değilse işleme devam etme
            }
            
            setEarthquakeData({ detected, magnitude, x, y, z });
            
            // İlk yüklemede previousDetectedRef'i güncelle ama afet modunu tetikleme
            if (isFirstLoadRef.current) {
              previousDetectedRef.current = detected;
              isFirstLoadRef.current = false;
              console.log('📥 İlk yükleme - Deprem sensörü durumu:', detected ? 'ALGILANDI (tetiklenmeyecek)' : 'NORMAL');
              return; // İlk yüklemede afet modunu tetikleme
            }
            
            // Yeni deprem algılandığında bildirim gönder ve afet modunu aktif et
            // SADECE sensör bağlıysa bildirim gönder
            const wasDetected = previousDetectedRef.current;
            previousDetectedRef.current = detected;
            
            if (detected && !wasDetected && !isDisasterModeActive && isSensorConnected) {
              console.log('🚨 YENİ DEPREM ALGILANDI - Global context!');
              console.log('   Magnitude:', magnitude, 'g');
              console.log('   Sensör bağlı:', isSensorConnected);
              
              // Bildirim gönder
              try {
                notificationService.sendEarthquakeNotification(magnitude);
              } catch (error) {
                console.error('❌ Bildirim gönderme hatası:', error);
              }
              
              // Afet modu önlemlerini al
              activateDisasterModeActions();
              
              // Afet modunu Firebase'de aktif et (elektrik kesme dahil)
              firebaseService.updateDeviceState('disaster_mode', {
                active: true,
                powerCut: true, // Ana elektriği kes
                activatedAt: Date.now(),
                reason: 'earthquake_detected',
                type: 'disaster_mode',
              }).then(() => {
                setIsDisasterModeActive(true);
                console.log('✅ Global afet modu aktif edildi! (Ana elektrik kesildi)');
              }).catch((error) => {
                console.error('❌ Afet modu aktivasyon hatası:', error);
              });
            }
            
            previousDetectedRef.current = detected;
          }
        } catch (error) {
          console.error('❌ Earthquake sensor subscription hatası:', error);
        }
      });

      // Firebase'den gaz sensörü verilerini dinle
      unsubscribeGas = firebaseService.subscribeToDevice('gas_sensor', (data) => {
        try {
          if (data) {
            const level = data.level || data.ppm || 0;
            const status = data.status || 'safe';
            // Emergency kontrolü: ya emergency alanı true ya da seviye 1000 ve üstü
            const emergency = data.emergency === true || data.disasterMode === true || level >= 1000;
            // Sıkı kontrol: connected === true olmalı
            const isConnected = data.connected === true;
            
            // Analog değer de kontrol et (ekstra güvenlik)
            const analogValue = data.analogValue || 0;
            
            if (!isConnected || analogValue <= 50) {
              console.log('⚠️ Gaz sensörü bağlı değil (connected:', data.connected, ', analogValue:', analogValue, ') - Bildirim gönderilmeyecek');
              previousGasEmergencyRef.current = false;
              return; // Bağlı değilse işleme devam etme
            }
            
            // Yeni gaz acil durumu algılandığında (1000 PPM ve üstü)
            const wasEmergency = previousGasEmergencyRef.current;
            
            console.log('🔍 Gaz sensörü kontrolü:', { level, emergency, wasEmergency, isDisasterModeActive, isConnected, analogValue });
            
            if (emergency && !wasEmergency && !isDisasterModeActive) {
              console.log('🚨 GAZ ACİL DURUMU ALGILANDI - Global context!');
              console.log('   Gaz seviyesi:', level, 'PPM');
              console.log('   Durum:', status);
              
              // Bildirim gönder
              try {
                notificationService.sendGasWarningNotification(level, 'danger');
              } catch (error) {
                console.error('❌ Gaz bildirimi gönderme hatası:', error);
              }
              
              // Afet modu önlemlerini al
              activateDisasterModeActions();
              
              // Afet modunu Firebase'de aktif et (elektrik kesme dahil)
              firebaseService.updateDeviceState('disaster_mode', {
                active: true,
                powerCut: true, // Ana elektriği kes
                activatedAt: Date.now(),
                reason: 'gas_emergency',
                gasLevel: level,
                type: 'disaster_mode',
              }).then(() => {
                setIsDisasterModeActive(true);
                console.log('✅ Global afet modu aktif edildi (Gaz Acil Durumu)! (Ana elektrik kesildi)');
              }).catch((error) => {
                console.error('❌ Afet modu aktivasyon hatası:', error);
              });
            }
            
            previousGasEmergencyRef.current = emergency;
          }
        } catch (error) {
          console.error('❌ Gas sensor subscription hatası:', error);
        }
      });

      // İlk durumu al
      firebaseService.getDeviceState('disaster_mode').then((data) => {
        if (data) {
          setIsDisasterModeActive(data.active === true);
        }
      }).catch((error) => {
        console.error('❌ Disaster mode initial state hatası:', error);
      });

      firebaseService.getDeviceState('earthquake_sensor').then((data) => {
        if (data) {
          const initialDetected = data.detected === true || data.detected === 1;
          // İlk durumu previousDetectedRef'e kaydet (ilk yükleme için)
          previousDetectedRef.current = initialDetected;
          isFirstLoadRef.current = false; // İlk durum alındı, artık gerçek değişiklikleri dinle
          
          setEarthquakeData({
            detected: initialDetected,
            magnitude: data.magnitude || 0,
            x: data.x || 0,
            y: data.y || 0,
            z: data.z || 0,
          });
          
          console.log('📥 İlk deprem sensörü durumu yüklendi:', initialDetected ? 'ALGILANDI (tetiklenmeyecek)' : 'NORMAL');
        }
      }).catch((error) => {
        console.error('❌ Earthquake sensor initial state hatası:', error);
      });
    } catch (error) {
      console.error('❌ DisasterModeContext initialization hatası:', error);
    }

    return () => {
      try {
        if (unsubscribeDisasterMode) unsubscribeDisasterMode();
        if (unsubscribeEarthquake) unsubscribeEarthquake();
        if (unsubscribeGas) unsubscribeGas();
      } catch (error) {
        console.error('❌ Cleanup hatası:', error);
      }
    };
  }, []);

  return (
    <DisasterModeContext.Provider
      value={{
        isDisasterModeActive,
        setIsDisasterModeActive,
        earthquakeData,
      }}
    >
      {children}
    </DisasterModeContext.Provider>
  );
};

