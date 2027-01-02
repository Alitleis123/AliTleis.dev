/** Files people bring in stay in their own browser, so a reload doesn't lose them. */
type Kept = { id: string; name: string; file: Blob };

const open = () => new Promise<IDBDatabase>((yes, no) => {
  const r = indexedDB.open("suite", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "id" });
  r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error);
});
const ask = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
  const db = await open();
  return new Promise<T>((yes, no) => { const r = f(db.transaction("files", mode).objectStore("files")); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }).finally(() => db.close());
};
/** Private windows and full disks refuse, and then a file only lasts until the page closes. */
export const keepFile = (f: Kept) => ask("readwrite", (s) => s.put(f)).then(() => {}, () => {});
export const dropFile = (id: string) => ask("readwrite", (s) => s.delete(id)).then(() => {}, () => {});
export const allFiles = () => ask<Kept[]>("readonly", (s) => s.getAll()).catch(() => [] as Kept[]);
