import { requireOptionalNativeModule } from 'expo';

type Bridge = { setSnapshot(json: string): boolean };

// null in Expo Go (no native code there), so widget updates are simply skipped while testing.
const native = requireOptionalNativeModule<Bridge>('TempoWidgetBridge');

export function setWidgetSnapshot(json: string): void {
  try {
    native?.setSnapshot(json);
  } catch (e) {
    console.warn('Widget update failed', e);
  }
}
