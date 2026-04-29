import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import colors from '../theme/colors';
import esp32Service from '../services/esp32Service';

interface RoomDevice {
  id: string;
  name: string;
  type: 'light' | 'door' | 'curtain';
  state: boolean;
}

interface Room {
  id: string;
  name: string;
  devices: RoomDevice[];
}

interface HomeVisualizationProps {
  onDeviceToggle: (roomId: string, deviceId: string, state: boolean) => void;
}

const HomeVisualization: React.FC<HomeVisualizationProps> = ({ onDeviceToggle }) => {
  const [rooms, setRooms] = useState<Room[]>([
    {
      id: 'living-room',
      name: '● Oturma Odası',
      devices: [
        { id: 'light-1', name: 'Tavan Lambası', type: 'light', state: false },
        { id: 'curtain-1', name: 'Perde', type: 'curtain', state: true },
      ],
    },
    {
      id: 'bedroom',
      name: '● Yatak Odası',
      devices: [
        { id: 'light-2', name: 'Tavan Lambası', type: 'light', state: false },
        { id: 'curtain-2', name: 'Perde', type: 'curtain', state: true },
      ],
    },
    {
      id: 'bathroom',
      name: '🚿 Banyo',
      devices: [
        { id: 'light-bathroom', name: 'Tavan Lambası', type: 'light', state: false },
      ],
    },
    {
      id: 'kitchen',
      name: '▲ Mutfak',
      devices: [
        { id: 'light-4', name: 'Tavan Lambası', type: 'light', state: false },
      ],
    },
    {
      id: 'entrance',
      name: '⊟ Giriş Kapısı',
      devices: [
        { id: 'door-1', name: 'Ana Kapı', type: 'door', state: false },
      ],
    },
  ]);

  const toggleDevice = (roomId: string, deviceId: string) => {
    setRooms(prevRooms =>
      prevRooms.map(room =>
        room.id === roomId
          ? {
              ...room,
              devices: room.devices.map(device =>
                device.id === deviceId
                  ? { ...device, state: !device.state }
                  : device
              ),
            }
          : room
      )
    );

    const room = rooms.find(r => r.id === roomId);
    const device = room?.devices.find(d => d.id === deviceId);

    if (device) {
      const newState = !device.state;
      const status = getDeviceStatus(device.type, newState);
      
      // ESP32'ye komut gönder
      const deviceKey = `${roomId}-${device.id}`;
      sendCommandToESP32(deviceKey, newState);
      
      Alert.alert(
        device.name,
        status,
        [{ text: 'Tamam', onPress: () => {} }]
      );

      onDeviceToggle(roomId, deviceId, newState);
    }
  };

  const sendCommandToESP32 = async (deviceId: string, state: boolean) => {
    try {
      let response;
      if (state) {
        response = await esp32Service.turnOnDevice(deviceId);
      } else {
        response = await esp32Service.turnOffDevice(deviceId);
      }
      
      if (!response.success) {
        Alert.alert('Hata', `Cihaz kontrolü başarısız: ${response.error}`);
      }
    } catch (error: any) {
      console.error('ESP32 komutu gönderme hatası:', error);
    }
  };

  const getDeviceStatus = (type: string, state: boolean): string => {
    switch (type) {
      case 'light':
        return state ? '◉ Işık açıldı' : '◎ Işık kapatıldı';
      case 'curtain':
        return state ? '▨ Perde açıldı' : '▧ Perde kapatıldı';
      case 'door':
        return state ? '⊙ Kapı açıldı' : '⊕ Kapı kilitlendi';
      default:
        return state ? 'Açıldı' : 'Kapatıldı';
    }
  };

  const getDeviceIcon = (type: string, state: boolean): string => {
    switch (type) {
      case 'light':
        return state ? '◉' : '◎';
      case 'curtain':
        return state ? '▨' : '▧';
      case 'door':
        return state ? '⊙' : '⊕';
      default:
        return '•';
    }
  };

  const getDeviceColor = (type: string, state: boolean): string => {
    if (!state) return colors.surfaceLight;
    
    switch (type) {
      case 'light':
        return 'rgba(255, 215, 0, 0.2)';
      case 'curtain':
        return 'rgba(135, 206, 235, 0.2)';
      case 'door':
        return 'rgba(144, 238, 144, 0.2)';
      default:
        return colors.surfaceLight;
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.roomsContainer}>
        {rooms.map(room => (
          <View key={room.id} style={styles.roomCard}>
            <Text style={styles.roomTitle}>{room.name} ({room.devices.length})</Text>
            
            <View style={styles.devicesGrid}>
              {room.devices.map(device => (
                <TouchableOpacity
                  key={device.id}
                  style={[
                    styles.deviceButton,
                    { backgroundColor: getDeviceColor(device.type, device.state) },
                  ]}
                  onPress={() => toggleDevice(room.id, device.id)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.deviceIcon}>
                    {getDeviceIcon(device.type, device.state)}
                  </Text>
                  <Text style={styles.deviceName}>{device.name}</Text>
                  <Text style={styles.deviceState}>
                    {device.state ? 'AÇIK' : 'KAPALI'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </View>

      {/* Havalandırma Sistemi */}
      <VentilationSystem />

      <View style={styles.legendSection}>
        <Text style={styles.legendTitle}>RENK KODLARI</Text>
        
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: 'rgba(255, 215, 0, 0.4)' }]} />
          <Text style={styles.legendText}>Lambalar Açık</Text>
        </View>

        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: 'rgba(135, 206, 235, 0.4)' }]} />
          <Text style={styles.legendText}>Perdeler Açık</Text>
        </View>

        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: 'rgba(144, 238, 144, 0.4)' }]} />
          <Text style={styles.legendText}>Kapılar Açık</Text>
        </View>

        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: colors.surfaceLight }]} />
          <Text style={styles.legendText}>Kapalı Durumda</Text>
        </View>
      </View>

      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>ℹ️ KULLANIM TALIMATLARI</Text>
        <Text style={styles.infoText}>
          • Herhangi bir cihaza dokunarak açıp/kapatabileceğiniz
        </Text>
        <Text style={styles.infoText}>
          • Değişiklikler otomatik olarak kaydedilecektir
        </Text>
        <Text style={styles.infoText}>
          • Sistem bağlantı sorunu yaşarsa bir uyarı gösterilecektir
        </Text>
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

  roomsContainer: {
    marginBottom: 24,
  },

  roomCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },

  roomTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 16,
    textAlign: 'center',
  },

  devicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },

  deviceButton: {
    width: '48%',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
    minHeight: 100,
  },

  deviceIcon: {
    fontSize: 32,
    marginBottom: 8,
  },

  deviceName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },

  deviceState: {
    fontSize: 10,
    fontWeight: 'bold',
    color: colors.primary,
  },

  legendSection: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },

  legendTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 12,
  },

  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  legendColor: {
    width: 20,
    height: 20,
    borderRadius: 4,
    marginRight: 10,
  },

  legendText: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  infoSection: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },

  infoTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 8,
  },

  infoText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 4,
    lineHeight: 16,
  },
});

export default HomeVisualization;
