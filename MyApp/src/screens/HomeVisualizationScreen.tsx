import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, ScrollView, Text, TouchableOpacity, Alert, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import colors from '../theme/colors';
import esp32Service from '../services/esp32Service';
import firebaseService from '../services/firebaseService';
import notificationService from '../services/notificationService';
import { useDisasterMode } from '../context/DisasterModeContext';

interface HomeVisualizationScreenProps {
  navigation: any;
}

const HomeVisualizationScreen: React.FC<HomeVisualizationScreenProps> = ({ navigation }) => {
  const [lighting, setLighting] = useState(false);
  const [door, setDoor] = useState(true);
  const [doorPosition, setDoorPosition] = useState(0); // 0-100
  const [doorMotorState, setDoorMotorState] = useState<'idle' | 'opening' | 'closing'>('idle');
  const [blinds, setBlinds] = useState(false);
  const [blindsPosition, setBlindsPosition] = useState(0); // 0-100
  const [blindsMotorState, setBlindsMotorState] = useState<'idle' | 'opening' | 'closing'>('idle');
  const [motion, setMotion] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [smokeLevel, setSmokeLevel] = useState<number>(0); // PPM değeri
  const [smokeStatus, setSmokeStatus] = useState<'safe' | 'warning' | 'danger'>('safe');
  const { earthquakeData: globalEarthquakeData } = useDisasterMode();
  const [loading, setLoading] = useState<string | null>(null);
  
  // Bildirim için önceki durumu takip et
  const previousSmokeStatus = useRef<'safe' | 'warning' | 'danger'>('safe');
  const lastSmokeNotificationTime = useRef<number>(0);
  const previousMotionDetected = useRef<boolean>(false);
  const lastMotionNotificationTime = useRef<number>(0);
  
  // Senaryo başlangıç değerleri (sabit)
  const defaultScenarios = {
    leaving: {
      lighting: false,
      door: true,
      blinds: false,
      motionSensor: true,
    },
    arriving: {
      lighting: true,
      door: false,
      blinds: true,
      motionSensor: true,
    },
    sleep: {
      lighting: false,
      door: true,
      blinds: false,
      motionSensor: false,
    },
  };
  
  // Senaryo düzenleme state'leri
  const [editingScenario, setEditingScenario] = useState<string | null>(null);
  const [scenarios, setScenarios] = useState(defaultScenarios);
  
  // Senaryo başlatılmadan önceki cihaz durumlarını sakla (geri dönmek için)
  const [previousDeviceStates, setPreviousDeviceStates] = useState<{
    lighting: boolean;
    door: boolean;
    blinds: boolean;
    motionEnabled: boolean;
  } | null>(null);

  useEffect(() => {
    // Bildirim servisini başlat
    notificationService.initializeNotifications().catch((error) => {
      console.error('Bildirim servisi başlatılamadı:', error);
    });
    
    // Firebase'deki tüm cihazları listele (debug)
    firebaseService.listAllDevices();
    
    loadDeviceStates();
    const interval = setInterval(loadDeviceStates, 5000);
    
    // ESP32 IP'sini başlangıçta yükle (HTTP için)
    const { initializeESP32IP } = require('../services/firebaseService');
    const unsubscribeESP32IP = initializeESP32IP();
    
    // Firebase'den LED durumunu dinle
    const unsubscribeLED = firebaseService.subscribeToDevice('led', (data) => {
      if (data) {
        const isOn = data.state === 'on' || data.command === 'on';
        setLighting(isOn);
        console.log('🔥 Firebase LED durumu güncellendi:', data);
      }
    });
    
    // Firebase'den kapı durumunu dinle
    const unsubscribeDoor = firebaseService.subscribeToDevice('door', (data) => {
      if (data) {
        const isLocked = data.state === 'locked';
        const position = data.position || 0;
        const motorState = data.motorState || 'idle';
        
        setDoor(isLocked);
        setDoorPosition(position);
        setDoorMotorState(motorState);
        
        console.log('🔥 Firebase kapı durumu güncellendi:', { 
          state: isLocked ? 'LOCKED' : 'OPEN', 
          position, 
          motorState 
        });
      }
    });
    
    // Firebase'den panjur durumunu dinle
    const unsubscribeBlinds = firebaseService.subscribeToDevice('blinds', (data) => {
      if (data) {
        const position = data.position || 0;
        const isOpen = data.state === 'open' || position > 0;
        const motorState = data.motorState || 'idle';
        
        setBlinds(isOpen);
        setBlindsPosition(position);
        setBlindsMotorState(motorState);
        
        console.log('🔥 Firebase panjur durumu güncellendi:', { 
          state: isOpen ? 'OPEN' : 'CLOSED', 
          position, 
          motorState 
        });
      }
    });
    
    // Firebase'den hareket sensörü durumunu dinle
    const unsubscribeMotion = firebaseService.subscribeToDevice('motion_sensor', (data) => {
      if (data) {
        const detected = data.detected === true || data.detected === 1 || data.pinValue === 1;
        const enabled = data.enabled !== false && data.enabled !== 0;
        
        // Önceki durumla karşılaştır
        const wasDetected = previousMotionDetected.current;
        
        // Sensör kapalıysa hareket algılamasını false yap
        const actualDetected = enabled ? detected : false;
        previousMotionDetected.current = actualDetected;
        
        setMotion(actualDetected);
        setMotionEnabled(enabled);
        
        // Bildirim gönder: Sadece sensör açıkken, bağlıyken ve yeni hareket algılandığında
        // ESP32'den gelen connected değerini kontrol et - SADECE true ise bildirim gönder
        // connected alanı yoksa veya undefined ise false kabul et
        const isMotionSensorConnected = data.connected === true;
        
        if (enabled && actualDetected && !wasDetected && isMotionSensorConnected) {
          const now = Date.now();
          // Spam önleme: Son bildirimden en az 3 saniye geçmiş olmalı
          if (now - lastMotionNotificationTime.current > 3000) {
            notificationService.sendMotionDetectionNotification();
            lastMotionNotificationTime.current = now;
            console.log('📢 Hareket algılandı - bildirim gönderildi');
          }
        }
        
        console.log('🔥 Firebase hareket sensörü durumu güncellendi:', {
          detected,
          enabled,
          wasDetected,
          rawData: data
        });
      } else {
        console.log('⚠️ Firebase hareket sensörü verisi boş');
      }
    });
    
    // Deprem verileri artık global context'ten geliyor, burada sadece görüntüleme yapıyoruz
    
    // Firebase'den duman sensörü durumunu dinle
    const unsubscribeSmoke = firebaseService.subscribeToDevice('smoke_sensor', (data) => {
      if (data) {
        const level = data.level || data.ppm || 0;
        const analogValue = data.analogValue || 0;
        
        // Duman sensörü bağlı mı kontrol et
        const isSensorConnected = data.connected === true && analogValue > 50;
        const actualLevel = isSensorConnected ? level : 0;
        
        setSmokeLevel(actualLevel);
        
        // Duman seviyesine göre durum belirle (sadece sensör bağlıysa)
        let newStatus: 'safe' | 'warning' | 'danger' = 'safe';
        if (isSensorConnected) {
          if (actualLevel >= 1000) {
            newStatus = 'danger';
          } else if (actualLevel >= 500) {
            newStatus = 'warning';
          } else {
            newStatus = 'safe';
          }
        } else {
          newStatus = 'safe'; // Sensör bağlı değilse her zaman safe
        }
        
        // Durum değişti mi kontrol et
        const statusChanged = newStatus !== previousSmokeStatus.current;
        setSmokeStatus(newStatus);
        
        // SADECE 1000+ PPM (tehlikeli durum) olduğunda bildirim gönder
        if (isSensorConnected && statusChanged && newStatus === 'danger' && actualLevel >= 1000) {
          const now = Date.now();
          const timeSinceLastNotification = now - lastSmokeNotificationTime.current;
          
          // 30 saniye cooldown ile bildirim gönder
          if (timeSinceLastNotification > 30000) {
            notificationService.sendNotification(
              '🚨 DUMAN TEHLİKESİ!',
              `Duman seviyesi kritik: ${actualLevel} PPM`,
              {
                priority: 'high',
                channelId: 'smoke-sensor-alerts',
                userInfo: {
                  type: 'smoke_sensor',
                  level: actualLevel,
                  status: newStatus,
                  timestamp: Date.now(),
                }
              }
            );
            lastSmokeNotificationTime.current = now;
            console.log(`📢 Duman sensörü TEHLİKE bildirimi gönderildi: ${actualLevel} PPM`);
          }
        }
        
        previousSmokeStatus.current = newStatus;
        console.log('💨 Firebase duman sensörü durumu güncellendi:', { level: actualLevel, analogValue, isSensorConnected, status: newStatus });
      }
    });
    
    // İlk durumları al
    firebaseService.getDeviceState('led').then((data) => {
      if (data) {
        const isOn = data.state === 'on' || data.command === 'on';
        setLighting(isOn);
      }
    }).catch(() => {});
    
    firebaseService.getDeviceState('door').then((data) => {
      if (data) {
        setDoor(data.state === 'locked');
      }
    }).catch(() => {});
    
    firebaseService.getDeviceState('blinds').then((data) => {
      if (data) {
        setBlinds(data.state === 'open' || data.position > 0);
      }
    }).catch(() => {});
    
    firebaseService.getDeviceState('motion_sensor').then((data) => {
      if (data) {
        const detected = data.detected === true || data.detected === 1 || data.pinValue === 1;
        const enabled = data.enabled !== false && data.enabled !== 0;
        
        // İlk yüklemede connected kontrolü yap - eğer false veya undefined ise bildirim gönderme
        const isConnected = data.connected === true;
        if (!isConnected) {
          console.log('⚠️ Hareket sensörü bağlı değil (connected:', data.connected, ') - Bildirim gönderilmeyecek');
        }
        
        // Sensör kapalıysa hareket algılamasını false yap
        const actualDetected = enabled ? detected : false;
        setMotion(actualDetected);
        setMotionEnabled(enabled);
        
        console.log('📥 İlk hareket sensörü durumu:', { detected: actualDetected, enabled, connected: data.connected, rawData: data });
      }
    }).catch((error) => {
      console.error('❌ Hareket sensörü durumu alınamadı:', error);
    });
    
    firebaseService.getDeviceState('smoke_sensor').then((data) => {
      if (data) {
        const level = data.level || data.ppm || 0;
        const analogValue = data.analogValue || 0;
        
        const isSensorConnected = data.connected === true && analogValue > 50;
        const actualLevel = isSensorConnected ? level : 0;
        
        if (!isSensorConnected) {
          console.log('⚠️ Duman sensörü bağlı değil (connected:', data.connected, ', analogValue:', analogValue, ')');
        }
        
        setSmokeLevel(actualLevel);
        let newStatus: 'safe' | 'warning' | 'danger' = 'safe';
        
        if (isSensorConnected) {
          if (actualLevel >= 1000) {
            newStatus = 'danger';
          } else if (actualLevel >= 500) {
            newStatus = 'warning';
          } else {
            newStatus = 'safe';
          }
        } else {
          newStatus = 'safe';
        }
        
        setSmokeStatus(newStatus);
        previousSmokeStatus.current = newStatus;
      }
    }).catch(() => {});
    
    return () => {
      clearInterval(interval);
      unsubscribeESP32IP();
      unsubscribeLED();
      unsubscribeDoor();
      unsubscribeBlinds();
      unsubscribeMotion();
      unsubscribeSmoke();
    };
  }, []);

  const loadDeviceStates = async () => {
    try {
      // Kapı kontrolü devre dışı - Servo motor kaldırıldı
      // const doorStatus = await esp32Service.getDoorStatus();
      // if (doorStatus.success) {
      //   setDoor(doorStatus.data?.isLocked || false);
      // }

      // Motion status kontrolü - getMotionStatus fonksiyonu yok, Firebase'den okunuyor
      // const motionStatus = await esp32Service.getMotionStatus();
      // if (motionStatus.success) {
      //   setMotion(motionStatus.data?.detected || false);
      // }
    } catch (error) {
      console.log('Cihaz durumu yükleme hatası');
    }
  };

  const toggleLighting = async () => {
    // Optimistik güncelleme: UI'ı hemen güncelle (anında geri bildirim)
    const newState = lighting ? 'off' : 'on';
    const previousState = lighting;
    setLighting(!lighting); // Hemen UI'ı güncelle
    
    // Loading state'i YOK - optimistik güncelleme yeterli
    
    // Arka planda ESP32'ye istek gönder (await yok - non-blocking)
    firebaseService.controlLED(newState)
      .then(() => {
        console.log('✅ LED komutu gönderildi:', newState);
      })
      .catch((error: any) => {
        // Hata durumunda eski duruma geri dön
        setLighting(previousState);
        const errorMsg = error?.message || error?.toString() || 'Bilinmeyen hata';
        console.error('💡 LED kontrolü hatası:', errorMsg);
      });
  };

  const toggleDoor = async () => {
    // Kapı kontrolü devre dışı - Servo motor kaldırıldı
    Alert.alert(
      'Kapı Kontrolü Devre Dışı',
      'Servo motor kaldırıldığı için kapı kontrolü şu anda kullanılamıyor.',
      [{ text: 'Tamam' }]
    );
    return;
    
    // Eski kod (devre dışı)
    // setLoading('door');
    // try {
    //   const newState = door ? 'unlocked' : 'locked';
    //   await firebaseService.updateDoorState(newState);
    //   setDoor(!door);
    //   Alert.alert('Başarılı', `Kapı ${newState === 'locked' ? 'kilitlendi' : 'açıldı'}`);
    // } catch (error: any) {
    //   console.error('Kapı kontrolü hatası:', error);
    //   Alert.alert('Hata', `Kapı kontrolü başarısız: ${error?.message || 'Bilinmeyen hata'}`);
    // } finally {
    //   setLoading(null);
    // }
  };

  const toggleBlinds = async () => {
    setLoading('blinds');
    try {
      const newPosition = blinds ? 0 : 100;
      
      // Firebase'e panjur komutu gönder
      await firebaseService.updateBlindsState(newPosition);
      
      // Durumu güncelle
      setBlinds(!blinds);
      
      Alert.alert('Başarılı', `Panjur ${blinds ? 'kapatıldı' : 'açıldı'}`);
    } catch (error: any) {
      console.error('Panjur kontrolü hatası:', error);
      Alert.alert('Hata', `Panjur kontrolü başarısız: ${error?.message || 'Bilinmeyen hata'}`);
    } finally {
      setLoading(null);
    }
  };

  const toggleMotionSensor = async () => {
    setLoading('motion');
    try {
      const newEnabled = !motionEnabled;
      
      // Firebase'e hareket sensörü durumunu gönder
      await firebaseService.updateDeviceState('motion_sensor', {
        enabled: newEnabled,
        detected: motion,
        type: 'motion_sensor',
        timestamp: Date.now(),
      });
      
      setMotionEnabled(newEnabled);
      Alert.alert(
        'Hareket Sensörü',
        newEnabled ? 'Hareket sensörü açıldı' : 'Hareket sensörü kapatıldı'
      );
    } catch (error: any) {
      console.error('Hareket sensörü kontrolü hatası:', error);
      Alert.alert('Hata', `Hareket sensörü kontrolü başarısız: ${error?.message || 'Bilinmeyen hata'}`);
    } finally {
      setLoading(null);
    }
  };

  /**
   * Afet Modu Aktivasyon Fonksiyonu
   * Deprem algılandığında global context tarafından otomatik olarak çalışır
   * Bu fonksiyon artık kullanılmıyor, global context'te yapılıyor
   */
  const activateDisasterMode = async () => {
    try {
      console.log('🚨 AFET MODU AKTİVASYONU BAŞLADI...');
      
      // 1. Tüm ışıkları kapat
      await firebaseService.controlLED('off');
      setLighting(false);
      
      // 2. Kapıları kilitle
      await firebaseService.updateDoorState('locked');
      setDoor(true);
      
      // 3. Panjurları kapat
      await firebaseService.updateBlindsState(0);
      setBlinds(false);
      
      // 4. Hareket sensörünü açık tut (güvenlik için)
      await firebaseService.updateDeviceState('motion_sensor', {
        enabled: true,
        detected: motion,
        type: 'motion_sensor',
        timestamp: Date.now(),
      });
      setMotionEnabled(true);
      
      console.log('✅ AFET MODU ÖNLEMLERİ ALINDI!');
    } catch (error: any) {
      console.error('❌ Afet modu aktivasyon hatası:', error);
      throw error;
    }
  };


  const goToMotionDetails = () => {
    navigation.navigate('MotionSensor');
  };

  const toggleScenarioEdit = async (scenario: string) => {
    if (editingScenario === scenario) {
      // Panel kapatılırken yapılan değişiklikleri iptal et (başlangıç değerlerine dön)
      setScenarios(defaultScenarios);
      
      // Eğer kayıtlı önceki durum varsa, cihazları eski haline geri döndür
      if (previousDeviceStates) {
        setLoading('reverting');
        try {
          // Aydınlatmayı eski haline getir
          if (previousDeviceStates.lighting !== lighting) {
            await firebaseService.controlLED(previousDeviceStates.lighting ? 'on' : 'off');
            setLighting(previousDeviceStates.lighting);
          }
          
          // Kapıyı eski haline getir
          if (previousDeviceStates.door !== door) {
            await firebaseService.updateDoorState(previousDeviceStates.door ? 'locked' : 'unlocked');
            setDoor(previousDeviceStates.door);
          }
          
          // Panjuru eski haline getir
          if (previousDeviceStates.blinds !== blinds) {
            await firebaseService.updateBlindsState(previousDeviceStates.blinds ? 100 : 0);
            setBlinds(previousDeviceStates.blinds);
          }
          
          // Hareket sensörünü eski haline getir
          if (previousDeviceStates.motionEnabled !== motionEnabled) {
            await firebaseService.updateDeviceState('motion_sensor', {
              enabled: previousDeviceStates.motionEnabled,
              detected: motion,
              type: 'motion_sensor',
              timestamp: Date.now(),
            });
            setMotionEnabled(previousDeviceStates.motionEnabled);
          }
          
          console.log('✅ Cihazlar önceki durumlarına geri döndürüldü');
        } catch (error) {
          console.error('❌ Önceki durumlara geri dönüş hatası:', error);
        } finally {
          setLoading(null);
          setPreviousDeviceStates(null);
        }
      }
      
      setEditingScenario(null);
    } else {
      setEditingScenario(scenario);
    }
  };

  const updateScenarioSetting = (scenario: string, device: string, value: boolean) => {
    setScenarios(prev => ({
      ...prev,
      [scenario]: {
        ...prev[scenario as keyof typeof prev],
        [device]: value,
      },
    }));
  };

  const executeScenario = async (scenarioKey: string) => {
    setLoading(scenarioKey);
    try {
      // Senaryo başlatılmadan önce mevcut cihaz durumlarını kaydet (geri dönmek için)
      setPreviousDeviceStates({
        lighting: lighting,
        door: door,
        blinds: blinds,
        motionEnabled: motionEnabled,
      });
      
      // Her zaman varsayılan senaryo değerlerini kullan (düzenleme panelindeki değişiklikler geçici)
      const scenario = defaultScenarios[scenarioKey as keyof typeof defaultScenarios];
      
      // Aydınlatma (Firebase)
      if (scenario.lighting) {
        await firebaseService.controlLED('on');
      } else {
        await firebaseService.controlLED('off');
      }
      setLighting(scenario.lighting);

      // Kapı (Firebase)
      if (scenario.door) {
        await firebaseService.updateDoorState('locked');
      } else {
        await firebaseService.updateDoorState('unlocked');
      }
      setDoor(scenario.door);

      // Panjur (Firebase)
      if (scenario.blinds) {
        await firebaseService.updateBlindsState(100);
      } else {
        await firebaseService.updateBlindsState(0);
      }
      setBlinds(scenario.blinds);

      // Hareket Sensörü (Firebase)
      await firebaseService.updateDeviceState('motion_sensor', {
        enabled: scenario.motionSensor,
        detected: motion, // Mevcut hareket durumunu koru
        type: 'motion_sensor',
        timestamp: Date.now(),
      });
      setMotionEnabled(scenario.motionSensor);

      const messages = {
        leaving: 'Evden Çıkış',
        arriving: 'Eve Giriş',
        sleep: 'Uyku Modu',
      };
      Alert.alert(messages[scenarioKey as keyof typeof messages], 'Senaryo başarıyla uygulandı!');
    } catch (error) {
      Alert.alert('Hata', 'Senaryo çalıştırma başarısız');
    } finally {
      setLoading(null);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoHeaderContainer}>
            <Image 
              source={require('../assets/images/logo.png')} 
              style={styles.headerLogo}
              resizeMode="contain"
            />
            <View style={styles.headerTextContainer}>
              <View style={styles.headerTitleContainer}>

                <Text style={styles.headerTitle}>Akıllı Ev Kontrol Merkezi</Text>
              </View>
              <Text style={styles.headerSubtitle}>Cihazlarınızı tek dokunuşla yönetin</Text>
            </View>
          </View>
        </View>

        {/* Kontrol Kartları */}
        <View style={styles.controlsContainer}>
          
          {/* Aydınlatma */}
          <View style={styles.controlCard}>
            <View style={styles.controlTitleRow}>
              <MaterialCommunityIcons 
                name={lighting ? "lightbulb-on" : "lightbulb-outline"} 
                size={24} 
                color={lighting ? colors.warning : colors.textSecondary} 
                style={styles.controlIcon}
              />
              <Text style={styles.controlTitle}>Aydınlatma</Text>
            </View>
            <View style={styles.controlRow}>
              <View style={[styles.statusBadge, lighting && styles.statusBadgeActive]}>
                <MaterialCommunityIcons 
                  name={lighting ? "check-circle" : "circle-outline"} 
                  size={14} 
                  color={colors.textPrimary} 
                />
                <Text style={styles.statusText}>{lighting ? 'AÇIK' : 'KAPALI'}</Text>
              </View>
              <View style={styles.controlButtons}>
                <TouchableOpacity
                  style={[styles.actionButton, lighting && styles.activeButton]}
                  onPress={toggleLighting}
                  disabled={loading === 'lighting'}
                >
                  {loading === 'lighting' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>AÇ</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, !lighting && styles.activeButton]}
                  onPress={toggleLighting}
                  disabled={loading === 'lighting'}
                >
                  {loading === 'lighting' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>KAPAT</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Kapı */}
          <View style={styles.controlCard}>
            <View style={styles.controlTitleRow}>
              <MaterialCommunityIcons 
                name={door ? "lock" : "lock-open-variant"} 
                size={24} 
                color={door ? colors.success : colors.error} 
                style={styles.controlIcon}
              />
              <Text style={styles.controlTitle}>Kapı Aç/Kapat</Text>
              {doorMotorState !== 'idle' && (
                <View style={[styles.notificationBadge, { backgroundColor: colors.warning }]}>
                  <MaterialCommunityIcons name="cog" size={12} color="#fff" style={{marginRight: 4}} />
                  <Text style={styles.notificationBadgeText}>
                    {doorMotorState === 'opening' ? 'AÇILIYOR' : 'KAPANIYOR'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.controlRow}>
              <View style={[styles.statusBadge, door && styles.statusBadgeActive]}>
                <MaterialCommunityIcons 
                  name={door ? "lock" : "lock-open-variant"} 
                  size={14} 
                  color={colors.textPrimary} 
                />
                <Text style={styles.statusText}>{door ? 'KİLİTLİ' : 'AÇIK'}</Text>
              </View>
              <View style={styles.controlButtons}>
                <TouchableOpacity
                  style={[styles.actionButton, !door && styles.activeButton]}
                  onPress={toggleDoor}
                  disabled={loading === 'door' || doorMotorState !== 'idle'}
                >
                  {loading === 'door' || doorMotorState === 'opening' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>AÇ</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, door && styles.activeButton]}
                  onPress={toggleDoor}
                  disabled={loading === 'door' || doorMotorState !== 'idle'}
                >
                  {loading === 'door' || doorMotorState === 'closing' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>KAPAT</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
            {/* Motor Pozisyon Göstergesi */}
            {doorPosition > 0 && doorPosition < 100 && (
              <View style={styles.motorProgressContainer}>
                <View style={styles.motorProgressBar}>
                  <View style={[styles.motorProgressFill, { width: `${doorPosition}%`, backgroundColor: colors.primary }]} />
                </View>
                <Text style={styles.motorProgressText}>{doorPosition}%</Text>
              </View>
            )}
          </View>

          {/* Panjur/Perde */}
          <View style={styles.controlCard}>
            <View style={styles.controlTitleRow}>
              <MaterialCommunityIcons 
                name={blinds ? "window-open-variant" : "window-closed-variant"} 
                size={24} 
                color={blinds ? colors.primary : colors.textSecondary} 
                style={styles.controlIcon}
              />
              <Text style={styles.controlTitle}>Panjur/Perde</Text>
              {blindsMotorState !== 'idle' && (
                <View style={[styles.notificationBadge, { backgroundColor: colors.warning }]}>
                  <MaterialCommunityIcons name="cog" size={12} color="#fff" style={{marginRight: 4}} />
                  <Text style={styles.notificationBadgeText}>
                    {blindsMotorState === 'opening' ? 'AÇILIYOR' : 'KAPANIYOR'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.controlRow}>
              <View style={[styles.statusBadge, blinds && styles.statusBadgeActive]}>
                <MaterialCommunityIcons 
                  name={blinds ? "weather-sunny" : "weather-night"} 
                  size={14} 
                  color={colors.textPrimary} 
                />
                <Text style={styles.statusText}>{blinds ? 'AÇIK' : 'KAPALI'}</Text>
              </View>
              <View style={styles.controlButtons}>
                <TouchableOpacity
                  style={[styles.actionButton, blinds && styles.activeButton]}
                  onPress={toggleBlinds}
                  disabled={loading === 'blinds' || blindsMotorState !== 'idle'}
                >
                  {loading === 'blinds' || blindsMotorState === 'opening' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>AÇ</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, !blinds && styles.activeButton]}
                  onPress={toggleBlinds}
                  disabled={loading === 'blinds' || blindsMotorState !== 'idle'}
                >
                  {loading === 'blinds' || blindsMotorState === 'closing' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>KAPAT</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
            {/* Motor Pozisyon Göstergesi */}
            <View style={styles.motorProgressContainer}>
              <View style={styles.motorProgressBar}>
                <View style={[styles.motorProgressFill, { width: `${blindsPosition}%`, backgroundColor: colors.primary }]} />
              </View>
              <Text style={styles.motorProgressText}>{blindsPosition}%</Text>
            </View>
          </View>

        </View>

        {/* Sensörler Bölümü */}
        <View style={styles.sensorsSection}>
          <View style={styles.sectionTitleContainer}>
            <MaterialCommunityIcons name="radar" size={22} color={colors.primary} />
            <Text style={styles.sectionTitle}>Sensörler</Text>
          </View>
          
          {/* Hareket Sensörü */}
          <View style={styles.controlCard}>
            <View style={styles.controlTitleRow}>
              <MaterialCommunityIcons 
                name={motion && motionEnabled ? "walk" : "account-outline"} 
                size={24} 
                color={motion && motionEnabled ? colors.error : colors.textSecondary} 
                style={styles.controlIcon}
              />
              <Text style={styles.controlTitle}>Hareket Sensörü</Text>
            </View>
            <View style={styles.controlRow}>
              <View style={[
                styles.statusBadge, 
                !motionEnabled && { backgroundColor: colors.surface },
                motionEnabled && motion && styles.statusBadgeActive,
                motionEnabled && motion && { backgroundColor: colors.success },
                motionEnabled && !motion && { backgroundColor: colors.surface }
              ]}>
                <Text style={styles.statusText}>
                  {!motionEnabled ? 'KAPALI' : (motion ? '🔴 HAREKET VAR' : '🟢 HAREKET YOK')}
                </Text>
              </View>
              <View style={styles.controlButtons}>
                <TouchableOpacity
                  style={[styles.actionButton, motionEnabled && styles.activeButton]}
                  onPress={toggleMotionSensor}
                  disabled={loading === 'motion'}
                >
                  {loading === 'motion' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>AÇ</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, !motionEnabled && styles.activeButton]}
                  onPress={toggleMotionSensor}
                  disabled={loading === 'motion'}
                >
                  {loading === 'motion' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>KAPAT</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.buttonInfo]}
                  onPress={goToMotionDetails}
                >
                  <Text style={styles.buttonText}>DETAY</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Duman Sensörü */}
          <View style={styles.controlCard}>
            <View style={styles.controlTitleRow}>
              <MaterialCommunityIcons 
                name="smoke" 
                size={24} 
                color={smokeStatus === 'danger' ? colors.error : smokeStatus === 'warning' ? '#FFA500' : colors.success} 
                style={styles.controlIcon}
              />
              <Text style={styles.controlTitle}>Duman Sensörü</Text>
            </View>
            <View style={styles.controlRow}>
              <View style={[
                styles.statusBadge,
                smokeStatus === 'danger' && styles.statusBadgeDanger,
                smokeStatus === 'warning' && { backgroundColor: '#FFA500' },
                smokeStatus === 'safe' && styles.statusBadgeActive
              ]}>
                <MaterialCommunityIcons 
                  name={smokeStatus === 'danger' ? 'alert-circle' : smokeStatus === 'warning' ? 'alert' : 'check-circle'} 
                  size={14} 
                  color={colors.textPrimary} 
                />
                <Text style={styles.statusText}>
                  {smokeStatus === 'danger' ? 'TEHLİKE' : smokeStatus === 'warning' ? 'UYARI' : 'GÜVENLİ'}
                </Text>
              </View>
              <View style={styles.gasInfoContainer}>
                <Text style={styles.gasLevelText}>{smokeLevel} PPM</Text>
                <View style={styles.gasBarContainer}>
                  <View style={[
                    styles.gasBar,
                    { width: `${Math.min((smokeLevel / 1000) * 100, 100)}%` },
                    smokeStatus === 'danger' && { backgroundColor: colors.error },
                    smokeStatus === 'warning' && { backgroundColor: '#FFA500' },
                    smokeStatus === 'safe' && { backgroundColor: colors.success }
                  ]} />
                </View>
              </View>
            </View>
            <View style={styles.gasThresholdInfo}>
              <MaterialCommunityIcons name="chart-bar" size={16} color={colors.textSecondary} style={{marginRight: 6}} />
              <Text style={styles.gasThresholdText}>
                Eşik Değerleri: UYARI ≥ 500 PPM | TEHLİKE ≥ 1000 PPM
              </Text>
            </View>
          </View>

          {/* Deprem Sensörü */}
          <View style={[styles.controlCard, globalEarthquakeData?.detected && styles.disasterCard]}>
            <View style={styles.controlTitleRow}>
              <MaterialCommunityIcons 
                name={globalEarthquakeData?.detected ? "alert-octagon" : "earth"} 
                size={24} 
                color={globalEarthquakeData?.detected ? colors.error : colors.primary} 
                style={styles.controlIcon}
              />
              <Text style={[styles.controlTitle, globalEarthquakeData?.detected && { color: colors.error }]}>
                Deprem Sensörü
              </Text>
              {globalEarthquakeData?.detected && (
                <View style={[styles.notificationBadge, { backgroundColor: colors.error }]}>
                  <MaterialCommunityIcons name="alert-octagon" size={12} color="#fff" style={{marginRight: 4}} />
                  <Text style={styles.notificationBadgeText}>AFET MODU</Text>
                </View>
              )}
            </View>
            <View style={styles.controlRow}>
              <View style={[
                styles.statusBadge,
                globalEarthquakeData?.detected ? styles.statusBadgeDanger : styles.statusBadgeActive
              ]}>
                <MaterialCommunityIcons 
                  name={globalEarthquakeData?.detected ? "alert-circle" : "check-circle"} 
                  size={14} 
                  color={colors.textPrimary} 
                />
                <Text style={styles.statusText}>
                  {globalEarthquakeData?.detected ? 'DEPREM ALGILANDI' : 'NORMAL'}
                </Text>
              </View>
              <View style={styles.gasInfoContainer}>
                <Text style={[styles.gasLevelText, globalEarthquakeData?.detected && { color: colors.error }]}>
                  {globalEarthquakeData ? globalEarthquakeData.magnitude.toFixed(3) : '0.000'}g
                </Text>
                <View style={styles.gasBarContainer}>
                  <View style={[
                    styles.gasBar,
                    { 
                      width: `${Math.min(((globalEarthquakeData?.magnitude || 0) / 2.0) * 100, 100)}%`,
                      backgroundColor: globalEarthquakeData?.detected ? colors.error : colors.success
                    }
                  ]} />
                </View>
              </View>
            </View>
            {globalEarthquakeData && (
              <View style={styles.dataGrid}>
                <View style={styles.dataItem}>
                  <Text style={styles.dataItemLabel}>X Ekseni</Text>
                  <Text style={styles.dataItemValue}>{globalEarthquakeData.x.toFixed(2)}g</Text>
                </View>
                <View style={styles.dataItem}>
                  <Text style={styles.dataItemLabel}>Y Ekseni</Text>
                  <Text style={styles.dataItemValue}>{globalEarthquakeData.y.toFixed(2)}g</Text>
                </View>
                <View style={styles.dataItem}>
                  <Text style={styles.dataItemLabel}>Z Ekseni</Text>
                  <Text style={styles.dataItemValue}>{globalEarthquakeData.z.toFixed(2)}g</Text>
                </View>
              </View>
            )}
            {globalEarthquakeData?.detected && (
              <View style={styles.disasterModeInfo}>
                <MaterialCommunityIcons name="shield-alert" size={18} color={colors.error} style={{marginRight: 8}} />
                <Text style={styles.disasterModeText}>
                  AFET MODU AKTİF - Tüm güvenlik önlemleri alındı
                </Text>
              </View>
            )}
            <View style={styles.gasThresholdInfo}>
              <MaterialCommunityIcons name="chart-bar" size={16} color={colors.textSecondary} style={{marginRight: 6}} />
              <Text style={styles.gasThresholdText}>
                Eşik Değeri: ≥ 0.5g | Deprem algılandığında otomatik afet modu aktif olur
              </Text>
            </View>
          </View>
        </View>

        {/* Hızlı Senaryolar */}
        <View style={styles.scenariosSection}>
          <View style={styles.sectionTitleContainer}>
            <MaterialCommunityIcons name="lightning-bolt" size={22} color={colors.primary} />
            <Text style={styles.sectionTitle}>Hızlı Senaryolar</Text>
          </View>
          
          <View style={styles.scenariosContainer}>
            {/* Evden Çıkış */}
            <View style={styles.scenarioWrapper}>
              <TouchableOpacity
                style={[styles.scenarioCard, editingScenario === 'leaving' && styles.scenarioCardEditing]}
                onPress={() => {
                  // Senaryo kartına tıklayınca paneli toggle et ve senaryoyu çalıştır
                  if (editingScenario === 'leaving') {
                    // Panel açıksa kapat
                    toggleScenarioEdit('leaving');
                  } else {
                    // Panel kapalıysa aç ve senaryoyu çalıştır
                    toggleScenarioEdit('leaving');
                    executeScenario('leaving');
                  }
                }}
                disabled={loading === 'leaving'}
              >
                {loading === 'leaving' ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="exit-run" size={36} color={colors.primary} style={styles.scenarioIcon} />
                    <Text style={styles.scenarioTitle}>Evden Çıkış</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => toggleScenarioEdit('leaving')}
              >
                <MaterialIcons name="settings" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Eve Giriş */}
            <View style={styles.scenarioWrapper}>
              <TouchableOpacity
                style={[styles.scenarioCard, editingScenario === 'arriving' && styles.scenarioCardEditing]}
                onPress={() => {
                  // Senaryo kartına tıklayınca paneli toggle et ve senaryoyu çalıştır
                  if (editingScenario === 'arriving') {
                    // Panel açıksa kapat
                    toggleScenarioEdit('arriving');
                  } else {
                    // Panel kapalıysa aç ve senaryoyu çalıştır
                    toggleScenarioEdit('arriving');
                    executeScenario('arriving');
                  }
                }}
                disabled={loading === 'arriving'}
              >
                {loading === 'arriving' ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="home-import-outline" size={36} color={colors.success} style={styles.scenarioIcon} />
                    <Text style={styles.scenarioTitle}>Eve Giriş</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => toggleScenarioEdit('arriving')}
              >
                <MaterialIcons name="settings" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Uyku Modu */}
            <View style={styles.scenarioWrapper}>
              <TouchableOpacity
                style={[styles.scenarioCard, editingScenario === 'sleep' && styles.scenarioCardEditing]}
                onPress={() => {
                  // Senaryo kartına tıklayınca paneli toggle et ve senaryoyu çalıştır
                  if (editingScenario === 'sleep') {
                    // Panel açıksa kapat
                    toggleScenarioEdit('sleep');
                  } else {
                    // Panel kapalıysa aç ve senaryoyu çalıştır
                    toggleScenarioEdit('sleep');
                    executeScenario('sleep');
                  }
                }}
                disabled={loading === 'sleep'}
              >
                {loading === 'sleep' ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="weather-night" size={36} color="#9B59B6" style={styles.scenarioIcon} />
                    <Text style={styles.scenarioTitle}>Uyku Modu</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => toggleScenarioEdit('sleep')}
              >
                <MaterialIcons name="settings" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Düzenleme Paneli */}
          {editingScenario && (
            <View style={styles.editPanel}>
              <View style={styles.editPanelHeader}>
                <MaterialIcons name="settings" size={20} color={colors.primary} />
                <Text style={styles.editPanelTitle}>Senaryo Ayarları</Text>
              </View>
              
              {/* Aydınlatma */}
              <View style={styles.deviceControl}>
                <View style={styles.deviceInfo}>
                  <MaterialCommunityIcons 
                    name={scenarios[editingScenario as keyof typeof scenarios]?.lighting ? "lightbulb-on" : "lightbulb-outline"} 
                    size={20} 
                    color={scenarios[editingScenario as keyof typeof scenarios]?.lighting ? colors.warning : colors.textSecondary} 
                    style={styles.deviceIcon}
                  />
                  <Text style={styles.deviceName}>Aydınlatma</Text>
                </View>
                <View style={styles.deviceToggle}>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      scenarios[editingScenario as keyof typeof scenarios].lighting && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'lighting', true)}
                  >
                    <Text style={styles.toggleText}>AÇIK</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      !scenarios[editingScenario as keyof typeof scenarios].lighting && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'lighting', false)}
                  >
                    <Text style={styles.toggleText}>KAPALI</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Kapı */}
              <View style={styles.deviceControl}>
                <View style={styles.deviceInfo}>
                  <MaterialCommunityIcons 
                    name={scenarios[editingScenario as keyof typeof scenarios]?.door ? "lock" : "lock-open-variant"} 
                    size={20} 
                    color={scenarios[editingScenario as keyof typeof scenarios]?.door ? colors.success : colors.error} 
                    style={styles.deviceIcon}
                  />
                  <Text style={styles.deviceName}>Kapı Aç/Kapat</Text>
                </View>
                <View style={styles.deviceToggle}>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      !scenarios[editingScenario as keyof typeof scenarios].door && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'door', false)}
                  >
                    <Text style={styles.toggleText}>AÇIK</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      scenarios[editingScenario as keyof typeof scenarios].door && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'door', true)}
                  >
                    <Text style={styles.toggleText}>KİLİTLİ</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Panjur/Perde */}
              <View style={styles.deviceControl}>
                <View style={styles.deviceInfo}>
                  <MaterialCommunityIcons 
                    name={scenarios[editingScenario as keyof typeof scenarios]?.blinds ? "window-open-variant" : "window-closed-variant"} 
                    size={20} 
                    color={scenarios[editingScenario as keyof typeof scenarios]?.blinds ? colors.primary : colors.textSecondary} 
                    style={styles.deviceIcon}
                  />
                  <Text style={styles.deviceName}>Panjur/Perde</Text>
                </View>
                <View style={styles.deviceToggle}>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      scenarios[editingScenario as keyof typeof scenarios].blinds && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'blinds', true)}
                  >
                    <Text style={styles.toggleText}>AÇIK</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      !scenarios[editingScenario as keyof typeof scenarios].blinds && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'blinds', false)}
                  >
                    <Text style={styles.toggleText}>KAPALI</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Hareket Sensörü */}
              <View style={styles.deviceControl}>
                <View style={styles.deviceInfo}>
                  <MaterialCommunityIcons 
                    name={scenarios[editingScenario as keyof typeof scenarios]?.motionSensor ? "walk" : "account-outline"} 
                    size={20} 
                    color={scenarios[editingScenario as keyof typeof scenarios]?.motionSensor ? colors.error : colors.textSecondary} 
                    style={styles.deviceIcon}
                  />
                  <Text style={styles.deviceName}>Hareket Sensörü</Text>
                </View>
                <View style={styles.deviceToggle}>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      scenarios[editingScenario as keyof typeof scenarios].motionSensor && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'motionSensor', true)}
                  >
                    <Text style={styles.toggleText}>AKTİF</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      !scenarios[editingScenario as keyof typeof scenarios].motionSensor && styles.toggleButtonActive
                    ]}
                    onPress={() => updateScenarioSetting(editingScenario, 'motionSensor', false)}
                  >
                    <Text style={styles.toggleText}>PASİF</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    backgroundColor: colors.surfaceLight,
    marginBottom: 16,
  },
  logoHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerLogo: {
    width: 60,
    height: 60,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  controlsContainer: {
    paddingHorizontal: 16,
  },
  controlCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  controlTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  notificationBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  notificationBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  controlIcon: {
    marginRight: 8,
  },
  controlTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.textPrimary,
    flex: 1,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusBadgeActive: {
    backgroundColor: colors.success,
  },
  statusBadgeDanger: {
    backgroundColor: colors.error,
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  controlButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  buttonInfo: {
    backgroundColor: colors.primary,
  },
  activeButton: {
    backgroundColor: colors.primary,
  },
  buttonText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  sensorsSection: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  scenariosSection: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  scenariosContainer: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  scenarioWrapper: {
    flex: 1,
    position: 'relative',
  },
  scenarioCard: {
    aspectRatio: 1,
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: 12,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scenarioCardEditing: {
    borderColor: colors.secondary,
    borderWidth: 3,
    backgroundColor: colors.infoBox,
  },
  scenarioIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  scenarioTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  editButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 28,
    height: 28,
    backgroundColor: colors.surface,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  editButtonText: {
    fontSize: 14,
  },
  editPanel: {
    marginTop: 16,
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: colors.secondary,
  },
  editPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  editPanelTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  deviceControl: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  deviceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  deviceIcon: {
    marginRight: 8,
  },
  deviceName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  deviceToggle: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.surface,
    minWidth: 60,
    alignItems: 'center',
  },
  toggleButtonActive: {
    backgroundColor: colors.primary,
  },
  toggleText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  gasInfoContainer: {
    flex: 1,
    marginLeft: 12,
    alignItems: 'flex-end',
  },
  gasLevelText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  gasBarContainer: {
    width: '100%',
    height: 6,
    backgroundColor: colors.surface,
    borderRadius: 3,
    overflow: 'hidden',
  },
  gasBar: {
    height: '100%',
    borderRadius: 3,
  },
  gasThresholdInfo: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  gasThresholdText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  dataGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 8,
  },
  dataItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 8,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  dataItemLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  dataItemValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  disasterCard: {
    borderWidth: 2,
    borderColor: colors.error,
    backgroundColor: 'rgba(255, 0, 0, 0.05)',
  },
  disasterModeInfo: {
    marginTop: 12,
    padding: 12,
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: colors.error,
  },
  disasterModeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.error,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  motorProgressContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  motorProgressBar: {
    height: 8,
    backgroundColor: colors.surface,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  motorProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  motorProgressText: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
    fontWeight: '600',
  },
});

export default HomeVisualizationScreen;
