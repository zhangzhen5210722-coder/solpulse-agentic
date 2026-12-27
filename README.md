# SolPulse Agentic

**Open Agentic Web Solana RPC Jitter, Dual SPL + Token-2022 Rent, Live Tx CU Decoder & SHA-256 Audit Ledger**

Built for the **Open Agentic Web Challenge** (Cognizant AI Labs) and **Superteam Vietnam Build Station: Winter Challenge**.

- **Live Hosted Site:** `https://zhangzhen5210722-coder.github.io/solpulse-agentic/`
- **Agent Manifest:** `https://zhangzhen5210722-coder.github.io/solpulse-agentic/agent-manifest.json`
- **Network URL (for peer agentic sites):** `https://zhangzhen5210722-coder.github.io/solpulse-agentic/solpulse_agentic`

## Multi-Agent Neuro SAN Architecture

SolPulse Agentic embeds a 3-agent browser-side Neuro SAN network (`solpulse_agentic.network.json`) running directly in the visitor's browser with Bring Your Own Key (BYOK) inference and grounded `website_*` site actions:

1. **`solpulse_coordinator`** *(Front Agent)* — Routes requests, reads page state (`website_get_solpulse_state`), updates the fee estimator (`website_configure_fee_estimator`), and formats tables/charts/forms via CRUSE (`render_cruse`). Propagates `last_audit_id` via explicit `sly_data` allow rules.
2. **`rpc_diagnostics_agent`** *(Specialist)* — Runs live Solana JSON-RPC benchmarks (`website_run_rpc_benchmark`), 5-probe tail-latency jitter sparklines (`website_run_jitter_probe`), and parallel Devnet / Mainnet-Beta / Local Lantern RPC comparisons (`website_compare_solana_rpcs`).
3. **`wallet_tx_auditor_agent`** *(Specialist)* — Scans both Legacy SPL (`Tokenkeg...`) and Token-2022 (`TokenzQd...`) empty token accounts with `--program-2022` CLI commands (`website_audit_wallet_rent`), decodes live confirmed Solana transactions with `maxSupportedTransactionVersion: 0` (`website_decode_solana_tx`), and commits immutable Web Crypto SHA-256 audit snapshots (`website_commit_audit_snapshot`, marked `irreversible`).

## Human-in-the-Loop Safety & Privacy

- **Zero custody / Read-only Solana RPC:** SolPulse never connects wallets, never signs transactions, and never asks for private keys or seed phrases.
- **Explicit Irreversible Confirmation:** Calling `website_commit_audit_snapshot` always opens a browser `<dialog>` showing the destination, report title, target Solana network, auditor note, and included telemetry before appending to the local SHA-256 Audit Ledger.
- **BYOK Privacy:** Your chat messages and the Solana telemetry this page reads are sent only to the LLM provider you configure in **AI model settings**. Your API key remains in browser storage and is never embedded in public files. If you test locally, delete your saved setup under **Advanced settings** and close the tab afterwards.

## Cross-Site Interoperability

Other Open Agentic Web sites can call `https://zhangzhen5210722-coder.github.io/solpulse-agentic/solpulse_agentic`. Through `bridge/action-bridge.html` and `bridge/bridge-actions.js`, SolPulse shares public read-only Solana telemetry (`get_solpulse_state`, `run_rpc_benchmark`) while keeping page-local ledger commits strictly on the SolPulse page.

## Bundle Files

- `index.html`, `styles.css`, `app.js`, `solana-core.js` — Zero-dependency Solana diagnostic application exporting `App.page`
- `site.js`, `site-actions.js` — Assistant mount, custom irreversible confirmation dialog, and 8 grounded site actions
- `solpulse_agentic.hocon`, `solpulse_agentic.network.json` — 3-agent Neuro SAN definition with 8 `website_*` toolbox entries
- `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json` — Open Agentic Web discovery & manifest metadata
- `bridge/action-bridge.html`, `bridge/agent-manifest.json`, `bridge/bridge-actions.js` — Cross-origin action bridge
- `runtime/` — Unmodified Open Agentic Web browser runtime

## Running Locally & Conformance Check

From the `agentic-web` repository root:

```shell
node skills/agentify-website/scripts/build_network.mjs path/to/solpulse-agentic/solpulse_agentic.hocon --manifest path/to/solpulse-agentic/agent-manifest.json --check
node skills/agentify-website/scripts/serve_site.mjs path/to/solpulse-agentic --port 8080
node conformance/check_site.mjs https://zhangzhen5210722-coder.github.io/solpulse-agentic/
```
