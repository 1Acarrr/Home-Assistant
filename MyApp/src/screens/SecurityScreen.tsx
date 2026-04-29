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

const SecurityScreen = () => {
  const [motionDetected, setMotionDetected] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkMotionStatus();
    const interval = setInterval(checkMotionStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const checkMotionStatus = async () => {
    try {
      const result = await esp32Service.getMotionStatus();
      if (result.success && result.data) {
        setMotionDetected(result.data.detected || false);
      }
    } catch (error) {
      console.log('Hareket durumu kontrol hatası');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerIcon}>👁️</Text>
        <Text style={styles.title}>Hareket Sensörü</Text>
      </View>
      
      <View style={styles.card}>
        <Text style={styles.label}>Durum:</Text>
        <Text style={styles.statusIcon}>
          {motionDetected ? '🔴' : '🟢'}
        </Text>
        <Text style={[styles.status, motionDetected && styles.detected]}>
          {motionDetected ? 'TESPİT EDİLDİ!' : 'GÜVENLİ'}
        </Text>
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  statusIcon: {
    fontSize: 32,
    marginVertical: 8,
  },
  status: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.success,
    marginTop: 8,
  },
  detected: {
    color: colors.error,
  },
});

export default SecurityScreen;
