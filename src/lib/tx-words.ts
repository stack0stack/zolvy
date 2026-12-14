/** Words for the failures a reader can do something about. Anything else is reported as it came. */
export function explain(err: unknown, logs: string[]): string {
  const text = `${JSON.stringify(err)} ${logs.join(" ")}`.toLowerCase();
  if (text.includes("insufficient lamports") || text.includes("insufficientfundsforfee") || text.includes("insufficient funds for fee")) return "The wallet does not hold enough SOL to pay for this and its network fee.";
  // 1 is the token program's "insufficient funds"; 6024 (0x1788) is Jupiter's.
  if (text.includes("insufficient funds") || text.includes('"custom":1}') || text.includes('"custom":6024') || text.includes("0x1788")) return "The wallet does not hold enough of what it is paying with.";
  if (text.includes("slippage") || text.includes("0x1771") || text.includes('"custom":6001')) return "The price moved past your slippage limit during the dry run. Raise slippage or try again.";
  if (text.includes("insufficientfundsforrent")) return "The wallet would be left with too little SOL to keep its accounts open.";
  if (text.includes("accountnotfound")) return "The wallet has no SOL yet, so it cannot pay a network fee.";
  if (text.includes("blockhashnotfound")) return "The transaction expired before it could be tested. Get a new quote.";
  return "The network rejected this transaction in a dry run.";
}
