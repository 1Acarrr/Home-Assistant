import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import colors from '../theme/colors';
import esp32Service from '../services/esp32Service';
import firebaseService from '../services/firebaseService';

const MotionSensorScreen = () => {
  const [motionDetected, setMotionDetected] = useState(false);
  const [sensorActive, setSensorActive] = useState(true);
  const [lastDetected, setLastDetected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Firebase'den hareket sensörü durumunu dinle
    const unsubscribe = firebaseService.subscribeToDevice('motion_sensor', (data) => {
      if (data) {
        const detected = data.detected === true || data.detected === 1 || data.pinValue === 1;
        const enabled = data.enabled !== false && data.enabled !== 0;
        
        setMotionDetected(detected);
        setSensorActive(enabled);
        
        // Firebase'den gelen timestamp'i kullan
        // Öncelik: timestamp > lastDetection > şu anki zaman
        if (detected) {
          let detectionDate: Date;
          
          // Önce timestamp alanını kontrol et (Firebase ServerValue.TIMESTAMP veya Date.now())
          if (data.timestamp && data.timestamp > 1000000000000) {
            // Firebase ServerValue.TIMESTAMP veya normal Date timestamp (milisaniye)
            detectionDate = new Date(data.timestamp);
          } else if (data.lastDetection && data.lastDetection > 1000000000000) {
            // lastDetection Firebase timestamp ise
            detectionDate = new Date(data.lastDetection);
          } else if (data.lastDetection && data.lastDetection > 0) {
            // ESP32 millis() - yaklaşık olarak şu anki zamanı kullan
            // ESP32 millis() çok küçük olduğu için, hareket "şu anda" algılandı kabul et
            detectionDate = new Date();
          } else {
            // Timestamp yoksa şu anki zamanı kullan
            detectionDate = new Date();
          }
          
          const dateStr = detectionDate.toLocaleDateString('tr-TR');
          const timeStr = detectionDate.toLocaleTimeString('tr-TR');
          setLastDetected(`${dateStr} ${timeStr}`);
        }
        
        console.log('🔥 MotionSensorScreen - Firebase verisi:', {
          detected,
          enabled,
          lastDetection: data.lastDetection,
          rawData: data
        });
      }
    });
    
    // İlk durumu al
    firebaseService.getDeviceState('motion_sensor').then((data) => {
      if (data) {
        const detected = data.detected === true || data.detected === 1 || data.pinValue === 1;
        const enabled = data.enabled !== false && data.enabled !== 0;
        
        setMotionDetected(detected);
        setSensorActive(enabled);
        
        if (data.detected) {
          let detectionDate: Date;
          
          // Önce timestamp alanını kontrol et
          if (data.timestamp && data.timestamp > 1000000000000) {
            detectionDate = new Date(data.timestamp);
          } else if (data.lastDetection && data.lastDetection > 1000000000000) {
            detectionDate = new Date(data.lastDetection);
          } else if (data.lastDetection && data.lastDetection > 0) {
            // ESP32 millis() - şu anki zamanı kullan
            detectionDate = new Date();
          } else {
            detectionDate = new Date();
          }
          
          const dateStr = detectionDate.toLocaleDateString('tr-TR');
          const timeStr = detectionDate.toLocaleTimeString('tr-TR');
          setLastDetected(`${dateStr} ${timeStr}`);
        }
      }
    }).catch((error) => {
      console.error('❌ MotionSensorScreen - İlk durum alınamadı:', error);
    });
    
    // Fallback: ESP32 servisinden de kontrol et (her 5 saniyede bir)
    const interval = setInterval(() => {
      checkMotionStatus();
    }, 5000);
    
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const checkMotionStatus = async () => {
    try {
      const result = await esp32Service.getMotionStatus();
      if (result.success && result.data) {
        // Sadece Firebase'den veri gelmediyse ESP32 servisini kullan
        setMotionDetected(result.data.detected || false);
      }
    } catch (error) {
      console.log('Hareket sensörü hatası (ESP32 servis)');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Hareket Sensörü Detay</Text>
      </View>

      {/* Cihaz Durumu */}
      <View style={styles.infoCard}>
        <Text style={styles.sectionTitle}>Cihaz Durumu</Text>
        <View style={styles.statusRow}>
          <View style={styles.statusItem}>
            <Text style={styles.statusLabel}>Durum</Text>
            <View style={[styles.statusBadge, sensorActive && styles.statusBadgeActive]}>
              <Text style={styles.statusBadgeText}>
                {sensorActive ? 'AKTİF' : 'PASİF'}
              </Text>
            </View>
          </View>
          <View style={styles.statusItem}>
            <Text style={styles.statusLabel}>Hareket</Text>
            <View style={[styles.statusBadge, motionDetected && styles.statusBadgeDanger]}>
              <Text style={styles.statusBadgeText}>
                {motionDetected ? 'TESPİT!' : 'GÜVENLİ'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Son Hareket Tespit Saati */}
      <View style={styles.infoCard}>
        <Text style={styles.sectionTitle}>Son Hareket Tespit Saati</Text>
        <View style={styles.timeContainer}>
          <Text style={styles.timeIcon}>🕒</Text>
          <View style={styles.timeInfo}>
            {lastDetected ? (
              <>
                <Text style={styles.timeText}>{lastDetected.split(' ')[0]}</Text>
                <Text style={styles.timeTextLarge}>{lastDetected.split(' ')[1]}</Text>
              </>
            ) : (
              <Text style={styles.noDetectionText}>Henüz hareket tespit edilmedi</Text>
            )}
          </View>
        </View>
      </View>

      {/* Bilgi Kartı */}
      <View style={styles.infoCard}>
        <Text style={styles.sectionTitle}>Bilgi</Text>
        <View style={styles.infoItem}>
          <Text style={styles.infoIcon}>•</Text>
          <Text style={styles.infoText}>Sensör her 3 saniyede bir kontrol edilir</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoIcon}>•</Text>
          <Text style={styles.infoText}>Hareket algılandığında otomatik kayıt yapılır</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoIcon}>•</Text>
          <Text style={styles.infoText}>Güvenlik senaryolarında kullanılabilir</Text>
        </View>
      </View>

      {loading && <ActivityIndicator size="large" color={colors.primary} />}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  infoCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statusItem: {
    flex: 1,
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  statusBadge: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 80,
    alignItems: 'center',
  },
  statusBadgeActive: {
    backgroundColor: colors.success,
  },
  statusBadgeDanger: {
    backgroundColor: colors.error,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderRadius: 12,
  },
  timeIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  timeInfo: {
    flex: 1,
  },
  timeText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  timeTextLarge: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.primary,
  },
  noDetectionText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  infoIcon: {
    fontSize: 16,
    color: colors.primary,
    marginRight: 8,
    marginTop: 2,
  },
  infoText: {
    fontSize: 13,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 20,
  },
});

export default MotionSensorScreen;
