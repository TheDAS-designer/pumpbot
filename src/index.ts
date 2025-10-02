import { loadConfig } from "./config.js";
import { logger } from "./logger.js";
import { applyFilters, buildPredicates } from "./filters.js";
import { MemeTokenDatabase } from "./database.js";
import { ContractService } from "./contract.js";
import { mkdir } from "fs/promises";
import { dirname } from "path";

async function main(): Promise<void> {
  const cfg = loadConfig();
  logger.info(`Pumpfun bot starting on ${cfg.network}`);

  // Ensure database directory exists
  const dbDir = dirname(cfg.databasePath);
  await mkdir(dbDir, { recursive: true });

  // Initialize database
  const db = new MemeTokenDatabase(cfg.databasePath);

  // Initialize contract service
  const rpcUrl = cfg.network === "mainnet" ? cfg.mainnetRpcUrl : cfg.devnetRpcUrl;
  const contractService = new ContractService(rpcUrl);
  
  // Test connection
  const isConnected = await contractService.checkConnection();
  if (!isConnected) {
    logger.error("Failed to connect to Solana RPC. Please check your RPC endpoint configuration.");
    process.exit(1);
  } else {
    logger.info(`Connected to Solana ${cfg.network} RPC for contract data`);
  }
  
  const predicates = buildPredicates(cfg.filters);

  // Setup cleanup interval
  const cleanupInterval = setInterval(() => {
    try {
      db.deleteTokensOlderThan(cfg.cleanupIntervalHours);
      logger.info(`Database cleanup completed. Total tokens: ${db.getTokenCount()}`);
    } catch (err) {
      logger.error("Database cleanup error", err);
    }
  }, 60 * 60 * 1000); // Run cleanup every hour

  // Initial cleanup
  db.deleteTokensOlderThan(cfg.cleanupIntervalHours);

  // polling loop
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      logger.debug("Fetching tokens from contract...");
      const latest = await contractService.getLatestTokens(50);
      
      const filtered = applyFilters(latest, predicates);

      if (filtered.length > 0) {
        // Save to database
        db.insertOrUpdateTokens(filtered);
        
        logger.info(`Found ${filtered.length} new meme tokens from contract (filtered), saved to database`);
        for (const t of filtered.slice(0, 5)) {
          logger.info(`💰 ${t.symbol || t.name} - ${t.address} - MC: $${t.marketCapUsd?.toFixed(0) || 'N/A'}`);
        }
      } else {
        logger.debug("No matching tokens this round");
      }
    } catch (err) {
      logger.error("Polling error", err);
    }

    await new Promise((r) => setTimeout(r, cfg.pollIntervalMs));
  }

  // Cleanup on exit
  process.on('SIGINT', () => {
    logger.info('Received SIGINT, cleaning up...');
    clearInterval(cleanupInterval);
    db.close();
    process.exit(0);
  });
}

main().catch((e) => {
  logger.error("Fatal error", e);
  process.exit(1);
});


