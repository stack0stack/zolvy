/** Tells wallets and X which pages of this site have a Solana Action behind them: every token page maps to its buy card, and a checkout link to its pay card. */
const HEADERS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,OPTIONS", "Content-Type": "application/json" };

export async function GET() {
  return new Response(JSON.stringify({ rules: [{ pathPattern: "/t/*", apiPath: "/api/actions/buy/*" }, { pathPattern: "/pay/c", apiPath: "/api/actions/pay" }, { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" }] }), { headers: HEADERS });
}

export async function OPTIONS() {
  return new Response(null, { headers: HEADERS });
}
