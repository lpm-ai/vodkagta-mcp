# Vodka GTA MCP

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-lpm-ai-vodkagta-mcp-bfb7aa6b/badge.svg)](https://www.tensorblock.co/mcp/servers/github-lpm-ai-vodkagta-mcp-bfb7aa6b)

An independent local Model Context Protocol server for [Vodka GTA](https://vodkagta.com/). Check PC hardware for the VODKA compatibility layer, look up graphics cards and diagnose frame pacing in GTA VI. No account, API keys, telemetry, downloads of game files or network calls by the server. The MCP client controls how chat inputs are handled.

## Install

Download [vodkagta.mcpb](https://github.com/lpm-ai/vodkagta-mcp/releases/download/v1.0.0/vodkagta.mcpb) from GitHub Releases and open it in an MCPB-compatible desktop client. For a local stdio client, use Node.js 22 or later.

    git clone --branch v1.0.0 https://github.com/lpm-ai/vodkagta-mcp.git
    cd vodkagta-mcp
    npm ci --omit=dev --ignore-scripts

Replace the example path with the full path to index.js, then restart your client.

```json
{"mcpServers":{"vodkagta":{"command":"node","args":["/absolute/path/vodkagta-mcp/index.js"]}}}
```

## Try it

Ask “I have an RX 6700 XT with 12 GB, AVX2 and Linux. What should I try first?” Expect an experimental Series S baseline with FSR, frame generation off and a link to the [AMD guide](https://vodkagta.com/amd-linux-guide).

| Tool | Example arguments | Output |
|---|---|---|
| check_pc | {"gpu":"rdna2+","vramGB":12,"avx2":true,"os":"linux"} | First blocker or initial settings and guide. GPU families are rtx, rdna2+ and intel. OS is windows or linux. |
| gpu_guide | {} | List 14 model keys, then pass a model such as {"model":"RTX 3060 Ti"} for an exact page. |
| troubleshoot | {"issue":"shader_stutter"} | One diagnostic step. Other keys are driving_fps, launch, artifacts and controller. |
| frame_times | {"milliseconds":[10,10,10,50]} | 50 FPS, P99 of 50 ms, zero frames strictly above 50 ms. Use 2–4096 consecutive samples. |

## Scope

Hardware rules are a static snapshot of the [v53 checker](https://vodkagta.com/#checker). They cannot inspect your PC or predict FPS. Check [upstream releases](https://github.com/skuza-oss/vodka/releases) for changes. This project is independent of Rockstar Games and the VODKA developers. It contains no game files, licenses or installer.

## Verification

Run npm ci --ignore-scripts followed by npm test. The integration test connects via the official MCP SDK using stdio. It covers 48 profiles, GPU disambiguation, diagnostic links, frame times and invalid inputs.
Run npm run bundle to build and test the desktop bundle in dist/.
