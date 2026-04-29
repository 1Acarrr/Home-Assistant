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

const BlindsScreen = () => {
  const [position, setPosition] = useState(50);
  const [loading, setLoading] = useState(false);

  const openBlinds = async () => {
    setLoading(true);
    try {
      const result = await esp32Service.openBlinds();
      if (result.success) {
        setPosition(100);
      } else {
        Alert.alert('Hata', 'Perde açılamadı');
      }
    } catch (error) {
      Alert.alert('Hata', 'ESP32 ile iletişim kurulamadı');
    } finally {
      setLoading(false);
    }
  };

  const closeBlinds = async () => {
    setLoading(true);
    try {
      const result = await esp32Service.closeBlinds();
      if (result.success) {
        setPosition(0);
      } else {
        Alert.alert('Hata', 'Perde kapatılamadı');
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
        <Text style={styles.headerIcon}>🪟</Text>
        <Text style={styles.title}>Panjur/Perde</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.positionText}>{position}%</Text>
        <View style={styles.progressBar}>
          <View
            style={[styles.progress, { width: `${position}%` }]}
          />
        </View>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.button}
          onPress={openBlinds}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Text style={styles.buttonIcon}>⬆️</Text>
              <Text style={styles.buttonText}>AÇ</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.buttonDanger]}
          onPress={closeBlinds}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Text style={styles.buttonIcon}>⬇️</Text>
              <Text style={styles.buttonText}>KAPAT</Text>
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
    padding: 20,
    marginBottom: 20,
    alignItems: 'center',
  },
  positionText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: 12,
  },
  progressBar: {
    width: '100%',
    height: 10,
    backgroundColor: colors.surface,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progress: {
    height: '100%',
    backgroundColor: colors.primary,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  buttonIcon: {
    fontSize: 20,
  },
  buttonDanger: {
    backgroundColor: colors.error,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default BlindsScreen;
