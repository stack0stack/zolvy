import { ed25519 } from "@noble/curves/ed25519.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256, sha512 } from "@noble/hashes/sha2.js";
import { base58 } from "@scure/base";
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";

/** A 32 byte ed25519 seed. This is the secret. It never leaves the device. */
export type Seed = Uint8Array;

export function newPhrase(): string {
  return generateMnemonic(wordlist, 128);
}

/** Solana's standard path m/44'/501'/0'/0', the one Phantom and Solflare use for the first account. */
function seedFromPhrase(phrase: string): Seed {
  const master = mnemonicToSeedSync(phrase);
  let node = hmac(sha512, new TextEncoder().encode("ed25519 seed"), master);
  for (const index of [44, 501, 0, 0]) {
    const data = new Uint8Array(37);
    data.set(node.slice(0, 32), 1);
    new DataView(data.buffer).setUint32(33, (index | 0x80000000) >>> 0);
    node = hmac(sha512, node.slice(32), data);
  }
  return node.slice(0, 32);
}

/**
 * Reads a recovery phrase (12 or 24 words) or a private key (base58 text, or the
 * JSON number list some tools export). Returns null when the text is neither.
 */
export function seedFromText(text: string): Seed | null {
  const clean = text.trim().replace(/\s+/g, " ");
  const words = clean.toLowerCase().split(" ");
  if (words.length === 12 || words.length === 24) {
    const phrase = words.join(" ");
    return validateMnemonic(phrase, wordlist) ? seedFromPhrase(phrase) : null;
  }
  let bytes: Uint8Array | null = null;
  if (clean.startsWith("[")) {
    try {
      const list = JSON.parse(clean) as unknown;
      if (Array.isArray(list) && list.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) bytes = Uint8Array.from(list as number[]);
    } catch {
      return null;
    }
  } else {
    try {
      bytes = base58.decode(clean);
    } catch {
      return null;
    }
  }
  if (!bytes) return null;
  if (bytes.length === 32) return bytes;
  if (bytes.length === 64) {
    const seed = bytes.slice(0, 32);
    // A 64 byte key carries its public key in the second half. Reject keys that do not match.
    return base58.encode(ed25519.getPublicKey(seed)) === base58.encode(bytes.slice(32)) ? seed : null;
  }
  return null;
}

export function addressOf(seed: Seed): string {
  return base58.encode(ed25519.getPublicKey(seed));
}

function readCompact(bytes: Uint8Array, at: number): [value: number, next: number] {
  let value = 0;
  let shift = 0;
  let pos = at;
  for (;;) {
    const byte = bytes[pos++];
    value |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) break;
    shift += 7;
  }
  return [value, pos];
}

/** Signs a serialized Solana transaction (legacy or v0) in the slot that belongs to this key. */
export function signTransaction(tx: Uint8Array, seed: Seed): Uint8Array {
  const [sigCount, sigStart] = readCompact(tx, 0);
  const message = tx.slice(sigStart + sigCount * 64);
  let pos = message[0] & 0x80 ? 1 : 0;
  const required = message[pos];
  pos += 3;
  const [, keysStart] = readCompact(message, pos);
  const mine = ed25519.getPublicKey(seed);
  let slot = -1;
  for (let i = 0; i < required; i++) {
    const key = message.subarray(keysStart + i * 32, keysStart + i * 32 + 32);
    if (key.every((b, j) => b === mine[j])) slot = i;
  }
  if (slot < 0 || slot >= sigCount) throw new Error("This wallet is not a signer of the transaction.");
  const out = tx.slice();
  out.set(ed25519.sign(message, seed), sigStart + slot * 64);
  return out;
}

/** Unsigned transaction that moves SOL from one address to another. */
export function buildSolTransfer(from: string, to: string, lamports: bigint, blockhash: string): Uint8Array {
  const amount = new Uint8Array(12);
  const view = new DataView(amount.buffer);
  view.setUint32(0, 2, true); // System program: Transfer
  view.setBigUint64(4, lamports, true);
  const message = [
    [1, 0, 1], // one signer, no read-only signers, one read-only account (the System program)
    [3], ...[from, to, "11111111111111111111111111111111"].map((a) => [...base58.decode(a)]),
    [...base58.decode(blockhash)],
    [1], // one instruction
    [2], [2, 0, 1], [amount.length], [...amount],
  ].flat();
  return Uint8Array.from([1, ...new Array<number>(64).fill(0), ...message]);
}

/** The private key in the 64 byte base58 form that Phantom, Solflare and other wallets import. */
export function secretKeyText(seed: Seed): string {
  return base58.encode(Uint8Array.from([...seed, ...ed25519.getPublicKey(seed)]));
}

const SYSTEM_PROGRAM = "11111111111111111111111111111111";
const ATA_PROGRAM = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";

function onCurve(bytes: Uint8Array): boolean {
  try {
    ed25519.Point.fromBytes(bytes);
    return true;
  } catch {
    return false;
  }
}

/** The standard token account ("associated token account") of an owner for one token. */
export function associatedTokenAddress(owner: string, mint: string, tokenProgram: string): string {
  const seeds = [base58.decode(owner), base58.decode(tokenProgram), base58.decode(mint)].flatMap((s) => [...s]);
  const tail = [...base58.decode(ATA_PROGRAM), ...new TextEncoder().encode("ProgramDerivedAddress")];
  for (let bump = 255; bump >= 0; bump--) {
    const hash = sha256(Uint8Array.from([...seeds, bump, ...tail]));
    if (!onCurve(hash)) return base58.encode(hash);
  }
  throw new Error("No token account address could be worked out.");
}

