import Database from "better-sqlite3";
import { logger } from "./logger.js";
import type { MemeToken } from "./types.js";

export interface StoredMemeToken extends Omit<MemeToken, 'createdAt'> {
  id: number;
  createdAt: Date;
  updatedAt: Date;
}

export class MemeTokenDatabase {
  private db: Database.Database;

  constructor(dbPath: string = "meme_tokens.db") {
    this.db = new Database(dbPath);
    this.initializeSchema();
    logger.info(`Database initialized at ${dbPath}`);
  }

  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meme_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        address TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        symbol TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        market_cap_usd REAL,
        liquidity_usd REAL,
        creator TEXT,
        raw_data TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE INDEX IF NOT EXISTS idx_address ON meme_tokens(address);
      CREATE INDEX IF NOT EXISTS idx_created_at ON meme_tokens(created_at);
    `);
  }

  insertOrUpdateToken(token: MemeToken): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO meme_tokens 
      (address, name, symbol, description, image_url, market_cap_usd, liquidity_usd, creator, raw_data, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `);
    
    stmt.run(
      token.address,
      token.name,
      token.symbol,
      token.description || null,
      token.imageUrl || null,
      token.marketCapUsd || null,
      token.liquidityUsd || null,
      token.creator || null,
      JSON.stringify(token.raw || {})
    );
  }

  insertOrUpdateTokens(tokens: MemeToken[]): void {
    const transaction = this.db.transaction((tokens: MemeToken[]) => {
      for (const token of tokens) {
        this.insertOrUpdateToken(token);
      }
    });
    
    transaction(tokens);
    logger.info(`Saved ${tokens.length} tokens to database`);
  }

  getAllTokens(): StoredMemeToken[] {
    const stmt = this.db.prepare(`
      SELECT 
        id, address, name, symbol, description, image_url as imageUrl,
        market_cap_usd as marketCapUsd, liquidity_usd as liquidityUsd,
        creator, raw_data as raw, created_at as createdAt, updated_at as updatedAt
      FROM meme_tokens 
      ORDER BY created_at DESC
    `);
    
    return stmt.all().map((row: any) => ({
      id: row.id,
      address: row.address,
      name: row.name,
      symbol: row.symbol,
      description: row.description,
      imageUrl: row.imageUrl,
      marketCapUsd: row.marketCapUsd,
      liquidityUsd: row.liquidityUsd,
      creator: row.creator,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      raw: JSON.parse(row.raw || '{}')
    })) as StoredMemeToken[];
  }

  getTokensOlderThan(hours: number): StoredMemeToken[] {
    const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000);
    const stmt = this.db.prepare(`
      SELECT 
        id, address, name, symbol, description, image_url as imageUrl,
        market_cap_usd as marketCapUsd, liquidity_usd as liquidityUsd,
        creator, raw_data as raw, created_at as createdAt, updated_at as updatedAt
      FROM meme_tokens 
      WHERE created_at < ?
      ORDER BY created_at DESC
    `);
    
    return stmt.all(cutoffTime.toISOString()).map((row: any) => ({
      id: row.id,
      address: row.address,
      name: row.name,
      symbol: row.symbol,
      description: row.description,
      imageUrl: row.imageUrl,
      marketCapUsd: row.marketCapUsd,
      liquidityUsd: row.liquidityUsd,
      creator: row.creator,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      raw: JSON.parse(row.raw || '{}')
    })) as StoredMemeToken[];
  }

  deleteTokensOlderThan(hours: number): number {
    const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000);
    const stmt = this.db.prepare(`
      DELETE FROM meme_tokens WHERE created_at < ?
    `);
    
    const result = stmt.run(cutoffTime.toISOString());
    const deletedCount = result.changes;
    
    if (deletedCount > 0) {
      logger.info(`Deleted ${deletedCount} tokens older than ${hours} hours`);
    }
    
    return deletedCount;
  }

  getTokenCount(): number {
    const stmt = this.db.prepare('SELECT COUNT(*) as count FROM meme_tokens');
    return (stmt.get() as { count: number }).count;
  }

  close(): void {
    this.db.close();
    logger.info("Database connection closed");
  }
}
