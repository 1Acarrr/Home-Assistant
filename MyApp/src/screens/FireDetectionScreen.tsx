import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import colors from '../theme/colors';
import firebaseService from '../services/firebaseService';
import notificationService from '../services/notificationService';

const FireDetectionScreen = () => {
  const [smokeLevel, setSmokeLevel] = useState(0);
  const [smokeStatus, setSmokeStatus] = useState<'safe' | 'warning' | 'danger'>('safe');
  const [analogValue, setAnalogValue] = useState(0);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const previousStatusRef = React.useRef<'safe' | 'warning' | 'danger'>('safe');

  useEffect(() => {
    // İlk durumu al
    loadSmokeData();

    // Firebase'den real-time dinle
    const unsubscribe = firebaseService.subscribeToDevice('smoke_sensor', (data) => {
      if (data) {
        updateSmokeData(data);
      }
    });

    // Periyodik güncelleme (5 saniyede bir)
    const interval = setInterval(() => {
      loadSmokeData();
    }, 5000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const loadSmokeData = async () => {
    try {
      const data = await firebaseService.getDeviceState('smoke_sensor');
      if (data) {
        updateSmokeData(data);
      }
    } catch (error) {
      console.error('Duman sensörü verisi alınamadı:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const updateSmokeData = (data: any) => {
    const level = data.level || data.ppm || 0;
    const analog = data.analogValue || 0;
    const isConnected = data.connected === true && analog > 50;
    const actualLevel = isConnected ? level : 0;
    const status = data.status || 'safe';

    setSmokeLevel(actualLevel);
    setSmokeStatus(status);
    setAnalogValue(analog);
    setConnected(isConnected);

    // Durum değişikliğinde bildirim gönder
    if (previousStatusRef.current !== status) {
      if (status === 'danger') {
        notificationService.sendNotification(
          '🚨 DUMAN TEHLİKESİ!',
          `Duman seviyesi kritik: ${actualLevel} PPM`,
          { 
            priority: 'high',
            channelId: 'smoke-sensor-alerts',
            userInfo: {
              type: 'smoke_sensor',
              level: actualLevel,
              status: status,
              timestamp: Date.now(),
            }
          }
        );
      } else if (status === 'warning') {
        notificationService.sendNotification(
          '⚠️ Duman Uyarısı',
          `Duman seviyesi yüksek: ${actualLevel} PPM`,
          { 
            priority: 'default',
            channelId: 'smoke-sensor-alerts',
            userInfo: {
              type: 'smoke_sensor',
              level: actualLevel,
              status: status,
              timestamp: Date.now(),
            }
          }
        );
      }
      previousStatusRef.current = status;
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadSmokeData();
  };

  const getStatusColor = () => {
    switch (smokeStatus) {
      case 'danger':
        return colors.error;
      case 'warning':
        return colors.warning;
      default:
        return colors.success;
    }
  };

  const getStatusIcon = () => {
    switch (smokeStatus) {
      case 'danger':
        return '🚨';
      case 'warning':
        return '⚠️';
      default:
        return '✅';
    }
  };

  const getStatusText = () => {
    switch (smokeStatus) {
      case 'danger':
        return 'TEHLİKELİ';
      case 'warning':
        return 'UYARI';
      default:
        return 'GÜVENLİ';
    }
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.headerIcon}>💨</Text>
        <Text style={styles.title}>Duman Sensörü (MQ-2)</Text>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Veriler yükleniyor...</Text>
        </View>
      ) : (
        <>
          {/* Durum Kartı */}
          <View style={[styles.card, { borderLeftColor: getStatusColor() }]}>
            <View style={styles.statusHeader}>
              <Text style={styles.statusIcon}>{getStatusIcon()}</Text>
              <Text style={[styles.statusText, { color: getStatusColor() }]}>
                {getStatusText()}
              </Text>
            </View>
            <Text style={styles.statusSubtext}>
              {smokeStatus === 'danger'
                ? 'Kritik duman seviyesi tespit edildi!'
                : smokeStatus === 'warning'
                ? 'Duman seviyesi yüksek, dikkatli olun.'
                : 'Ortam güvenli, duman seviyesi normal.'}
            </Text>
          </View>

          {/* Duman Seviyesi */}
          <View style={styles.card}>
            <Text style={styles.label}>Duman Seviyesi (PPM)</Text>
            <Text style={styles.value}>{smokeLevel} PPM</Text>
            <View style={styles.progressBarContainer}>
              <View
                style={[
                  styles.progressBar,
                  {
                    width: `${Math.min((smokeLevel / 1000) * 100, 100)}%`,
                    backgroundColor: getStatusColor(),
                  },
                ]}
              />
            </View>
            <View style={styles.thresholds}>
              <Text style={styles.thresholdText}>Güvenli: 0-500 PPM</Text>
              <Text style={styles.thresholdText}>Uyarı: 500-1000 PPM</Text>
              <Text style={styles.thresholdText}>Tehlike: 1000+ PPM</Text>
            </View>
          </View>

          {/* Sensör Bilgileri */}
          <View style={styles.card}>
            <Text style={styles.label}>Sensör Bilgileri</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Bağlantı Durumu:</Text>
              <Text style={[styles.infoValue, { color: connected ? colors.success : colors.error }]}>
                {connected ? '✅ Bağlı' : '❌ Bağlı Değil'}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Analog Değer:</Text>
              <Text style={styles.infoValue}>{analogValue}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Durum:</Text>
              <Text style={[styles.infoValue, { color: getStatusColor() }]}>
                {getStatusText()}
              </Text>
            </View>
          </View>

          {/* Bilgi Kartı */}
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>ℹ️ Bilgi</Text>
            <Text style={styles.infoText}>
              • MQ-2 duman sensörü sürekli olarak ortamdaki duman seviyesini ölçer.
            </Text>
            <Text style={styles.infoText}>
              • 500 PPM üzerinde uyarı, 1000 PPM üzerinde tehlike bildirimi gönderilir.
            </Text>
            <Text style={styles.infoText}>
              • Tehlikeli durumlarda buzzer aktif olur.
            </Text>
          </View>
        </>
      )}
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
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  headerIcon: {
    fontSize: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderLeftWidth: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  statusIcon: {
    fontSize: 32,
  },
  statusText: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statusSubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  value: {
    fontSize: 36,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: 16,
  },
  progressBarContainer: {
    height: 20,
    backgroundColor: colors.surface,
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBar: {
    height: '100%',
    borderRadius: 10,
  },
  thresholds: {
    marginTop: 8,
  },
  thresholdText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  infoCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
    lineHeight: 20,
  },
});

export default FireDetectionScreen;
