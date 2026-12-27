// SolPulse Agentic — Main page module exporting App.page so manual UI controls
// and Open Agentic Web site actions share one single source of truth and state.
import {
  BASE_FEE_LAMPORTS,
  CU_PROFILES,
  FEE_TIERS,
  KNOWN_PROGRAMS,
  LAMPORTS_PER_SOL,
  LEGACY_TOKEN_PROGRAM_ID,
  NETWORK_PRESETS,
  RENT_PER_2022_ACCOUNT_SOL,
  RENT_PER_SPL_ACCOUNT_SOL,
  SAMPLE_DUAL_PROGRAM_AUDIT,
  TOKEN_2022_PROGRAM_ID,
  computeSha256Hex,
  estimateTxCost,
  fetchLiveBenchmark,
  isLikelySolanaAddress,
  networkIdFromUrl,
  resolveNetworkUrl,
  shortAddr,
  solanaRpc,
} from "./solana-core.js";

const LEDGER_STORAGE_KEY = "solpulse_agentic_audit_ledger_v1";

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

class SolPulsePage {
  constructor() {
    this.state = {
      activeTab: "rpc",
      percentiles: { min: 0, p50: 0, p75: 0, p90: 0, max: 0, count: 0 },
      lastBenchmark: null,
      lastJitter: null,
      lastComparison: null,
      lastRentAudit: null,
      lastDecodedTx: null,
      auditLedger: this.loadLedger(),
    };
    this.els = this.queryElements();
    this.bindEvents();
    this.updateFeeCalculator();
    this.renderAuditLedger();
  }

  queryElements() {
    const byId = (id) => document.getElementById(id);
    return {
      rpcPreset: byId("rpcPreset"),
      customRpcInput: byId("customRpcInput"),
      rpcStatusPill: byId("rpcStatusPill"),
      rpcStatusText: byId("rpcStatusText"),
      runBenchmarkBtn: byId("runBenchmarkBtn"),
      runJitterBtn: byId("runJitterBtn"),
      compareRpcBtn: byId("compareRpcBtn"),
      rpcAlert: byId("rpcAlert"),
      metricLatency: byId("metricLatency"),
      metricLatencySub: byId("metricLatencySub"),
      metricSlot: byId("metricSlot"),
      metricHeightSub: byId("metricHeightSub"),
      metricVersion: byId("metricVersion"),
      metricSamplesSub: byId("metricSamplesSub"),
      metricP75: byId("metricP75"),
      metricP75Sub: byId("metricP75Sub"),
      jitterCard: byId("jitterCard"),
      jitterChip: byId("jitterChip"),
      jitterWrap: byId("jitterWrap"),
      feeBars: byId("feeBars"),
      cuPreset: byId("cuPreset"),
      tierSelect: byId("tierSelect"),
      estSolCost: byId("estSolCost"),
      estPriorityLamports: byId("estPriorityLamports"),
      compareCard: byId("compareCard"),
      compareBody: byId("compareBody"),
      walletAddressInput: byId("walletAddressInput"),
      scanRentBtn: byId("scanRentBtn"),
      exportRentBtn: byId("exportRentBtn"),
      rentAlert: byId("rentAlert"),
      rentSolBalance: byId("rentSolBalance"),
      rentTotalAccounts: byId("rentTotalAccounts"),
      rentActiveSub: byId("rentActiveSub"),
      rentEmptyAccounts: byId("rentEmptyAccounts"),
      rentProgramSplit: byId("rentProgramSplit"),
      rentReclaimable: byId("rentReclaimable"),
      rentModeChip: byId("rentModeChip"),
      rentTableBody: byId("rentTableBody"),
      txSigInput: byId("txSigInput"),
      decodeTxBtn: byId("decodeTxBtn"),
      fetchLatestTxBtn: byId("fetchLatestTxBtn"),
      txAlert: byId("txAlert"),
      txStatusVal: byId("txStatusVal"),
      txSlotSub: byId("txSlotSub"),
      txCuVal: byId("txCuVal"),
      txCuSub: byId("txCuSub"),
      txFeeVal: byId("txFeeVal"),
      txFeeSplitSub: byId("txFeeSplitSub"),
      txVerdictVal: byId("txVerdictVal"),
      txEffSub: byId("txEffSub"),
      txProgCount: byId("txProgCount"),
      txProgramList: byId("txProgramList"),
      txLogsBox: byId("txLogsBox"),
      auditTitleInput: byId("auditTitleInput"),
      auditNetworkSelect: byId("auditNetworkSelect"),
      auditNoteInput: byId("auditNoteInput"),
      commitAuditBtn: byId("commitAuditBtn"),
      auditAlert: byId("auditAlert"),
      ledgerCountBadge: byId("ledgerCountBadge"),
      ledgerTableBody: byId("ledgerTableBody"),
    };
  }

