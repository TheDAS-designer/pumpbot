import dotenv from "dotenv";
import { z } from "zod";
import type { RuntimeConfig, Network } from "./types.js";
import { logger } from "./logger.js";

dotenv.config();

const envSchema = z.object({
  NETWORK: z.union([z.literal("mainnet"), z.literal("devnet")]).default("mainnet"),
  MAINNET_RPC: z.string().url().default("https://api.mainnet-beta.solana.com"),
  DEVNET_RPC: z.string().url().default("https://api.devnet.solana.com"),
  POLL_INTERVAL_MS: z.coerce.number().int().positive().default(10_000),
  CLEANUP_INTERVAL_HOURS: z.coerce.number().int().positive().default(5),
  DATABASE_PATH: z.string().default("./data/meme_tokens.db"),
  PUMPFUN_CONTRACT_ADDRESS: z.string().default("6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P"),
  FILTER_MIN_MCAP_USD: z.coerce.number().optional(),
  FILTER_MIN_LIQ_USD: z.coerce.number().optional(),
  FILTER_NAME_INCLUDES: z.string().optional(),
  FILTER_SYMBOL_INCLUDES: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  logger.error("Invalid environment configuration", parsed.error.flatten());
  throw new Error("Invalid environment configuration");
}

const env = parsed.data;

function parseCsv(value?: string): string[] | undefined {
  if (!value) return undefined;
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function loadConfig(): RuntimeConfig {
  const network = env.NETWORK as Network;
  const cfg: RuntimeConfig = {
    network,
    mainnetRpcUrl: env.MAINNET_RPC,
    devnetRpcUrl: env.DEVNET_RPC,
    pollIntervalMs: env.POLL_INTERVAL_MS,
    cleanupIntervalHours: env.CLEANUP_INTERVAL_HOURS,
    databasePath: env.DATABASE_PATH,
    pumpfunContractAddress: env.PUMPFUN_CONTRACT_ADDRESS,
    filters: {},
  };

  const nameIncludes = parseCsv(env.FILTER_NAME_INCLUDES);
  const symbolIncludes = parseCsv(env.FILTER_SYMBOL_INCLUDES);
  if (env.FILTER_MIN_MCAP_USD !== undefined) cfg.filters.minMarketCapUsd = env.FILTER_MIN_MCAP_USD;
  if (env.FILTER_MIN_LIQ_USD !== undefined) cfg.filters.minLiquidityUsd = env.FILTER_MIN_LIQ_USD;
  if (nameIncludes !== undefined) cfg.filters.nameIncludes = nameIncludes;
  if (symbolIncludes !== undefined) cfg.filters.symbolIncludes = symbolIncludes;

  return cfg;
}


