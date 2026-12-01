#!/usr/bin/env bash
# Installs the Coingecko skill and the three MCP servers for Claude Code.
# Safe to re-run. Contains no secrets. Authenticate the Coingecko MCP afterwards with /mcp inside Claude Code.
set -euo pipefail

npx skills add coingecko/skills -g -y
claude mcp add --transport http coingecko https://mcp.pro-api.coingecko.com/mcp || true
claude mcp add --transport http coingecko-docs https://docs.coingecko.com/mcp || true
claude mcp add --transport http solana-mcp https://mcp.solana.com/mcp || true

claude mcp list
echo
echo "Next: start Claude Code in this folder, run /mcp, and sign in to 'coingecko'."
