/**
 * 记忆 frontmatter 解析与生成。
 * 字段固定，id 是身份，标题与日期不是身份。
 */

import { randomUUID } from 'node:crypto';

export type MemType = 'decision' | 'pitfall' | 'convention' | 'doc' | 'daily' | 'hot';
export type MemStatus = 'proposed' | 'accepted' | 'superseded' | 'archived';

export interface MemFrontmatter {
  id: string;
  type: MemType;
  title: string;
  status: MemStatus;
  created: string;
  tags?: string[];
  review_after?: string;
  supersedes?: string;
  superseded_by?: string;
}

const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** 解析一段文本的 frontmatter 与正文。 */
export function parseFrontmatter(text: string): { fm: MemFrontmatter | null; body: string } {
  const m = text.match(FM_RE);
  if (!m) return { fm: null, body: text };
  const raw = m[1];
  const body = text.slice(m[0].length);
  const fm = parseYamlSimple(raw);
  return { fm: fm as unknown as MemFrontmatter | null, body };
}

/**
 * 极简 YAML 子集解析：只处理扁平键值、字符串数组、标量。
 * 不引入第三方依赖，够 frontmatter 用。
 */
function parseYamlSimple(raw: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const val = kv[2].trim();
    if (val === '') {
      out[key] = [];
      continue;
    }
    // 数组形式：[a, b, c]
    if (val.startsWith('[') && val.endsWith(']')) {
      const items = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
      out[key] = items;
      continue;
    }
    // 去掉包裹引号
    out[key] = val.replace(/^["']|["']$/g, '');
  }
  return out;
}

/** 生成 frontmatter 文本块。 */
export function buildFrontmatter(fm: MemFrontmatter): string {
  const lines = [
    '---',
    `id: ${fm.id}`,
    `type: ${fm.type}`,
    `title: ${fm.title}`,
    `status: ${fm.status}`,
    `created: ${fm.created}`,
  ];
  if (fm.tags && fm.tags.length > 0) {
    lines.push(`tags: [${fm.tags.join(', ')}]`);
  }
  if (fm.review_after) lines.push(`review_after: ${fm.review_after}`);
  if (fm.supersedes) lines.push(`supersedes: ${fm.supersedes}`);
  if (fm.superseded_by) lines.push(`superseded_by: ${fm.superseded_by}`);
  lines.push('---');
  return lines.join('\n');
}

/** 生成新记忆 id，形如 dec-<uuid>。 */
export function newId(type: MemType): string {
  const prefix =
    type === 'decision' ? 'dec' :
    type === 'pitfall' ? 'pit' :
    type === 'convention' ? 'con' :
    type === 'doc' ? 'doc' :
    type === 'daily' ? 'log' : 'hot';
  return `${prefix}-${randomUUID()}`;
}

/** 当前日期 YYYY-MM-DD（本地时区）。 */
export function today(): string {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

/** 把正文与 frontmatter 拼成完整文件内容。 */
export function assembleFile(fm: MemFrontmatter, body: string): string {
  const bodyText = body.replace(/^\n+/, '').trimEnd();
  return `${buildFrontmatter(fm)}\n\n${bodyText}\n`;
}
