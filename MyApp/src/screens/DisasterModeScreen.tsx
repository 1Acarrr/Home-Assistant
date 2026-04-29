import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import colors from '../theme/colors';
import firebaseService from '../services/firebaseService';
import { useDisasterMode } from '../context/DisasterModeContext';

interface EarthquakeData {
  detected: boolean;
  magnitude: number;
  x: number;
  y: number;
  z: number;
  timestamp: number;
  lastDetectionTime: number;
}

const DisasterModeScreen = () => {
  const navigation = useNavigation();
  const { isDisasterModeActive, setIsDisasterModeActive, earthquakeData: globalEarthquakeData } = useDisasterMode();
  const [loading, setLoading] = useState(false);
  const [earthquakeData, setEarthquakeData] = useState<EarthquakeData | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [disasterReason, setDisasterReason] = useState<string>('earthquake_detected');
  const [gasLevel, setGasLevel] = useState<number>(0);
  const [powerCutActive, setPowerCutActive] = useState<boolean>(false);

  useEffect(() => {
    // Global context'ten deprem verilerini kullan
    if (globalEarthquakeData) {
      setEarthquakeData({
        detected: globalEarthquakeData.detected,
        magnitude: globalEarthquakeData.magnitude,
        x: globalEarthquakeData.x,
        y: globalEarthquakeData.y,
        z: globalEarthquakeData.z,
        timestamp: Date.now(),
        lastDetectionTime: globalEarthquakeData.detected ? Date.now() : 0,
      });
      setLastUpdate(new Date());
    }

    // Firebase'den deprem sensörü verilerini dinle (timestamp için)
    const unsubscribeEarthquake = firebaseService.subscribeToDevice('earthquake_sensor', (data) => {
      if (data) {
        const detected = data.detected === true || data.detected === 1;
        const magnitude = data.magnitude || 0;
        const x = data.x || 0;
        const y = data.y || 0;
        const z = data.z || 0;
        const timestamp = data.timestamp || Date.now();
        const lastDetectionTime = data.lastDetectionTime || 0;

        setEarthquakeData({
          detected,
          magnitude,
          x,
          y,
          z,
          timestamp,
          lastDetectionTime,
        });

        setLastUpdate(new Date());
      }
    });

    // Firebase'den afet modu durumunu dinle (sebep ve elektrik kesme için)
    const unsubscribeDisasterMode = firebaseService.subscribeToDevice('disaster_mode', (data) => {
      if (data) {
        const reason = data.reason || 'earthquake_detected';
        const level = data.gasLevel || 0;
        const powerCut = data.powerCut === true;
        
        setDisasterReason(reason);
        setGasLevel(level);
        setPowerCutActive(powerCut);
        
        console.log('🔥 Afet modu durumu:', { reason, level, powerCut });
      }
    });

    return () => {
      unsubscribeEarthquake();
      unsubscribeDisasterMode();
    };
  }, [globalEarthquakeData]);

  const deactivateDisasterMode = async () => {
    Alert.alert(
      'Afet Modunu Kapat',
      'Normal moda dönmek istediğinizden emin misiniz?\n\nTüm güvenlik önlemleri kaldırılacak.',
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Evet, Kapat',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              // Firebase'de afet modunu kapat ve elektriği aç
              await firebaseService.updateDeviceState('disaster_mode', {
                active: false,
                powerCut: false, // Elektriği tekrar aç
                deactivatedAt: Date.now(),
                type: 'disaster_mode',
              });
              
              // Global context'te de kapat
              setIsDisasterModeActive(false);
              
              // Ana sayfaya yönlendir
              navigation.reset({
                index: 0,
                routes: [{ name: 'Home' as never }],
              });
              
              Alert.alert('Başarılı', 'Normal moda geçildi.');
            } catch (error) {
              Alert.alert('Hata', 'Deaktivasyon başarısız');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const formatTime = (timestamp: number) => {
    if (!timestamp || timestamp === 0) return 'Henüz algılanmadı';
    const date = new Date(timestamp);
    return date.toLocaleString('tr-TR');
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>🚨 Afet Modu</Text>
          <Text style={styles.headerSubtitle}>
            {isDisasterModeActive 
              ? (disasterReason === 'gas_emergency' ? 'Aktif - Gaz Acil Durumu' : 'Aktif - Deprem Algılandı')
              : 'Normal Mod'}
          </Text>
        </View>

        {/* Durum Kartı */}
        <View style={[styles.statusCard, isDisasterModeActive && styles.statusCardActive]}>
          <Text style={styles.statusIcon}>
            {isDisasterModeActive ? '🔴' : '🟢'}
          </Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.statusText, isDisasterModeActive && styles.statusTextActive]}>
              {isDisasterModeActive ? 'AFET MODU AKTİF' : 'NORMAL MOD'}
            </Text>
            {isDisasterModeActive && powerCutActive && (
              <View style={styles.powerCutBadge}>
                <MaterialCommunityIcons name="flash-off" size={14} color="#fff" />
                <Text style={styles.powerCutText}>ANA ELEKTRİK KESİK</Text>
              </View>
            )}
          </View>
          {isDisasterModeActive && disasterReason === 'earthquake_detected' && earthquakeData && earthquakeData.detected && (
            <Text style={styles.statusSubtext}>
              Deprem algılandı: {formatTime(earthquakeData.lastDetectionTime)}
            </Text>
          )}
          {isDisasterModeActive && disasterReason === 'gas_emergency' && (
            <Text style={styles.statusSubtext}>
              Gaz acil durumu: {gasLevel} PPM (Tehlikeli seviye!)
            </Text>
          )}
        </View>

        {/* Gaz Acil Durumu Verileri */}
        {disasterReason === 'gas_emergency' && (
          <View style={styles.dataCard}>
            <Text style={styles.dataTitle}>⚠️ Gaz Acil Durumu</Text>
            
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Durum:</Text>
              <View style={[styles.dataBadge, styles.dataBadgeDanger]}>
                <Text style={styles.dataBadgeText}>
                  TEHLİKELİ SEVİYE
                </Text>
              </View>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Gaz Seviyesi:</Text>
              <Text style={[styles.dataValue, styles.dataValueDanger]}>
                {gasLevel} PPM
              </Text>
            </View>

            <View style={styles.safetyItem}>
              <Text style={styles.safetyIcon}>⚠️</Text>
              <Text style={styles.safetyText}>
                Gaz seviyesi 1000 PPM ve üzerinde! Derhal havalandırın ve gaz kaynağını kapatın.
              </Text>
            </View>

            <View style={styles.updateInfo}>
              <Text style={styles.updateText}>
                Son Güncelleme: {lastUpdate.toLocaleTimeString('tr-TR')}
              </Text>
            </View>
          </View>
        )}

        {/* Deprem Verileri */}
        {disasterReason === 'earthquake_detected' && earthquakeData && (
          <View style={styles.dataCard}>
            <Text style={styles.dataTitle}>🌍 Deprem Sensörü Verileri</Text>
            
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Durum:</Text>
              <View style={[styles.dataBadge, earthquakeData.detected && styles.dataBadgeDanger]}>
                <Text style={styles.dataBadgeText}>
                  {earthquakeData.detected ? 'DEPREM ALGILANDI' : 'NORMAL'}
                </Text>
              </View>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Büyüklük:</Text>
              <Text style={[styles.dataValue, earthquakeData.detected && styles.dataValueDanger]}>
                {earthquakeData.magnitude.toFixed(3)}g
              </Text>
            </View>

            <View style={styles.dataGrid}>
              <View style={styles.dataItem}>
                <Text style={styles.dataItemLabel}>X Ekseni</Text>
                <Text style={styles.dataItemValue}>{earthquakeData.x.toFixed(2)}g</Text>
              </View>
              <View style={styles.dataItem}>
                <Text style={styles.dataItemLabel}>Y Ekseni</Text>
                <Text style={styles.dataItemValue}>{earthquakeData.y.toFixed(2)}g</Text>
              </View>
              <View style={styles.dataItem}>
                <Text style={styles.dataItemLabel}>Z Ekseni</Text>
                <Text style={styles.dataItemValue}>{earthquakeData.z.toFixed(2)}g</Text>
              </View>
            </View>

            <View style={styles.updateInfo}>
              <Text style={styles.updateText}>
                Son Güncelleme: {lastUpdate.toLocaleTimeString('tr-TR')}
              </Text>
            </View>
          </View>
        )}


        {/* Güvenlik Bilgileri */}
        <View style={styles.safetyCard}>
          <Text style={styles.safetyTitle}>🛡️ Güvenlik Bilgileri</Text>
          
          {isDisasterModeActive ? (
            <>
              <View style={styles.safetyItem}>
                <Text style={styles.safetyIcon}>⚠️</Text>
                <Text style={styles.safetyText}>
                  {disasterReason === 'gas_emergency' 
                    ? 'Gaz acil durumu algılandı! Tüm güvenlik önlemleri otomatik olarak devreye girdi.'
                    : 'Deprem algılandı! Tüm güvenlik önlemleri otomatik olarak devreye girdi.'}
                </Text>
              </View>
              <View style={styles.safetyItem}>
                <Text style={styles.safetyIcon}>📍</Text>
                <Text style={styles.safetyText}>
                  Güvenli bir yerde bekleyin ve sarsıntı bitene kadar hareket etmeyin.
                </Text>
              </View>
              <View style={styles.safetyItem}>
                <Text style={styles.safetyIcon}>⚡</Text>
                <Text style={styles.safetyText}>
                  {powerCutActive 
                    ? 'Ana elektrik güvenlik için kesildi. Sadece kritik sistemler aktif.'
                    : 'Elektrik sistemleri izleniyor.'}
                </Text>
              </View>
              {powerCutActive && (
                <View style={[styles.safetyItem, { backgroundColor: 'rgba(255, 0, 0, 0.1)', padding: 12, borderRadius: 8, marginTop: 8 }]}>
                  <MaterialCommunityIcons name="alert-circle" size={20} color={colors.error} />
                  <Text style={[styles.safetyText, { marginLeft: 8, fontWeight: 'bold', color: colors.error }]}>
                    ANA ELEKTRİK KESİLDİ
                  </Text>
                </View>
              )}
            </>
          ) : (
            <>
              <View style={styles.safetyItem}>
                <Text style={styles.safetyIcon}>ℹ️</Text>
                <Text style={styles.safetyText}>
                  Afet modu sadece deprem sensörü tarafından otomatik olarak aktive edilir.
                </Text>
              </View>
              <View style={styles.safetyItem}>
                <Text style={styles.safetyIcon}>📊</Text>
                <Text style={styles.safetyText}>
                  Deprem algılandığında (≥0.5g) tüm güvenlik önlemleri otomatik devreye girer.
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Deaktivasyon Butonu */}
        {isDisasterModeActive && (
          <TouchableOpacity
            style={styles.deactivateButton}
            onPress={deactivateDisasterMode}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.deactivateButtonText}>Normal Moda Geç</Text>
            )}
          </TouchableOpacity>
        )}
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
    padding: 20,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  statusCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: 24,
    margin: 20,
    marginTop: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.success,
  },
  statusCardActive: {
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
    borderColor: colors.error,
  },
  statusIcon: {
    fontSize: 64,
    marginBottom: 12,
  },
  statusText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  statusTextActive: {
    color: colors.error,
  },
  statusSubtext: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  dataCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: 20,
    margin: 20,
    marginTop: 0,
  },
  dataTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dataLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  dataValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  dataValueDanger: {
    color: colors.error,
  },
  dataBadge: {
    backgroundColor: colors.success,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  dataBadgeDanger: {
    backgroundColor: colors.error,
  },
  dataBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  dataGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 12,
  },
  dataItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  dataItemLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  dataItemValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  updateInfo: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  updateText: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  safetyCard: {
    backgroundColor: colors.infoBox,
    borderRadius: 16,
    padding: 20,
    margin: 20,
    marginTop: 0,
    borderLeftWidth: 4,
    borderLeftColor: colors.info,
  },
  safetyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  safetyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  safetyIcon: {
    fontSize: 20,
    marginRight: 12,
    marginTop: 2,
  },
  safetyText: {
    flex: 1,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  deactivateButton: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 12,
    margin: 20,
    marginTop: 0,
    alignItems: 'center',
  },
  deactivateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  powerCutBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.error,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  powerCutText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
    marginLeft: 4,
  },
});

export default DisasterModeScreen;
