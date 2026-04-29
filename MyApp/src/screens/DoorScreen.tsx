import React, { useState } from 'react';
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
import esp32Service from '../services/esp32Service';

const DoorScreen = () => {
  const [isLocked, setIsLocked] = useState(true);
  const [loading, setLoading] = useState(false);

  const toggleLock = async () => {
    setLoading(true);
    try {
      const result = isLocked
        ? await esp32Service.unlockDoor()
        : await esp32Service.lockDoor();

      if (result.success) {
        setIsLocked(!isLocked);
        Alert.alert(
          'Kapı Kilidi',
          !isLocked ? 'Kapı kilitlenmiştir' : 'Kapı açılmıştır'
        );
      } else {
        Alert.alert('Hata', 'Kilit işlemi başarısız');
      }
    } catch (error) {
      Alert.alert('Hata', 'ESP32 ile iletişim kurulamadı');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerIcon}>🚪</Text>
        <Text style={styles.title}>Kapı Sistemi</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.statusIcon}>
          {isLocked ? '🔒' : '🔓'}
        </Text>
        <Text style={styles.statusText}>
          {isLocked ? 'KİLİTLENMİŞ' : 'AÇIK'}
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.button, !isLocked && styles.buttonActive]}
        onPress={toggleLock}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.buttonText}>
            {isLocked ? 'Kilidi Aç' : 'Kilitle'}
          </Text>
        )}
      </TouchableOpacity>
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
    padding: 24,
    marginBottom: 20,
    alignItems: 'center',
  },
  statusIcon: {
    fontSize: 48,
  },
  statusText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginTop: 12,
  },
  button: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonActive: {
    backgroundColor: colors.success,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default DoorScreen;
