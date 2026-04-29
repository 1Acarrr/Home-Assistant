import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import colors from '../theme/colors';
import esp32Service from '../services/esp32Service';

interface QuickScenesProps {
  onSceneActivate?: (sceneName: string) => void;
}

const QuickScenes: React.FC<QuickScenesProps> = ({ onSceneActivate }) => {
  const [loading, setLoading] = useState(false);

  const executeScene = async (sceneName: string) => {
    setLoading(true);
    try {
      switch (sceneName) {
        case 'leave':
          // Evden çıkış: Işıkları kapat, kapıyı kilitle
          await esp32Service.allLightsOff();
          await esp32Service.lockDoor();
          Alert.alert('✓', 'Işıklar kapatıldı, kapı kilitlendi');
          break;
        case 'enter':
          // Eve giriş: Işıkları aç, kapıyı aç
          await esp32Service.controlRoomLight('all', 'on');
          await esp32Service.unlockDoor();
          Alert.alert('✓', 'Işıklar açıldı, kapı açıldı');
          break;
        case 'sleep':
          // Uyku modu: Tüm ışıkları kapat, kapıyı kilitle
          await esp32Service.allLightsOff();
          await esp32Service.lockDoor();
          Alert.alert('✓', 'Uyku modu: Işıklar kapatıldı, kapı kilitlendi');
          break;
      }
      onSceneActivate?.(sceneName);
    } catch (error) {
      Alert.alert('Hata', 'Senaryo çalıştırılamadı');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.scenesGrid}>
        {/* Evden Çıkış */}
        <TouchableOpacity
          style={[styles.sceneCard, styles.sceneExit]}
          onPress={() => executeScene('leave')}
          disabled={loading}
        >
          <Text style={styles.sceneIcon}>👋</Text>
          <Text style={styles.sceneName}>Evden Çıkış</Text>
          <Text style={styles.sceneDesc}>Işık Kapat, Kapı Kilitle</Text>
        </TouchableOpacity>

        {/* Eve Giriş */}
        <TouchableOpacity
          style={[styles.sceneCard, styles.sceneEnter]}
          onPress={() => executeScene('enter')}
          disabled={loading}
        >
          <Text style={styles.sceneIcon}>🏡</Text>
          <Text style={styles.sceneName}>Eve Giriş</Text>
          <Text style={styles.sceneDesc}>Işık Aç, Kapı Aç</Text>
        </TouchableOpacity>

        {/* Uyku Modu */}
        <TouchableOpacity
          style={[styles.sceneCard, styles.sceneSleep]}
          onPress={() => executeScene('sleep')}
          disabled={loading}
        >
          <Text style={styles.sceneIcon}>😴</Text>
          <Text style={styles.sceneName}>Uyku Modu</Text>
          <Text style={styles.sceneDesc}>Işık Kapat, Kapı Kilitle</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
  },
  scenesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  sceneCard: {
    width: '48%',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
  },
  sceneIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  sceneName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
    textAlign: 'center',
  },
  sceneDesc: {
    fontSize: 11,
    color: '#fff',
    textAlign: 'center',
    opacity: 0.8,
  },
  sceneExit: {
    backgroundColor: colors.error,
  },
  sceneEnter: {
    backgroundColor: colors.success,
  },
  sceneSleep: {
    backgroundColor: colors.info,
  },
});

export default QuickScenes;
