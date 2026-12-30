/**
 * memvault CLI 命令实现。
 * 核心原语：add（手动写）、search（按需查）、hot（读热层注入）。
 * 辅助：list、lint。
 * 全部零第三方依赖，仅用 Node 标准库；配置来自 memvault.config.json + 环境变量。
 */

import fs from 'node:fs';
import path from 'node:path';
import { resolveVaultDir, getConfig, type MemvaultConfig } from './paths.ts';
import {
  parseFrontmatter,
  buildFrontmatter,
  newId,
  today,
  assembleFile,
  type MemType,
  type MemStatus,
} from './frontmatter.ts';

interface Args {
  positional: string[];
  flags: Record<string, string | boolean>;
}

/** 解析命令行参数：--flag value / --flag（布尔）。 */
function parseArgs(argv: string[]): Args {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function readVaultFile(vault: string, rel: string): string {
  return fs.readFileSync(path.join(vault, rel), 'utf8');
}

function writeVaultFile(vault: string, rel: string, content: string): void {
  const full = path.join(vault, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

/** 列出某类型目录下所有 .md 文件（相对路径）。 */
function listByType(vault: string, type: MemType, cfg: MemvaultConfig): string[] {
  const dir = cfg.types[type];
  const abs = path.join(vault, dir);
  if (!fs.existsSync(abs)) return [];
  return fs
    .readdirSync(abs)
    .filter((f) => f.endsWith('.md'))
    .map((f) => dir + '/' + f)
    .sort();
}

/**
 * mem add：手动写入一条记忆。
 * 用法：mem add --type decision --title "..." --body "..." [--tags a,b] [--status accepted]
 */
function cmdAdd(vault: string, args: Args, cfg: MemvaultConfig): string {
  const type = String(args.flags.type ?? '') as MemType;
  const validTypes = Object.keys(cfg.types);
  if (!validTypes.includes(type)) {
    return '错误：--type 必须是 ' + validTypes.join('/') + ' 之一。';
  }
  const title = String(args.flags.title ?? '').trim();
  if (!title) return '错误：--title 不能为空。';
  const body = String(args.flags.body ?? '').trim();
  if (!body) return '错误：--body 不能为空。';
  const status = String(args.flags.status ?? 'proposed') as MemStatus;
  const tags = String(args.flags.tags ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const id = newId(type);
  const file = assembleFile(
    { id, type, title, status, created: today(), tags: tags.length ? tags : undefined },
    body,
  );
  // 文件名：标题清理后作为文件名，中文保留
  const safeName = title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
  const rel = cfg.types[type] + '/' + safeName + '.md';
  writeVaultFile(vault, rel, file);
  return '已写入：' + rel + '\nid: ' + id;
}

/**
 * mem search：关键词全文检索冷层。
 * 用法：mem search "关键词" [--type decision] [--limit 8]
 */
function cmdSearch(vault: string, args: Args, cfg: MemvaultConfig): string {
  const query = args.positional.join(' ').trim();
  if (!query) return '错误：检索关键词不能为空。用法：mem search "关键词"';
  const typeFilter = args.flags.type ? String(args.flags.type) : null;
  const limit = Number(args.flags.limit ?? cfg.search.defaultLimit) || cfg.search.defaultLimit;

  const validTypes = Object.keys(cfg.types);
  const types = typeFilter && validTypes.includes(typeFilter) ? [typeFilter] : validTypes;
  const hits: string[] = [];
  const lower = query.toLowerCase();

  for (const t of types) {
    for (const rel of listByType(vault, t as MemType, cfg)) {
      const text = readVaultFile(vault, rel);
      const { fm, body } = parseFrontmatter(text);
      const haystack = (fm?.title ?? '') + '\n' + body;
      const hayLower = cfg.search.caseSensitive ? haystack : haystack.toLowerCase();
      const queryLower = cfg.search.caseSensitive ? query : query.toLowerCase();
      if (hayLower.includes(queryLower)) {
        const preview = body.replace(/\s+/g, ' ').trim().slice(0, 120);
        hits.push(rel + '\n  title: ' + (fm?.title ?? '(无)') + '\n  ' + preview);
        if (hits.length >= limit) break;
      }
    }
    if (hits.length >= limit) break;
  }

  if (hits.length === 0) return '未找到匹配「' + query + '」的记忆。';
  return '匹配「' + query + '」，共 ' + hits.length + ' 条：\n\n' + hits.join('\n\n');
}

/**
 * mem hot：读热层，供会话开始自动注入。
 * 用法：mem hot
 */
function cmdHot(vault: string, cfg: MemvaultConfig): string {
  const hotPath = path.join(vault, cfg.hotFile);
  if (!fs.existsSync(hotPath)) return '（热层为空，无记忆可注入）';
  const text = readVaultFile(vault, cfg.hotFile);
  // 去掉 CLI 横幅等非正文，保留用户可读内容
  return text.trim();
}

/**
 * mem list：列出记忆索引。
 * 用法：mem list [--type decision]
 */
function cmdList(vault: string, args: Args, cfg: MemvaultConfig): string {
  const typeFilter = args.flags.type ? String(args.flags.type) : null;
  const validTypes = Object.keys(cfg.types);
  const types = typeFilter && validTypes.includes(typeFilter) ? [typeFilter] : validTypes;
  const lines: string[] = ['记忆索引：'];
  for (const t of types) {
    const files = listByType(vault, t as MemType, cfg);
    lines.push('\n[' + t + '] ' + files.length + ' 条');
    for (const rel of files) {
      const { fm } = parseFrontmatter(readVaultFile(vault, rel));
      lines.push('  ' + rel + ' — ' + (fm?.title ?? '(无标题)') + ' [' + (fm?.status ?? '?') + ']');
    }
  }
  return lines.join('\n');
}

/**
 * mem lint：检查热层超限、过期、缺字段，只报告不改。
 * 用法：mem lint
 */
function cmdLint(vault: string, cfg: MemvaultConfig): string {
  const findings: string[] = [];
  // 热层容量
  const hotPath = path.join(vault, cfg.hotFile);
  if (fs.existsSync(hotPath)) {
    const len = fs.statSync(hotPath).size;
    if (len > cfg.hotCapacity) {
      findings.push('热层超限：' + cfg.hotFile + ' 为 ' + len + ' 字符，超过上限 ' + cfg.hotCapacity + '，建议归档。');
    }
  }
  // 过期
  const todayStr = today();
  for (const t of Object.keys(cfg.types)) {
    for (const rel of listByType(vault, t as MemType, cfg)) {
      const { fm } = parseFrontmatter(readVaultFile(vault, rel));
      if (fm?.review_after && fm.review_after < todayStr) {
        findings.push('已过期：' + rel + '（review_after ' + fm.review_after + '）');
      }
      if (!fm?.id || !fm?.title) {
        findings.push('缺字段：' + rel + '（缺 id 或 title）');
      }
    }
  }
  return findings.length ? 'lint 发现 ' + findings.length + ' 项：\n- ' + findings.join('\n- ') : 'lint 通过，未发现问题。';
}

/** 主入口：按子命令分发。 */
export function run(argv: string[]): string {
  const [sub, ...rest] = argv;
  const cfg = getConfig();
  const vault = resolveVaultDir();
  const args = parseArgs(rest);

  switch (sub) {
    case 'add':
      return cmdAdd(vault, args, cfg);
    case 'search':
      return cmdSearch(vault, args, cfg);
    case 'hot':
      return cmdHot(vault, cfg);
    case 'list':
      return cmdList(vault, args, cfg);
    case 'lint':
      return cmdLint(vault, cfg);
    default:
      return [
        'memvault — 跨 Agent 通用记忆（Obsidian Markdown 存储）',
        '',
        '用法：',
        '  mem add --type <decision|pitfall|convention|doc> --title "..." --body "..." [--tags a,b]',
        '  mem search "关键词" [--type decision] [--limit 8]',
        '  mem hot            # 读热层，供自动注入',
        '  mem list [--type decision]',
        '  mem lint           # 检查超限/过期/缺字段，只报告',
      ].join('\n');
  }
}

/** 保留：热层归档辅助（超限时调用，当前由用户手动触发或后续扩展）。 */
export function archiveHot(vault: string, cfg: MemvaultConfig): string {
  const hotPath = path.join(vault, cfg.hotFile);
  if (!fs.existsSync(hotPath)) return '热层为空，无需归档。';
  const text = readVaultFile(vault, cfg.hotFile);
  writeVaultFile(vault, cfg.hotArchiveFile, text + '\n\n<!-- 归档于 ' + today() + ' -->\n');
  writeVaultFile(vault, cfg.hotFile, '（热层已归档，等待新内容）\n');
  return '已归档热层到 ' + cfg.hotArchiveFile;
}

/** 供 frontmatter 复用的 buildFrontmatter 透出（测试用）。 */
export { buildFrontmatter, parseFrontmatter, assembleFile };
