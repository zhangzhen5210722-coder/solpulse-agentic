// Pure, DOM-free Solana JSON-RPC, rent math, fee calculation, and SHA-256 receipt helpers.
// Shared by the main SolPulse Agentic page (app.js) and the cross-origin action bridge (bridge/bridge-actions.js).

export const LEGACY_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const BASE_FEE_LAMPORTS = 5000;
export const RENT_PER_SPL_ACCOUNT_SOL = 0.00203928;
export const RENT_PER_2022_ACCOUNT_SOL = 0.0021576;
export const LAMPORTS_PER_SOL = 1_000_000_000;

export const NETWORK_PRESETS = {
  devnet: {
    id: "devnet",
    label: "Solana Devnet (Public RPC)",
    url: "https://api.devnet.solana.com",
  },
  "mainnet-beta": {
    id: "mainnet-beta",
    label: "Solana Mainnet-Beta (Public RPC)",
    url: "https://api.mainnet-beta.solana.com",
  },
  "local-lantern": {
    id: "local-lantern",
    label: "Local / Lantern RPC (127.0.0.1:8899)",
    url: "http://127.0.0.1:8899",
  },
};

export const CU_PROFILES = {
  50000: "Simple SPL Transfer (50,000 CU)",
  200000: "Standard DeFi Swap (200,000 CU)",
  400000: "Multi-Hop / Aggregator Swap (400,000 CU)",
  800000: "Complex Program Interaction (800,000 CU)",
};

export const FEE_TIERS = ["p50", "p75", "p90", "max"];

export const KNOWN_PROGRAMS = {
  "11111111111111111111111111111111": "System Program",
  ComputeBudget111111111111111111111111111111: "Compute Budget Program",
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: "Legacy SPL Token",
  TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb: "Token-2022 Extensions",
  ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL: "Associated Token Program",
  Vote111111111111111111111111111111111111111: "Solana Vote Program",
  MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr: "SPL Memo v2",
};

