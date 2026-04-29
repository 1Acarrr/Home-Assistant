import React, { useEffect } from 'react';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import colors from './src/theme/colors';
import notificationService from './src/services/notificationService';
import { DisasterModeProvider, useDisasterMode } from './src/context/DisasterModeContext';

import HomeScreen from './src/screens/HomeScreen';
import LightingScreen from './src/screens/LightingScreen';
import SecurityScreen from './src/screens/SecurityScreen';
import DoorScreen from './src/screens/DoorScreen';
import BlindsScreen from './src/screens/BlindsScreen';
import FireDetectionScreen from './src/screens/FireDetectionScreen';
import DisasterModeScreen from './src/screens/DisasterModeScreen';
import HomeVisualizationScreen from './src/screens/HomeVisualizationScreen';
import MotionSensorScreen from './src/screens/MotionSensorScreen';

const Stack = createNativeStackNavigator();

const RootNavigator = ({ navigationRef }: { navigationRef: any }) => {
  const { isDisasterModeActive } = useDisasterMode();

  // Afet modu aktifse navigation'ı kilitle ve sadece Disaster sayfasını göster
  useEffect(() => {
    if (isDisasterModeActive && navigationRef?.isReady()) {
      // Tüm navigation stack'ini temizle ve sadece Disaster sayfasına git
      try {
        // Kısa bir gecikme ekle (navigation hazır olana kadar bekle)
        setTimeout(() => {
          if (navigationRef?.isReady()) {
            navigationRef.reset({
              index: 0,
              routes: [{ name: 'Disaster' as never }],
            });
            console.log('🔒 Navigation kilitlendi - Sadece afet modu sayfası görünüyor');
          }
        }, 100);
      } catch (error) {
        console.error('Navigation reset hatası:', error);
      }
    }
  }, [isDisasterModeActive, navigationRef]);

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
        // Afet modu aktifse geri butonunu devre dışı bırak
        headerBackVisible: !isDisasterModeActive,
        gestureEnabled: !isDisasterModeActive,
      }}
    >
      <Stack.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'Akıllı Ev Kontrol Sistemi' }}
      />
      <Stack.Screen 
        name="Lighting" 
        component={LightingScreen}
        options={{ title: 'Akıllı Aydınlatma', headerStyle: { backgroundColor: colors.lighting } }}
      />
      <Stack.Screen 
        name="Security" 
        component={SecurityScreen}
        options={{ title: 'Güvenlik Sistemi', headerStyle: { backgroundColor: colors.security } }}
      />
      <Stack.Screen 
        name="Door" 
        component={DoorScreen}
        options={{ title: 'Kapı Sistemi', headerStyle: { backgroundColor: colors.door } }}
      />
      <Stack.Screen 
        name="Blinds" 
        component={BlindsScreen}
        options={{ title: 'Panjur/Perde', headerStyle: { backgroundColor: colors.blinds } }}
      />
      <Stack.Screen 
        name="Fire" 
        component={FireDetectionScreen}
        options={{ title: 'Yangın & Duman', headerStyle: { backgroundColor: colors.fire } }}
      />
      <Stack.Screen 
        name="Disaster" 
        component={DisasterModeScreen}
        options={{ 
          title: 'Afet Modu', 
          headerStyle: { backgroundColor: colors.disaster },
          headerBackVisible: false, // Geri butonu yok
          gestureEnabled: false, // Swipe back devre dışı
        }}
      />
      <Stack.Screen 
        name="HomeView" 
        component={HomeVisualizationScreen}
        options={{ title: 'Home Assistant', headerStyle: { backgroundColor: colors.primary } }}
      />
      <Stack.Screen 
        name="MotionSensor" 
        component={MotionSensorScreen}
        options={{ 
          title: 'Hareket Sensörü', 
          headerStyle: { backgroundColor: colors.primary },
          headerBackTitle: 'Geri'
        }}
      />
    </Stack.Navigator>
  );
};

const AppContent = () => {
  const navigationRef = useNavigationContainerRef();

  return (
    <NavigationContainer ref={navigationRef}>
      <RootNavigator navigationRef={navigationRef} />
    </NavigationContainer>
  );
};

export default function App() {
  useEffect(() => {
    // Bildirim servisini uygulama başlangıcında başlat
    notificationService.initializeNotifications().catch((error) => {
      console.error('Bildirim servisi başlatılamadı:', error);
    });
  }, []);

  return (
    <SafeAreaProvider>
      <DisasterModeProvider>
        <AppContent />
      </DisasterModeProvider>
    </SafeAreaProvider>
  );
}
