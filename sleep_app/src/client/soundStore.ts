// 好きなアラーム音を、ブラウザの IndexedDB に 1 つだけ保存する（サーバーには送らない）。
import { DEFAULT_PRESET, isSoundChoice, type SoundChoice } from "./sounds";

const DB_NAME = "sleep-app";
const STORE = "sounds";
const KEY = "alarm";

export type StoredSound = { name: string; blob: Blob };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = action(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(request.result as T);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

export async function loadSound(): Promise<StoredSound | null> {
  const value = await run<StoredSound | undefined>("readonly", (store) => store.get(KEY));
  return value && value.blob instanceof Blob ? value : null;
}

export async function saveSound(sound: StoredSound): Promise<void> {
  await run("readwrite", (store) => store.put(sound, KEY));
}

export async function deleteSound(): Promise<void> {
  await run("readwrite", (store) => store.delete(KEY));
}

// どの音を鳴らすか（標準の音の種類か "custom"）は localStorage に置く（この端末だけの設定）
const CHOICE_KEY = "sleep-alarm-sound";

export function loadChoice(): SoundChoice {
  try {
    const value = localStorage.getItem(CHOICE_KEY);
    return isSoundChoice(value) ? value : DEFAULT_PRESET;
  } catch {
    return DEFAULT_PRESET;
  }
}

export function saveChoice(choice: SoundChoice): void {
  try {
    localStorage.setItem(CHOICE_KEY, choice);
  } catch {
    // localStorage が使えなくても、このページを開いている間は選んだ音で鳴る
  }
}
