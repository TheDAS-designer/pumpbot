export type Network = "mainnet" | "devnet";

export interface FilterSettings {
  minMarketCapUsd?: number;
  minLiquidityUsd?: number;
  nameIncludes?: string[];
  symbolIncludes?: string[];
}

export interface RuntimeConfig {
  network: Network;
  mainnetRpcUrl: string;
  devnetRpcUrl: string;
  pollIntervalMs: number;
  cleanupIntervalHours: number;
  databasePath: string;
  filters: FilterSettings;
  pumpfunContractAddress: string;
}

export interface MemeToken {
  address: string;
  name: string;
  symbol: string;
  description?: string;
  imageUrl?: string;
  createdAt?: string;
  marketCapUsd?: number;
  liquidityUsd?: number;
  creator?: string;
  raw?: unknown;
}

export interface ContractTokenData {
  mint: string;
  supply: number;
  decimals: number;
  holderCount: number;
  liquidityPoolAddress: string;
  maxBalance: number;
  isActive: boolean;
}



