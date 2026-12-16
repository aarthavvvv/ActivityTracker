import { Alert } from 'react-native';
import { AppState } from './logic';
import { exportBackup } from './storage';

/**
 * Opens the share sheet with a backup file. The share sheet can't tell us whether the
 * file was actually saved, so we ask, and only then reset the weekly reminder.
 */
export async function runExport(state: AppState, markDone: () => void) {
  try {
    await exportBackup(state);
    Alert.alert('Backup saved?', undefined, [
      { text: 'No', style: 'cancel' },
      { text: 'Yes', onPress: markDone },
    ]);
  } catch (e: any) {
    Alert.alert('Export failed', String(e?.message ?? e));
  }
}
