// Persistence: the whole app state is stored as JSON in a local SQLite database,
// with the previous version kept as a fallback, plus daily backup files in the
// app's Documents folder (visible in the Files app in the final sideloaded build).
import * as SQLite from 'expo-sqlite';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { AppState, isValidState, todayStr } from './logic';

const db = SQLite.openDatabaseSync('tempo.db');
db.execSync('CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);');

function getKV(key: string): string | null {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
  return row ? row.value : null;
}
function setKV(key: string, value: string) {
  db.runSync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, value);
}

function parse(json: string | null): AppState | null {
  if (!json) return null;
  try {
    const x = JSON.parse(json);
    return isValidState(x) ? x : null;
  } catch {
    return null;
  }
}

export function loadState(): AppState | null {
  return parse(getKV('state')) ?? parse(getKV('state_prev')) ?? loadLatestBackupFile();
}

let lastSaved = '';
export function saveState(s: AppState) {
  const json = JSON.stringify(s);
  if (json === lastSaved) return;
  const current = getKV('state');
  db.withTransactionSync(() => {
    if (current) setKV('state_prev', current);
    setKV('state', json);
  });
  lastSaved = json;
  writeDailyBackup(json);
}

// ---------- automatic daily backups (Documents/backups, last 14 kept) ----------
function backupDir(): Directory {
  const dir = new Directory(Paths.document, 'backups');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

function writeDailyBackup(json: string) {
  try {
    const f = new File(backupDir(), `tempo-${todayStr()}.json`);
    if (!f.exists) f.create();
    f.writeSync(json);
    pruneBackups();
  } catch (e) {
    console.warn('Daily backup failed', e);
  }
}

function backupFiles(): File[] {
  return backupDir()
    .list()
    .filter((x): x is File => x instanceof File && /^tempo-\d{4}-\d{2}-\d{2}\.json$/.test(x.name))
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

function pruneBackups() {
  backupFiles().slice(14).forEach((f) => f.delete());
}

function loadLatestBackupFile(): AppState | null {
  try {
    for (const f of backupFiles()) {
      const s = parse(f.textSync());
      if (s) return s;
    }
  } catch {}
  return null;
}

export function latestAutoBackupName(): string | null {
  try {
    return backupFiles()[0]?.name ?? null;
  } catch {
    return null;
  }
}

// ---------- manual export / import ----------
export async function exportBackup(s: AppState): Promise<void> {
  const f = new File(Paths.cache, `tempo-backup-${todayStr()}.json`);
  if (f.exists) f.delete();
  f.create();
  f.writeSync(JSON.stringify(s, null, 1));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save Tempo backup' });
}

export async function pickBackup(): Promise<AppState | 'cancelled'> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return 'cancelled';
  const text = await new File(res.assets[0].uri).text();
  const s = parse(text);
  if (!s) throw new Error("This file isn't a valid Tempo backup.");
  return s;
}
