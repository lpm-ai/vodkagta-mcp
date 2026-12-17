# Vodka GTA MCP

An independent local Model Context Protocol (MCP) server for [Vodka GTA](https://vodkagta.com/). Check PC hardware against VODKA `v0.7.7` rules, look up 36 verified GPU guides, diagnose audio/shader/input/save/trainer issues, verify local SHA-256 download hashes, check the latest upstream release, and summarize frame times.

No account, API keys, telemetry, or game files. Works with **Node.js 18+**.

## One-line install

### Claude Code
```bash
claude mcp add vodkagta -- npx -y vodkagta-mcp
```

### Codex CLI
```bash
codex mcp add vodkagta -- npx -y vodkagta-mcp
```

### Cursor / Windsurf / Claude Desktop / Antigravity
Add to your MCP config file (`.mcp.json` / `claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "vodkagta": {
      "command": "npx",
      "args": ["-y", "vodkagta-mcp"]
    }
  }
}
```

### Desktop bundle (MCPB)
Download [vodkagta.mcpb](https://github.com/lpm-ai/vodkagta-mcp/releases/download/v1.1.0/vodkagta.mcpb) from GitHub Releases and open it in an MCPB-compatible desktop client.

> **GitHub fallback (zero clone):** `npx -y github:lpm-ai/vodkagta-mcp`

## Tools (6 read-only)

| Tool | Example arguments | Output |
|---|---|---|
| `check_pc` | `{"gpu":"rtx","vramGB":8,"avx2":true,"os":"windows"}` | Blocker or baseline settings (`v0.7.7` rules, 6 GB XeSS 2x FG & `vodka-rdna` tips) + guide link. |
| `gpu_guide` | `{"model":"5080"}` or `{}` | Exact or fuzzy lookup across **36 verified GPU pages** (returns `suggestions` if ambiguous). |
| `troubleshoot` | `{"issue":"audio"}` | Targeted fix & guide URL for `shader_stutter`, `driving_fps`, `launch`, `artifacts`, `controller`, `audio`, `saves_backup`, `trainer_mods`. |
| `frame_times` | `{"milliseconds":[10,10,10,50]}` | Mean FPS, 1% low FPS, P99 ms, and hitch counts (`>50 ms`, `>100 ms`) for 2–4,096 samples. |
| `latest_release` | `{}` | Checks the latest `skuza-oss/vodka` GitHub release (falls back to bundled `v0.7.7` snapshot if offline). |
| `verify_sha256` | `{"filePath":"VODKA-Setup.exe","expectedSha256":"..."}` | Streams a local file to compute SHA-256 and optionally compares it against `SHA256SUMS.txt`. |

## Privacy & scope

- `check_pc`, `gpu_guide`, `troubleshoot`, `frame_times`, and `verify_sha256` run 100% locally with no network calls.
- `latest_release` sends a single unauthenticated `GET` request to GitHub's public releases API (`skuza-oss/vodka`) and falls back offline automatically.
- Independent of Rockstar Games, Take-Two Interactive, and the VODKA developers. Contains no game files, licenses, or installers.

## Development & verification

```bash
npm ci --ignore-scripts
npm test
npm run bundle
```
