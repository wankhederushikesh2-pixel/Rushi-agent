/**
 * Torch state shared between the agent actions and the hidden camera host
 * rendered in the root layout (expo-camera's CameraView is the only way to
 * switch the LED on Android without a custom native module).
 */
type Listener = (on: boolean) => void;

let torchOn = false;
const listeners = new Set<Listener>();

export function isTorchOn(): boolean {
  return torchOn;
}

export function setTorchState(on: boolean): void {
  torchOn = on;
  listeners.forEach((l) => l(on));
}

export function subscribeTorch(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
