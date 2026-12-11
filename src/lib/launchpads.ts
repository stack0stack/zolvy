import type { LaunchRow as Row, Launchpad as Board } from "./traders";

/** The launchpads the board can show. `dexes` are CoinGecko exchange ids; `next` is where a graduate trades afterwards, when that is one known exchange. */
export const PADS = {
  pump: { label: "Pump.fun", dexes: "pump-fun", next: "pumpswap" },
  launchlab: { label: "LetsBonk and LaunchLab", dexes: "raydium-launchlab,letsbonk-fun", next: null },
  dbc: { label: "Meteora DBC", dexes: "meteora-dbc", next: null },
} as const;
export type Pad = keyof typeof PADS;
export type LaunchRow = Row;
export type Launchpad = Board;
