import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

/**
 * Full-screen branded boot screen (owner-supplied artwork, unmodified).
 *
 * Android 12+ only allows a centred icon on the native splash, so the
 * native splash shows the shield on #010A1E and hands off to this screen,
 * which has the same background — no visible jump. App.tsx keeps it up
 * until init() has finished and a short minimum time has passed.
 */
export default function BootSplash({ onReady }: { onReady: () => void }) {
  return (
    <View style={styles.root}>
      <Image
        source={require('../../assets/boot-splash.jpg')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        onLoadEnd={onReady}
        accessibilityLabel="NaviGuard"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#010A1E' }
});
