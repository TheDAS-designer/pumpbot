import type { MemeToken, FilterSettings } from "./types.js";

export type TokenPredicate = (token: MemeToken) => boolean;

export function buildPredicates(settings: FilterSettings): TokenPredicate[] {
  const predicates: TokenPredicate[] = [];

  if (settings.minMarketCapUsd !== undefined) {
    const min = settings.minMarketCapUsd;
    predicates.push((t) => (t.marketCapUsd ?? 0) >= min);
  }
  if (settings.minLiquidityUsd !== undefined) {
    const min = settings.minLiquidityUsd;
    predicates.push((t) => (t.liquidityUsd ?? 0) >= min);
  }
  if (settings.nameIncludes && settings.nameIncludes.length > 0) {
    const list = settings.nameIncludes.map((s) => s.toLowerCase());
    predicates.push((t) => list.some((kw) => (t.name || "").toLowerCase().includes(kw)));
  }
  if (settings.symbolIncludes && settings.symbolIncludes.length > 0) {
    const list = settings.symbolIncludes.map((s) => s.toLowerCase());
    predicates.push((t) => list.some((kw) => (t.symbol || "").toLowerCase().includes(kw)));
  }

  return predicates;
}

export function applyFilters(tokens: MemeToken[], predicates: TokenPredicate[]): MemeToken[] {
  if (predicates.length === 0) return tokens;
  return tokens.filter((t) => predicates.every((p) => p(t)));
}


