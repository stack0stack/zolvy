# Security

Zolvy tells people whether a Solana token looks safe to buy, so it has to be safe to use itself. This page says what it protects, how it is checked, and how to report a problem.

## Reporting a problem

Please report security issues privately through **[Report a vulnerability](https://github.com/stack0stack/zolvy/security/advisories/new)** on this repository's Security tab, not in a public issue. Say what you found, how to see it happen, and what it could lead to. You will get an answer within a few days.

## What is protected, and how

| Area | How |
| --- | --- |
| API keys | The CoinGecko, Groq and RPC keys are server environment variables. They are read only in API routes and server components, never sent to the browser, never in the extension, and never committed. `.env*` files are ignored by git, and a secret scan runs on every push. |
| Wallets | Zolvy never holds funds. Connected wallets (Phantom, Solflare, Backpack) sign in their own window. A wallet made inside Zolvy keeps its key on the device, encrypted with AES-GCM under the user's password (PBKDF2, 310,000 rounds); the key is never sent anywhere. |
| Swaps | Every buy or sell is built with Jupiter and run on the network as a dry run (`simulateTransaction`) before the wallet is asked to sign. One that would fail stops there and nothing is sent. The Solana Action refuses to build a buy for a token whose answer is Walk away. |
| The browser extension | Manifest V3 with six permissions (storage, contextMenus, sidePanel, alarms, notifications, activeTab) and host access only to Zolvy's own addresses. It loads no remote code, runs no code from strings, never signs and holds no key. Its page script runs in an isolated world, reads only addresses and links, and draws everything inside shadow roots. Only its background worker talks to Zolvy. |
| Ask Zolvy | Questions go to an AI model with tools that read Zolvy's own data. Token names and descriptions are passed as data, the model is told not to follow instructions found in them, and numbers in an answer come only from tools. Each visitor gets a limited number of questions per ten minutes. |
| Answers | Every check shows its rule and the data behind it. Missing data is shown as missing, never guessed. An answer describes what was found and is not advice. |

## Automated checks

These run on every push to `main` and once a week, and their results are public on the [Actions](https://github.com/stack0stack/zolvy/actions) and [Security](https://github.com/stack0stack/zolvy/security) tabs.

| Check | What it does |
| --- | --- |
| [CodeQL](.github/workflows/codeql.yml) | GitHub's code scanner, with the extended security queries, over all JavaScript and TypeScript in the app and the extension. |
| [Security audit](.github/workflows/audit.yml) | `npm audit` for known vulnerable packages, a full type check, lint, and [`scripts/audit-extension.mjs`](scripts/audit-extension.mjs), which fails if the extension asks for an unexpected permission or host, loads remote code, runs code from strings, contains a key or signs anything. |
| [Secret scan](.github/workflows/secrets.yml) | Gitleaks over the whole git history, looking for API keys, tokens and private keys. |
| [Virus scan](.github/workflows/virus-scan.yml) | ClamAV with fresh signatures over every file in the repository and inside the extension zip that the app offers for download. |

GitHub's own Dependabot alerts and secret scanning with push protection are switched on for this repository as well.

## Supported versions

Only the latest version on `main`, which is what runs at [zolvy-production.up.railway.app](https://zolvy-production.up.railway.app), receives fixes.
