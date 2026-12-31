/**
 * memvault 路径与常量，全部来自配置（memvault.config.json + 环境变量）。
 * 记忆根目录默认指向项目内的 vault/，可由配置或 MEMVAULT_DIR 覆盖到任意 Obsidian 库路径。
 */

import path from 'node:path';
import fs from 'node:fs';
import { loadConfig, type MemvaultConfig } from './config.ts';

/** 透出配置类型，供 cli.ts 从本模块导入。 */
export type { MemvaultConfig } from './config.ts';

/** 记忆类型 -> 目标子目录（来自配置）。 */
export type TypeDirs = MemvaultConfig['types'];

/**
 * 解析记忆根目录。
 * 优先读配置（受 MEMVAULT_DIR 环境变量覆盖），返回绝对路径并确保目录存在。
 */
export function resolveVaultDir(cwd = process.cwd()): string {
  const cfg = loadConfig(cwd);
  const abs = path.resolve(cwd, cfg.vaultDir);
  fs.mkdirSync(abs, { recursive: true });
  // 确保各类型子目录存在
  for (const dir of Object.values(cfg.types)) {
    fs.mkdirSync(path.join(abs, dir), { recursive: true });
  }
  fs.mkdirSync(path.join(abs, 'docs'), { recursive: true });
  return abs;
}

/** 加载完整配置（供 cli 使用）。 */
export function getConfig(cwd = process.cwd()): MemvaultConfig {
  return loadConfig(cwd);
}
