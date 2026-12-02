import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus, BackHandler } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ScreenCapture from 'expo-screen-capture';
import Constants from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useGuardStore } from './src/store/useGuardStore';
import { isAutoLockSuspended } from './src/store/autoLock';
import { colors } from './src/theme/colors';

import SetupScreen from './src/screens/SetupScreen';
import UnlockScreen from './src/screens/UnlockScreen';
import RecoveryScreen from './src/screens/RecoveryScreen';
import RecoveryKeyScreen from './src/screens/RecoveryKeyScreen';
import ForceChangePasswordScreen from './src/screens/ForceChangePasswordScreen';
import VaultHomeScreen from './src/screens/VaultHomeScreen';
import HiddenGalleryScreen from './src/screens/HiddenGalleryScreen';
import PrivateVaultScreen from './src/screens/PrivateVaultScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import BootSplash from './src/components/BootSplash';

// Keep the native splash (shield) up until the branded boot screen has
// drawn its first frame, so there is no blank flash between them.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Minimum time the branded boot screen stays visible. */
const BOOT_MIN_MS = 1400;

export default function App() {
  const screen = useGuardStore((s) => s.screen);
  const init = useGuardStore((s) => s.init);
  const lockAndClearSession = useGuardStore((s) => s.lockAndClearSession);
  const backToVaultHome = useGuardStore((s) => s.backToVaultHome);
  const cancelRecovery = useGuardStore((s) => s.cancelRecovery);
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const [bootMinElapsed, setBootMinElapsed] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setBootMinElapsed(true), BOOT_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  const onBootImageReady = useCallback(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  const booting = screen === 'loading' || !bootMinElapsed;

  // Block screenshots/screen recording and hide content in the recents
  // thumbnail (Android FLAG_SECURE). Development builds only allow capture
  // so Play Store listing screenshots can be taken.
  useEffect(() => {
    if (Constants.expoConfig?.extra?.appVariant === 'development') return;
    ScreenCapture.preventScreenCaptureAsync().catch(() => undefined);
    return () => {
      ScreenCapture.allowScreenCaptureAsync().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    init();
  }, [init]);

  // Leaving the foreground wipes the in-memory Vault Key — except while a
  // system picker / share sheet / biometric prompt we opened is showing.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (appState.current === 'active' && /inactive|background/.test(nextState) && !isAutoLockSuspended()) {
        lockAndClearSession();
      }
      appState.current = nextState;
    });
    return () => subscription.remove();
  }, [lockAndClearSession]);

  // No React Navigation, so map hardware/gesture back per screen.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      switch (screen) {
        case 'settings':
        case 'hiddenGallery':
        case 'privateVault':
          backToVaultHome();
          return true;
        case 'recovery':
          cancelRecovery();
          return true;
        case 'forceChangePassword':
        case 'recoveryKey':
          // Must be completed — swallow back.
          return true;
        default:
          return false; // root screens: default OS behaviour
      }
    });
    return () => subscription.remove();
  }, [screen, backToVaultHome, cancelRecovery]);

  if (booting) {
    return (
      <>
        <StatusBar style="light" />
        <BootSplash onReady={onBootImageReady} />
      </>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.navyBase }} edges={['top', 'bottom', 'left', 'right']}>
        {screen === 'setup' && <SetupScreen />}
        {screen === 'locked' && <UnlockScreen />}
        {screen === 'recovery' && <RecoveryScreen />}
        {screen === 'forceChangePassword' && <ForceChangePasswordScreen />}
        {screen === 'recoveryKey' && <RecoveryKeyScreen />}
        {screen === 'vaultHome' && <VaultHomeScreen />}
        {screen === 'hiddenGallery' && <HiddenGalleryScreen />}
        {screen === 'privateVault' && <PrivateVaultScreen />}
        {screen === 'settings' && <SettingsScreen />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
