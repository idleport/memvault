/**
 * memvault 配置加载。
 * 优先级：环境变量 > memvault.config.json > 内置默认值。
 * 配置文件位于项目根，可由用户直接编辑。
 */

import fs from 'node:fs';
import path from 'node:path';

/** 内置默认配置。 */
const DEFAULTS = {
  vaultDir: 'vault',
  hotFile: 'hot.md',
  hotCapacity: 9000,
  hotArchiveFile: 'docs/hot-archive.md',
  search: { defaultLimit: 8, caseSensitive: false },
  types: {
    decision: 'decisions',
    pitfall: 'pitfalls',
    convention: 'conventions',
    doc: 'docs',
    daily: 'daily',
  },
};

export interface MemvaultConfig {
  vaultDir: string;
  hotFile: string;
  hotCapacity: number;
  hotArchiveFile: string;
  search: { defaultLimit: number; caseSensitive: boolean };
  types: Record<string, string>;
}

/** 配置文件路径（项目根 memvault.config.json）。 */
export function configPath(cwd = process.cwd()): string {
  return path.join(cwd, 'memvault.config.json');
}

/**
 * 加载配置。
 * 1. 读 memvault.config.json，与默认值合并；
 * 2. 环境变量覆盖关键项（MEMVAULT_DIR 覆盖 vaultDir）。
 */
export function loadConfig(cwd = process.cwd()): MemvaultConfig {
  let fileConfig: Partial<MemvaultConfig> = {};
  const cfgFile = configPath(cwd);
  if (fs.existsSync(cfgFile)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(cfgFile, 'utf8')) as Partial<MemvaultConfig>;
    } catch (e) {
      throw new Error(
        `memvault.config.json 解析失败（${(e as Error).message}）。请检查 JSON 格式。`,
      );
    }
  }

  const merged: MemvaultConfig = {
    vaultDir: fileConfig.vaultDir ?? DEFAULTS.vaultDir,
    hotFile: fileConfig.hotFile ?? DEFAULTS.hotFile,
    hotCapacity: fileConfig.hotCapacity ?? DEFAULTS.hotCapacity,
    hotArchiveFile: fileConfig.hotArchiveFile ?? DEFAULTS.hotArchiveFile,
    search: {
      defaultLimit: fileConfig.search?.defaultLimit ?? DEFAULTS.search.defaultLimit,
      caseSensitive: fileConfig.search?.caseSensitive ?? DEFAULTS.search.caseSensitive,
    },
    types: fileConfig.types ?? DEFAULTS.types,
  };

  // 环境变量覆盖
  const envVault = process.env.MEMVAULT_DIR?.trim();
  if (envVault && envVault.length > 0) {
    merged.vaultDir = envVault;
  }
  return merged;
}
