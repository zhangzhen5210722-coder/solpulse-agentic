// Registers SolPulse Agentic's live Solana diagnostic, audit, and receipt ledger operations
// with the Open Agentic Web browser runtime. Loaded via agent-manifest.json actions.module.
import { App } from "./app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getStateAction());
    actions.register(SiteActions.configureFeeEstimatorAction());
    actions.register(SiteActions.runRpcBenchmarkAction());
    actions.register(SiteActions.runJitterProbeAction());
    actions.register(SiteActions.compareSolanaRpcsAction());
    actions.register(SiteActions.auditWalletRentAction());
    actions.register(SiteActions.decodeSolanaTxAction());
    actions.register(SiteActions.commitAuditSnapshotAction());
  }

  static getStateAction() {
    return {
      name: "get_solpulse_state",
      description: "Read SolPulse Agentic's current page state: active Solana RPC endpoint, fee estimator configuration, latest benchmark and jitter probe metrics, rent audit summary, decoded transaction summary, committed audit ledger count, and unsupported operations. Changes nothing. Call before answering about current page state.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static configureFeeEstimatorAction() {
    return {
      name: "configure_fee_estimator",
      description: "Update the visible Solana RPC network preset, Compute Unit transaction profile, or priority fee urgency tier in the SolPulse UI and recalculate the estimated transaction cost in SOL. Undoable directly on the page.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          network: {
            type: "string",
            enum: ["devnet", "mainnet-beta", "local-lantern"],
            description: "Optional Solana RPC preset to select.",
          },
          computeUnits: {
            type: "integer",
            enum: [50000, 200000, 400000, 800000],
            description: "Optional Compute Unit profile (50000 SPL transfer, 200000 DeFi swap, 400000 multi-hop swap, 800000 complex program).",
          },
          tier: {
            type: "string",
            enum: ["p50", "p75", "p90", "max"],
            description: "Optional priority fee urgency tier.",
          },
        },
      },
      execute: (args) => App.page.configureFeeEstimator(args),
    };
  }

  static runRpcBenchmarkAction() {
    return {
      name: "run_rpc_benchmark",
      description: "Run a live read-only Solana JSON-RPC benchmark (getVersion, getSlot, getBlockHeight, getRecentPrioritizationFees) and update the latency cards and priority fee distribution chart. Changes no on-chain state.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          network: {
            type: "string",
            enum: ["devnet", "mainnet-beta", "local-lantern"],
            description: "Solana RPC preset to benchmark (defaults to the currently selected RPC).",
          },
        },
      },
      execute: (args) => App.page.runBenchmark(args),
    };
  }

  static runJitterProbeAction() {
    return {
      name: "run_jitter_probe",
      description: "Execute 5 sequential live getSlot RPC probes to measure Min, Average, Max, and Tail Jitter (Max - Min) latency and draw the SVG sparkline. Changes no on-chain state.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          network: {
            type: "string",
            enum: ["devnet", "mainnet-beta", "local-lantern"],
            description: "Solana RPC preset to probe (defaults to the currently selected RPC).",
          },
        },
      },
      execute: (args) => App.page.runJitterProbe(args),
    };
  }

  static compareSolanaRpcsAction() {
    return {
      name: "compare_solana_rpcs",
      description: "Probe Solana Devnet, Mainnet-Beta, and Local Lantern RPC (127.0.0.1:8899) in parallel to compare online status, latency, current slot, and P75 priority fee. Changes no on-chain state.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.compareRpcs(),
    };
  }

  static auditWalletRentAction() {
    return {
      name: "audit_wallet_rent",
      description: "Audit both Legacy SPL (Tokenkeg...) and Token-2022 (TokenzQd...) zero-balance token accounts for a Base58 Solana address to calculate trapped SOL rent and exact CLI reclaim commands, or set mode to 'preview' to load the dual-program preview dataset. Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          mode: {
            type: "string",
            enum: ["live", "preview"],
            description: "Use 'preview' for the built-in dual-program sample audit, or 'live' to query a real Solana wallet address.",
          },
          address: {
            type: "string",
            maxLength: 64,
            description: "Base58 Solana public wallet address (required when mode is 'live').",
          },
          network: {
            type: "string",
            enum: ["devnet", "mainnet-beta", "local-lantern"],
            description: "Optional Solana network for live scanning.",
          },
        },
      },
      execute: (args) => App.page.auditWalletRent(args),
    };
  }

  static decodeSolanaTxAction() {
    return {
      name: "decode_solana_tx",
      description: "Decode a confirmed Solana transaction using getTransaction (jsonParsed, maxSupportedTransactionVersion: 0) to inspect Compute Units consumed, base vs. priority fee split, invoked programs, and logs. Set fetchLatestDevnet true to pull a live confirmed Devnet transaction automatically.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          signature: {
            type: "string",
            maxLength: 120,
            description: "Solana transaction signature to decode (optional when fetchLatestDevnet is true).",
          },
          fetchLatestDevnet: {
            type: "boolean",
            description: "When true, fetches and decodes a recent confirmed transaction from Solana Devnet.",
          },
          network: {
            type: "string",
            enum: ["devnet", "mainnet-beta", "local-lantern"],
            description: "Optional Solana network to query.",
          },
        },
      },
      execute: (args) => App.page.decodeTransaction(args),
    };
  }

  static commitAuditSnapshotAction() {
    return {
      name: "commit_audit_snapshot",
      description: "Commit a permanent, SHA-256 hashed SolPulse diagnostic audit snapshot to the browser's Committed Audit Ledger. The browser automatically opens a confirmation dialog showing the title, network, note, and included telemetry before committing. Returns the auditId and SHA-256 digest.",
      effect: "irreversible",
      slyData: {
        reads: [],
        writes: ["last_audit_id"],
      },
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["reportTitle", "network"],
        properties: {
          reportTitle: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Short descriptive title for this committed audit snapshot.",
          },
          network: {
            type: "string",
            enum: ["devnet", "mainnet-beta", "local-lantern"],
            description: "Solana network covered by this audit snapshot.",
          },
          auditorNote: {
            type: "string",
            maxLength: 300,
            description: "Optional note or release checklist remark to seal inside the SHA-256 hash.",
          },
        },
      },
      execute: (args) => App.page.commitAuditSnapshot(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
