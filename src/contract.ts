import {
  Connection,
  PublicKey,
} from "@solana/web3.js";
import type {
  AccountInfo,
  GetProgramAccountsFilter,
} from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { logger } from "./logger.js";
import type { MemeToken, ContractTokenData } from "./types.js";

// Pump.fun program ID on mainnet
export const PUMP_FUN_PROGRAM_ID = new PublicKey("6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P");

// Token account data structure based on pump.fun contract
interface TokenAccountData {
  mint: PublicKey;
  owner: PublicKey;
  amount: bigint;
  delegate?: PublicKey;
  state: number;
  isNative?: bigint;
  delegatedAmount: bigint;
  closeAuthority?: PublicKey;
}

export class ContractService {
  private connection: Connection;

  constructor(rpcUrl: string) {
    this.connection = new Connection(rpcUrl, "confirmed");
  }

  /**
   * 获取所有pump.fun相关的代币账户
   */
  async getPumpfunTokenAccounts(): Promise<AccountInfo<Buffer>[]> {
    try {
      const filters: GetProgramAccountsFilter[] = [
        {
          dataSize: 165, // Token account size
        },
      ];

      const accounts = await this.connection.getProgramAccounts(
        TOKEN_PROGRAM_ID,
        {
          filters,
          encoding: "base64",
        }
      );

      logger.debug(`Found ${accounts.length} token accounts`);
      return accounts.map(account => account.account);
    } catch (error) {
      logger.error("Error fetching token accounts:", error);
      return [];
    }
  }

  /**
   * 获取特定mint地址的代币信息
   */
  async getTokenInfo(mintAddress: string): Promise<ContractTokenData | null> {
    try {
      const mintPubkey = new PublicKey(mintAddress);
      const mintInfo = await this.connection.getAccountInfo(mintPubkey);
      
      if (!mintInfo) {
        logger.debug(`No mint info found for ${mintAddress}`);
        return null;
      }

      // 获取代币供应量
      const supply = await this.connection.getTokenSupply(mintPubkey);
      
      // 获取该mint的所有代币账户
      const tokenAccounts = await this.connection.getProgramAccounts(
        TOKEN_PROGRAM_ID,
        {
          filters: [
            { dataSize: 165 }, // Token account data size
            {
              memcmp: {
                offset: 0, // Mint address is at offset 0
                bytes: mintPubkey.toBase58(),
              },
            },
          ],
        }
      );
      
      // 计算持有者数量
      const holderCount = tokenAccounts.length;
      
      // 获取最大的代币账户（通常是流动性池）
      let maxBalance = 0;
      let liquidityPoolAddress = "";
      
      for (const account of tokenAccounts) {
        try {
          const accountInfo = await this.connection.getTokenAccountBalance(account.pubkey);
          const balance = parseInt(accountInfo.value.amount);
          if (balance > maxBalance) {
            maxBalance = balance;
            liquidityPoolAddress = account.pubkey.toString();
          }
        } catch (error) {
          // Skip accounts that can't be read
          logger.debug(`Failed to read token account ${account.pubkey.toString()}:`, error);
        }
      }

      return {
        mint: mintAddress,
        supply: supply.value.uiAmount || 0,
        decimals: supply.value.decimals,
        holderCount,
        liquidityPoolAddress,
        maxBalance,
        isActive: supply.value.uiAmount !== null && supply.value.uiAmount > 0,
      };
    } catch (error) {
      logger.error(`Error fetching token info for ${mintAddress}:`, error);
      return null;
    }
  }

  /**
   * 获取最新创建的代币列表
   */
  async getLatestTokens(limit = 50): Promise<MemeToken[]> {
    try {
      logger.info("Starting to fetch tokens from Solana blockchain...");
      
      // 方法1: 获取最近的代币账户 (由于pump.fun程序账户可能很多，我们采用更直接的方法)
      // 获取最近的代币铸造账户
      const recentTokenMints = await this.getRecentTokenMints(limit);
      
      if (recentTokenMints.length === 0) {
        logger.warn("No recent token mints found, trying alternative method...");
        // 方法2: 如果第一种方法没有结果，尝试获取程序账户
        return await this.getTokensFromProgramAccounts(limit);
      }

      const tokens: MemeToken[] = [];
      
      for (const mintAddress of recentTokenMints) {
        try {
          const tokenData = await this.createTokenFromMint(mintAddress);
          if (tokenData) {
            tokens.push(tokenData);
            if (tokens.length >= limit) break;
          }
        } catch (error) {
          logger.debug(`Error processing mint ${mintAddress}:`, error);
          continue;
        }
      }

      logger.info(`Successfully processed ${tokens.length} tokens from blockchain`);
      return tokens;
    } catch (error) {
      logger.error("Error fetching latest tokens from contract:", error);
      return [];
    }
  }

  /**
   * 获取最近的代币铸造地址
   */
  private async getRecentTokenMints(limit: number): Promise<string[]> {
    try {
      // 获取最近的区块签名
      const signatures = await this.connection.getConfirmedSignaturesForAddress2(
        PUMP_FUN_PROGRAM_ID,
        { limit: limit * 5 } // 多获取一些交易以确保找到足够的铸造交易
      );
      
      logger.debug(`Found ${signatures.length} recent transactions for pump.fun program`);
      
      const mintAddresses = new Set<string>();
      
      for (const sig of signatures) {
        try {
          const tx = await this.connection.getTransaction(sig.signature);
          
          if (tx?.meta?.postTokenBalances) {
            // 从交易后的代币余额中提取mint地址
            for (const balance of tx.meta.postTokenBalances) {
              if (balance.mint) {
                mintAddresses.add(balance.mint);
                if (mintAddresses.size >= limit) break;
              }
            }
          }
          if (mintAddresses.size >= limit) break;
        } catch (txError) {
          logger.debug(`Error processing transaction ${sig.signature}:`, txError);
          continue;
        }
      }
      
      return Array.from(mintAddresses);
    } catch (error) {
      logger.error("Error getting recent token mints:", error);
      return [];
    }
  }

