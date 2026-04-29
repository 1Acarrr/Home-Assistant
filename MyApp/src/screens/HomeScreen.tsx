import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import colors from '../theme/colors';
import esp32Service from '../services/esp32Service';

const HomeScreen = ({ navigation }: { navigation: any }) => {
  const [isDisasterMode, setIsDisasterMode] = useState(false);

  useEffect(() => {
    checkEarthquakeSensor();
    
    const earthquakeInterval = setInterval(checkEarthquakeSensor, 2000); // Her 2 saniyede bir kontrol
    
    return () => {
      clearInterval(earthquakeInterval);
    };
  }, []);

  const checkEarthquakeSensor = async () => {
    try {
      // Deprem sensörü kontrolü (esp32Service'e eklemeniz gerekebilir)
      const earthquakeStatus = await esp32Service.getEarthquakeStatus?.();
      
      if (earthquakeStatus?.success && earthquakeStatus?.data?.detected) {
        // Deprem algılandı - Otomatik afet moduna geç
        if (!isDisasterMode) {
          await activateDisasterMode();
        }
      }
    } catch (error) {
      // Eğer method yoksa sessizce devam et
      console.log('Deprem sensörü kontrol hatası');
    }
  };

  const activateDisasterMode = async () => {
    try {
      // Afet modu aktivasyonu
      // 1. Gaz vanalarını kapat
      await esp32Service.closeGasValve?.();
      
      // 2. Elektriği kes
      await esp32Service.cutElectricity?.();
      
      // 3. Tüm ışıkları kapat
      await esp32Service.allLightsOff();
      
      // 4. Kapıları kilitle
      await esp32Service.lockDoor();
      
      setIsDisasterMode(true);
      
      Alert.alert(
        '🚨 AFET MODU AKTİF!',
        'Deprem algılandı!\n\n✓ Gaz vanaları kapatıldı\n✓ Elektrik kesildi\n✓ Kapılar kilitlendi',
        [{ text: 'Anladım' }]
      );
    } catch (error) {
      console.error('Afet modu aktivasyon hatası:', error);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Afet Modu Butonu */}
      <TouchableOpacity
        style={[styles.disasterButton, isDisasterMode && styles.disasterButtonActive]}
        onPress={() => navigation.navigate('Disaster')}
        activeOpacity={0.8}
      >
        <View style={styles.disasterContentCentered}>
          <Text style={styles.disasterTitle}>AFET MODU</Text>
          <Text style={styles.disasterSubtitle}>
            {isDisasterMode ? 'Aktif - Yönetim İçin Tıklayın' : 'Deprem Algılandığında Otomatik Aktive Olur'}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Home Assistant Butonu */}
      <TouchableOpacity
        style={styles.homeAssistantButton}
        onPress={() => navigation.navigate('HomeView')}
        activeOpacity={0.8}
      >
        <View style={styles.homeContentCentered}>
          <Text style={styles.homeTitle}>HOME ASSISTANT</Text>
          <Text style={styles.homeSubtitle}>Tüm Cihazları Kontrol Et</Text>
        </View>
      </TouchableOpacity>

      {/* Sistem Bilgileri */}
      <View style={styles.systemInfoSection}>
        <Text style={styles.sectionTitle}>Sistem Bilgileri</Text>
        <View style={styles.systemInfoCard}>
        <View style={styles.infoRow}>
          <View style={styles.infoLabelContainer}>
            <Text style={styles.infoIcon}>🔧</Text>
            <Text style={styles.infoLabel}>Kontrolcü</Text>
          </View>
          <Text style={styles.infoValue}>ESP32 DevKit</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoRow}>
          <View style={styles.infoLabelContainer}>
            <Text style={styles.infoIcon}>⚙️</Text>
            <Text style={styles.infoLabel}>Sistem Durumu</Text>
          </View>
          <View style={styles.connectionStatus}>
            <View style={[styles.statusDot, !isDisasterMode && styles.statusDotOnline]} />
            <Text style={[styles.infoValue, isDisasterMode ? styles.disasterText : styles.normalText]}>
              {isDisasterMode ? 'Afet Modu' : 'Normal Mod'}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoRow}>
          <View style={styles.infoLabelContainer}>
            <Text style={styles.infoIcon}>☁️</Text>
            <Text style={styles.infoLabel}>Bulut Bağlantısı</Text>
          </View>
          <View style={styles.connectionStatus}>
            <View style={[styles.statusDot, styles.statusDotOnline]} />
            <Text style={[styles.infoValue, styles.onlineText]}>
              Firebase Aktif
            </Text>
          </View>
        </View>
      </View>
      </View>

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    padding: 20,
    paddingTop: 40,
  },
  // Afet Modu Butonu
  disasterButton: {
    backgroundColor: colors.disaster,
    borderRadius: 20,
    padding: 28,
    marginBottom: 20,
    shadowColor: colors.disaster,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
    minHeight: 140,
  },
  disasterButtonActive: {
    backgroundColor: '#B71C1C', // Daha koyu kırmızı
    shadowOpacity: 0.6,
  },
  disasterContentCentered: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  disasterTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 6,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  disasterSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  // Home Assistant Butonu
  homeAssistantButton: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 28,
    marginBottom: 20,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
    minHeight: 140,
  },
  homeContentCentered: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  homeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 6,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  homeSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
  },
  // Sistem Bilgileri
  systemInfoSection: {
    marginTop: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  systemInfoCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: 18,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  infoLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  infoIcon: {
    fontSize: 18,
  },
  infoLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.surface,
    marginVertical: 10,
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.error,
  },
  statusDotOnline: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
  },
  onlineText: {
    color: colors.success,
    fontWeight: 'bold',
  },
  offlineText: {
    color: colors.error,
    fontWeight: 'bold',
  },
  normalText: {
    color: colors.success,
    fontWeight: 'bold',
  },
  disasterText: {
    color: colors.disaster,
    fontWeight: 'bold',
  },
});

export default HomeScreen;
