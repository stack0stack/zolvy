"use client";

import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toBase58 } from "@/lib/address";
import { secretKeyText, signTransaction, toBase64, type Seed } from "@/lib/keys";
import { readSettings } from "@/lib/settings";
import { useHydrated } from "@/lib/store";
import { addLocalWallet, changeVaultPassword, clearSession, loadSession, openSeed, readVault, removeLocalWallet, revealSeed, saveSession, unlockVault, type LocalWallet } from "@/lib/vault";

const APP_NAME = "Zolvy";
const CHAIN = "solana:mainnet";
const ACTIVE_KEY = "zolvy.active-wallet.v1";

type ConnectFeature = { connect: (input?: { silent?: boolean }) => Promise<{ accounts: readonly WalletAccount[] }> };
type TxInput = { account: WalletAccount; chain: string; transaction: Uint8Array };
type SignAndSendFeature = { signAndSendTransaction: (...inputs: TxInput[]) => Promise<readonly { signature: Uint8Array }[]> };
type SignFeature = { signTransaction: (...inputs: TxInput[]) => Promise<readonly { signedTransaction: Uint8Array }[]> };
type DisconnectFeature = { disconnect: () => Promise<void> };

/** One wallet the user can act with. "app" wallets sign in a wallet app or extension, "local" ones sign on this device. */
export type Entry = { id: string; name: string; address: string; kind: "app" | "local" };
type Linked = { wallet: Wallet; account: WalletAccount };

type WalletState = {
  /** Wallet apps and extensions found on this device */
  wallets: readonly Wallet[];
  /** False until the first look for wallets and saved wallets has finished */
  ready: boolean;
  entries: Entry[];
  active: Entry | null;
  /** Address of the active wallet */
  address: string | null;
  setActive: (id: string) => void;
  connecting: boolean;
  error: string | null;
  connect: (wallet: Wallet) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** "none": no password set yet. "locked": saved wallets need the password before they can sign. */
  vault: "none" | "locked" | "open";
  unlock: (password: string) => Promise<void>;
  lock: () => void;
  /** When the saved wallets lock again, as a timestamp. Null while locked. */
  lockAt: number | null;
  /** Restarts the lock countdown from now, using the current setting. */
  rearm: () => void;
  addLocal: (name: string, seed: Seed) => Promise<Entry>;
  /** The private key of a saved wallet as text, after the password is entered again. */
  reveal: (id: string, password: string) => Promise<string>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
  /** Signs with the given wallet (the active one by default), sends, and returns the signature. */
  signAndSend: (transaction: Uint8Array, id?: string) => Promise<string>;
};

const Ctx = createContext<WalletState | null>(null);

function isSolanaWallet(wallet: Wallet): boolean {
  return "standard:connect" in wallet.features && wallet.chains.some((c) => c.startsWith("solana:"));
}

