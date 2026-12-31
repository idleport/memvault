# memvault

跨 Agent、跨项目的长期记忆：**记忆本体是 Obsidian 里的纯 Markdown**，CLI 负责读写，DeepSeek Harness 插件提供左侧栏入口；配合项目根 `AGENTS.md`，在会话开始时自动注入热层记忆。

> 当前阶段：CLI 全链路可用；DSH 插件已能加载（左侧栏「记忆」入口 + 主面板占位页 + `memory_status` 工具），记忆自动注入与面板读取记忆数据仍在后续迭代。

## 特性

- **手动写**：只有用户明确说「记一下」时才写入，插件和 CLI 都不会自动写。
- **热 / 冷分层**：`hot.md` 每次会话自动注入；其余记忆放按类型分目录的 Markdown 里，按需 `mem search` 检索。
- **纯 Markdown**：可在 Obsidian 中直接查看、编辑、双链。
- **零运行时依赖**：CLI 只用 Node 标准库。
- **插件客户端用 JSX**：esbuild 转译，React 复用宿主提供的那一份。

## 安装

要求 Node.js >= 20.3 与 npm。

```bash
cd /path/to/memvault
npm install
npm run build           # 编译 CLI（tsc → dist/）
npm run build:client    # 编译插件的 React JSX（esbuild → plugins/dsh-memvault/client/client.js）
npm link                # 把 mem 命令放到 PATH（或 npm install -g .）
mem                     # 查看帮助
```

不想 `npm link` 时，也可以直接用 `node dist/mem.js <命令>`。

## 快速开始

```bash
mem add --type decision --title "用纯关键词检索起步" \
  --body "第一版用全文子串匹配，暂不引入向量库。" --tags memvault,storage

mem search "检索"
mem hot
mem list
mem lint
```

## CLI

| 命令 | 作用 |
|---|---|
| `mem add --type <type> --title "..." --body "..." [--tags a,b] [--status proposed]` | 手动写入一条记忆，自动生成 frontmatter 与 id |
| `mem search "关键词" [--type decision] [--limit 8]` | 在冷层记忆里做关键词全文检索 |
| `mem hot` | 读取热层 `hot.md`，供会话开始自动注入 |
| `mem list [--type decision]` | 列出记忆索引 |
| `mem lint` | 检查热层超限、已过期、缺字段（只报告，不改文件） |

`--type` 取值：`decision`（决策）、`pitfall`（踩坑）、`convention`（约定）、`doc`（文档）、`daily`（会话日志）。

## 配置

项目根的 `memvault.config.json`：

```json
{
  "vaultDir": "vault",
  "hotFile": "hot.md",
  "hotCapacity": 9000,
  "hotArchiveFile": "docs/hot-archive.md",
  "search": {
    "defaultLimit": 8,
    "caseSensitive": false
  },
  "types": {
    "decision": "decisions",
    "pitfall": "pitfalls",
    "convention": "conventions",
    "doc": "docs",
    "daily": "daily"
  }
}
```

优先级：`MEMVAULT_DIR` 环境变量 > 配置文件里的 `vaultDir` > 默认 `vault/`。如果记忆库放在已有的 Obsidian 库，把 `vaultDir` 改成该库的绝对路径，或设置 `MEMVAULT_DIR`。

## 记忆库结构

```
vault/
├── hot.md          # 热层：每次会话自动注入（上限 9000 字符）
├── decisions/      # 决策
├── pitfalls/       # 踩坑
├── conventions/    # 约定
├── docs/           # 文档、热层归档
└── daily/          # 会话日志
```

每条记忆是一个 `.md` 文件，frontmatter 字段固定：

```yaml
---
id: dec-<uuid>       # 稳定身份，改标题不改 id
type: decision       # decision | pitfall | convention | doc | daily
title: 用纯关键词检索起步
status: proposed     # proposed | accepted | superseded | archived
created: 2026-12-30
tags: [memvault, storage]
---
```

`review_after`（过期复核日期）、`supersedes` / `superseded_by`（取代关系）是可选的扩展字段。设计约定是**一条事实一个文件、不删除原文、结论变化写新文件并标记 `superseded`**。

## 与 Obsidian 一起用

- 直接把 `vault/` 作为 Obsidian 库打开，或把 `vaultDir` 指向现有库。
- `vault/` 已在 `.gitignore` 中：**私人记忆库不会进入代码仓库**，版本管理请依赖 Obsidian 同步或独立的私有仓库。
- 建议在 Obsidian 里只读查看、按需手动编辑，避免和 CLI 同时改同一文件造成冲突。

## DeepSeek Harness 插件

插件位于 `plugins/dsh-memvault/`，是一个标准 DSH bundle 插件：

```bash
dsh plugin --profile web add link:/abs/path/to/memvault/plugins/dsh-memvault
# 重启 DSH 后验证
dsh web --dump-config | grep memvault
```

当前功能：

- 左侧栏「记忆」入口，点击切到主面板（当前为占位页：标题 + 加载状态说明）。
- Host 侧提供 `memory_status` 工具，返回插件加载状态。

后续待接：会话开始自动注入热层、主面板读取 `vault/` 记忆数据、记忆读写的插件工具。

插件客户端是 JSX 源码，修改后需要重新编译：

```bash
# 改 plugins/dsh-memvault/client/src/index.jsx
npm run build:client
```

产物 `plugins/dsh-memvault/client/client.js` 保持 DSH 需要的 `window.__ModuleLoader__.load` + `factory(require)` 形态，React 通过宿主的 `require('react')` 取得，不打包 React。

## 目录结构

```
memvault/
├── src/                          # CLI 源码（TS）
├── scripts/build-client.mjs      # 插件 JSX 构建脚本
├── plugins/dsh-memvault/         # DSH 插件
│   ├── index.js                  # Host 入口（memory_status 工具）
│   ├── client/src/index.jsx      # 客户端 JSX 源码
│   ├── client/client.js          # 客户端构建产物
│   ├── locale/ docs/ icon.svg
│   ├── cordis.patch.yml
│   └── package.json
├── vault/                        # 记忆库（git 忽略）
├── AGENTS.md                     # 会话开始自动注入热层的指令
├── memvault.config.json
├── tsconfig.json
└── package.json
```

## 开发

```bash
npm run build          # CLI：tsc -p tsconfig.json → dist/
npm run build:client   # 插件客户端：esbuild 转译 JSX
node dist/mem.js       # 直接运行编译后的 CLI
```

当前还没有自动化测试。

## 数据边界

- `vault/` 是私人记忆库，不入库。
- 写入是手动行为：`mem add` 由用户明确触发；插件不自动写。
- 不删除记忆文件：结论变化写新文件并标 `superseded`。
- 热层超过 9000 字符时 `mem lint` 会提示；自动归档函数已实现但尚未暴露为 CLI 子命令。

## 许可

MIT，见 [LICENSE](LICENSE)。
