#!/usr/bin/env node
/**
 * memvault CLI 入口。
 * 编译后由 package.json 的 bin 指向 dist/mem.js。
 */
import { run } from './cli.ts';

try {
  const output = run(process.argv.slice(2));
  process.stdout.write(output + '\n');
} catch (err) {
  process.stderr.write(`memvault 错误：${(err as Error).message}\n`);
  process.exit(1);
}
