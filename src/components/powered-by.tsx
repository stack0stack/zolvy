/**
 * The CoinGecko credit, in the words of CoinGecko's attribution guide: "Powered by CoinGecko API",
 * linked to the API page. It covers price, market and onchain data alike. It sits right above or
 * below the data it is about.
 */
export const COINGECKO_API = "https://www.coingecko.com/en/api/?utm_source=zolvy&utm_medium=referral";

export function PoweredBy() {
  return (
    <span>
      Powered by{" "}
      <a href={COINGECKO_API} target="_blank" rel="noopener" className="font-semibold whitespace-nowrap text-brand-text underline underline-offset-2">
        CoinGecko API
      </a>
      .
    </span>
  );
}
