# Pump.fun Meme Bot

一个可配置的TypeScript机器人，用于轮询Pump.fun上新创建的meme代币，过滤并保存到本地SQLite数据库。现在支持直接从Solana主网合约获取数据！

## 功能特点

- 🚀 支持Solana主网和测试网
- 🔗 **新功能**：直接从区块链合约获取数据
- 💾 本地SQLite数据库存储
- 🧹 自动清理超过5小时的币信息
- 🔍 可配置的过滤条件
- 📊 命令行工具查看数据
- ⚡ 高性能RPC连接
- 🔄 API和合约双数据源支持

## 快速开始

1. 安装依赖：

```bash
npm install
```

2. 配置环境变量 `.env`:

```ini
# 网络配置
NETWORK=mainnet

# 数据源配置 - 选择 "contract" 使用区块链合约，"api" 使用API
DATA_SOURCE=contract

# Solana RPC端点（合约模式必需）
MAINNET_RPC=https://api.zan.top/node/v1/solana/mainnet/your_api_key_here
DEVNET_RPC=https://api.zan.top/node/v1/solana/devnet/your_api_key_here

# Pump.fun合约地址（主网）
PUMPFUN_CONTRACT_ADDRESS=6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P

# API端点（备用，当合约访问失败时使用）
PUMPFUN_API_BASE_MAINNET=https://frontend-api.pump.fun
PUMPFUN_API_BASE_DEVNET=https://devnet-api.pump.fun

# 轮询设置
POLL_INTERVAL_MS=10000
CLEANUP_INTERVAL_HOURS=5
DATABASE_PATH=./data/meme_tokens.db

# 可选过滤器 - 根据需要取消注释并设置值
# FILTER_MIN_MCAP_USD=1000
# FILTER_MIN_LIQ_USD=500
# FILTER_NAME_INCLUDES=doge,cat,pepe
# FILTER_SYMBOL_INCLUDES=PUMP,MEME
```

3. 编译并运行：

```bash
npm run build
npm start
```

或者在开发模式下运行（热重载）：

```bash
npm run dev
```

## 数据库管理

使用内置CLI工具管理存储的meme币数据：

```bash
# 查看所有存储的代币
npm run cli list

# 查看代币总数
npm run cli count

# 手动运行清理（删除超过5小时的代币）
npm run cli cleanup

# 显示帮助
npm run cli help
```

## 过滤机制

通过环境变量配置过滤条件，机器人获取最新代币并应用过滤管道：

- `FILTER_MIN_MCAP_USD`: 最小市值（美元）
- `FILTER_MIN_LIQ_USD`: 最小流动性（美元）
- `FILTER_NAME_INCLUDES`: 名称中必须包含的关键词（逗号分隔）
- `FILTER_SYMBOL_INCLUDES`: 符号中必须包含的关键词（逗号分隔）

## 自动清理

- 默认每小时运行一次清理程序
- 删除创建时间超过5小时的代币信息
- 可通过 `CLEANUP_INTERVAL_HOURS` 配置清理间隔

## 数据库结构

SQLite数据库包含以下字段：
- `address`: 代币地址（主键）
- `name`: 代币名称
- `symbol`: 代币符号
- `description`: 描述
- `image_url`: 图片URL
- `market_cap_usd`: 市值（美元）
- `liquidity_usd`: 流动性（美元）
- `creator`: 创建者地址
- `created_at`: 创建时间
- `updated_at`: 更新时间
- `raw_data`: 原始数据（JSON）

## 合约集成

现在支持直接从Solana主网的pump.fun智能合约获取数据：

- **合约地址**: `6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P`
- **实时数据**: 直接从区块链获取代币信息
- **更高准确性**: 获取最新的代币数据
- **备用支持**: RPC连接失败时自动回退到API模式

### 合约模式的优势：
- 无API速率限制
- 实时区块链数据
- 更全面的代币信息
- 更好的可靠性

### 数据源选择：

#### 合约模式（推荐）
```ini
DATA_SOURCE=contract
MAINNET_RPC=https://your-solana-rpc-endpoint
```
- 直接从Solana区块链获取数据
- 更可靠和实时
- 需要Solana RPC访问权限

#### API模式（备用）
```ini
DATA_SOURCE=api
PUMPFUN_API_BASE_MAINNET=https://frontend-api.pump.fun
```
- 使用pump.fun的前端API
- 可能有速率限制
- 设置更简单

## 注意事项

- **合约模式**: 需要可靠的Solana RPC端点访问权限
- Pump.fun API端点未正式文档化，可能会发生变化
- 此机器人目前仅用于观察和数据收集。交易功能未实现，你可以使用 `@solana/web3.js` 根据你的策略扩展
- 合约模式提供更稳定的数据获取，推荐用于生产环境

## 脚本命令

- `npm run dev`: 使用nodemon和ts-node启动开发模式
- `npm run build`: 编译到 `dist` 目录
- `npm start`: 运行编译后的机器人
- `npm run cli <command>`: 运行数据库管理工具

## 数据目录

- 数据库文件默认保存在 `./data/meme_tokens.db`
- 目录会自动创建
- 可通过 `DATABASE_PATH` 环境变量自定义路径