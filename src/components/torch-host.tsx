import { CameraView } from 'expo-camera';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { isTorchOn, subscribeTorch } from '@/agent/torch';

/**
 * Invisible camera host that keeps the LED torch in sync with the agent.
 * Rendered once in the root layout; it only mounts the camera while the
 * torch is on, so it costs nothing the rest of the time.
 */
export function TorchHost() {
  const [on, setOn] = useState(isTorchOn());

  useEffect(() => subscribeTorch(setOn), []);

  if (!on) return null;
  return (
    <View pointerEvents="none" style={styles.hidden}>
      <CameraView style={styles.camera} facing="back" enableTorch />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, top: -10, left: -10 },
  camera: { width: 1, height: 1 },
});
