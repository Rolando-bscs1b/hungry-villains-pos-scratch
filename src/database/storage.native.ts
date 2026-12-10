import { openDatabaseAsync } from 'expo-sqlite';
const database = openDatabaseAsync('hungry-villains-pos.db').then(async db => {
  await db.execAsync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS device_cache (key TEXT PRIMARY KEY,value TEXT NOT NULL);');
  return db;
});
export async function readValue<T>(key: string): Promise<T|null> {
  const db = await database;
  const row = await db.getFirstAsync<{value:string}>('SELECT value FROM device_cache WHERE key=?',[key]);
  return row ? JSON.parse(row.value) as T : null;
}
export async function writeValue<T>(key: string,value: T): Promise<void> {
  const db = await database;
  await db.runAsync('INSERT INTO device_cache (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',[key,JSON.stringify(value)]);
}
export async function deleteValue(key:string){const db=await database;await db.runAsync('DELETE FROM device_cache WHERE key=?',[key]);}
export async function listValues<T>(prefix:string):Promise<T[]>{const db=await database;const rows=await db.getAllAsync<{value:string}>('SELECT value FROM device_cache WHERE substr(key,1,?)=?',[prefix.length,prefix]);return rows.map(row=>JSON.parse(row.value) as T);}