  loadLedger() {
    try {
      const raw = window.localStorage.getItem(LEDGER_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  saveLedger() {
    try {
      window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(this.state.auditLedger));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }

  getRpcUrl() {
    if (!this.els.rpcPreset) return NETWORK_PRESETS.devnet.url;
    if (this.els.rpcPreset.value === "custom") {
      return (this.els.customRpcInput?.value || "").trim();
    }
    return this.els.rpcPreset.value;
  }

  setNetworkPreset(networkId) {
    if (!networkId || !Object.hasOwn(NETWORK_PRESETS, networkId)) return false;
    const preset = NETWORK_PRESETS[networkId];
    if (this.els.rpcPreset) {
      this.els.rpcPreset.value = preset.url;
    }
    if (this.els.customRpcInput) {
      this.els.customRpcInput.classList.add("hidden");
    }
    if (this.els.auditNetworkSelect) {
      this.els.auditNetworkSelect.value = networkId;
    }
    return true;
  }

  setStatus(kind, label) {
    if (!this.els.rpcStatusPill || !this.els.rpcStatusText) return;
    this.els.rpcStatusPill.className = `status-pill status-${kind}`;
    this.els.rpcStatusText.textContent = label;
  }

  showAlert(el, message, isError = false) {
    if (!el) return;
    if (!message) {
      el.classList.add("hidden");
      el.textContent = "";
      return;
    }
    el.textContent = message;
    el.classList.remove("hidden");
    el.classList.toggle("alert-error", isError);
  }

  switchTab(tabName) {
    this.state.activeTab = tabName;
    document.querySelectorAll(".tab").forEach((b) => {
      const isMatch = b.dataset.tab === tabName;
      b.classList.toggle("active", isMatch);
      b.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabName}`);
    });
  }

  getState() {
    const rpcUrl = this.getRpcUrl();
    const cu = Number(this.els.cuPreset?.value || 200000);
    const tier = this.els.tierSelect?.value || "p75";
    const feeEstimate = estimateTxCost(cu, tier, this.state.percentiles);
    return {
      ok: true,
      site: "SolPulse Agentic",
      activeTab: this.state.activeTab,
      activeNetwork: networkIdFromUrl(rpcUrl),
      activeRpcUrl: rpcUrl,
      availableNetworks: Object.values(NETWORK_PRESETS),
      feeEstimator: {
        computeUnits: cu,
        profileLabel: CU_PROFILES[cu] || `${cu} CU`,
        tier,
        estimate: feeEstimate,
        availableProfiles: CU_PROFILES,
        availableTiers: FEE_TIERS,
      },
      latestBenchmark: this.state.lastBenchmark,
      latestJitterProbe: this.state.lastJitter,
      latestRpcComparison: this.state.lastComparison,
      latestRentAudit: this.state.lastRentAudit
        ? {
            address: this.state.lastRentAudit.address,
            mode: this.state.lastRentAudit.mode,
            solBalance: this.state.lastRentAudit.solBalance,
            totalTokenAccounts: this.state.lastRentAudit.totalTokenAccounts,
            activeTokenAccounts: this.state.lastRentAudit.activeTokenAccounts,
            emptyAccounts: this.state.lastRentAudit.emptyAccounts,
            emptySplCount: this.state.lastRentAudit.emptySplCount,
            emptyToken2022Count: this.state.lastRentAudit.emptyToken2022Count,
            reclaimableSol: this.state.lastRentAudit.reclaimableSol,
          }
        : null,
      latestDecodedTx: this.state.lastDecodedTx,
      auditLedgerCount: this.state.auditLedger.length,
      latestAuditSnapshot: this.state.auditLedger[0] || null,
      notSupported: [
        "Signing Solana transactions",
        "Transferring SOL or SPL tokens",
        "Closing token accounts on-chain",
        "Connecting custodial wallets or requesting private keys/seed phrases",
      ],
    };
  }

  configureFeeEstimator(args = {}) {
    if (args.network !== undefined) {
      if (!Object.hasOwn(NETWORK_PRESETS, args.network)) {
        return {
          ok: false,
          field: "network",
          reason: `Unknown network "${args.network}". Choose devnet, mainnet-beta, or local-lantern.`,
        };
      }
      this.setNetworkPreset(args.network);
    }
    if (args.computeUnits !== undefined) {
      const cu = Number(args.computeUnits);
      if (!Object.hasOwn(CU_PROFILES, cu)) {
        return {
          ok: false,
          field: "computeUnits",
          reason: `Unsupported computeUnits ${args.computeUnits}. Choose 50000, 200000, 400000, or 800000.`,
        };
      }
      if (this.els.cuPreset) this.els.cuPreset.value = String(cu);
    }
    if (args.tier !== undefined) {
      if (!FEE_TIERS.includes(args.tier)) {
        return {
          ok: false,
          field: "tier",
          reason: `Unknown fee tier "${args.tier}". Choose p50, p75, p90, or max.`,
        };
      }
      if (this.els.tierSelect) this.els.tierSelect.value = args.tier;
    }

    const est = this.updateFeeCalculator();
    return {
      ok: true,
      activeNetwork: networkIdFromUrl(this.getRpcUrl()),
      activeRpcUrl: this.getRpcUrl(),
      feeEstimator: est,
    };
  }

  renderFeeBars(stats) {
    if (!this.els.feeBars) return;
    const rows = [
      { label: "Min", value: stats.min },
      { label: "P50 Med", value: stats.p50 },
      { label: "P75 Rec", value: stats.p75 },
      { label: "P90 Fast", value: stats.p90 },
      { label: "Max", value: stats.max },
    ];
    const maxVal = Math.max(stats.max, 1);

    this.els.feeBars.innerHTML = rows
      .map((r) => {
        const pct = r.value === 0 ? 4 : Math.max(6, Math.round((r.value / maxVal) * 100));
        return `
          <div class="bar-row">
            <span class="muted">${r.label}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
            <span class="bar-val">${r.value.toLocaleString()}</span>
          </div>
        `;
      })
      .join("");
  }

  updateFeeCalculator() {
    const cu = Number(this.els.cuPreset?.value || 200000);
    const tier = this.els.tierSelect?.value || "p75";
    const est = estimateTxCost(cu, tier, this.state.percentiles);
    if (this.els.estSolCost) this.els.estSolCost.textContent = est.totalSolFormatted;
    if (this.els.estPriorityLamports) {
      this.els.estPriorityLamports.textContent = `+${est.priorityLamports.toLocaleString()} lamports`;
    }
    return est;
  }

  async runBenchmark(args = {}) {
    if (args.network && Object.hasOwn(NETWORK_PRESETS, args.network)) {
      this.setNetworkPreset(args.network);
    }
    const url = this.getRpcUrl();
    if (!url) {
      const reason = "Please enter a valid RPC URL.";
      this.showAlert(this.els.rpcAlert, reason, true);
      return { ok: false, reason };
    }

    this.switchTab("rpc");
    this.showAlert(this.els.rpcAlert, "");
    this.setStatus("busy", "Benchmarking...");
    if (this.els.runBenchmarkBtn) this.els.runBenchmarkBtn.disabled = true;

    try {
      const result = await fetchLiveBenchmark(url);
      this.state.percentiles = result.feeStats;
      this.state.lastBenchmark = result;

      if (this.els.metricLatency) this.els.metricLatency.textContent = `${result.avgLatencyMs} ms`;
      if (this.els.metricLatencySub) {
        this.els.metricLatencySub.textContent = `getSlot: ${result.slotLatencyMs} ms · fees: ${result.feeLatencyMs} ms`;
      }
      if (this.els.metricSlot) this.els.metricSlot.textContent = result.slot.toLocaleString();
      if (this.els.metricHeightSub) {
        this.els.metricHeightSub.textContent = `Block height: ${result.blockHeight.toLocaleString()}`;
      }
      if (this.els.metricVersion) this.els.metricVersion.textContent = result.solanaCore;
      if (this.els.metricSamplesSub) {
        this.els.metricSamplesSub.textContent = `Fee samples: ${result.feeStats.count} recent slots`;
      }
      if (this.els.metricP75) this.els.metricP75.textContent = result.feeStats.p75.toLocaleString();
      if (this.els.metricP75Sub) {
        this.els.metricP75Sub.textContent = `microLamports / CU (P90: ${result.feeStats.p90.toLocaleString()})`;
      }

      this.renderFeeBars(result.feeStats);
      const feeEstimate = this.updateFeeCalculator();
      this.setStatus("ok", `Live · ${result.avgLatencyMs} ms`);
      return { ok: true, ...result, feeEstimate };
    } catch (err) {
      const reason = err?.message || "Failed to query Solana RPC.";
      this.setStatus("err", "RPC Error");
      this.showAlert(this.els.rpcAlert, reason, true);
      return { ok: false, endpoint: url, reason };
    } finally {
      if (this.els.runBenchmarkBtn) this.els.runBenchmarkBtn.disabled = false;
    }
  }

  renderJitterSparkline(latencies) {
    const min = Math.min(...latencies);
    const max = Math.max(...latencies);
    const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
    const jitter = max - min;

    const w = 640;
    const h = 110;
    const padX = 36;
    const padY = 20;
    const span = Math.max(max - min, 20);

    const pts = latencies.map((ms, idx) => {
      const x = padX + (idx / Math.max(latencies.length - 1, 1)) * (w - padX * 2);
      const y = h - padY - ((ms - min) / span) * (h - padY * 2);
      return { x, y, ms, idx: idx + 1 };
    });

    const linePoints = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const dotsSvg = pts
      .map(
        (p) => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#14f195" stroke="#070b14" stroke-width="2" />
        <text x="${p.x.toFixed(1)}" y="${Math.max(13, p.y - 9).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-size="11" font-family="monospace">${p.ms}ms</text>
      `
      )
      .join("");

    if (this.els.jitterChip) this.els.jitterChip.textContent = `5 probes · jitter ${jitter} ms`;
    if (this.els.jitterWrap) {
      this.els.jitterWrap.innerHTML = `
        <div class="jitter-metrics">
          <div class="jitter-box"><span>Min Latency</span><strong style="color:#14f195">${min} ms</strong></div>
          <div class="jitter-box"><span>Average</span><strong>${avg} ms</strong></div>
          <div class="jitter-box"><span>Max Spike</span><strong style="color:#fbbf24">${max} ms</strong></div>
          <div class="jitter-box"><span>Tail Jitter (Max−Min)</span><strong style="color:#c084fc">${jitter} ms</strong></div>
        </div>
        <svg class="sparkline-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="RPC latency sparkline">
          <defs>
            <linearGradient id="sparkGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#9945ff" />
              <stop offset="100%" stop-color="#14f195" />
            </linearGradient>
          </defs>
          <polyline fill="none" stroke="url(#sparkGrad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${linePoints}" />
          ${dotsSvg}
        </svg>
      `;
    }
    return { latenciesMs: latencies, minMs: min, avgMs: avg, maxMs: max, jitterMs: jitter };
  }

  async runJitterProbe(args = {}) {
    if (args.network && Object.hasOwn(NETWORK_PRESETS, args.network)) {
      this.setNetworkPreset(args.network);
    }
    const url = this.getRpcUrl();
    if (!url) return { ok: false, reason: "Please enter a valid RPC URL." };

    this.switchTab("rpc");
    if (this.els.runJitterBtn) this.els.runJitterBtn.disabled = true;
    if (this.els.jitterChip) this.els.jitterChip.textContent = "Probing 5x...";
    this.showAlert(this.els.rpcAlert, "");

    try {
      const latencies = [];
      for (let i = 0; i < 5; i += 1) {
        const res = await solanaRpc(url, "getSlot");
        latencies.push(res.latencyMs);
        if (this.els.jitterChip) this.els.jitterChip.textContent = `Probe ${i + 1}/5 (${res.latencyMs} ms)`;
      }
      const stats = this.renderJitterSparkline(latencies);
      const record = {
        endpoint: url,
        network: networkIdFromUrl(url),
        measuredAt: new Date().toISOString(),
        ...stats,
      };
      this.state.lastJitter = record;
      return { ok: true, ...record };
    } catch (err) {
      const reason = err?.message || "Jitter probe failed.";
      if (this.els.jitterChip) this.els.jitterChip.textContent = "Probe failed";
      this.showAlert(this.els.rpcAlert, reason, true);
      return { ok: false, endpoint: url, reason };
    } finally {
      if (this.els.runJitterBtn) this.els.runJitterBtn.disabled = false;
    }
  }

  async compareRpcs() {
    this.switchTab("rpc");
    const targets = Object.values(NETWORK_PRESETS);

    if (this.els.compareCard) this.els.compareCard.classList.remove("hidden");
    if (this.els.compareBody) {
      this.els.compareBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Probing endpoints in parallel...</td></tr>`;
    }
    if (this.els.compareRpcBtn) this.els.compareRpcBtn.disabled = true;

    const results = await Promise.all(
      targets.map(async (t) => {
        try {
          const bench = await fetchLiveBenchmark(t.url);
          return {
            name: t.label,
            network: t.id,
            url: t.url,
            online: true,
            latencyMs: bench.slotLatencyMs,
            slot: bench.slot,
            p75MicroLamports: bench.feeStats.p75,
          };
        } catch (err) {
          return {
            name: t.label,
            network: t.id,
            url: t.url,
            online: false,
            error: t.url.includes("127.0.0.1")
              ? "Not running locally (start Lantern/test-validator)"
              : (err?.message || "Unavailable").slice(0, 96),
          };
        }
      })
    );

    if (this.els.compareBody) {
      this.els.compareBody.innerHTML = results
        .map((r) => {
          if (r.online) {
            return `
              <tr>
                <td><strong>${escapeHtml(r.name)}</strong><div class="muted small mono">${escapeHtml(r.url)}</div></td>
                <td style="color:#14f195">Online</td>
                <td class="mono">${r.latencyMs} ms</td>
                <td class="mono">${r.slot.toLocaleString()}</td>
                <td class="mono">${r.p75MicroLamports.toLocaleString()} µL/CU</td>
              </tr>
            `;
          }
          return `
            <tr>
              <td><strong>${escapeHtml(r.name)}</strong><div class="muted small mono">${escapeHtml(r.url)}</div></td>
              <td style="color:#fbbf24">Offline / Limited</td>
              <td class="mono">—</td>
              <td class="mono">—</td>
              <td class="muted small">${escapeHtml(r.error)}</td>
            </tr>
          `;
        })
        .join("");
    }

    if (this.els.compareRpcBtn) this.els.compareRpcBtn.disabled = false;
    this.state.lastComparison = { measuredAt: new Date().toISOString(), results };
    return { ok: true, ...this.state.lastComparison };
  }

  renderRentResults({ address, solBalance, total, active, emptyList, modeLabel }) {
    const reclaimSol = emptyList.reduce((acc, item) => acc + item.rentSol, 0);
    const splCount = emptyList.filter((x) => x.program === "SPL").length;
    const t22Count = emptyList.filter((x) => x.program === "Token-2022").length;

    this.state.lastRentAudit = {
      auditedAt: new Date().toISOString(),
      address,
      mode: modeLabel,
      solBalance,
      totalTokenAccounts: total,
      activeTokenAccounts: active,
      emptyAccounts: emptyList.length,
      emptySplCount: splCount,
      emptyToken2022Count: t22Count,
      reclaimableSol: Number(reclaimSol.toFixed(6)),
      accounts: emptyList.map((item) => ({
        ...item,
        cliCommand:
          item.program === "Token-2022"
            ? `spl-token close --program-2022 --address ${item.pubkey}`
            : `spl-token close --address ${item.pubkey}`,
      })),
    };

    if (this.els.exportRentBtn) this.els.exportRentBtn.disabled = false;
    if (this.els.rentSolBalance) this.els.rentSolBalance.textContent = `${solBalance.toFixed(4)} SOL`;
    if (this.els.rentTotalAccounts) this.els.rentTotalAccounts.textContent = total.toLocaleString();
    if (this.els.rentActiveSub) this.els.rentActiveSub.textContent = `Active (>0 balance): ${active.toLocaleString()}`;
    if (this.els.rentEmptyAccounts) this.els.rentEmptyAccounts.textContent = emptyList.length.toLocaleString();
    if (this.els.rentProgramSplit) {
      this.els.rentProgramSplit.textContent = `SPL: ${splCount} · Token-2022: ${t22Count}`;
    }
    if (this.els.rentReclaimable) this.els.rentReclaimable.textContent = `${reclaimSol.toFixed(6)} SOL`;
    if (this.els.rentModeChip) this.els.rentModeChip.textContent = modeLabel;

    if (!this.els.rentTableBody) return this.state.lastRentAudit;

    if (!emptyList.length) {
      this.els.rentTableBody.innerHTML = `<tr><td colspan="5" class="empty-cell">No empty SPL or Token-2022 accounts found — zero trapped rent!</td></tr>`;
      return this.state.lastRentAudit;
    }

    this.els.rentTableBody.innerHTML = this.state.lastRentAudit.accounts
      .slice(0, 25)
      .map((item) => {
        const is2022 = item.program === "Token-2022";
        const badgeClass = is2022 ? "prog-2022" : "prog-spl";
        return `
          <tr>
            <td><span class="prog-badge ${badgeClass}">${escapeHtml(item.program)}</span></td>
            <td class="mono" title="${escapeHtml(item.pubkey)}">${escapeHtml(shortAddr(item.pubkey))}</td>
            <td class="mono" title="${escapeHtml(item.mint)}">${escapeHtml(shortAddr(item.mint))}</td>
            <td class="mono" style="color:#14f195">${item.rentSol.toFixed(6)} SOL</td>
            <td>
              <button class="pill-btn copy-cmd-btn" data-cmd="${escapeHtml(item.cliCommand)}" type="button">
                ${is2022 ? "Copy --program-2022 CLI" : "Copy SPL CLI"}
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    this.els.rentTableBody.querySelectorAll(".copy-cmd-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orig = btn.textContent;
        try {
          await navigator.clipboard.writeText(btn.dataset.cmd);
          btn.textContent = "Copied!";
          setTimeout(() => {
            btn.textContent = orig;
          }, 1400);
        } catch {
          btn.textContent = "Copy failed";
        }
      });
    });

    return this.state.lastRentAudit;
  }

  loadSampleAuditPreview() {
    this.switchTab("rent");
    this.showAlert(
      this.els.rentAlert,
      "Loaded dual-program preview (Legacy SPL + Token-2022) showing how Token-2022 accounts require --program-2022 when reclaiming rent.",
      false
    );
    const audit = this.renderRentResults(SAMPLE_DUAL_PROGRAM_AUDIT);
    return {
      ok: true,
      ...audit,
      accounts: audit.accounts.slice(0, 5),
      truncatedAccountsCount: audit.accounts.length,
    };
  }

  async auditWalletRent(args = {}) {
    if (args.mode === "preview" || String(args.address || "").toLowerCase() === "demo") {
      return this.loadSampleAuditPreview();
    }
    if (args.network && Object.hasOwn(NETWORK_PRESETS, args.network)) {
      this.setNetworkPreset(args.network);
    }

    const addr = String(args.address ?? this.els.walletAddressInput?.value ?? "").trim();
    if (!isLikelySolanaAddress(addr)) {
      const reason = "Please provide a valid Base58 Solana public address (32–44 characters), or pass mode 'preview' to inspect the dual-program preview.";
      this.showAlert(this.els.rentAlert, reason, true);
      return { ok: false, field: "address", reason };
    }

    if (this.els.walletAddressInput) this.els.walletAddressInput.value = addr;
    this.switchTab("rent");
    const url = this.getRpcUrl();
    this.showAlert(this.els.rentAlert, "");
    this.setStatus("busy", "Scanning SPL + Token-2022...");
    if (this.els.scanRentBtn) this.els.scanRentBtn.disabled = true;

    try {
      const [balRes, splRes, t22Res] = await Promise.all([
        solanaRpc(url, "getBalance", [addr]),
        solanaRpc(url, "getTokenAccountsByOwner", [
          addr,
          { programId: LEGACY_TOKEN_PROGRAM_ID },
          { encoding: "jsonParsed" },
        ]),
        solanaRpc(url, "getTokenAccountsByOwner", [
          addr,
          { programId: TOKEN_2022_PROGRAM_ID },
          { encoding: "jsonParsed" },
        ]),
      ]);

      const solBalance = Number(balRes.result?.value || 0) / LAMPORTS_PER_SOL;
      const tagged = [
        ...(splRes.result?.value || []).map((a) => ({ acc: a, program: "SPL" })),
        ...(t22Res.result?.value || []).map((a) => ({ acc: a, program: "Token-2022" })),
      ];

      const emptyList = [];
      let activeCount = 0;

      for (const { acc, program } of tagged) {
        const info = acc.account?.data?.parsed?.info;
        const amount = Number(info?.tokenAmount?.uiAmount || 0);
        if (amount === 0) {
          const fallbackRent = program === "Token-2022" ? RENT_PER_2022_ACCOUNT_SOL : RENT_PER_SPL_ACCOUNT_SOL;
          const rentSol = Number(acc.account?.lamports || 0) / LAMPORTS_PER_SOL || fallbackRent;
          emptyList.push({
            program,
            pubkey: acc.pubkey,
            mint: info?.mint || "Unknown",
            rentSol,
          });
        } else {
          activeCount += 1;
        }
      }

      const totalMs = Math.max(splRes.latencyMs, t22Res.latencyMs);
      const audit = this.renderRentResults({
        address: addr,
        solBalance,
        total: tagged.length,
        active: activeCount,
        emptyList,
        modeLabel: `Live Dual RPC (${totalMs} ms)`,
      });
      this.setStatus("ok", `Dual Scan · ${totalMs} ms`);
      return {
        ok: true,
        ...audit,
        accounts: audit.accounts.slice(0, 8),
        truncatedAccountsCount: audit.accounts.length,
      };
    } catch (err) {
      const reason = `${err?.message || "RPC scan error"} (Tip: Public Mainnet RPC rate-limits heavy token scans — try Devnet, a local RPC, or mode 'preview'.)`;
      this.setStatus("err", "Scan Error");
      this.showAlert(this.els.rentAlert, reason, true);
      return { ok: false, address: addr, reason };
    } finally {
      if (this.els.scanRentBtn) this.els.scanRentBtn.disabled = false;
    }
  }

  exportRentJson() {
    if (!this.state.lastRentAudit) return;
    const blob = new Blob([JSON.stringify(this.state.lastRentAudit, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `solpulse-rent-audit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  renderDecodedTx(tx, sig, latencyMs) {
    const meta = tx.meta || {};
    const failed = Boolean(meta.err);
    const cu = Number(meta.computeUnitsConsumed || 0);
    const feeLamports = Number(meta.fee || 0);
    const sigCount = Math.max(1, (tx.transaction?.signatures || []).length);
    const baseLamports = sigCount * BASE_FEE_LAMPORTS;
    const priorityLamports = Math.max(0, feeLamports - baseLamports);
    const effMicroLamports = cu > 0 ? Math.round((priorityLamports * 1_000_000) / cu) : 0;

    let verdict = "Base Fee Only";
    if (priorityLamports > 100_000) verdict = "High Priority Tip";
    else if (priorityLamports > 0) verdict = "Priority Included";

    const instructions = tx.transaction?.message?.instructions || [];
    const progIds = [...new Set(instructions.map((ix) => ix.programId).filter(Boolean))];
    const logs = (meta.logMessages || []).slice(0, 18);

    if (this.els.txStatusVal) {
      this.els.txStatusVal.textContent = failed ? "Failed" : "Confirmed";
      this.els.txStatusVal.style.color = failed ? "#f87171" : "#14f195";
    }
    if (this.els.txSlotSub) this.els.txSlotSub.textContent = `Slot ${Number(tx.slot || 0).toLocaleString()} · ${latencyMs} ms`;
    if (this.els.txCuVal) this.els.txCuVal.textContent = cu ? cu.toLocaleString() : "N/A";
    if (this.els.txCuSub) this.els.txCuSub.textContent = `Signature: ${shortAddr(sig)}`;
    if (this.els.txFeeVal) this.els.txFeeVal.textContent = `${(feeLamports / LAMPORTS_PER_SOL).toFixed(9)} SOL`;
    if (this.els.txFeeSplitSub) {
      this.els.txFeeSplitSub.textContent = `Base ${baseLamports.toLocaleString()} + Priority ${priorityLamports.toLocaleString()} lamports`;
    }
    if (this.els.txVerdictVal) this.els.txVerdictVal.textContent = verdict;
    if (this.els.txEffSub) this.els.txEffSub.textContent = `Effective: ${effMicroLamports.toLocaleString()} µL / CU`;
    if (this.els.txProgCount) {
      this.els.txProgCount.textContent = `${progIds.length} program${progIds.length === 1 ? "" : "s"}`;
    }
    if (this.els.txProgramList) {
      this.els.txProgramList.innerHTML = progIds.length
        ? progIds
            .map((id) => {
              const label = KNOWN_PROGRAMS[id] ? ` (${KNOWN_PROGRAMS[id]})` : "";
              return `<li>${escapeHtml(id)}<span class="muted">${escapeHtml(label)}</span></li>`;
            })
            .join("")
        : `<li class="muted">No top-level program IDs parsed.</li>`;
    }
    if (this.els.txLogsBox) {
      this.els.txLogsBox.textContent = logs.length
        ? logs.join("\n")
        : "No log messages returned for this transaction.";
    }

    this.state.lastDecodedTx = {
      decodedAt: new Date().toISOString(),
      signature: sig,
      status: failed ? "Failed" : "Confirmed",
      slot: Number(tx.slot || 0),
      latencyMs,
      computeUnitsConsumed: cu,
      totalFeeLamports: feeLamports,
      totalFeeSol: Number((feeLamports / LAMPORTS_PER_SOL).toFixed(9)),
      baseLamports,
      priorityLamports,
      effectiveMicroLamportsPerCu: effMicroLamports,
      verdict,
      programs: progIds.map((id) => ({ id, name: KNOWN_PROGRAMS[id] || "Custom Program" })),
      logLines: logs.slice(0, 8),
    };
    return this.state.lastDecodedTx;
  }

  async decodeTransaction(args = {}) {
    if (args.fetchLatestDevnet === true) {
      return this.fetchLatestDevnetTx();
    }
    if (args.network && Object.hasOwn(NETWORK_PRESETS, args.network)) {
      this.setNetworkPreset(args.network);
    }

    const sig = String(args.signature ?? this.els.txSigInput?.value ?? "").trim();
    if (sig.length < 40) {
      const reason = "Please provide a valid Solana transaction signature (40+ characters), or set fetchLatestDevnet to true.";
      this.showAlert(this.els.txAlert, reason, true);
      return { ok: false, field: "signature", reason };
    }

    if (this.els.txSigInput) this.els.txSigInput.value = sig;
    this.switchTab("tx");
    const url = this.getRpcUrl();
    this.showAlert(this.els.txAlert, "");
    this.setStatus("busy", "Decoding Tx...");
    if (this.els.decodeTxBtn) this.els.decodeTxBtn.disabled = true;

    try {
      const res = await solanaRpc(url, "getTransaction", [
        sig,
        { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
      ]);
      if (!res.result) {
        throw new Error("Transaction not found on the selected RPC network. Check whether it belongs to Devnet or Mainnet.");
      }
      const decoded = this.renderDecodedTx(res.result, sig, res.latencyMs);
      this.setStatus("ok", `Decoded · ${res.latencyMs} ms`);
      return { ok: true, ...decoded };
    } catch (err) {
      const reason = err?.message || "Transaction decode error.";
      this.setStatus("err", "Decode Error");
      this.showAlert(this.els.txAlert, reason, true);
      return { ok: false, signature: sig, reason };
    } finally {
      if (this.els.decodeTxBtn) this.els.decodeTxBtn.disabled = false;
    }
  }

  async fetchLatestDevnetTx() {
    this.setNetworkPreset("devnet");
    this.switchTab("tx");
    this.showAlert(this.els.txAlert, "");
    this.setStatus("busy", "Fetching live Devnet tx...");
    if (this.els.fetchLatestTxBtn) this.els.fetchLatestTxBtn.disabled = true;

    try {
      const sigRes = await solanaRpc(NETWORK_PRESETS.devnet.url, "getSignaturesForAddress", [
        "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
        { limit: 3 },
      ]);
      const list = sigRes.result || [];
      if (!list.length) {
        throw new Error("No recent Devnet transactions returned right now — try again in a second.");
      }
      const sig = list[0].signature;
      if (this.els.txSigInput) this.els.txSigInput.value = sig;
      return await this.decodeTransaction({ signature: sig, network: "devnet" });
    } catch (err) {
      const reason = err?.message || "Failed to fetch live Devnet transaction.";
      this.setStatus("err", "Fetch Error");
      this.showAlert(this.els.txAlert, reason, true);
      return { ok: false, reason };
    } finally {
      if (this.els.fetchLatestTxBtn) this.els.fetchLatestTxBtn.disabled = false;
    }
  }

  checkAuditSnapshot(args = {}) {
    const title = String(args.reportTitle ?? "").trim();
    if (!title) {
      return { ok: false, field: "reportTitle", reason: "Please provide a non-empty reportTitle for the audit snapshot." };
    }
    if (title.length > 120) {
      return { ok: false, field: "reportTitle", reason: "reportTitle must be 120 characters or fewer." };
    }
    const network = String(args.network ?? networkIdFromUrl(this.getRpcUrl())).trim().toLowerCase();
    if (!Object.hasOwn(NETWORK_PRESETS, network)) {
      return {
        ok: false,
        field: "network",
        reason: `Unknown network "${network}". Choose devnet, mainnet-beta, or local-lantern.`,
      };
    }
    const note = String(args.auditorNote ?? "").trim().slice(0, 300);

    const summaryParts = [];
    if (this.state.lastBenchmark) {
      summaryParts.push(`RPC ${this.state.lastBenchmark.avgLatencyMs}ms (Slot ${this.state.lastBenchmark.slot}, P75 ${this.state.lastBenchmark.feeStats.p75} µL/CU)`);
    }
    if (this.state.lastJitter) {
      summaryParts.push(`Jitter ${this.state.lastJitter.jitterMs}ms (${this.state.lastJitter.minMs}-${this.state.lastJitter.maxMs}ms)`);
    }
    if (this.state.lastRentAudit) {
      summaryParts.push(`Rent ${this.state.lastRentAudit.reclaimableSol} SOL across ${this.state.lastRentAudit.emptyAccounts} empty ATAs`);
    }
    if (this.state.lastDecodedTx) {
      summaryParts.push(`Tx ${shortAddr(this.state.lastDecodedTx.signature)} (${this.state.lastDecodedTx.computeUnitsConsumed} CU)`);
    }
    const telemetrySummary = summaryParts.length
      ? summaryParts.join(" · ")
      : "Baseline snapshot (no prior RPC/rent probes run yet in this session)";

    return {
      ok: true,
      normalized: {
        reportTitle: title,
        network,
        networkLabel: NETWORK_PRESETS[network].label,
        auditorNote: note || "None",
      },
      telemetrySummary,
    };
  }

  async commitAuditSnapshot(args = {}) {
    const check = this.checkAuditSnapshot(args);
    if (!check.ok) {
      this.showAlert(this.els.auditAlert, check.reason, true);
      return check;
    }

    const committedAt = new Date().toISOString();
    const payload = {
      schema: "solpulse-agentic-audit/v1",
      committedAt,
      reportTitle: check.normalized.reportTitle,
      network: check.normalized.network,
      auditorNote: check.normalized.auditorNote,
      telemetrySummary: check.telemetrySummary,
      snapshot: {
        benchmark: this.state.lastBenchmark,
        jitter: this.state.lastJitter,
        rentAudit: this.state.lastRentAudit
          ? {
              address: this.state.lastRentAudit.address,
              emptyAccounts: this.state.lastRentAudit.emptyAccounts,
              reclaimableSol: this.state.lastRentAudit.reclaimableSol,
            }
          : null,
        decodedTx: this.state.lastDecodedTx
          ? {
              signature: this.state.lastDecodedTx.signature,
              computeUnitsConsumed: this.state.lastDecodedTx.computeUnitsConsumed,
              totalFeeLamports: this.state.lastDecodedTx.totalFeeLamports,
            }
          : null,
      },
    };

    const sha256Digest = await computeSha256Hex(payload);
    const auditId = `SPA-${sha256Digest.slice(0, 8).toUpperCase()}`;
    const entry = {
      auditId,
      sha256Digest,
      committedAt,
      reportTitle: check.normalized.reportTitle,
      network: check.normalized.network,
      auditorNote: check.normalized.auditorNote,
      telemetrySummary: check.telemetrySummary,
      payload,
    };

    this.state.auditLedger.unshift(entry);
    this.saveLedger();
    this.renderAuditLedger();
    this.switchTab("ledger");
    this.showAlert(
      this.els.auditAlert,
      `Committed immutable audit snapshot ${auditId} (SHA-256: ${sha256Digest.slice(0, 16)}…).`,
      false
    );

    return {
      ok: true,
      auditId,
      sha256Digest,
      committedAt,
      reportTitle: entry.reportTitle,
      network: entry.network,
      auditorNote: entry.auditorNote,
      telemetrySummary: entry.telemetrySummary,
      ledgerCount: this.state.auditLedger.length,
      sly_data: {
        last_audit_id: auditId,
      },
    };
  }

  downloadAuditReceipt(auditId) {
    const entry = this.state.auditLedger.find((item) => item.auditId === auditId);
    if (!entry) return;
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${entry.auditId.toLowerCase()}-solpulse-receipt.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  renderAuditLedger() {
    const count = this.state.auditLedger.length;
    if (this.els.ledgerCountBadge) {
      this.els.ledgerCountBadge.textContent = `${count} committed`;
    }
    if (!this.els.ledgerTableBody) return;

    if (!count) {
      this.els.ledgerTableBody.innerHTML = `<tr><td colspan="5" class="empty-cell">No committed audit snapshots yet. Commit one above or ask the AI Assistant below.</td></tr>`;
      return;
    }

    this.els.ledgerTableBody.innerHTML = this.state.auditLedger
      .slice(0, 20)
      .map(
        (entry) => `
        <tr>
          <td class="mono"><strong style="color:#14f195">${escapeHtml(entry.auditId)}</strong><div class="muted small">${escapeHtml(entry.committedAt.slice(0, 19).replace("T", " "))}Z</div></td>
          <td><strong>${escapeHtml(entry.reportTitle)}</strong><div class="muted small">${escapeHtml(entry.auditorNote)}</div></td>
          <td><span class="prog-badge prog-spl">${escapeHtml(entry.network)}</span></td>
          <td class="mono small" title="${escapeHtml(entry.sha256Digest)}">${escapeHtml(entry.sha256Digest.slice(0, 16))}…<div class="muted">${escapeHtml(entry.telemetrySummary.slice(0, 68))}</div></td>
          <td><button class="pill-btn dl-receipt-btn" data-id="${escapeHtml(entry.auditId)}" type="button">Download JSON</button></td>
        </tr>
      `
      )
      .join("");

    this.els.ledgerTableBody.querySelectorAll(".dl-receipt-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.downloadAuditReceipt(btn.dataset.id));
    });
  }

  bindEvents() {
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => this.switchTab(btn.dataset.tab));
    });

    this.els.rpcPreset?.addEventListener("change", () => {
      this.els.customRpcInput?.classList.toggle("hidden", this.els.rpcPreset.value !== "custom");
    });

    this.els.runBenchmarkBtn?.addEventListener("click", () => this.runBenchmark());
    this.els.runJitterBtn?.addEventListener("click", () => this.runJitterProbe());
    this.els.compareRpcBtn?.addEventListener("click", () => this.compareRpcs());
    this.els.cuPreset?.addEventListener("change", () => this.updateFeeCalculator());
    this.els.tierSelect?.addEventListener("change", () => this.updateFeeCalculator());
    this.els.scanRentBtn?.addEventListener("click", () => this.auditWalletRent());
    this.els.exportRentBtn?.addEventListener("click", () => this.exportRentJson());
    this.els.decodeTxBtn?.addEventListener("click", () => this.decodeTransaction());
    this.els.fetchLatestTxBtn?.addEventListener("click", () => this.fetchLatestDevnetTx());

    this.els.commitAuditBtn?.addEventListener("click", () => {
      this.commitAuditSnapshot({
        reportTitle: this.els.auditTitleInput?.value || "",
        network: this.els.auditNetworkSelect?.value || "devnet",
        auditorNote: this.els.auditNoteInput?.value || "",
      });
    });

    document.querySelectorAll(".pill-btn[data-address]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.address === "demo") {
          this.loadSampleAuditPreview();
          return;
        }
        if (this.els.rpcPreset) this.els.rpcPreset.value = btn.dataset.net;
        this.els.customRpcInput?.classList.add("hidden");
        if (this.els.walletAddressInput) this.els.walletAddressInput.value = btn.dataset.address;
        this.auditWalletRent({ address: btn.dataset.address });
      });
    });
  }
}

export class App {
  static page = typeof document !== "undefined" ? new SolPulsePage() : null;
}
