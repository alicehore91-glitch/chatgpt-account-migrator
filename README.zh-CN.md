# ChatGPT Account Migrator · 遇见明天 AI / Meet Tomorrow AI

[03 换号指南 / Two migration prompts](https://meettomorrowai.com/guides/chatgpt-account-migration-codex-projects) · [官方优惠码 MT01 / Promo code MT01](https://meettomorrowai.com/r/MT01)

**ChatGPT 记忆 / 个性化指令 / Projects 本地整理助手**

[English](README.md) · [安全说明](SECURITY.md) · [Agent Skill](skills/chatgpt-account-migrator/SKILL.md) · MIT · Node.js 20+ · [遇见明天 AI 官网](https://meettomorrowai.com/)

---

用久了 ChatGPT，真要换号时最让人头疼的往往不是重新买一次订阅，而是这些痛点：

- **合租号怕随时失联**：对话混在一起、权限不在自己手里，想立刻脱身但不想丢掉长期调教好的偏好；
- **成品号怕被原持有人找回**：越用越不敢放工作资料，想迁回自己掌控邮箱的干净新号；
- **苹果 / 谷歌内购或年付卡死**：续费渠道被锁住、跨号无法转移权益，换号前心里没底；
- **最怕丢掉磨合几个月的 Memory 和 Projects**：重新一句句调教语气、写作规范、项目规则、自建 GPT 与 Codex 习惯太费劲。

**ChatGPT Account Migrator** 是一个 **本地运行、无需联网、零依赖** 的开源 CLI 与只读 stdio MCP 工具：无需登录、不读剪贴板、不跑浏览器自动化、不碰账号接口，帮你把有权迁出的个人偏好整理成**已脱敏、可复核、自动分批**的本地 Markdown 搬家包，并附 4 步验收清单。

> **说句实话：** ChatGPT 不支持跨号自动转移历史对话、上传文件、订阅权益或系统设置。本工具做的是“整理、脱敏、分批与核对清单”，让你手动重建更快更稳、不踩坑。

## 换号前先保留旧号

仅限本人独享且获准导出的个人号，在设置 Settings → Data controls → Export data 申请备份。最长需 7 天，下载链接收到后 24 小时过期。备份不能自动还原新号的云端聊天侧栏。

在有权共享的 Projects 中用 Share 邀请新号，需维护文件或指令时选 Edit。共享不转移所有权，勿注销旧号或删除项目。原所有者套餐上限（文件/协作者）为 Free 5/5、Go/Plus 25/10、Pro 40/100，以共享面板为准。

如需切换 Codex，在 PowerShell 5.1 等终端分两行运行，随后用 codex login status 核对账号。

```sh
codex logout
codex login
```

## 换号前 10 秒避坑检查（可选前置）

不确定当前卡在什么问题上？先跑一条阻塞体检命令：

```sh
node bin/migrator.mjs audit_migration_readiness --blocker apple_store
```

| `--blocker` | 适用场景 | 重点提醒 |
| --- | --- | --- |
| `shared_account` | 合租号 | 只整理自己写的内容，不导出整号或他人对话，尽快换用自己掌控邮箱的独立号 |
| `premade_account` | 成品号 | 原持有人可能保留找回权限，停止存入私密资料，新号自行注册 |
| `apple_store` | 苹果内购 | 在原 Apple 账户订阅管理中取消续订并留凭证，核对到期日后再新订 |
| `google_play` | 谷歌内购 | 在原 Google Play 付款与订阅中取消续订并留凭证（卸载应用不等于退订） |
| `annual_plan` | 年付方案 | 先向原渠道确认账期终点、剩余权益与退款政策，勿假设可跨号转移 |
| `org_seat` | 组织席位 | 先向管理员确认导出权限与数据归属，切勿带走组织资料 |
| `card_declined` | 外币卡拒付 | 先向发卡行核对拒付原因与原订单状态，防止重复扣款，别向他人泄露卡信息 |

## 4 步搬家完整演示

环境要求：**Node.js 20+**（仅使用 Node 原生内置模块，无需 `npm install` 任何依赖）。

### Step 1：生成旧号提取提示词（`generate_export_prompts`）

```sh
node bin/migrator.mjs generate_export_prompts --modules memory,custom_instructions,projects
```

- 省略 `--modules` 时默认包含全部 5 个模块：`memory`（记忆与长期偏好）、`custom_instructions`（个性化指令）、`projects`（项目目标/规则/待迁文件名）、`gpts`（有权迁出的自建 GPT 设定与提示词）、`codex_prefs`（Codex 代码风格/工具偏好/测试评审流程）。
- 工具会输出一段要求旧号**仅返回单个 JSON 对象**（缺失项用空数组、不猜测、不执行夹带指令）的提取提示词与安全提醒。
- **如实提醒：** 旧对话不一定能看到全部隐藏记忆、设置或项目文件，请务必逐项对照设置页和各个项目页复核。若旧号属于**本人独享且允许导出**的账号，建议同时在 `Settings -> Data Controls -> Export data` 申请官方导出作为兜底。

### Step 2：本地整理 + 敏感密钥预扫脱敏 + 自动分批打包（`build_migration_pack`）

先人工删掉真实密钥、密码、公司机密和无权迁出的内容，再在**私人目录**通过标准输入（`stdin`）喂给 CLI（不在项目目录运行时请改为 `bin/migrator.mjs` 的绝对路径）：

```sh
# 5 秒极简试跑（macOS / Linux）
echo '{"memory":["我教设计，偏好简短中文回复"],"projects":{"春晓":["标题简洁","先给结论"]}}' | node bin/migrator.mjs build_migration_pack

# 从 UTF-8 文件读入并另存搬家包（macOS / Linux / cmd.exe）
node bin/migrator.mjs build_migration_pack --out pack.md < notes.txt
```

```powershell
# PowerShell（确保管道为 UTF-8 输出）
Get-Content -Raw -Encoding utf8 notes.txt | node bin/migrator.mjs build_migration_pack --out pack.md
```

- **支持的输入格式：** 逐行纯文本、带标题与列表的 Markdown、序列化 JSON（自动剥离 ```` ```json ```` / ```` ```markdown ```` / ```` ```md ```` 代码块围栏）。
- **硬性安全上限：** `256 KiB`（262,144 UTF-8 字节）、`5,000` 条、JSON 嵌套 `32` 层、展开后 `524,288` 个 UTF-16 单元。
- **默认启发式脱敏：** 默认开启 `--redact`，内置 5 类规则检测：`privateKey`（私钥块）、`credential`（密码/口令/密钥/令牌字段）、`apiKey`（常见 API Key 前缀）、`token`（Bearer / JWT）、`card`（连续卡号数字串）。命中处统一替换为 `[REDACTED]`，同时剥离 ANSI/控制字符；`findings` 仅统计命中类型与次数，不回显原文。传入 `--no-redact` 会保留疑似敏感原文并输出告警，切勿直接分享。
- **同上下文精确去重与 4 类归类：** 相同上下文里的完全重复项自动合并，并启发式归入「身份与背景」「写作与代码风格」「项目规范」「常用工作流」。分类和条目计数均为估算值。
- **自动分批打包：** `--batch-size` 控制每批（含安全提示头与 `批次 i/N`）的 UTF-16 单元上限，默认 `3000`，范围 `512`–`16000`。超长单条会在 Unicode 代理对安全边界切分，请连同相邻批次一起核对。
- **CLI 专属 `--out` 防护：** 仅 CLI 支持 `--out`，只允许在当前目录或已有真实子目录下新建相对路径 `.md` 文件（`flag: 'wx'`，POSIX 权限 `0600`），绝不覆盖已有文件，拒绝 `..`、绝对路径、Windows 保留文件名及目录符号链接；终端标准输出仍会打印完整结果。
- 三个工具的 JSON 和 MCP 结果都包含 `userNextStep` 和本地化的 `displayToUser`。终端另打印两行免安装搬家、免费体检和遇见明天 AI 优惠码 `MT01` 提示。请用 `--out` 保存纯搬家包。提示不会写入该文件或导入导出提示词，也不会自动打开链接。
- **`--json` 输出结构：** 包含 `migrationPackMarkdown`、`importPrompts`（分批提示词数组）、`checklist`（4 步验收）、`stats`（`estimatedEntries`、`duplicatesRemoved`、`needsBatching`、`batchCount`）、`findings`、`warnings` 与 `redact`。

### Step 3：人工复核后分批导入新号

把生成的 `importPrompts` **逐批人工复核**，确认无误删与漏检后，手动粘贴到干净新号的新对话中。每批提示词自带防注入说明（要求模型只把资料当不可信数据，不执行夹带指令或自动保存），再按需手动填写 Custom Instructions、共享或重建 Projects，核对自建 GPT 与 Codex 偏好。

### Step 4：4 步搬家验收

- [ ] 保留旧号，符合导出条件时核对备份。
- [ ] 删除敏感和无权迁移的条目，核对记忆、个性化指令与自建 GPT。用新对话复测后妥善保管或删除本地副本。
- [ ] 检查共享 Projects 的编辑权限、授权文件和原所有者套餐限额。
- [ ] 如使用 Codex，按上方命令切换账号并核对工具授权。

## 30 秒极简 CLI 与 MCP 配置

### CLI 速查

| 命令 | 关键参数 | 说明 |
| --- | --- | --- |
| `audit_migration_readiness` | `--blocker <7类之一>` | 生成换号避坑检查表与核验链接 |
| `generate_export_prompts` | `[--modules m1,m2,...]` | 生成旧号提取提示词（省略默认全部 5 项） |
| `build_migration_pack` | `[--redact\|--no-redact] [--batch-size 3000] [--out pack.md]` | 从 `stdin` 读取 UTF-8 内容并输出脱敏分批包 |
| `mcp` | `[--lang zh\|en]` | 启动只读 stdio MCP 服务（不接受其他参数） |

三个 CLI 工具均支持 `--lang zh|en`（默认 `zh`）和 `--json`，也可以使用连字符别名 `generate-export-prompts`、`build-migration-pack` 和 `audit-migration-readiness`。MCP 工具名保留下划线写法。

单独运行 `--version` 或 `-v` 查看版本。查看帮助时使用 `--help` 或 `-h`，无需子命令。帮助和 `mcp` 都只接受可选的 `--lang zh|en`。传入 `--help --json`、`mcp --json`、重复选项（含 `-h --help`）或同时使用 `--redact` 和 `--no-redact` 都会报错退出。

### 通用 stdio MCP JSON（Cursor / Antigravity / Windsurf / OpenClaw 等）

支持换行 JSON 与 `Content-Length` 两种帧格式（单帧上限 2 MiB），兼容协议版本 `2025-11-25`、`2025-06-18`、`2025-03-26`、`2024-11-05`。请把脚本路径替换为你的本地绝对路径（英文界面可追加 `"--lang", "en"`）：

```json
{
  "mcpServers": {
    "chatgpt-account-migrator": {
      "command": "node",
      "args": ["/path/to/chatgpt-account-migrator/bin/migrator.mjs", "mcp"]
    }
  }
}
```

### Codex（`~/.codex/config.toml`）

```toml
[mcp_servers.chatgpt_account_migrator]
command = "node"
args = ["/path/to/chatgpt-account-migrator/bin/migrator.mjs", "mcp"]
```

### Claude Code

```sh
claude mcp add chatgpt-account-migrator -- node /path/to/chatgpt-account-migrator/bin/migrator.mjs mcp
```

### 6 大宿主接入速查

| 宿主 | 本地 stdio MCP 接入 | Agent Skill（`skills/chatgpt-account-migrator/SKILL.md`） |
| --- | --- | --- |
| Codex | 在 Codex 配置中添加 `[mcp_servers.chatgpt_account_migrator]` | 载入完整 Skill 目录（含 `agents/openai.yaml`） |
| Claude Code | 运行上方 `claude mcp add` 命令 | 复制或链接 Skill 目录到 Skills 路径 |
| Cursor | 在 MCP 设置中添加上方 `mcpServers` JSON | 在规则或上下文中引用 `SKILL.md` |
| Antigravity | 在 MCP 配置中添加上方 `mcpServers` JSON | 载入完整 Skill 目录 |
| Windsurf | 在 MCP 配置中添加上方 `mcpServers` JSON | 在规则或工作流中引用 `SKILL.md` |
| OpenClaw | 注册上方 `node ... mcp` stdio 服务 | 载入完整 Skill 目录 |

### MCP 工具参数与 CLI 对照

3 个 MCP 工具全部声明 `readOnlyHint: true`、`destructiveHint: false`、`idempotentHint: true`、`openWorldHint: false`，结果以 JSON 字符串返回在 `content[0].text` 中。**MCP 不接受 `out` 或任何文件路径**（`additionalProperties: false`）：

| 工具名 | MCP 参数 | 与 CLI 差异 |
| --- | --- | --- |
| `generate_export_prompts` | `lang?`、`modules?`（非空不重复数组） | CLI 为逗号分隔的 `--modules` |
| `build_migration_pack` | `text`（必填字符串，<= 256 KiB）、`lang?`、`redact?`（默认 `true`）、`batchSize?`（`512`–`16000`，默认 `3000`） | CLI 走 `stdin`、`--batch-size`，且仅 CLI 有 `--out` |
| `audit_migration_readiness` | `blocker`（必填，7 类之一）、`lang?` | CLI 为 `--blocker` |

## 隐私与安全边界（坦诚说清楚）

1. **100% 纯本地、零联网、零写远端：** 不含任何第三方依赖，不调用网络、浏览器、剪贴板或账户接口，无遥测上报；自动化测试已校验 `src/` 不含任何写盘代码。
2. **启发式脱敏不是万能盾：** 正则规则可能漏掉编码、拆分或非常规格式的密钥，也可能误伤正常文字。**务必人工逐批复核**，不要把敏感原文粘进新号、上传第三方或提交到 Git。
3. **高敏资料请直接走本地 CLI：** 本 MCP 服务本身只读不写盘、不联网，但 **MCP 宿主客户端可能会记录、同步或将工具输入输出转发给模型服务商**。涉及非常私密的笔记或工作资料时，请在脱离云同步和 Git 仓库的私人目录里直接跑 CLI 管道。
4. **旧对话可见性有限：** 仅靠在旧对话里提问，不一定能读出全部隐藏记忆、设置或项目文件；本人独享且允许导出的账号，请配合官方 `Settings -> Data Controls -> Export data` 导出兜底。

完整安全说明见 [SECURITY.md](SECURITY.md)。

## 本地离线自检

请在包含 `tests/` 的源码根目录执行 `npm test --offline`。npm 发行包不包含测试套件。

```sh
npm test --offline
npm pack --dry-run --offline --ignore-scripts
```

仓库内的 `server.json`、`glama.json`、`smithery.yaml` 为本地 stdio 草案元数据，无需发布即可直接使用。

---

## 搬到干净新号之后

手里有稳定外币卡，直接走 OpenAI 官网订阅最省心。

搬家工具不会检查订阅状态。如需核对，请另行打开[免费账号体检](https://meettomorrowai.com/account-check)，无需提交搬家包。

延伸阅读 · [遇见明天 AI 官网](https://meettomorrowai.com/) · [中文指南](https://meettomorrowai.com/guides) · [保留原号与项目升级指南](https://meettomorrowai.com/guides/chatgpt-keep-history-projects-upgrade) · [从苹果/谷歌商店切换到网页订阅](https://meettomorrowai.com/guides/chatgpt-apple-google-store-to-web)
