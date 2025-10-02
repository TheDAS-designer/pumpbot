#!/usr/bin/env node
import { loadConfig } from "./config.js";
import { MemeTokenDatabase } from "./database.js";
import { logger } from "./logger.js";

function printHelp() {
  console.log(`
Usage: npm run cli <command>

Commands:
  list     - List all stored meme tokens
  count    - Show total count of stored tokens
  cleanup  - Run manual cleanup (delete tokens older than configured hours)
  help     - Show this help message

Examples:
  npm run cli list
  npm run cli count
  npm run cli cleanup
`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === 'help') {
    printHelp();
    return;
  }

  const cfg = loadConfig();
  const db = new MemeTokenDatabase(cfg.databasePath);

  try {
    switch (command) {
      case 'list': {
        const tokens = db.getAllTokens();
        console.log(`\n📊 Found ${tokens.length} meme tokens:\n`);
        
        tokens.slice(0, 20).forEach((token, i) => {
          const age = Math.round((Date.now() - token.createdAt.getTime()) / (1000 * 60 * 60));
          console.log(`${i + 1}. ${token.symbol || token.name}`);
          console.log(`   Address: ${token.address}`);
          console.log(`   Market Cap: $${token.marketCapUsd?.toFixed(0) || 'N/A'}`);
          console.log(`   Liquidity: $${token.liquidityUsd?.toFixed(0) || 'N/A'}`);
          console.log(`   Age: ${age}h ago`);
          console.log('');
        });
        
        if (tokens.length > 20) {
          console.log(`... and ${tokens.length - 20} more tokens`);
        }
        break;
      }
      
      case 'count': {
        const count = db.getTokenCount();
        console.log(`\n📈 Total meme tokens in database: ${count}\n`);
        break;
      }
      
      case 'cleanup': {
        const deleted = db.deleteTokensOlderThan(cfg.cleanupIntervalHours);
        const remaining = db.getTokenCount();
        console.log(`\n🧹 Cleanup completed:`);
        console.log(`   Deleted: ${deleted} tokens older than ${cfg.cleanupIntervalHours}h`);
        console.log(`   Remaining: ${remaining} tokens\n`);
        break;
      }
      
      default:
        console.error(`❌ Unknown command: ${command}`);
        printHelp();
        process.exit(1);
    }
  } catch (error) {
    logger.error('CLI error', error);
    process.exit(1);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  logger.error('Fatal CLI error', error);
  process.exit(1);
});
