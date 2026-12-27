// Cross-origin read actions that SolPulse Agentic shares with peer Open Agentic Web sites
// through bridge/action-bridge.html. These read only public Solana network telemetry and
// SolPulse's public configuration; they never expose visitor-local ledger entries or keys.
import {
  CU_PROFILES,
  FEE_TIERS,
  NETWORK_PRESETS,
  fetchLiveBenchmark,
  resolveNetworkUrl,
} from "../solana-core.js";

class BridgeActions {
  /**
   * Public read-only Solana telemetry actions are safe to share with every Open Agentic Web caller.
   */
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
    actions.register(BridgeActions.benchmarkAction());
  }

  static readStateAction() {
    return {
      name: "get_solpulse_state",
      description: "Read SolPulse Agentic's public Solana RPC presets, Compute Unit profiles, fee urgency tiers, and site capabilities. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  static readState() {
    return {
      ok: true,
      site: "SolPulse Agentic",
      mode: "bridge-public-readonly",
      networks: Object.values(NETWORK_PRESETS),
      computeUnitProfiles: CU_PROFILES,
      feeTiers: FEE_TIERS,
      capabilities: [
        "Live Solana Devnet / Mainnet-Beta RPC latency & priority fee benchmarking",
        "5-probe tail jitter sparkline diagnostics (on site page)",
        "Dual Legacy SPL + Token-2022 trapped rent scanner (on site page)",
        "Live Solana transaction Compute Unit & fee decoder (on site page)",
        "Confirmed SHA-256 audit snapshot ledger (on site page)",
      ],
      notSupported: [
        "Transaction signing or wallet custody",
        "Transferring SOL or closing accounts on-chain",
      ],
    };
  }

  static benchmarkAction() {
    return {
      name: "run_rpc_benchmark",
      description: "Run a live read-only Solana JSON-RPC benchmark (getVersion, getSlot, getBlockHeight, getRecentPrioritizationFees) on devnet or mainnet-beta.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          network: {
            type: "string",
            enum: ["devnet", "mainnet-beta"],
            description: "Target public Solana network (defaults to devnet).",
          },
        },
      },
      execute: BridgeActions.runBenchmark,
    };
  }

  static async runBenchmark(args = {}) {
    const net = args.network === "mainnet-beta" ? "mainnet-beta" : "devnet";
    try {
      const result = await fetchLiveBenchmark(resolveNetworkUrl(net));
      return { ok: true, ...result };
    } catch (error) {
      return {
        ok: false,
        network: net,
        reason: error?.message || "Failed to query Solana RPC.",
      };
    }
  }
}

export const registerActions = BridgeActions.registerActions;
