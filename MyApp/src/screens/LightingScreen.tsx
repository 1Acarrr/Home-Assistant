import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import colors from '../theme/colors';
import firebaseService from '../services/firebaseService';

const LightingScreen = () => {
  const [allLights, setAllLights] = useState(false);
  const [loading, setLoading] = useState(false);

  // Firebase'den LED durumunu dinle
  useEffect(() => {
    const unsubscribe = firebaseService.subscribeToDevice('led', (data) => {
      if (data) {
        const isOn = data.state === 'on' || data.command === 'on';
        setAllLights(isOn);
        console.log('🔥 Firebase LED durumu güncellendi:', data);
      }
    });

    // İlk durumu al
    firebaseService.getDeviceState('led').then((data) => {
      if (data) {
        const isOn = data.state === 'on' || data.command === 'on';
        setAllLights(isOn);
      }
    }).catch((error) => {
      console.log('LED durumu alınamadı (normal, ilk kullanım):', error);
    });

    return () => unsubscribe();
  }, []);

  const toggleAllLights = async () => {
    setLoading(true);
    try {
      const newState = allLights ? 'off' : 'on';
      
      // Firebase'e LED komutu gönder
      await firebaseService.controlLED(newState);
      
      // Durumu güncelle
      setAllLights(!allLights);
      
      Alert.alert('Başarılı', `LED ${newState === 'on' ? 'açıldı' : 'kapatıldı'}`);
    } catch (error: any) {
      console.error('Firebase LED kontrol hatası:', error);
      Alert.alert('Hata', 'LED kontrolü başarısız: ' + (error.message || 'Bilinmeyen hata'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerIcon}>💡</Text>
        <Text style={styles.title}>Aydınlatma</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Tüm Işıklar:</Text>
        <TouchableOpacity
          style={[styles.button, allLights && styles.buttonActive]}
          onPress={toggleAllLights}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Text style={styles.buttonIcon}>{allLights ? '💡' : '🌑'}</Text>
              <Text style={styles.buttonText}>
                {allLights ? 'AÇIK' : 'KAPALI'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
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
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  button: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  buttonActive: {
    backgroundColor: colors.success,
  },
  buttonIcon: {
    fontSize: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default LightingScreen;
