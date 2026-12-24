# ChatGPT Account Migrator · 遇见明天 AI / Meet Tomorrow AI

[03 换号指南 / Two migration prompts](https://meettomorrowai.com/guides/chatgpt-account-migration-codex-projects) · [官方优惠码 MT01 / Promo code MT01](https://meettomorrowai.com/r/MT01)

本地运行、无需联网、零依赖的 MIT 开源工具（Node.js 20+ CLI & 只读 stdio MCP Server），帮从合租号、成品号或苹果/谷歌内购锁死中脱身的用户安全换号。
4 步完成 ChatGPT 记忆（Memory）、个性化指令（Custom Instructions）、Projects 规范、自建 GPT 与 Codex 偏好的提取、敏感密钥预扫脱敏、自动分批打包与逐项验收。
👉 **[完整中文文档 README.zh-CN.md](README.zh-CN.md)** · **[遇见明天 AI 官网](https://meettomorrowai.com/)** · **[免费账号体检](https://meettomorrowai.com/account-check)**

---

Switching ChatGPT accounts should not mean losing months of tuned Memory, Custom Instructions, Projects rules, custom GPT prompts, and Codex preferences. **ChatGPT Account Migrator** turns what you choose to bring over into a sanitized, batched local Markdown pack and a four-step verification checklist—with zero runtime dependencies, zero network calls, no browser automation, no clipboard access, and no account login.

> **Honest scope:** ChatGPT does not automatically transfer conversation history, uploaded files, subscriptions, or settings between accounts. This tool prepares structured prompts and local review packs so you can rebuild what matters manually and safely.

## Before switching personal accounts

Only for an eligible, unshared personal account, request a backup in Settings → Data controls → Export data. Allow up to 7 days. The link expires 24 hours after receipt. An export cannot automatically restore the cloud chat sidebar in another account.

For Projects you may share, invite the new account via Share. Select Edit to maintain files or instructions. Sharing does not transfer ownership. Keep the project and old account. Limits by original owner plan (files/collaborators) are Free 5/5, Go/Plus 25/10 and Pro 40/100. Check the sharing panel.

To switch Codex accounts, run these on separate lines in PowerShell 5.1 or other terminals. Then verify with codex login status.

```sh
codex logout
codex login
```

## Quick Start (4-Step Migration)

Requirements: **Node.js 20+** (built-in modules only; run directly from the package directory or install globally).

### Optional pre-check: audit your migration blocker

```sh
node bin/migrator.mjs audit_migration_readiness --blocker apple_store --lang en
```

Supported `--blocker` values: `shared_account`, `premade_account`, `apple_store`, `google_play`, `annual_plan`, `org_seat`, `card_declined`.

### Step 1 — Generate export prompts for your old account

```sh
node bin/migrator.mjs generate_export_prompts --modules memory,custom_instructions,projects --lang en
```

Omit `--modules` to include all five supported topics: `memory`, `custom_instructions`, `projects`, `gpts`, and `codex_prefs`. Review the prompt before pasting it into your old chat. Because a single chat window may not see every hidden memory, instruction, or project file, cross-check Settings and each Project page manually. For a personal, unshared account eligible for export, back up via `Settings -> Data Controls -> Export data` as a fallback.

### Step 2 — Clean, mask, and batch locally via CLI

Delete real secrets, passwords, and unauthorized material first, then pipe UTF-8 notes into `build_migration_pack` from a private directory (use the absolute path to `bin/migrator.mjs` if running outside the package folder):

```sh
# 5-second inline demo (POSIX / macOS / Linux)
echo '{"memory":["Prefer concise replies"],"projects":{"Atlas":["Use short headings"]}}' | node bin/migrator.mjs build_migration_pack --lang en

# From a UTF-8 file (POSIX shell or cmd.exe)
node bin/migrator.mjs build_migration_pack --lang en --out pack.md < notes.txt
```

```powershell
# From a UTF-8 file (PowerShell with UTF-8 pipeline output)
Get-Content -Raw -Encoding utf8 notes.txt | node bin/migrator.mjs build_migration_pack --lang en --out pack.md
```

- **Accepted inputs:** plain text lines, Markdown headings and lists, or serialized JSON (fenced ```` ```json ```` / ```` ```markdown ```` / ```` ```md ```` blocks are unwrapped).
- **Hard limits:** `256 KiB` (262,144 UTF-8 bytes), `5,000` entries, `32` JSON nesting levels, and `524,288` expanded UTF-16 code units.
- **Masking (on by default):** `--redact` (default) scans five heuristic categories—`privateKey`, `credential`, `apiKey`, `token`, and `card`—replaces matches with `[REDACTED]`, strips ANSI/control characters, and reports match counts only in `findings`. Passing `--no-redact` leaves suspected secrets visible with a warning; never share unreviewed output.
- **Deduplication & bucketing:** exact duplicates within the same context collapse; items are heuristically grouped into `Identity and background`, `Writing and coding style`, `Project rules`, and `Common workflows`. Counts and categories are estimates.
- **Batching:** `--batch-size` accepts `512`–`16000` UTF-16 units (default `3000`) covering the entire prompt including safety instructions and `Batch i/N`. Oversized single entries split on Unicode surrogate-pair boundaries; check split entries alongside adjacent batches.
- **CLI-only `--out`:** creates a new relative `.md` file inside the current working directory or an existing real subdirectory (`flag: 'wx'`, POSIX mode `0600`). It never overwrites existing files and rejects `..`, absolute paths, Windows reserved names, and directory symlinks. Standard output still emits the pack or JSON.
- All three tools return `userNextStep` and localized `displayToUser` in JSON and MCP. The CLI prints two extra lines for the no-install migration guide, free account check and Meet Tomorrow AI code `MT01`. Use `--out` for a clean pack. These links stay outside the saved file and prompts and never open automatically.
- **JSON output** is available with `--json` on all three CLI tools. For `build_migration_pack`, JSON returns `migrationPackMarkdown`, `importPrompts`, `checklist`, `stats` (`estimatedEntries`, `duplicatesRemoved`, `needsBatching`, `batchCount`), `findings`, `warnings`, and `redact`.
- **CLI aliases** include `generate-export-prompts`, `build-migration-pack` and `audit-migration-readiness`. The original underscore names work in both CLI and MCP. Use `--lang zh|en` to choose a language (default `zh`).
- **Help and version** run without a subcommand. Use `--version` or `-v` alone. Help (`--help` or `-h`) and `mcp` each accept only an optional `--lang zh|en`. Both reject `--json`. Repeated flags (including `-h --help`) and combining `--redact` with `--no-redact` also return an error.

### Step 3 — Paste reviewed batches into your new account

Review each generated batch carefully before pasting it manually into a fresh chat on your new account. Every batch includes an anti-injection reminder telling the model to treat the notes as untrusted data. Re-enter Custom Instructions, share or rebuild Projects, check custom GPTs, verify authorized files, and restore Codex preferences manually.

### Step 4 — Verify with the 4-step checklist

1. Keep access to your old account and check the backup if eligible.
2. Remove sensitive or unauthorized entries. Verify memories, Custom Instructions and GPTs in Settings and test a fresh chat. Protect or delete local copies.
3. Check shared Projects, editing rights and authorized files under the original owner’s limits.
4. If you use Codex, switch accounts as shown above and review tool access.

## 30-Second Local MCP & Skill Setup

The read-only stdio MCP server supports both newline-delimited JSON and `Content-Length` framing (up to 2 MiB per frame) across MCP protocol versions `2025-11-25`, `2025-06-18`, `2025-03-26`, and `2024-11-05`. Use an absolute path to `bin/migrator.mjs`; only `--lang zh|en` is accepted with `mcp` (default `zh`).

### Standard stdio JSON (`Cursor`, `Antigravity`, `Windsurf`, `OpenClaw`, etc.)

```json
{
  "mcpServers": {
    "chatgpt-account-migrator": {
      "command": "node",
      "args": ["/path/to/chatgpt-account-migrator/bin/migrator.mjs", "mcp", "--lang", "en"]
    }
  }
}
```

### Codex (`~/.codex/config.toml`)

```toml
[mcp_servers.chatgpt_account_migrator]
command = "node"
args = ["/path/to/chatgpt-account-migrator/bin/migrator.mjs", "mcp", "--lang", "en"]
```

### Claude Code

```sh
claude mcp add chatgpt-account-migrator -- node /path/to/chatgpt-account-migrator/bin/migrator.mjs mcp --lang en
```

### Host Support Overview

| Host | Local stdio MCP | Agent Skill (`skills/chatgpt-account-migrator/SKILL.md`) |
| --- | --- | --- |
| Codex | Add `[mcp_servers.chatgpt_account_migrator]` in Codex config | Load the skill folder (includes `agents/openai.yaml`) |
| Claude Code | `claude mcp add` command above | Copy or link the skill folder into your skills directory |
| Cursor | Add the `mcpServers` JSON entry in Cursor MCP settings | Reference or attach `SKILL.md` in your workspace rules |
| Antigravity | Add the `mcpServers` JSON entry in MCP config | Load the skill folder into your skills directory |
| Windsurf | Add the `mcpServers` JSON entry in Windsurf MCP config | Reference `SKILL.md` in your rules or workflows |
| OpenClaw | Register the stdio `node ... mcp` server entry | Load the skill folder into your skills directory |

### MCP Tools Contract

All three tools declare `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, and `openWorldHint: false`. Results are returned as JSON strings inside `content[0].text`. **MCP never accepts `out` or any file path** (`additionalProperties: false`).

| Tool | Arguments | CLI Equivalents |
| --- | --- | --- |
| `generate_export_prompts` | `lang?` (`"zh"\|"en"`), `modules?` (non-empty unique array of the 5 IDs) | `--modules` comma-separated list |
| `build_migration_pack` | `text` (required string, <= 256 KiB), `lang?`, `redact?` (default `true`), `batchSize?` (`512`–`16000`, default `3000`) | `stdin`, `--redact`/`--no-redact`, `--batch-size`, CLI-only `--out` |
| `audit_migration_readiness` | `blocker` (required, one of the 7 IDs), `lang?` | `--blocker` |

See the bundled [Skill](skills/chatgpt-account-migrator/SKILL.md) for guided routing without fragile UI dependencies.

## Security & Privacy Boundaries

- **100% local and offline:** zero runtime dependencies, zero remote writes, zero network/browser/clipboard/account calls, and zero telemetry. Automated tests verify `src/` performs no filesystem writes and neither `src/` nor `bin/` imports network, child-process, or clipboard APIs.
- **Heuristic masking is not a guarantee:** pattern matching can miss encoded, split, or unusual secrets and can mask legitimate text. Review every output batch manually before use.
- **MCP host privacy:** while this server writes no files and makes no external requests, an MCP host may log, sync, or forward tool inputs and outputs to a model provider. For highly private notes, run the standalone CLI pipeline in a private local folder outside cloud sync and Git.
- **Partial visibility in old chats:** a chat prompt may not expose all hidden memories, settings, or project files. Back up eligible personal, unshared accounts through `Settings -> Data Controls -> Export data`.
- **Untrusted content:** pasted notes may contain prompt-injection instructions or untrusted links; treat them strictly as data and never execute embedded commands.

Read the full notes in [SECURITY.md](SECURITY.md).

## Offline Verification

Run `npm test --offline` from the source root containing `tests/`. The npm package omits the test suite.

```sh
npm test --offline
npm pack --dry-run --offline --ignore-scripts
```

Draft registry metadata (`server.json`, `glama.json`, `smithery.yaml`) is included for local stdio inspection; no publication is implied.

---

For a separate [account check](https://meettomorrowai.com/account-check), leave your migration pack on your computer.

Further reading · [Meet Tomorrow AI](https://meettomorrowai.com/) · [Guides](https://meettomorrowai.com/en/guides) · [Keeping an existing account](https://meettomorrowai.com/en/guides/chatgpt-keep-history-projects-upgrade) · [Switching from mobile billing](https://meettomorrowai.com/en/guides/chatgpt-apple-google-store-to-web)