async function broadcast(signed: Uint8Array): Promise<string> {
  const res = await fetch("/api/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transaction: toBase64(signed) }) });
  const json = (await res.json()) as { signature?: string; error?: string };
  if (!json.signature) throw new Error(json.error ?? "The transaction was not sent.");
  return json.signature;
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallets, setWallets] = useState<readonly Wallet[]>([]);
  const [ready, setReady] = useState(false);
  const [linked, setLinked] = useState<Record<string, Linked>>({});
  const [locals, setLocals] = useState<LocalWallet[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [vault, setVault] = useState<WalletState["vault"]>("none");
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockAt, setLockAt] = useState<number | null>(null);
  const vaultKey = useRef<CryptoKey | null>(null);

  useEffect(() => {
    let cancelled = false;
    const registry = getWallets();
    const refresh = () => {
      if (!cancelled) setWallets(registry.get().filter(isSolanaWallet));
    };
    const offRegister = registry.on("register", refresh);
    const offUnregister = registry.on("unregister", refresh);

    // The wallets saved on this device are read first, so the wallet card and the swap form never wait on anything else.
    (async () => {
      const stored = readVault();
      const session = stored ? await loadSession().catch(() => null) : null;
      if (cancelled) return;
      refresh();
      setLocals(stored?.wallets ?? []);
      if (session) {
        vaultKey.current = session.key;
        setLockAt(session.expiresAt);
        setVault("open");
      } else {
        setVault(stored ? "locked" : "none");
      }
      setActiveId(localStorage.getItem(ACTIVE_KEY));
      setReady(true);
    })();

    // Mobile Wallet Adapter only exists on Android. Elsewhere the package is not loaded at all, which
    // saves a download and a console warning. When it registers, the list of wallet apps refreshes itself.
    if (/android/i.test(navigator.userAgent)) {
      import("@solana-mobile/wallet-standard-mobile")
        .then((mwa) => {
          if (cancelled) return;
          // On Android browsers this adds "Mobile Wallet Adapter", which opens Seed Vault on Seeker or any installed wallet app.
          mwa.registerMwa({
            appIdentity: { name: APP_NAME, uri: window.location.origin, icon: "/icon-192.png" },
            authorizationCache: mwa.createDefaultAuthorizationCache(),
            chains: [CHAIN],
            chainSelector: mwa.createDefaultChainSelector(),
            onWalletNotFound: mwa.createDefaultWalletNotFoundHandler(),
          });
        })
        .catch(() => undefined); // Wallet extensions still work without it.
    }

    return () => {
      cancelled = true;
      offRegister();
      offUnregister();
    };
  }, []);

  const entries = useMemo<Entry[]>(
    () => [
      ...Object.entries(linked).map(([id, l]) => ({ id, name: l.wallet.name, address: l.account.address, kind: "app" as const })),
      ...locals.map((w) => ({ id: w.id, name: w.name, address: w.address, kind: "local" as const })),
    ],
    [linked, locals],
  );
  const active = entries.find((e) => e.id === activeId) ?? entries[0] ?? null;
  const activeAddress = active?.address ?? null;

  // Zolvy Check, the browser extension, reads the active wallet's public address from the page to show
  // its balance next to a trade. Only the address, which anyone can see on chain anyway.
  useEffect(() => {
    const html = document.documentElement;
    if (activeAddress) html.dataset.zolvyWallet = activeAddress;
    else delete html.dataset.zolvyWallet;
  }, [activeAddress]);

  const setActive = useCallback((id: string) => {
    localStorage.setItem(ACTIVE_KEY, id);
    setActiveId(id);
  }, []);

  const connect = useCallback(
    async (wallet: Wallet) => {
      setConnecting(true);
      setError(null);
      try {
        const feature = wallet.features["standard:connect"] as ConnectFeature;
        const { accounts } = await feature.connect();
        const account = accounts[0] ?? wallet.accounts[0];
        if (!account) throw new Error("no account");
        const id = `app:${account.address}`;
        setLinked((prev) => ({ ...prev, [id]: { wallet, account } }));
        setActive(id);
      } catch {
        setError(`${wallet.name} did not connect. Open the wallet, approve the request, then try again.`);
      } finally {
        setConnecting(false);
      }
    },
    [setActive],
  );

  const remove = useCallback(
    async (id: string) => {
      const link = linked[id];
      if (link) {
        const feature = link.wallet.features["standard:disconnect"] as DisconnectFeature | undefined;
        await feature?.disconnect().catch(() => undefined);
        setLinked((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)));
      } else {
        removeLocalWallet(id);
        setLocals(readVault()?.wallets ?? []);
      }
    },
    [linked],
  );

  const rearm = useCallback(() => {
    const key = vaultKey.current;
    if (!key) return;
    const at = Date.now() + readSettings().lockMinutes * 60_000;
    setLockAt(at);
    void saveSession(key, at).catch(() => undefined);
  }, []);

  const unlock = useCallback(
    async (password: string) => {
      vaultKey.current = await unlockVault(password);
      setVault("open");
      rearm();
    },
    [rearm],
  );

  const lock = useCallback(() => {
    vaultKey.current = null;
    setLockAt(null);
    void clearSession().catch(() => undefined);
    setVault(readVault() ? "locked" : "none");
  }, []);

  // An extra the reader can switch on: lock the moment the tab is hidden or the screen turns off.
  useEffect(() => {
    if (vault !== "open") return;
    const onHide = () => {
      if (document.hidden && readSettings().lockOnHide) lock();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [vault, lock]);

  useEffect(() => {
    if (vault !== "open" || lockAt == null) return;
    const timer = setTimeout(lock, Math.min(Math.max(0, lockAt - Date.now()), 2_147_000_000));
    return () => clearTimeout(timer);
  }, [vault, lockAt, lock]);

  const addLocal = useCallback(
    async (name: string, seed: Seed) => {
      if (!vaultKey.current) throw new Error("Unlock with your password first.");
      const wallet = await addLocalWallet(vaultKey.current, name, seed);
      setLocals(readVault()?.wallets ?? []);
      setActive(wallet.id);
      return { id: wallet.id, name: wallet.name, address: wallet.address, kind: "local" as const };
    },
    [setActive],
  );

  const reveal = useCallback(
    async (id: string, password: string) => {
      const wallet = locals.find((w) => w.id === id);
      if (!wallet) throw new Error("Only wallets saved on this device have a key to show.");
      const seed = await revealSeed(password, wallet);
      try {
        return secretKeyText(seed);
      } finally {
        seed.fill(0);
      }
    },
    [locals],
  );

  const changePassword = useCallback(
    async (oldPassword: string, newPassword: string) => {
      vaultKey.current = await changeVaultPassword(oldPassword, newPassword);
      setLocals(readVault()?.wallets ?? []);
      setVault("open");
      rearm();
    },
    [rearm],
  );

  const signAndSend = useCallback(
    async (transaction: Uint8Array, id?: string) => {
      const targetId = id ?? active?.id;
      if (!targetId) throw new Error("Add a wallet on the Wallet page first.");
      const local = locals.find((w) => w.id === targetId);
      if (local) {
        if (!vaultKey.current) throw new Error("This wallet is locked. Unlock it on the Wallet page with your password.");
        const seed = await openSeed(vaultKey.current, local);
        try {
          const signature = await broadcast(signTransaction(transaction, seed));
          rearm();
          return signature;
        } finally {
          seed.fill(0);
        }
      }
      const link = linked[targetId];
      if (!link) throw new Error("That wallet is not connected any more. Connect it again on the Wallet page.");
      const input: TxInput = { account: link.account, chain: CHAIN, transaction };
      const direct = link.wallet.features["solana:signAndSendTransaction"] as SignAndSendFeature | undefined;
      if (direct) {
        const [result] = await direct.signAndSendTransaction(input);
        return toBase58(result.signature);
      }
      const signer = link.wallet.features["solana:signTransaction"] as SignFeature | undefined;
      if (!signer) throw new Error("This wallet cannot sign transactions.");
      const [signed] = await signer.signTransaction(input);
      return broadcast(signed.signedTransaction);
    },
    [active, locals, linked, rearm],
  );

  const value = useMemo<WalletState>(
    () => ({
      wallets, ready, entries, active, address: active?.address ?? null, setActive, connecting, error,
      connect, remove, vault, unlock, lock, lockAt, rearm, addLocal, reveal, changePassword, signAndSend,
    }),
    [wallets, ready, entries, active, setActive, connecting, error, connect, remove, vault, unlock, lock, lockAt, rearm, addLocal, reveal, changePassword, signAndSend],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const EMPTY_ENTRIES: Entry[] = [];
const NO_WALLETS: readonly Wallet[] = [];

export function useWallet(): WalletState {
  const value = useContext(Ctx);
  const hydrated = useHydrated();
  if (!value) throw new Error("useWallet must be used inside WalletProvider");
  // A part of the page can wake up after the saved wallets were already read. While it does, it is
  // shown the state the server drew (nothing read yet), so its first picture matches the server's.
  // It is drawn again with the real wallets a moment later.
  if (!hydrated) return { ...value, wallets: NO_WALLETS, ready: false, entries: EMPTY_ENTRIES, active: null, address: null, vault: "none", lockAt: null, connecting: false, error: null };
  return value;
}