export const SAMPLE_DUAL_PROGRAM_AUDIT = {
  address: "SampleDualProgramAuditPreview",
  solBalance: 1.4825,
  total: 16,
  active: 6,
  modeLabel: "Dual-Program Preview",
  emptyList: [
    { program: "Token-2022", pubkey: "22xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosg22", mint: "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", rentSol: RENT_PER_2022_ACCOUNT_SOL },
    { program: "Token-2022", pubkey: "9vMJfxuKxXBoEa7rM12mYLMwTacLMLDJqHozw96WQL22", mint: "HeLp6NuQkmYB4pYWo2zYs22mESHXPQYzXbB8n4V98jwC", rentSol: RENT_PER_2022_ACCOUNT_SOL },
    { program: "Token-2022", pubkey: "6k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX22", mint: "BerN5z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB26322", rentSol: RENT_PER_2022_ACCOUNT_SOL },
    { program: "SPL", pubkey: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", rentSol: RENT_PER_SPL_ACCOUNT_SOL },
    { program: "SPL", pubkey: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", rentSol: RENT_PER_SPL_ACCOUNT_SOL },
    { program: "SPL", pubkey: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", rentSol: RENT_PER_SPL_ACCOUNT_SOL },
    { program: "SPL", pubkey: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", rentSol: RENT_PER_SPL_ACCOUNT_SOL },
    { program: "SPL", pubkey: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE", mint: "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", rentSol: RENT_PER_SPL_ACCOUNT_SOL },
    { program: "SPL", pubkey: "WENWENvqqNya429ubCdR81ZmD69brwQaaBYY6p3LCpk", mint: "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof", rentSol: RENT_PER_SPL_ACCOUNT_SOL },
    { program: "SPL", pubkey: "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL", rentSol: RENT_PER_SPL_ACCOUNT_SOL },
  ],
};

export function resolveNetworkUrl(networkOrUrl) {
  if (!networkOrUrl) return NETWORK_PRESETS.devnet.url;
  const key = String(networkOrUrl).trim().toLowerCase();
  if (Object.hasOwn(NETWORK_PRESETS, key)) {
    return NETWORK_PRESETS[key].url;
  }
  return String(networkOrUrl).trim();
}

export function networkIdFromUrl(url) {
  const clean = String(url || "").trim();
  for (const preset of Object.values(NETWORK_PRESETS)) {
    if (preset.url === clean) return preset.id;
  }
  return "custom";
}

export function isLikelySolanaAddress(addr) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(addr || "").trim());
}

export function shortAddr(addr) {
  const s = String(addr || "");
  if (!s || s.length < 12) return s || "—";
  return `${s.slice(0, 6)}...${s.slice(-6)}`;
}

export function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

export function computeFeeStats(samples) {
  const fees = (samples || [])
    .map((s) => Number(s.prioritizationFee || 0))
    .filter((n) => Number.isFinite(n) && n >= 0)
    .sort((a, b) => a - b);

  if (!fees.length) {
    return { min: 0, p50: 0, p75: 0, p90: 0, max: 0, count: 0 };
  }
  return {
    min: fees[0],
    p50: percentile(fees, 50),
    p75: percentile(fees, 75),
    p90: percentile(fees, 90),
    max: fees[fees.length - 1],
    count: fees.length,
  };
}

export function estimateTxCost(computeUnits, tier, percentiles) {
  const cu = Number(computeUnits) || 200000;
  const microLamports = Number((percentiles || {})[tier] || 0);
  const priorityLamports = Math.ceil((cu * microLamports) / 1_000_000);
  const totalLamports = BASE_FEE_LAMPORTS + priorityLamports;
  const totalSol = totalLamports / LAMPORTS_PER_SOL;
  return {
    computeUnits: cu,
    tier,
    microLamportsPerCu: microLamports,
    baseLamports: BASE_FEE_LAMPORTS,
    priorityLamports,
    totalLamports,
    totalSol: Number(totalSol.toFixed(9)),
    totalSolFormatted: `${totalSol.toFixed(9)} SOL`,
  };
}

export async function solanaRpc(url, method, params = [], timeoutMs = 12000) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const start = performance.now();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller ? controller.signal : undefined,
    });
    const latencyMs = Math.round(performance.now() - start);
    if (res.status === 429) {
      throw new Error(`HTTP 429 rate-limited by ${url}. Switch to Devnet or a dedicated/local RPC (e.g., Lantern/FluxRPC).`);
    }
    if (!res.ok) {
      throw new Error(`RPC HTTP ${res.status} from ${url}`);
    }
    const data = await res.json();
    if (data.error) {
      throw new Error(`RPC error (${data.error.code}): ${data.error.message}`);
    }
    return { result: data.result, latencyMs };
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error(`RPC request timed out after ${timeoutMs} ms for ${url}.`);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchLiveBenchmark(url) {
  const [verRes, slotRes, heightRes, feeRes] = await Promise.all([
    solanaRpc(url, "getVersion"),
    solanaRpc(url, "getSlot"),
    solanaRpc(url, "getBlockHeight"),
    solanaRpc(url, "getRecentPrioritizationFees", []),
  ]);
  const avgLatencyMs = Math.round(
    (verRes.latencyMs + slotRes.latencyMs + heightRes.latencyMs + feeRes.latencyMs) / 4
  );
  const feeStats = computeFeeStats(feeRes.result);
  return {
    endpoint: url,
    network: networkIdFromUrl(url),
    measuredAt: new Date().toISOString(),
    avgLatencyMs,
    slotLatencyMs: slotRes.latencyMs,
    feeLatencyMs: feeRes.latencyMs,
    slot: Number(slotRes.result),
    blockHeight: Number(heightRes.result),
    solanaCore: verRes.result?.["solana-core"] || "Unknown",
    feeStats,
  };
}

export async function computeSha256Hex(payload) {
  const canonical = typeof payload === "string" ? payload : JSON.stringify(payload);
  const data = new TextEncoder().encode(canonical);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback hash only if Web Crypto is unavailable in non-secure contexts
  let h1 = 0xdeadbeef ^ data.length;
  let h2 = 0x41c6ce57 ^ data.length;
  for (let i = 0; i < data.length; i += 1) {
    h1 = Math.imul(h1 ^ data[i], 2654435761);
    h2 = Math.imul(h2 ^ data[i], 1597334677);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}
