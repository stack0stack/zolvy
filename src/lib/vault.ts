import { addressOf, fromBase64, toBase64, type Seed } from "./keys";

/**
 * Wallets made or imported inside Zolvy. Each secret is encrypted with AES-GCM under a key
 * stretched from the user's password (PBKDF2, 310,000 rounds). Only the encrypted form is
 * stored, in this browser's localStorage. Nothing here is ever sent to a server.
 */
const KEY = "zolvy.vault.v1";
const ROUNDS = 310_000;
const CHECK = "zolvy";

type Sealed = { iv: string; data: string };
export type LocalWallet = { id: string; name: string; address: string; sealed: Sealed };
type Stored = { salt: string; check: Sealed; wallets: LocalWallet[] };

export function readVault(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

function save(vault: Stored) {
  localStorage.setItem(KEY, JSON.stringify(vault));
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ROUNDS, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function seal(key: CryptoKey, bytes: Uint8Array<ArrayBuffer>): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

async function open(key: CryptoKey, sealed: Sealed): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(sealed.iv) }, key, fromBase64(sealed.data)));
}

/** Makes the vault with a new password, or unlocks the existing one. Throws on a wrong password. */
export async function unlockVault(password: string): Promise<CryptoKey> {
  const vault = readVault();
  if (!vault) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(password, salt);
    save({ salt: toBase64(salt), check: await seal(key, new TextEncoder().encode(CHECK)), wallets: [] });
    return key;
  }
  const key = await deriveKey(password, fromBase64(vault.salt));
  try {
    const check = await open(key, vault.check);
    if (new TextDecoder().decode(check) !== CHECK) throw new Error();
  } catch {
    throw new Error("That password is not right.");
  }
  return key;
}

export async function addLocalWallet(key: CryptoKey, name: string, seed: Seed): Promise<LocalWallet> {
  const vault = readVault();
  if (!vault) throw new Error("Set a password first.");
  const address = addressOf(seed);
  const existing = vault.wallets.find((w) => w.address === address);
  if (existing) return existing;
  const wallet: LocalWallet = { id: `local:${address}`, name, address, sealed: await seal(key, new Uint8Array(seed)) };
  save({ ...vault, wallets: [...vault.wallets, wallet] });
  return wallet;
}

export function removeLocalWallet(id: string) {
  const vault = readVault();
  if (vault) save({ ...vault, wallets: vault.wallets.filter((w) => w.id !== id) });
}

export async function openSeed(key: CryptoKey, wallet: LocalWallet): Promise<Seed> {
  return open(key, wallet.sealed);
}

/** Decrypts one wallet's secret after checking the password again. Used to show the private key. */
export async function revealSeed(password: string, wallet: LocalWallet): Promise<Seed> {
  return open(await unlockVault(password), wallet.sealed);
}

/** Re-encrypts every saved wallet under a new password. Throws when the old password is wrong. */
export async function changeVaultPassword(oldPassword: string, newPassword: string): Promise<CryptoKey> {
  const vault = readVault();
  if (!vault) throw new Error("There is no saved wallet yet.");
  const oldKey = await unlockVault(oldPassword);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const newKey = await deriveKey(newPassword, salt);
  const wallets: LocalWallet[] = [];
  for (const wallet of vault.wallets) {
    const seed = await open(oldKey, wallet.sealed);
    wallets.push({ ...wallet, sealed: await seal(newKey, new Uint8Array(seed)) });
    seed.fill(0);
  }
  save({ salt: toBase64(salt), check: await seal(newKey, new TextEncoder().encode(CHECK)), wallets });
  return newKey;
}

/**
 * Unlock session. The derived key is kept in IndexedDB as a non-extractable CryptoKey together
 * with the time it expires, so a reload does not lock the wallets before the user's chosen time.
 * The key can be used on this origin until then, but its raw bytes can never be read back out.
 */
type Session = { key: CryptoKey; expiresAt: number };

function sessionDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("zolvy", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("session");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function sessionStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await sessionDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction("session", mode).objectStore("session"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function saveSession(key: CryptoKey, expiresAt: number): Promise<void> {
  await sessionStore("readwrite", (store) => store.put({ key, expiresAt } satisfies Session, "vault"));
}

export async function clearSession(): Promise<void> {
  await sessionStore("readwrite", (store) => store.delete("vault"));
}

/** The saved session, or null when there is none or its time is up. */
export async function loadSession(): Promise<Session | null> {
  const session = (await sessionStore("readonly", (store) => store.get("vault"))) as Session | undefined;
  if (!session || session.expiresAt <= Date.now()) {
    if (session) await clearSession();
    return null;
  }
  return session;
}
