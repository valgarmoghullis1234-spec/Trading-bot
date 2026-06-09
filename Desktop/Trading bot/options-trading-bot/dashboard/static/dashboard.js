/* ================================================================
   Options Trading Bot – Dashboard Client
   Socket.IO + Chart.js  (vanilla JS, no framework)
   ================================================================ */

(function () {
  "use strict";

  // ── Socket.IO connection ────────────────────────────────────────
  const socket = io();

  // ── DOM refs ────────────────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const elClock         = $("#clock");
  const elStatusBadge   = $("#agent-status-badge");
  const elNifty         = $("#mkt-nifty");
  const elBankNifty     = $("#mkt-banknifty");
  const elVix           = $("#mkt-vix");
  const elPcr           = $("#mkt-pcr");
  const elPositions     = $("#positions-tbody");
  const elSignalContent = $("#signal-content");
  const elTradesTbody   = $("#trades-tbody");
  const elStatTotal     = $("#stat-total");
  const elStatWinrate   = $("#stat-winrate");
  const elStatGrossPnl  = $("#stat-gross-pnl");
  const elStatCharges   = $("#stat-charges");
  const elStatPnl       = $("#stat-pnl");
  const elStatPnlPct    = $("#stat-pnlpct");
  const elLogContainer  = $("#log-container");
  const elJournalList   = $("#journal-list");

  // ── Local state mirrors ─────────────────────────────────────────
  let trades = [];
  let positions = [];
  let cumulativePnl = [];
  let journalEntries = [];
  let logLines = [];
  let startingCapital = 500000; // default, updated from backend
  let isPaperMode = false;

  // ── Clock ───────────────────────────────────────────────────────
  function tickClock() {
    const now = new Date();
    elClock.textContent = now.toLocaleTimeString("en-IN", { hour12: false });
  }
  setInterval(tickClock, 1000);
  tickClock();

  // ── Tab navigation ──────────────────────────────────────────────
  $$(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".tab-btn").forEach((b) => b.classList.remove("active"));
      $$(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $("#panel-" + btn.dataset.tab).classList.add("active");
    });
  });

  // ── Pause / Resume Trading ──────────────────────────────────────
  const pauseBtn = $("#btn-pause-trading");
  const pauseBanner = $("#pause-banner");
  let _tradingPaused = false;

  function applyPauseState(paused) {
    _tradingPaused = paused;
    if (paused) {
      pauseBtn.textContent = "▶ Resume Trading";
      pauseBtn.classList.add("paused");
      pauseBanner.style.display = "block";
    } else {
      pauseBtn.textContent = "⏸ Pause Trading";
      pauseBtn.classList.remove("paused");
      pauseBanner.style.display = "none";
    }
  }

  if (pauseBtn) {
    pauseBtn.addEventListener("click", () => {
      const endpoint = _tradingPaused ? "/api/trading/resume" : "/api/trading/pause";
      const action = _tradingPaused ? "Resume" : "Pause";
      if (!confirm(`${action} trading?\n\n${_tradingPaused ? "The bot will resume opening new positions." : "The bot will stop opening new positions.\nExisting positions will still be monitored for SL/TP."}`)) return;
      pauseBtn.disabled = true;
      fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" } })
        .then((r) => r.json())
        .then((d) => { if (d.status === "ok") applyPauseState(d.trading_paused); })
        .catch((err) => alert("Error: " + err.message))
        .finally(() => { pauseBtn.disabled = false; });
    });
  }

  // ── Square Off All ──────────────────────────────────────────────
  const squareOffBtn = $("#btn-squareoff");
  if (squareOffBtn) {
    squareOffBtn.addEventListener("click", () => {
      if (!confirm("EMERGENCY: Square off ALL open positions?\n\nThis action cannot be undone.")) return;
      squareOffBtn.disabled = true;
      squareOffBtn.textContent = "Processing...";

      fetch("/api/squareoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      })
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
          return r.json();
        })
        .then((d) => {
          alert(d.message || "Square off triggered");
          console.log("Square off response:", d);
        })
        .catch((err) => {
          console.error("Square off error:", err);
          alert("Square off error: " + err.message);
        })
        .finally(() => {
          squareOffBtn.disabled = false;
          squareOffBtn.textContent = "SQUARE OFF ALL";
        });
    });
  }

  // ── Close Individual Position or Spread ─────────────────────────
  function closePosition(id, isSpread) {
    isSpread = isSpread || false;
    const typeLabel = isSpread ? "spread" : "position";

    if (!id) {
      alert("Error: No ID provided for position");
      return;
    }

    if (!confirm(`Close ${typeLabel} (${id})?\n\nThis action cannot be undone.`)) return;

    const payload = isSpread
      ? { spread_group_id: id }
      : { trade_id: id };

    console.log("Closing position:", payload);

    fetch("/api/close-position", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
        return r.json();
      })
      .then((d) => {
        console.log("Close response:", d);
        if (d.status === "error") {
          alert("Error: " + (d.message || `Failed to close ${typeLabel}`));
        } else {
          alert(d.message || `${typeLabel} closed successfully`);
        }
      })
      .catch((err) => {
        console.error("Close position error:", err);
        alert("Close error: " + err.message);
      });
  }

  // Close spread (both legs at once)
  function closeSpread(spreadGroupId, displayId) {
    if (!spreadGroupId) {
      alert("Error: No spread ID provided");
      return;
    }

    if (!confirm(`Close spread ${displayId}?\n\nThis will close all legs. This action cannot be undone.`)) return;

    fetch("/api/close-position", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spread_group_id: spreadGroupId }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
        return r.json();
      })
      .then((d) => {
        if (d.status === "error") {
          alert("Error: " + (d.message || "Failed to close spread"));
        } else {
          alert(d.message || "Spread closed successfully");
        }
      })
      .catch((err) => {
        console.error("Close spread error:", err);
        alert("Close error: " + err.message);
      });
  }

  // Make functions available globally for onclick handlers
  window.closePosition = closePosition;
  window.closeSpread = closeSpread;

  // ================================================================
  //  CHARTS  (Chart.js 4.x)
  // ================================================================

  const chartColors = {
    blue: "#58a6ff",
    green: "#3fb950",
    red: "#f85149",
    orange: "#d29922",
    purple: "#bc8cff",
    cyan: "#39d2c0",
    gridLine: "rgba(48,54,61,.6)",
    text: "#8b949e",
  };

  const defaultScales = {
    x: { ticks: { color: chartColors.text, maxTicksLimit: 12 }, grid: { color: chartColors.gridLine } },
    y: { ticks: { color: chartColors.text }, grid: { color: chartColors.gridLine } },
  };

  // 1. Cumulative P&L line chart
  const ctxCum = $("#chart-cumulative").getContext("2d");
  const chartCumulative = new Chart(ctxCum, {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "Cumulative P&L",
        data: [],
        borderColor: chartColors.cyan,
        backgroundColor: "rgba(57,210,192,.1)",
        fill: true,
        tension: 0.3,
        pointRadius: 3,
        pointBackgroundColor: chartColors.cyan,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: defaultScales,
    },
  });

  // 2. Win/Loss by strategy bar chart
  const ctxWL = $("#chart-winloss").getContext("2d");
  const chartWinLoss = new Chart(ctxWL, {
    type: "bar",
    data: {
      labels: [],
      datasets: [
        { label: "Wins", data: [], backgroundColor: chartColors.green },
        { label: "Losses", data: [], backgroundColor: chartColors.red },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: chartColors.text } } },
      scales: defaultScales,
    },
  });

  // 3. P&L distribution histogram
  const ctxDist = $("#chart-distribution").getContext("2d");
  const chartDistribution = new Chart(ctxDist, {
    type: "bar",
    data: {
      labels: [],
      datasets: [{
        label: "Trades",
        data: [],
        backgroundColor: [],
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: defaultScales,
    },
  });

  // 4. Confidence vs Outcome scatter
  const ctxScatter = $("#chart-scatter").getContext("2d");
  const chartScatter = new Chart(ctxScatter, {
    type: "scatter",
    data: {
      datasets: [
        { label: "WIN", data: [], backgroundColor: chartColors.green, pointRadius: 6 },
        { label: "LOSS", data: [], backgroundColor: chartColors.red, pointRadius: 6 },
        { label: "BE", data: [], backgroundColor: chartColors.orange, pointRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: chartColors.text } } },
      scales: {
        x: { title: { display: true, text: "Confidence %", color: chartColors.text }, ticks: { color: chartColors.text }, grid: { color: chartColors.gridLine }, min: 0, max: 100 },
        y: { title: { display: true, text: "P&L", color: chartColors.text }, ticks: { color: chartColors.text }, grid: { color: chartColors.gridLine } },
      },
    },
  });

  // ================================================================
  //  UPDATE HELPERS
  // ================================================================

  // Track previous values for flash animation
  let _prevMarket = { nifty: 0, banknifty: 0, vix: 0 };

  function flashEl(el, direction) {
    el.classList.remove("flash-up", "flash-down");
    // Force reflow to restart animation
    void el.offsetWidth;
    el.classList.add(direction > 0 ? "flash-up" : "flash-down");
  }

  function updateChangeEl(el, chp, ch) {
    if (!el) return;
    if (chp == null || chp === 0) {
      el.textContent = "";
      el.className = "card-change flat";
      return;
    }
    const arrow = chp > 0 ? "\u25B2" : "\u25BC";
    const sign = chp > 0 ? "+" : "";
    el.textContent = `${arrow} ${sign}${ch.toFixed(2)} (${sign}${chp.toFixed(2)}%)`;
    el.className = "card-change " + (chp > 0 ? "up" : chp < 0 ? "down" : "flat");
  }

  function updateMarket(d) {
    // Flash if value changed
    if (_prevMarket.nifty && d.nifty !== _prevMarket.nifty) flashEl(elNifty, d.nifty - _prevMarket.nifty);
    if (_prevMarket.banknifty && d.banknifty !== _prevMarket.banknifty) flashEl(elBankNifty, d.banknifty - _prevMarket.banknifty);
    if (_prevMarket.vix && d.vix !== _prevMarket.vix) flashEl(elVix, d.vix - _prevMarket.vix);

    _prevMarket = { nifty: d.nifty, banknifty: d.banknifty, vix: d.vix };

    elNifty.textContent = formatNum(d.nifty);
    elBankNifty.textContent = formatNum(d.banknifty);
    elVix.textContent = formatNum(d.vix);
    elPcr.textContent = d.pcr != null ? d.pcr.toFixed(3) : "--";

    // Change % indicators
    updateChangeEl($("#mkt-nifty-chg"), d.nifty_chp, d.nifty_ch);
    updateChangeEl($("#mkt-banknifty-chg"), d.banknifty_chp, d.banknifty_ch);
    updateChangeEl($("#mkt-vix-chg"), d.vix_chp, d.vix_ch);
  }

  function updateStatus(status) {
    elStatusBadge.textContent = status;
    elStatusBadge.className = "badge badge-" + status;
  }

  function updatePositions(positions) {
    if (!positions || positions.length === 0) {
      elPositions.innerHTML = '<tr><td colspan="14" style="color:var(--text-muted);text-align:center;">No open positions</td></tr>';
      return;
    }

    // ── helpers ────────────────────────────────────────────────
    function calcDTE(expiryStr) {
      if (!expiryStr) return "—";
      const MON = {jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
      const m = expiryStr.match(/^(\d{1,2})([A-Za-z]{3})(\d{2,4})$/);
      if (!m) return esc(expiryStr);
      const yr = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      const expDate = new Date(yr, MON[m[2].toLowerCase()], +m[1]);
      const today = new Date(); today.setHours(0,0,0,0);
      const diff = Math.round((expDate - today) / 86400000);
      if (diff === 0) return '<span class="dte-today">Exp Today</span>';
      if (diff < 0)   return '<span class="dte-today">' + diff + 'd</span>';
      return diff + "d";
    }

    function slPctAway(ltp, sl) {
      if (!sl || !ltp) return "";
      const pct = ((ltp - sl) / sl * 100).toFixed(1);
      return (pct > 0 ? "+" : "") + pct + "%";
    }

    function slRowClass(ltp, sl, side) {
      if (!sl || !ltp) return "";
      const dist = Math.abs((ltp - sl) / sl);
      if (dist <= 0.03) return "sl-critical";
      if (dist <= 0.08) return "sl-warning";
      return "";
    }

    function targetHit(ltp, target, side) {
      if (!target || !ltp) return false;
      return side === -1 ? ltp <= target : ltp >= target;
    }

    // ── build rows ─────────────────────────────────────────────
    const rows = [];
    let totalPnl = 0;

    positions.forEach(p => {
      const isSpreadSummary = p.is_spread_summary === true;
      const isSpreadLeg = p.is_spread_leg === true;
      const pnl = p.pnl || 0;
      const pnlCls = pnl > 0 ? "pnl-pos" : pnl < 0 ? "pnl-neg" : "";

      if (isSpreadSummary) {
        // Summary row for spread — show combined strikes and net entry cost
        const closeBtn = `<button class="btn-close" onclick="closeSpread('${esc(p.spread_group_id)}')" style="padding:2px 8px;font-size:.85rem;">✕</button>`;
        const side = -1; // spreads are net credit positions
        const rowCls = slRowClass(p.ltp, p.sl, side);
        const slValue = p.sl ? formatNum(p.sl) : "—";
        const slPct = slPctAway(p.ltp, p.sl);
        const tHit = targetHit(p.ltp, p.target, side);
        const tgtCell = p.target
          ? `<span${tHit ? ' style="color:var(--accent-green);font-weight:700;" title="Target reached"' : ""}>${formatNum(p.target)}${tHit ? " ✓" : ""}</span>`
          : "—";
        rows.push(`<tr class="spread-header${rowCls ? ' ' + rowCls : ''}">
          <td>${esc(p.instrument || "")}</td>
          <td style="font-weight:700;">${esc(String(p.strike || ""))}</td>
          <td>${esc(p.expiry || "")}</td>
          <td>${calcDTE(p.expiry)}</td>
          <td><strong>${esc(p.type || "")}</strong></td>
          <td></td>
          <td></td>
          <td>${formatNum(p.entry)}</td>
          <td>${formatNum(p.ltp)}</td>
          <td>${tgtCell}</td>
          <td class="${pnlCls}"><strong>${formatNum(pnl)}</strong></td>
          <td class="sl-cell">${slValue}</td>
          <td style="color:var(--text-muted);">${slPct}</td>
          <td style="text-align:center;">${closeBtn}</td>
        </tr>`);
        totalPnl += pnl;
      } else if (isSpreadLeg) {
        // Individual leg row — indented
        const side = (p.type || "").includes("SELL") ? -1 : 1;
        const ltpCls = p.ltp > p.entry ? "pnl-pos" : p.ltp < p.entry ? "pnl-neg" : "";
        const capital = side * (p.entry || 0) * (p.qty || 0);
        const rowCls = slRowClass(p.ltp, p.sl, side);
        const slValue = p.sl ? formatNum(p.sl) : "—";
        const slPct = slPctAway(p.ltp, p.sl);
        const tHit = targetHit(p.ltp, p.target, side);
        const tgtCell = p.target
          ? `<span${tHit ? ' style="color:var(--accent-green);font-weight:700;" title="Target reached"' : ""}>${formatNum(p.target)}${tHit ? " ✓" : ""}</span>`
          : "—";
        const entryCell = `${formatNum(p.entry)}<br><small style="color:var(--text-muted);font-size:.72rem;">${esc(p.entry_time || "")}</small>`;

        rows.push(`<tr class="spread-leg ${rowCls}">
          <td>${esc(p.instrument || "")}</td>
          <td>${esc(String(p.strike || ""))}</td>
          <td>${esc(p.expiry || "")}</td>
          <td>${calcDTE(p.expiry)}</td>
          <td><span style="margin-left:12px;">${esc(p.type || "")}</span></td>
          <td>${formatNum(capital)}</td>
          <td>${p.qty || 0}</td>
          <td>${entryCell}</td>
          <td class="${ltpCls}">${formatNum(p.ltp)}</td>
          <td>${tgtCell}</td>
          <td class="${pnlCls}">${formatNum(pnl)}</td>
          <td class="sl-cell">${slValue}</td>
          <td style="color:var(--text-muted);">${slPct}</td>
          <td></td>
        </tr>`);
      } else {
        // Solo position
        const side = (p.type || "").includes("SELL") ? -1 : 1;
        const ltpCls = p.ltp > p.entry ? "pnl-pos" : p.ltp < p.entry ? "pnl-neg" : "";
        const capital = side * (p.entry || 0) * (p.qty || 0);
        const rowCls = slRowClass(p.ltp, p.sl, side);
        const slValue = p.sl ? formatNum(p.sl) : "—";
        const slPct = slPctAway(p.ltp, p.sl);
        const tHit = targetHit(p.ltp, p.target, side);
        const tgtCell = p.target
          ? `<span${tHit ? ' style="color:var(--accent-green);font-weight:700;" title="Target reached"' : ""}>${formatNum(p.target)}${tHit ? " ✓" : ""}</span>`
          : "—";
        const entryCell = `${formatNum(p.entry)}<br><small style="color:var(--text-muted);font-size:.72rem;">${esc(p.entry_time || "")}</small>`;
        const closeBtn = `<button class="btn-close-pos" onclick="closePosition('${esc(p.trade_id || '')}')" title="Close this position">✕</button>`;

        rows.push(`<tr${rowCls ? ` class="${rowCls}"` : ""}>
          <td>${esc(p.instrument || "")}</td>
          <td>${esc(String(p.strike || ""))}</td>
          <td>${esc(p.expiry || "")}</td>
          <td>${calcDTE(p.expiry)}</td>
          <td>${esc(p.type || "")}</td>
          <td>${formatNum(capital)}</td>
          <td>${p.qty || 0}</td>
          <td>${entryCell}</td>
          <td class="${ltpCls}">${formatNum(p.ltp)}</td>
          <td>${tgtCell}</td>
          <td class="${pnlCls}">${formatNum(pnl)}</td>
          <td class="sl-cell">${slValue}</td>
          <td style="color:var(--text-muted);">${slPct}</td>
          <td style="text-align:center;">${closeBtn}</td>
        </tr>`);
        totalPnl += pnl;
      }
    });

    // ── overall P&L footer ─────────────────────────────────────
    const totalCls = totalPnl > 0 ? "pnl-pos" : totalPnl < 0 ? "pnl-neg" : "";
    rows.push(`<tr style="border-top:2px solid var(--border);font-weight:600;">
      <td colspan="10" style="text-align:right;padding-right:12px;color:var(--text-secondary);">Overall P&L</td>
      <td class="${totalCls}" style="font-size:1.1rem;">${formatNum(totalPnl)}</td>
      <td colspan="3"></td>
    </tr>`);

    elPositions.innerHTML = rows.join("");
  }

  function updateSignal(sig) {
    if (!sig) return;
    elSignalContent.innerHTML = `
      <div class="signal-row">
        <div class="signal-item"><label>Action</label><span>${esc(sig.action || "")}</span></div>
        <div class="signal-item"><label>Instrument</label><span>${esc(sig.instrument || "")}</span></div>
        <div class="signal-item"><label>Strike</label><span>${esc(String(sig.strike || ""))}</span></div>
        <div class="signal-item"><label>Confidence</label><span>${sig.confidence || 0}%</span></div>
        <div class="signal-item"><label>Time</label><span>${esc(sig.timestamp || "")}</span></div>
      </div>
      <p style="margin-top:12px;color:var(--text-secondary);font-size:.85rem;">${esc(sig.reasoning || "")}</p>`;
  }

  function rebuildTradesTable() {
    if (trades.length === 0) {
      elTradesTbody.innerHTML = '<tr><td colspan="13" style="color:var(--text-muted);text-align:center;">No trades yet</td></tr>';
    } else {
      const rows = trades.map((t) => {
        const isSpreadSummary = t.is_spread_summary === true;
        const isSpreadLeg = t.is_spread_leg === true;

        let rowClass = '';
        let strategyText = esc(t.strategy || "");
        let strikeCell = esc(String(t.strike || ""));

        if (isSpreadSummary) {
          rowClass = 'class="spread-header"';
        } else if (isSpreadLeg) {
          rowClass = 'class="spread-leg"';
        }

        // For spread legs, show side + strike in strategy column
        if (isSpreadLeg) {
          strategyText = `<span style="margin-left:12px;">${esc(t.strategy || "")}</span>`;
        }

        // No close button in trades history table
        let closeBtn = '<td></td>';

        return `
          <tr ${rowClass}>
            <td>${t.trade_no || ''}</td>
            <td style="white-space:nowrap;">${esc(t.timestamp || t.entry_time || "")}</td>
            <td>${strategyText}</td>
            <td>${esc(t.instrument || "")}</td>
            <td>${strikeCell}</td>
            <td>${esc(t.expiry || "")}</td>
            <td>${formatNum(t.entry)}</td>
            <td>${formatNum(t.exit)}</td>
            <td class="${(t.gross_pnl || 0) >= 0 ? "pnl-pos" : "pnl-neg"}">${formatNum(t.gross_pnl)}</td>
            <td style="color:var(--text-secondary);">${formatNum(t.charges)}</td>
            <td class="${(t.pnl || 0) >= 0 ? "pnl-pos" : "pnl-neg"}">${formatNum(t.pnl)}</td>
            <td>${esc(t.outcome || "")}</td>
            <td>${t.confidence || 0}%</td>
            ${closeBtn}
          </tr>`;
      }).join("");

      elTradesTbody.innerHTML = rows;
    }

    // Summary stats: only count top-level trades (spreads + standalones), not individual legs
    const topLevelTrades = trades.filter((t) => !t.is_spread_leg);
    const closedTrades = topLevelTrades.filter((t) => t.outcome !== "OPEN");
    const total = closedTrades.length;
    const wins = closedTrades.filter((t) => t.outcome === "WIN" || t.outcome === "PROFIT").length;
    const totalGross = closedTrades.reduce((s, t) => s + (t.gross_pnl || 0), 0);
    const totalCharges = closedTrades.reduce((s, t) => s + (t.charges || 0), 0);
    const totalPnl = closedTrades.reduce((s, t) => s + (t.pnl || 0), 0);

    elStatTotal.textContent = total;
    elStatWinrate.textContent = total ? (wins / total * 100).toFixed(1) + "%" : "0%";
    elStatGrossPnl.textContent = formatNum(totalGross);
    elStatGrossPnl.className = "card-value " + (totalGross >= 0 ? "green" : "red");
    elStatCharges.textContent = formatNum(totalCharges);
    elStatPnl.textContent = formatNum(totalPnl);
    elStatPnl.className = "card-value " + (totalPnl >= 0 ? "green" : "red");
    elStatPnlPct.textContent = (totalPnl / startingCapital * 100).toFixed(2) + "%";
    elStatPnlPct.className = "card-value " + (totalPnl >= 0 ? "green" : "red");
  }

  // ── Chart rebuilders ────────────────────────────────────────────

  function rebuildCumulativeChart() {
    chartCumulative.data.labels = cumulativePnl.map((p) => p.time);
    chartCumulative.data.datasets[0].data = cumulativePnl.map((p) => p.pnl);
    chartCumulative.update();
  }

  function rebuildWinLossChart() {
    const map = {};
    trades.forEach((t) => {
      if (t.outcome === "OPEN") return; // skip open trades
      const s = t.strategy || "Unknown";
      if (!map[s]) map[s] = { wins: 0, losses: 0 };
      if (t.outcome === "WIN" || t.outcome === "PROFIT") map[s].wins++;
      else if (t.outcome === "LOSS") map[s].losses++;
    });
    const labels = Object.keys(map);
    chartWinLoss.data.labels = labels;
    chartWinLoss.data.datasets[0].data = labels.map((l) => map[l].wins);
    chartWinLoss.data.datasets[1].data = labels.map((l) => map[l].losses);
    chartWinLoss.update();
  }

  function rebuildDistributionChart() {
    const closed = trades.filter((t) => t.outcome !== "OPEN");
    if (closed.length === 0) { chartDistribution.update(); return; }
    const pnls = closed.map((t) => t.pnl || 0);
    const min = Math.min(...pnls);
    const max = Math.max(...pnls);
    const bucketCount = 10;
    const range = (max - min) || 1;
    const step = range / bucketCount;
    const buckets = Array(bucketCount).fill(0);
    const labels = [];
    for (let i = 0; i < bucketCount; i++) {
      const lo = min + i * step;
      labels.push(lo.toFixed(0));
      pnls.forEach((v) => {
        if (v >= lo && (i === bucketCount - 1 ? v <= lo + step : v < lo + step)) buckets[i]++;
      });
    }
    const colors = labels.map((l) => parseFloat(l) >= 0 ? chartColors.green : chartColors.red);
    chartDistribution.data.labels = labels;
    chartDistribution.data.datasets[0].data = buckets;
    chartDistribution.data.datasets[0].backgroundColor = colors;
    chartDistribution.update();
  }

  function rebuildScatterChart() {
    const wins = [], losses = [], be = [];
    trades.forEach((t) => {
      if (t.outcome === "OPEN") return; // skip open trades
      const pt = { x: t.confidence || 0, y: t.pnl || 0 };
      if (t.outcome === "WIN" || t.outcome === "PROFIT") wins.push(pt);
      else if (t.outcome === "LOSS") losses.push(pt);
      else be.push(pt);
    });
    chartScatter.data.datasets[0].data = wins;
    chartScatter.data.datasets[1].data = losses;
    chartScatter.data.datasets[2].data = be;
    chartScatter.update();
  }

  function rebuildAllCharts() {
    rebuildCumulativeChart();
    rebuildWinLossChart();
    rebuildDistributionChart();
    rebuildScatterChart();
  }

  // ── Log renderer ────────────────────────────────────────────────

  function appendLog(entry) {
    const div = document.createElement("div");
    div.className = "log-line log-" + (entry.level || "INFO");
    div.textContent = `[${entry.timestamp || ""}] [${entry.level || "INFO"}] ${entry.message || ""}`;
    elLogContainer.appendChild(div);
    // Keep max 100 lines in DOM
    while (elLogContainer.children.length > 100) {
      elLogContainer.removeChild(elLogContainer.firstChild);
    }
    elLogContainer.scrollTop = elLogContainer.scrollHeight;
  }

  // ── Journal renderer ────────────────────────────────────────────

  function renderJournal() {
    const dateFilter = $("#journal-date").value;
    const stratFilter = $("#journal-strategy").value;
    const outcomeFilter = $("#journal-outcome").value;

    let filtered = journalEntries;
    if (dateFilter) filtered = filtered.filter((e) => e.date === dateFilter);
    if (stratFilter) filtered = filtered.filter((e) => e.strategy === stratFilter);
    if (outcomeFilter) filtered = filtered.filter((e) => e.outcome === outcomeFilter);

    if (filtered.length === 0) {
      elJournalList.innerHTML = '<p style="color:var(--text-muted);">No journal entries match filters.</p>';
      return;
    }
    elJournalList.innerHTML = filtered.map((e) => `
      <div class="journal-entry">
        <h4>${esc(e.strategy || "Trade")} - ${esc(e.outcome || "")}</h4>
        <div class="meta">${esc(e.date || "")}</div>
        <div class="body">${markdownToHtml(e.markdown || "")}</div>
      </div>`).join("");
  }

  // Populate strategy dropdown from journal data
  function updateStrategyDropdown() {
    const sel = $("#journal-strategy");
    const strategies = [...new Set(journalEntries.map((e) => e.strategy).filter(Boolean))];
    const current = sel.value;
    sel.innerHTML = '<option value="">All Strategies</option>' +
      strategies.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
    sel.value = current;
  }

  // Journal filter listeners
  ["journal-date", "journal-strategy", "journal-outcome"].forEach((id) => {
    $("#" + id).addEventListener("change", renderJournal);
  });

  // ================================================================
  //  SOCKET.IO EVENT HANDLERS
  // ================================================================

  socket.on("connect", () => {
    appendLog({ level: "INFO", message: "Dashboard connected", timestamp: new Date().toLocaleTimeString("en-IN", { hour12: false }) });
  });

  socket.on("disconnect", () => {
    appendLog({ level: "ERROR", message: "Dashboard disconnected", timestamp: new Date().toLocaleTimeString("en-IN", { hour12: false }) });
  });

  // ── Hydrate from state object ────────────────────────────────
  function hydrateFromState(state) {
    if (state.starting_balance) startingCapital = state.starting_balance;
    isPaperMode = !!state.paper_mode;
    const badge = document.getElementById("paper-badge");
    if (badge) badge.style.display = isPaperMode ? "inline-block" : "none";
    if (typeof state.trading_paused === "boolean") applyPauseState(state.trading_paused);
    if (state.market) updateMarket(state.market);
    if (state.agent_status) updateStatus(state.agent_status);
    if (state.positions) updatePositions(state.positions);
    if (state.last_signal) updateSignal(state.last_signal);
    if (state.trades_today) {
      trades = state.trades_today;
      rebuildTradesTable();
    }
    if (state.cumulative_pnl) {
      cumulativePnl = state.cumulative_pnl;
    }
    if (state.journal_entries) {
      journalEntries = state.journal_entries;
      updateStrategyDropdown();
      renderJournal();
    }
    if (state.logs) {
      elLogContainer.innerHTML = "";
      state.logs.forEach(appendLog);
    }
    rebuildAllCharts();
  }

  socket.on("init_state", (state) => {
    hydrateFromState(state);
  });

  // ── Poll /api/live every 3 seconds for dynamic updates ──────
  setInterval(() => {
    fetch("/api/live")
      .then((r) => r.json())
      .then((state) => {
        if (state.error) return;
        if (state.starting_balance) startingCapital = state.starting_balance;
        if (state.market) updateMarket(state.market);
        if (state.agent_status) updateStatus(state.agent_status);

        let positionsChanged = false;
        if (state.positions) {
          // Only update if positions data actually changed
          if (JSON.stringify(state.positions) !== JSON.stringify(positions)) {
            positions = state.positions;
            updatePositions(positions);
            positionsChanged = true;
          }
        }

        if (state.last_signal) updateSignal(state.last_signal);

        let tradesChanged = false;
        if (state.trades_today && state.trades_today.length) {
          // Only update if trade count or outcomes changed
          if (state.trades_today.length !== trades.length ||
              JSON.stringify(state.trades_today.map(t => t.outcome)) !== JSON.stringify(trades.map(t => t.outcome))) {
            trades = state.trades_today;
            rebuildTradesTable();
            tradesChanged = true;
          }
        }

        // Sync cumulative P&L from backend
        if (state.cumulative_pnl && state.cumulative_pnl.length) {
          cumulativePnl = state.cumulative_pnl;
        } else if (tradesChanged) {
          // Build cumulative P&L from closed trades if backend doesn't have it
          cumulativePnl = [];
          let cum = 0;
          trades.filter(t => t.outcome !== "OPEN").forEach(t => {
            cum += (t.pnl || 0);
            cumulativePnl.push({ time: t.trade_no || "", pnl: Math.round(cum * 100) / 100 });
          });
        }

        if (tradesChanged) rebuildAllCharts();

        isPaperMode = !!state.paper_mode;
        const badgeEl = document.getElementById("paper-badge");
        if (badgeEl) badgeEl.style.display = isPaperMode ? "inline-block" : "none";

        // Sync pause button with live agent state (survives page refresh)
        if (typeof state.trading_paused === "boolean") applyPauseState(state.trading_paused);
      })
      .catch(() => {});
  }, 3000);

  socket.on("market_update", (d) => {
    updateMarket(d);
  });

  socket.on("status_update", (d) => {
    updateStatus(d.status);
  });

  socket.on("positions_update", (d) => {
    updatePositions(d);
  });

  socket.on("signal_event", (sig) => {
    updateSignal(sig);
  });

  socket.on("trade_event", (t) => {
    // Update existing trade if it matches by trade_no, otherwise append
    const idx = trades.findIndex((x) => x.trade_no === t.trade_no);
    if (idx >= 0) {
      trades[idx] = t;
    } else {
      trades.push(t);
    }
    rebuildTradesTable();
    // Update cumulative P&L only for closed trades (non-zero pnl)
    if (t.pnl && t.outcome !== "OPEN") {
      const prev = cumulativePnl.length ? cumulativePnl[cumulativePnl.length - 1].pnl : 0;
      cumulativePnl.push({
        time: new Date().toLocaleTimeString("en-IN", { hour12: false }),
        pnl: Math.round((prev + (t.pnl || 0)) * 100) / 100,
      });
    }
    rebuildAllCharts();
  });

  socket.on("log_event", (entry) => {
    appendLog(entry);
  });

  socket.on("journal_event", (entry) => {
    journalEntries.push(entry);
    updateStrategyDropdown();
    renderJournal();
  });

  // ================================================================
  //  UTILITY FUNCTIONS
  // ================================================================

  function formatNum(v) {
    if (v == null || v === "") return "--";
    const n = parseFloat(v);
    if (isNaN(n)) return "--";
    return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function esc(s) {
    const el = document.createElement("span");
    el.textContent = s;
    return el.innerHTML;
  }

  /** Minimal markdown → HTML (bold, italic, code, headers, line breaks) */
  function markdownToHtml(md) {
    return md
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/^### (.+)$/gm, "<h5>$1</h5>")
      .replace(/^## (.+)$/gm, "<h4>$1</h4>")
      .replace(/^# (.+)$/gm, "<h3>$1</h3>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, "<code style='background:var(--bg-input);padding:2px 6px;border-radius:3px;'>$1</code>")
      .replace(/\n/g, "<br>");
  }

})();