  /**
   * 备用方法：从程序账户获取代币
   */
  private async getTokensFromProgramAccounts(limit: number): Promise<MemeToken[]> {
    try {
      logger.info("Using fallback method: fetching from program accounts...");
      
      // 获取pump.fun程序相关的账户（限制数量以避免超时）
      const programAccounts = await this.connection.getProgramAccounts(
        PUMP_FUN_PROGRAM_ID,
        {
          encoding: "base64",
          commitment: "confirmed",
          filters: [
            { dataSize: 32 } // 假设我们只要32字节的账户（可能是mint地址）
          ]
        }
      );

      logger.debug(`Found ${programAccounts.length} pump.fun program accounts`);

      const tokens: MemeToken[] = [];
      
      // 处理前N个账户
      const accountsToProcess = programAccounts.slice(0, Math.min(limit * 2, 100));
      
      for (const account of accountsToProcess) {
        try {
          const tokenData = await this.parseTokenAccount(account.account, account.pubkey.toString());
          if (tokenData) {
            tokens.push(tokenData);
            if (tokens.length >= limit) break;
          }
        } catch (error) {
          logger.debug(`Error parsing account ${account.pubkey.toString()}:`, error);
          continue;
        }
      }

      return tokens;
    } catch (error) {
      logger.error("Error in fallback method:", error);
      return [];
    }
  }

  /**
   * 根据mint地址创建代币对象
   */
  private async createTokenFromMint(mintAddress: string): Promise<MemeToken | null> {
    try {
      const tokenInfo = await this.getTokenInfo(mintAddress);
      if (!tokenInfo || !tokenInfo.isActive) {
        return null;
      }

      // 尝试获取代币元数据
      const metadata = await this.getTokenMetadata(mintAddress);

      const token: MemeToken = {
        address: mintAddress,
        name: metadata?.name || `Token ${mintAddress.slice(0, 8)}`,
        symbol: metadata?.symbol || "UNKNOWN",
        createdAt: new Date().toISOString(),
        raw: {
          contractData: tokenInfo,
          source: "blockchain",
        },
      };

      // 只在有值时添加可选字段
      if (metadata?.description) {
        token.description = metadata.description;
      }
      if (metadata?.image) {
        token.imageUrl = metadata.image;
      }

      return token;
    } catch (error) {
      logger.debug(`Error creating token from mint ${mintAddress}:`, error);
      return null;
    }
  }

  /**
   * 解析代币账户数据
   */
  private async parseTokenAccount(accountInfo: AccountInfo<Buffer>, address: string): Promise<MemeToken | null> {
    try {
      // 这里需要根据pump.fun的实际数据结构来解析
      // 由于我们没有确切的IDL，我们尝试从账户数据中提取基本信息
      
      const data = accountInfo.data;
      if (data.length < 32) {
        return null;
      }

      // 尝试提取mint地址（通常在账户数据的开头）
      let mintAddress = "";
      try {
        const mintPubkey = new PublicKey(data.slice(0, 32));
        mintAddress = mintPubkey.toString();
      } catch {
        return null;
      }

      // 获取详细的代币信息
      const tokenInfo = await this.getTokenInfo(mintAddress);
      if (!tokenInfo || !tokenInfo.isActive) {
        return null;
      }

      // 尝试获取代币元数据（名称、符号等）
      const metadata = await this.getTokenMetadata(mintAddress);

      const token: MemeToken = {
        address: mintAddress,
        name: metadata?.name || `Token ${mintAddress.slice(0, 8)}`,
        symbol: metadata?.symbol || "UNKNOWN",
        createdAt: new Date().toISOString(), // 由于我们无法从合约直接获取创建时间，使用当前时间
        raw: {
          contractData: tokenInfo,
          accountAddress: address,
          accountData: data.toString('base64'),
        },
      };

      // 只在有值时添加可选字段
      if (metadata?.description) {
        token.description = metadata.description;
      }
      if (metadata?.image) {
        token.imageUrl = metadata.image;
      }

      return token;
    } catch (error) {
      logger.debug(`Error parsing token account ${address}:`, error);
      return null;
    }
  }

  /**
   * 获取代币元数据
   */
  private async getTokenMetadata(mintAddress: string): Promise<{
    name?: string;
    symbol?: string;
    description?: string;
    image?: string;
  } | null> {
    try {
      // 这里可以使用Metaplex等服务来获取代币元数据
      // 暂时返回null，可以后续集成元数据服务
      return null;
    } catch (error) {
      logger.debug(`Error fetching metadata for ${mintAddress}:`, error);
      return null;
    }
  }

  /**
   * 检查连接状态
   */
  async checkConnection(): Promise<boolean> {
    try {
      const version = await this.connection.getVersion();
      logger.debug(`Connected to Solana RPC, version: ${version['solana-core']}`);
      return true;
    } catch (error) {
      logger.error("RPC connection failed:", error);
      return false;
    }
  }
}