export type TokenTransfer = {
  owner: string; source: string; to: string; mint: string; tokenProgram: string; amount: bigint; decimals: number; blockhash: string;
};

/**
 * Unsigned transaction that sends a token. Its first step creates the receiver's token account
 * if it does not exist yet (the sender pays that small one-off rent), the second moves the tokens.
 */
export function buildTokenTransfer(t: TokenTransfer): Uint8Array {
  const dest = associatedTokenAddress(t.to, t.mint, t.tokenProgram);
  // Order matters: the signer first, then accounts that change, then accounts that are only read.
  const keys = [t.owner, t.source, dest, t.to, t.mint, SYSTEM_PROGRAM, t.tokenProgram, ATA_PROGRAM];
  const move = new Uint8Array(10);
  move[0] = 12; // Token program: TransferChecked
  new DataView(move.buffer).setBigUint64(1, t.amount, true);
  move[9] = t.decimals;
  const message = [
    [1, 0, 5],
    [keys.length], ...keys.map((k) => [...base58.decode(k)]),
    [...base58.decode(t.blockhash)],
    [2],
    [7], [6, 0, 2, 3, 4, 5, 6], [1], [1], // create the receiver's token account if missing
    [6], [4, 1, 4, 2, 0], [move.length], [...move], // move the tokens
  ].flat();
  return Uint8Array.from([1, ...new Array<number>(64).fill(0), ...message]);
}

/** "1.5" with 6 decimals becomes 1500000n. Returns null for text that is not a plain positive number. */
export function toRawAmount(text: string, decimals: number): bigint | null {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(text.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const fraction = (match[2] ?? "").slice(0, decimals).padEnd(decimals, "0");
  const raw = BigInt((match[1] || "0") + fraction);
  return raw > BigInt(0) ? raw : null;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}


/**
 * Unsigned transaction that closes token accounts holding nothing and sends the SOL each one locked
 * up back to the owner. An account that still holds tokens cannot be closed, so only empty ones
 * may be passed in. Up to 12 accounts fit in one transaction.
 */
export function buildCloseAccounts(owner: string, accounts: { address: string; program: string }[], blockhash: string): Uint8Array {
  const list = accounts.slice(0, 12);
  const programs = [...new Set(list.map((a) => a.program))];
  const keys = [owner, ...list.map((a) => a.address), ...programs];
  const instructions = list.flatMap((a, i) => [
    [1 + list.length + programs.indexOf(a.program)], // the token program this account belongs to
    [3, 1 + i, 0, 0], // the account to close, where its SOL goes (the owner), who may close it (the owner)
    [1, 9], // one byte of data: CloseAccount
  ]);
  const message = [
    [1, 0, programs.length], // one signer, no read-only signers, the programs are read-only
    [keys.length], ...keys.map((k) => [...base58.decode(k)]),
    [...base58.decode(blockhash)],
    [list.length], ...instructions,
  ].flat();
  return Uint8Array.from([1, ...new Array<number>(64).fill(0), ...message]);
}

/**
 * Unsigned transaction that takes back the permission an app was given to move tokens out of the owner's token
 * accounts (an SPL "delegate"). Nothing moves: only the permission is removed. Up to 12 accounts fit in one transaction.
 */
export function buildRevoke(owner: string, accounts: { address: string; program: string }[], blockhash: string): Uint8Array {
  const list = accounts.slice(0, 12);
  const programs = [...new Set(list.map((a) => a.program))];
  const keys = [owner, ...list.map((a) => a.address), ...programs];
  const instructions = list.flatMap((a, i) => [
    [1 + list.length + programs.indexOf(a.program)], // the token program this account belongs to
    [2, 1 + i, 0], // the token account, then its owner, who signs
    [1, 5], // one byte of data: Revoke
  ]);
  const message = [
    [1, 0, programs.length],
    [keys.length], ...keys.map((k) => [...base58.decode(k)]),
    [...base58.decode(blockhash)],
    [list.length], ...instructions,
  ].flat();
  return Uint8Array.from([1, ...new Array<number>(64).fill(0), ...message]);
}

/**
 * Unsigned transaction that opens an owner's standard token account for one token, paid by `payer` (the rent deposit
 * stays in the new account, which belongs to the owner). Does nothing if the account already exists.
 */
export function buildOpenTokenAccount(payer: string, owner: string, mint: string, tokenProgram: string, blockhash: string): Uint8Array {
  const account = associatedTokenAddress(owner, mint, tokenProgram);
  const self = payer === owner;
  // The signer first, then the account that changes, then accounts that are only read. A wallet opening its own account is listed once.
  const keys = self ? [payer, account, mint, SYSTEM_PROGRAM, tokenProgram, ATA_PROGRAM] : [payer, account, owner, mint, SYSTEM_PROGRAM, tokenProgram, ATA_PROGRAM];
  const accounts = self ? [0, 1, 0, 2, 3, 4] : [0, 1, 2, 3, 4, 5];
  const message = [
    [1, 0, keys.length - 2],
    [keys.length], ...keys.map((k) => [...base58.decode(k)]),
    [...base58.decode(blockhash)],
    [1],
    [keys.length - 1], [6, ...accounts], [1], [1], // CreateIdempotent
  ].flat();
  return Uint8Array.from([1, ...new Array<number>(64).fill(0), ...message]);
}
