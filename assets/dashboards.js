/* ============================================================================
   MODEL (derives every metric from DB.DEALS) + DASHBOARD RENDERERS
   ========================================================================== */

/* ----------------------------------------------------------------- MODEL -- */
window.Model = (function () {
  "use strict";
  const Y = DB.REPORTING_YEAR;

  function stageOf(d) { return (DB.STAGES[d.pipeline] || []).find(s => s.id === d.stage) || null; }
  function stageById(pipeline, id) { return (DB.STAGES[pipeline] || []).find(s => s.id === id) || null; }

  // Active subscription months falling within calendar year 2026.
  function activeMonths(contractStart) {
    if (!contractStart) return 0;
    const d = new Date(contractStart);
    if (d.getFullYear() > Y) return 0;
    if (d.getFullYear() < Y) return 12;
    return 12 - d.getMonth();           // start month .. December inclusive
  }

  function enrich(d) {
    const m = activeMonths(d.contractStart);
    const activation = d.activation || 0, proSvc = d.proSvc || 0, mrr = d.mrr || 0;
    const amount = activation + proSvc + mrr * m;          // Annual Target Value (2026)
    const tcv = activation + proSvc + 36 * mrr;            // Total Contract Value (3yr)
    const st = stageOf(d); const prob = st ? st.prob : 0;
    return Object.assign({}, d, {
      _m: m, amount, tcv, prob, weighted: Math.round(amount * prob / 100), _stage: st,
      annualRecurring: mrr * m, mrrAnnualised: mrr * 12
    });
  }

  const ALL = DB.DEALS.map(enrich);

  const isOpen = d => d.stage !== "won" && d.stage !== "lost";
  const isWon = d => d.stage === "won";
  const isLost = d => d.stage === "lost";

  function filter(f) {
    f = f || {};
    return ALL.filter(d => {
      if (f.pipeline && f.pipeline !== "all" && d.pipeline !== f.pipeline) return false;
      if (f.owner && f.owner !== "all" && d.owner !== f.owner) return false;
      if (f.range && (isWon(d) || isLost(d)) && d.closeDate) {
        const cd = new Date(d.closeDate);
        if (cd < f.range.start || cd > f.range.end) return false;
      }
      return true;
    });
  }
  const sum = (arr, fn) => arr.reduce((s, d) => s + (fn ? fn(d) : d), 0);

  function monthly(pipe) {
    const M = DB.MONTHLY;
    if (pipe === "new_logos") return M.new_logos;
    if (pipe === "existing") return M.existing;
    return {
      wonCumulative: M.months.map((_, i) => M.new_logos.wonCumulative[i] + M.existing.wonCumulative[i]),
      weightedOpen: M.months.map((_, i) => M.new_logos.weightedOpen[i] + M.existing.weightedOpen[i])
    };
  }
  function quota(pipe) {
    if (pipe === "new_logos") return DB.TARGETS.new_logos.annual;
    if (pipe === "existing") return DB.TARGETS.existing.annual;
    return DB.TARGETS.new_logos.annual + DB.TARGETS.existing.annual;
  }
  function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }

  return { Y, ALL, enrich, stageOf, stageById, activeMonths, isOpen, isWon, isLost, filter, sum, monthly, quota, daysBetween };
})();

/* ------------------------------------------------------------ RENDER KIT -- */
window.Dashboards = (function () {
  "use strict";
  const F = window.Fmt, C = window.Charts, IK = window.IK, M = window.Model;
  const OWN = DB.OWNERS;

  /* palettes for breakdown categories */
  const COMP_COLORS = {
    "Disputes Resolution": "#ff7a59", "Reconciliation": "#2fc6f6", "Schemes Compliance": "#a78bfa",
    "Payments Modernization": "#34d399", "Network Fees": "#fbbf24", "Data Insights": "#4f8cff",
    "Interfaces Monitoring": "#f472b6", "Subscription": "#2dd4bf", "Professional Services": "#fb923c"
  };
  const CAT_COLORS = { "Bank": "#2fc6f6", "Processor": "#a78bfa", "Fintech": "#34d399", "Enterprise merchant": "#fbbf24" };
  const SALES_COLORS = {
    "Subscription fixed fee": "#ff7a59", "Subscription variable fee": "#4f8cff",
    "Activation fees": "#34d399", "Professional services": "#a78bfa"
  };

  /* --- small components --- */
  function ownerChip(id, withName) {
    const o = OWN[id]; if (!o) return "";
    const chip = `<span class="owner-chip" style="background:${o.color}">${o.initials}</span>`;
    return withName ? `<span class="owner-cell">${chip}<span>${o.name}</span></span>` : `<span class="owner-cell" title="${o.name}">${chip}</span>`;
  }
  function badge(label, tone) { return `<span class="badge b-${tone}">${label}</span>`; }
  function stageBadge(d) { const s = d._stage; return s ? badge(s.label, s.tone) : ""; }
  function typeBadge(d) { return d.expType ? badge(d.expType, d.expType === "Upsell" ? "up" : "cross") : ""; }
  function delta(v, suffix) {
    const cls = v > 0 ? "up" : v < 0 ? "down" : "flat";
    const ic = v > 0 ? IK("arrowup", 12) : v < 0 ? IK("arrowdown", 12) : "";
    return `<span class="delta ${cls}">${ic}${v > 0 ? "+" : ""}${v}${suffix || "%"}</span>`;
  }

  function card(o) {
    const reportId = o.reportId || "";
    const tools = (o.tools === false) ? "" :
      `<button class="report-menu-btn" data-report-menu="${reportId}" title="Report actions">${IK("more", 16)}</button>`;
    const hint = o.clickable ? `<div class="expand-hint">${IK("expand", 12)} Open report</div>` : "";
    const headTools = o.headTools || "";
    const head = (o.title || o.eyebrow) ? `
      <div class="card-head">
        <div>${o.eyebrow ? `<div class="eyebrow">${o.eyebrow}</div>` : ""}
          <div class="ch-title">${o.icon ? `<span style="color:var(--brand)">${IK(o.icon, 16)}</span>` : ""}${o.title || ""}</div>
          ${o.sub ? `<div class="ch-sub">${o.sub}</div>` : ""}</div>
        <div class="ch-tools">${headTools}${tools}</div>
      </div>` : "";
    const cls = ["card", o.clickable ? "clickable" : "", o.lift ? "lift" : ""].join(" ");
    const dataR = reportId ? `data-report="${reportId}"` : "";
    return `<div class="col-${o.col || 12}">
      <div class="${cls}" ${dataR}>${hint}${head}${o.body}</div></div>`;
  }

  function kpi(o) {
    const accent = o.accent || "var(--brand)";
    const ico = o.icon ? `<span class="kpi-ico" style="--accent:${accent};--accent-bg:${C.rgba(o.accentHex || "#ff7a59", .14)};color:${accent}">${IK(o.icon, 14)}</span>` : "";
    const foot = o.delta != null ? `<div class="kpi-foot">${delta(o.delta, o.deltaSuffix)}<span class="muted">${o.deltaNote || "vs last period"}</span></div>`
      : (o.foot ? `<div class="kpi-foot">${o.foot}</div>` : "");
    return `<div class="col-${o.col || 3}"><div class="kpi lift" style="--accent:${accent}">
      <div class="kpi-label">${ico}${o.label}</div>
      <div class="kpi-value">${o.value}</div>
      ${o.sub ? `<div class="kpi-sub">${o.sub}</div>` : ""}
      ${foot}
    </div></div>`;
  }

  function sectionTitle(t, color) {
    return `<div class="col-12"><div class="section-title"><h3 style="${color ? `color:${color}` : ""}">${t}</h3><div class="st-line"></div></div></div>`;
  }

  /* --- aggregation helper for a deal set --- */
  function agg(deals) {
    const open = deals.filter(M.isOpen), won = deals.filter(M.isWon), lost = deals.filter(M.isLost);
    return {
      deals, open, won, lost,
      openAmount: M.sum(open, d => d.amount),
      openWeighted: M.sum(open, d => d.weighted),
      openMrr: M.sum(open, d => d.mrr),
      wonAmount: M.sum(won, d => d.amount),
      wonMrr: M.sum(won, d => d.mrr),
      wonTcv: M.sum(won, d => d.tcv),
      lostAmount: M.sum(lost, d => d.amount),
      winRate: (won.length + lost.length) ? Math.round(won.length / (won.length + lost.length) * 100) : 0
    };
  }

  function pipeLabel(f) {
    return f.pipeline === "new_logos" ? "New Logos" : f.pipeline === "existing" ? "Existing Customers" : "Both pipelines";
  }

  /* breakdown rows from open deals by a key */
  function breakdownBy(open, keyFn, colorMap, order) {
    const map = {};
    open.forEach(d => { const k = keyFn(d); map[k] = (map[k] || 0) + d.amount; });
    let rows = Object.keys(map).map(k => ({ name: k, value: map[k], color: colorMap[k] || "#8aa" }));
    if (order) rows.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    else rows.sort((a, b) => b.value - a.value);
    return rows;
  }

  /* ===========================================================================
     1) SALES OVERVIEW  (simplest)
     ========================================================================= */
  function renderOverview(ctx) {
    const f = ctx.filters, deals = ctx.deals, a = agg(deals);
    const ser = M.monthly(f.pipeline), q = M.quota(f.pipeline);
    const wonToDate = ser.wonCumulative[ser.wonCumulative.length - 1];
    const attain = Math.round(wonToDate / q * 100);

    const kpis = `<div class="grid">
      ${kpi({ col: 3, label: "Open pipeline", value: F.moneyShort(a.openAmount), icon: "briefcase", accent: "var(--cyan)", accentHex: "#2fc6f6", sub: `${a.open.length} active opportunities`, delta: 6 })}
      ${kpi({ col: 3, label: "Weighted pipeline", value: F.moneyShort(a.openWeighted), icon: "sliders", accent: "var(--brand)", accentHex: "#ff7a59", sub: "amount × probability", delta: 4 })}
      ${kpi({ col: 3, label: "New sales won · YTD", value: F.moneyShort(a.wonAmount), icon: "dollar", accent: "var(--green)", accentHex: "#34d399", sub: `${a.won.length} contracts signed`, delta: 12 })}
      ${kpi({ col: 3, label: "Win rate", value: F.pct(a.winRate), icon: "target", accent: "var(--purple)", accentHex: "#a78bfa", sub: `${a.won.length} won · ${a.lost.length} lost`, delta: 3 })}
    </div>`;

    const heroBody =
      C.legend([{ color: "#2fc6f6", label: "New sales won (cumulative)" }, { color: "#ff7a59", label: "Weighted open pipeline" }, { line: true, label: "Annual target pace" }]) +
      C.bars3d({
        months: DB.MONTHLY.months,
        series: [
          { key: "won", color: "#2fc6f6", data: ser.wonCumulative },
          { key: "wopen", color: "#ff7a59", data: ser.weightedOpen }
        ],
        target: q, height: 220
      }) +
      `<div class="chart-foot">
        <div class="cf"><div class="cf-k">Won to date</div><div class="cf-v" style="color:var(--cyan)">${F.moneyShort(wonToDate)}</div></div>
        <div class="cf"><div class="cf-k">Weighted pipeline</div><div class="cf-v" style="color:var(--brand)">${F.moneyShort(a.openWeighted)}</div></div>
        <div class="cf"><div class="cf-k">Annual target</div><div class="cf-v">${F.moneyShort(q)}</div></div>
        <div class="cf"><div class="cf-k">Gap to target</div><div class="cf-v" style="color:var(--neg)">${F.moneyShort(wonToDate - q)}</div></div>
      </div>`;

    const gaugeBody = C.gauge(attain, F.pct(attain), `${F.moneyShort(wonToDate)} of ${F.moneyShort(q)}`, "#34d399") +
      `<div class="note">${IK("info", 14)} Quota attainment = new sales won ÷ annual target (${pipeLabel(f)}).</div>`;

    const stageRows = breakdownBy(a.open, d => d._stage ? d._stage.label : "—",
      Object.fromEntries((DB.STAGES.new_logos.concat(DB.STAGES.existing)).map(s => [s.label, ({ slate: "#9fb3d6", gray: "#a7b4c9", amber: "#fbbf24", orange: "#fb923c", purple: "#a78bfa", teal: "#2dd4bf", blue: "#4f8cff", indigo: "#8a8cff", green: "#34d399", green2: "#4ade80" })[s.tone] || "#8aa"])));
    const stageBody = `<div class="card-pad">${C.breakdown([{ title: "Open pipeline by stage", total: a.openAmount, rows: stageRows.slice(0, 7) }])}</div>`;

    const mixRows = breakdownBy(a.open, d => d.salesCat || "Other", SALES_COLORS, DB.SALES_CATEGORIES)
      .map(r => ({ label: r.name, value: r.value, color: r.color }));
    const mixBody = C.donut(mixRows, F.moneyShort(a.openAmount), "open pipeline");

    const top = a.open.slice().sort((x, y) => y.weighted - x.weighted).slice(0, 5);
    const topBody = `<div class="card-pad"><div class="metric-list">` + top.map(d =>
      `<div class="ml-row clickable" data-deal="${d.id}" style="cursor:pointer">
        <span class="ml-k">${ownerChip(d.owner)}<span><b>${d.account}</b><br><span class="muted" style="font-size:11px">${stageBadgeInline(d)}</span></span></span>
        <span class="ml-v">${F.moneyShort(d.weighted)}</span>
      </div>`).join("") + `</div></div>`;

    return `<div class="grid stagger">
      <div class="col-12">${kpis}</div>
      ${card({ col: 8, eyebrow: pipeLabel(f), title: "Pipeline & bookings — 2026", sub: "New sales won vs weighted open pipeline, Jan to date", icon: "trending", body: heroBody, clickable: true, reportId: "ov-hero", lift: true })}
      ${card({ col: 4, title: "Target attainment", sub: "Annual quota progress", icon: "target", body: gaugeBody, clickable: true, reportId: "ov-gauge", lift: true })}
      ${card({ col: 4, title: "Open pipeline by stage", icon: "layers", body: stageBody, clickable: true, reportId: "ov-stage", lift: true })}
      ${card({ col: 4, title: "Revenue mix", sub: "Open pipeline by sales category", icon: "pie", body: mixBody, clickable: true, reportId: "ov-mix", lift: true })}
      ${card({ col: 4, title: "Top open deals", sub: "Ranked by weighted amount", icon: "list", body: topBody, clickable: true, reportId: "ov-top", lift: true })}
    </div>`;
  }
  function stageBadgeInline(d) { const s = d._stage; return s ? `<span class="badge b-${s.tone}" style="font-size:10px;padding:1px 7px">${s.label}</span>` : ""; }

  /* ===========================================================================
     2) NEW LOGOS — ANNUAL TARGET & PIPELINE  (ref image 1)
     ========================================================================= */
  function renderNewLogos(ctx) {
    const f = ctx.filters;
    // This dashboard is pipeline-aware; default scope New Logos unless filter set.
    const scope = f.pipeline === "all" ? "new_logos" : f.pipeline;
    const deals = M.filter(Object.assign({}, f, { pipeline: scope }));
    const a = agg(deals);
    const ser = M.monthly(scope), q = M.quota(scope);
    const wonToDate = ser.wonCumulative[ser.wonCumulative.length - 1];
    const highProb = a.open.filter(d => d.prob >= 70);
    const scopeLabel = scope === "new_logos" ? "New Logos" : scope === "existing" ? "Existing Customers" : "Both pipelines";

    const heroBody =
      C.legend([{ color: "#2fc6f6", label: "Won to date" }, { color: "#ff7a59", label: "Weighted open pipeline" }, { line: true, label: `Annual target ${F.moneyShort(q)}` }]) +
      C.bars3d({ months: DB.MONTHLY.months, series: [{ color: "#2fc6f6", data: ser.wonCumulative }, { color: "#ff7a59", data: ser.weightedOpen }], target: q, height: 220 }) +
      `<div class="chart-foot">
        <div class="cf"><div class="cf-k">Won to date</div><div class="cf-v" style="color:var(--cyan)">${F.moneyShort(wonToDate)}</div></div>
        <div class="cf"><div class="cf-k">Weighted pipeline</div><div class="cf-v" style="color:var(--brand)">${F.moneyShort(a.openWeighted)}</div></div>
        <div class="cf"><div class="cf-k">Gap to target</div><div class="cf-v neg">${F.moneyShort(wonToDate - q)}</div></div>
      </div>`;

    // pipeline summary mini-cards
    const mini = (k, v, note, color) => `<div class="kpi" style="--accent:${color};padding:13px 15px">
      <div class="kpi-label" style="margin-bottom:6px">${k}</div>
      <div class="kpi-value" style="font-size:23px">${v}</div>
      <div class="kpi-sub">${note}</div></div>`;
    const summaryBody = `<div class="card-pad"><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${mini("Total pipeline", F.moneyShort(a.openAmount), "open opportunities", "var(--cyan)")}
      ${mini("Opportunities", a.open.length, "active deals", "var(--blue)")}
      ${mini("Weighted pipeline", F.moneyShort(a.openWeighted), "amount × probability", "var(--brand)")}
      ${mini("Opps ≥70% prob", `${highProb.length}`, F.moneyShort(M.sum(highProb, d => d.amount)) + " · commit", "var(--green)")}
      ${mini("New sales won · YTD", F.moneyShort(a.wonAmount), a.won.length + " contracts signed", "var(--green2)")}
      ${mini("Fixed MRR won · YTD", F.moneyShort(a.wonMrr), "monthly recurring", "var(--purple)")}
    </div></div>`;

    // ranked opportunities table
    const ranked = a.open.slice().sort((x, y) => y.weighted - x.weighted);
    const rows = ranked.map((d, i) => `
      <tr class="clickable" data-deal="${d.id}">
        <td class="rank">${i + 1}</td>
        <td class="acct">${d.account}<div class="sub">${d.component}</div></td>
        <td>${d.region}<div class="sub">${d.country}</div></td>
        <td>${stageBadge(d)}</td>
        <td class="num">${F.moneyShort(d.amount)}</td>
        <td class="num">${d.mrr ? F.moneyShort(d.mrr) : "—"}</td>
        <td class="num" style="color:var(--brand)">${F.moneyShort(d.weighted)}</td>
        <td class="num">${d.prob}%</td>
      </tr>`).join("");
    const tableBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>#</th><th>Account</th><th>Region</th><th>Stage</th><th class="num">Amount</th><th class="num">MRR</th><th class="num">Weighted</th><th class="num">Prob</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
      <div class="tbl-foot"><span>Total pipeline: <b>${F.moneyShort(a.openAmount)}</b></span><span>Total weighted: <b>${F.moneyShort(a.openWeighted)}</b></span><span>MRR in pipeline: <b>${F.moneyShort(a.openMrr)}/mo</b></span></div>`;

    // breakdowns
    const bComp = breakdownBy(a.open, d => d.component, COMP_COLORS);
    const bCat = breakdownBy(a.open, d => d.category, CAT_COLORS, DB.CATEGORIES);
    const bSales = breakdownBy(a.open, d => d.salesCat, SALES_COLORS, DB.SALES_CATEGORIES);
    const breakdownBody = `<div class="card-pad">${C.breakdown([
      { title: "By component", total: a.openAmount, rows: bComp },
      { title: "By client category", total: a.openAmount, rows: bCat },
      { title: "By sales category", total: a.openAmount, rows: bSales }
    ])}</div>`;

    return `<div class="grid stagger">
      ${card({ col: 8, eyebrow: `${scopeLabel} · Commit · Weighted pipeline`, title: "Annual target · Jan to date", sub: "Won bookings vs weighted open pipeline against 2026 quota", icon: "target", body: heroBody, clickable: true, reportId: "nl-hero", lift: true })}
      ${card({ col: 4, title: "Pipeline summary", sub: "Live open-pipeline snapshot", icon: "briefcase", body: summaryBody, lift: true })}
      ${card({ col: 7, title: "Pipeline opportunities", sub: "All open deals — ranked by weighted amount", icon: "list", body: tableBody, clickable: true, reportId: "nl-table", lift: true })}
      ${card({ col: 5, title: "Pipeline breakdown", sub: `% of ${F.moneyShort(a.openAmount)} open pipeline`, icon: "pie", body: breakdownBody, clickable: true, reportId: "nl-breakdown", lift: true })}
    </div>`;
  }

  /* ===========================================================================
     3) MOMENTUM — week over week  (ref image 2)
     ========================================================================= */
  function renderMomentum(ctx) {
    const f = ctx.filters, deals = ctx.deals, a = agg(deals);
    const advanced = a.open.filter(d => d.move && d.move.dir === "up");
    const slipped = a.open.filter(d => d.move && d.move.dir === "down");
    const newThis = a.open.filter(d => d.newThisWeek);
    const newPipeline = M.sum(newThis, d => d.amount);
    const abandoned = a.lost.filter(d => d.abandoned);
    const pureLost = a.lost.filter(d => !d.abandoned);

    const moveCard = (title, statsHtml) => `<div class="col" style="grid-column:span 1"><div class="kpi move-card" style="--accent:var(--border)">
      <div class="mc-title">${title}</div>${statsHtml}</div></div>`;

    const cardsRow = `<div class="grid" style="grid-template-columns:repeat(5,1fr)">
      <div class="kpi move-card"><div class="mc-title">Pipeline to date</div>
        <div class="move-stat"><div class="ms-k">Total pipeline</div><div class="ms-v" style="color:var(--cyan)">${F.moneyShort(a.openAmount)}</div></div>
        <div class="move-stat"><div class="ms-k">Weighted pipeline</div><div class="ms-v" style="color:var(--brand)">${F.moneyShort(a.openWeighted)}</div><div class="ms-note">amount × probability</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">New this week</div>
        <div class="move-stat"><div class="ms-k">New pipeline created</div><div class="ms-v">${newPipeline ? F.moneyShort(newPipeline) : "—"}</div></div>
        <div class="move-stat"><div class="ms-k">New opportunities</div><div class="ms-v">${newThis.length || "0"}</div><div class="ms-note">${newThis.length ? newThis.map(d => d.account).join(" · ") : "no new opps this week"}</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">Pipeline movement</div>
        <div class="move-stat"><div class="ms-k">Slipped / stalled</div><div class="ms-v arrow-down">${IK("arrowdown", 18)} ${slipped.length}</div><div class="ms-note">deals moved back</div></div>
        <div class="move-stat"><div class="ms-k">Advanced</div><div class="ms-v arrow-up">${IK("arrowup", 18)} ${advanced.length}</div><div class="ms-note">deals moved forward</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">New sales won · YTD</div>
        <div class="move-stat"><div class="ms-k">New contracts signed</div><div class="ms-v" style="color:var(--green)">${F.moneyShort(a.wonAmount)}</div><div class="ms-note">${a.won.length} deals · vs ${F.moneyShort(M.quota(f.pipeline))} target</div></div>
        <div class="move-stat"><div class="ms-k">Fixed MRR won</div><div class="ms-v" style="color:var(--green)">${F.moneyShort(a.wonMrr)}</div><div class="ms-note">monthly recurring locked</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">Lost &amp; abandoned</div>
        <div class="move-stat"><div class="ms-k">Closed abandoned</div><div class="ms-v" style="color:var(--amber)">${abandoned.length ? F.moneyShort(M.sum(abandoned, d => d.amount)) : "—"}</div><div class="ms-note">${abandoned.length} this period</div></div>
        <div class="move-stat"><div class="ms-k">Closed lost</div><div class="ms-v" style="color:var(--neg)">${pureLost.length ? F.moneyShort(M.sum(pureLost, d => d.amount)) : "—"}</div><div class="ms-note">${pureLost.length} this period</div></div>
      </div>
    </div>`;

    const advRows = advanced.map(d => {
      const from = M.stageById(d.pipeline, d.move.from);
      return `<tr class="clickable" data-deal="${d.id}">
        <td class="acct">${d.account}</td>
        <td><span class="stage-move">${from ? badge(from.label, from.tone) : ""} ${IK("chevright", 14)} ${stageBadge(d)}</span></td>
        <td class="num">${F.moneyShort(d.amount)}</td>
        <td class="num">${d.mrr ? F.moneyShort(d.mrr) : "—"}</td>
        <td class="num" style="color:var(--brand)">${F.moneyShort(d.weighted)}</td></tr>`;
    }).join("");
    const advBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Account</th><th>Stage movement</th><th class="num">Amount</th><th class="num">MRR</th><th class="num">Weighted</th></tr></thead>
      <tbody>${advRows || emptyRow(5)}</tbody></table></div>
      <div class="tbl-foot"><span class="pos">Total advanced: <b>${F.moneyShort(M.sum(advanced, d => d.amount))}</b></span><span>Weighted: <b>${F.moneyShort(M.sum(advanced, d => d.weighted))}</b></span></div>`;

    const slipRows = slipped.map(d => `<tr class="clickable" data-deal="${d.id}">
      <td class="acct">${d.account}</td>
      <td class="t2" style="font-size:12px">${d.move.reason || "Stalled"}</td>
      <td class="num">${F.moneyShort(d.amount)}</td>
      <td class="num">${d.mrr ? F.moneyShort(d.mrr) : "—"}</td>
      <td class="num" style="color:var(--brand)">${F.moneyShort(d.weighted)}</td></tr>`).join("");
    const slipBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Account</th><th>Reason</th><th class="num">Amount</th><th class="num">MRR</th><th class="num">Weighted</th></tr></thead>
      <tbody>${slipRows || emptyRow(5)}</tbody></table></div>
      <div class="tbl-foot"><span class="neg">Total at risk: <b>${F.moneyShort(M.sum(slipped, d => d.amount))}</b></span><span>Weighted: <b>${F.moneyShort(M.sum(slipped, d => d.weighted))}</b></span><span class="muted">Assign recovery owner by EOW</span></div>`;

    return `<div class="grid stagger">
      <div class="col-12">${cardsRow}</div>
      ${card({ col: 6, eyebrow: "↑ Advanced this week", title: "Stage moved forward", icon: "trending", body: advBody, clickable: true, reportId: "mo-adv", lift: true })}
      ${card({ col: 6, eyebrow: "↓ Slipped this week", title: "Stalled or pushed back", icon: "activity", body: slipBody, clickable: true, reportId: "mo-slip", lift: true })}
    </div>`;
  }
  function emptyRow(cols) { return `<tr><td colspan="${cols}" style="text-align:center;color:var(--muted);padding:26px">No deals match the current filters this period.</td></tr>`; }

  /* ===========================================================================
     4) OUTBOUND ENGINE & NAMED ACCOUNTS  (ref image 3)
     ========================================================================= */
  function renderOutbound(ctx) {
    const f = ctx.filters, O = DB.OUTBOUND, K = O.kpis;
    let leads = O.topLeads;
    if (f.owner && f.owner !== "all") leads = leads.filter(l => l.owner === f.owner);
    const note = f.pipeline === "existing"
      ? `<div class="col-12"><div class="pill-hint">${IK("info", 13)} Outbound is a New-Logos motion — showing top-of-funnel engine regardless of pipeline filter.</div></div>` : "";

    const kpis = `<div class="grid">
      ${kpi({ col: 3, label: "Prospects in sequence", value: F.num(K.prospectsInSequence), icon: "radar", accent: "var(--text)", accentHex: "#8aa", sub: "active outbound contacts" })}
      ${kpi({ col: 3, label: "Meetings booked · 2 wks", value: F.num(K.meetingsBooked2w), icon: "calendar", accent: "var(--cyan)", accentHex: "#2fc6f6", sub: `touch→mtg ${K.touchToMeeting}:1 · target <${K.meetingsTarget}` })}
      ${kpi({ col: 3, label: "Meeting → qualified opp", value: F.pct(K.meetingToQualified), icon: "filter", accent: "var(--amber)", accentHex: "#fbbf24", sub: `${K.qualifiedFromMeetings} of ${DB.OUTBOUND.funnel[2].value} held meetings` })}
      ${kpi({ col: 3, label: "Pipeline from outbound", value: F.moneyShort(K.pipelineFromOutbound), icon: "dollar", accent: "var(--green)", accentHex: "#34d399", sub: `${F.moneyShort(K.perMeetingValue)}/meeting · target ${F.moneyShort(K.perMeetingTarget)}` })}
    </div>`;

    const campRows = O.campaigns.map(c => `<tr>
      <td class="acct">${c.name}</td>
      <td class="t2">${c.segment}</td>
      <td class="num">${c.contacts}</td>
      <td class="num">${c.mtgs}</td>
      <td class="num" style="color:${c.rate >= 10 ? "var(--green)" : c.rate >= 7 ? "var(--amber)" : "var(--red)"}">${c.rate}%</td>
      <td>${badge(c.status, c.status === "Active" ? "active" : c.status === "Slow" ? "slow" : "review")}</td></tr>`).join("");
    const campBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Campaign</th><th>Target segment</th><th class="num">Contacts</th><th class="num">Mtgs</th><th class="num">Rate</th><th>Status</th></tr></thead>
      <tbody>${campRows}</tbody></table></div>
      <div class="tbl-foot"><span class="muted">Mtgs = meetings booked in last 2 weeks · Rate = meetings ÷ contacts enrolled</span></div>`;

    const NA = O.namedAccounts;
    const bignum = (v, l, c, c2) => `<div class="col-3"><div class="card lift"><div class="bignum" style="--bn:${c};--bn2:${c2}">
      <div class="bn-v">${v}</div><div class="bn-l">${l}</div><div class="bn-bar"></div></div></div>`;

    const leadRows = leads.map(l => `<tr>
      <td class="acct">${l.account}</td>
      <td>${l.category}</td>
      <td class="t2">${l.contact}</td>
      <td class="num">${l.opened}</td>
      <td class="t2">${l.lastActivity}</td>
      <td>${badge(l.status, l.status === "Warm" ? "warm" : l.status === "Lead" ? "lead" : "blue")}</td>
      <td class="t2">${l.nextAction}</td>
      <td>${ownerChip(l.owner, true)}</td></tr>`).join("");
    const leadBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Account</th><th>Category</th><th>Key contact</th><th class="num">Opened</th><th>Last activity</th><th>Status</th><th>Next action</th><th>Owner</th></tr></thead>
      <tbody>${leadRows || emptyRow(8)}</tbody></table></div>
      <div class="tbl-foot"><span class="muted">Target: all leads reach opportunity stage within 3 weeks · owner accountable for next action by EOW</span></div>`;

    return `<div class="grid stagger">
      ${note}
      <div class="col-12">${kpis}</div>
      ${card({ col: 5, eyebrow: "Cold outbound engine", title: "Conversion funnel", sub: "Prospects → qualified pipeline", icon: "funnel", body: C.funnel(O.funnel), clickable: true, reportId: "ob-funnel", lift: true })}
      ${card({ col: 7, title: "Active campaigns", sub: "Contacts &amp; meetings booked", icon: "radar", body: campBody, clickable: true, reportId: "ob-camp", lift: true })}
      ${sectionTitle("Named accounts — top-tier coverage")}
      ${bignum(NA.total, "Total top-tier accounts<br>in target universe", "#eaf0fb", "#6b7fa3")}
      ${bignum(NA.reached, "Accounts reached<br>(any contact initiated)", "#4f8cff", "#1e3a8a")}
      ${bignum(NA.activeConversation, "Active conversation<br>(replied or meeting held)", "#34d399", "#065f46")}
      ${bignum(NA.activeOpportunity, "Active opportunity<br>open in CRM today", "#a78bfa", "#5b21b6")}
      ${card({ col: 12, title: "Top-tier leads with open discussion", sub: "To be converted to opportunity", icon: "flame", body: leadBody, clickable: true, reportId: "ob-leads", lift: true })}
    </div>`;
  }

  /* ===========================================================================
     5) EXISTING ACCOUNTS — UPSELL & CROSS-SELL  (ref image 4)
     ========================================================================= */
  function renderExpansion(ctx) {
    const f = ctx.filters;
    const deals = M.filter(Object.assign({}, f, { pipeline: "existing" }));
    const a = agg(deals);
    const advanced = a.open.filter(d => d.move && d.move.dir === "up");
    const slipped = a.open.filter(d => d.move && d.move.dir === "down");
    const newThis = a.open.filter(d => d.newThisWeek);
    const abandoned = a.lost.filter(d => d.abandoned);
    const q = DB.TARGETS.existing.annual;
    const wonPct = Math.round(a.wonAmount / q * 100);
    const gap = a.wonAmount - q;

    const cardsRow = `<div class="grid" style="grid-template-columns:repeat(5,1fr)">
      <div class="kpi move-card"><div class="mc-title">Expansion pipeline</div>
        <div class="move-stat"><div class="ms-k">Total expansion pipeline</div><div class="ms-v" style="color:var(--cyan)">${F.moneyShort(a.openAmount)}</div></div>
        <div class="move-stat"><div class="ms-k">Weighted pipeline</div><div class="ms-v" style="color:var(--brand)">${F.moneyShort(a.openWeighted)}</div><div class="ms-note">amount × probability</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">New this week</div>
        <div class="move-stat"><div class="ms-k">New expansion pipeline</div><div class="ms-v" style="color:var(--blue)">${newThis.length ? F.moneyShort(M.sum(newThis, d => d.amount)) : "—"}</div></div>
        <div class="move-stat"><div class="ms-k">New opportunities</div><div class="ms-v">${newThis.length}</div><div class="ms-note">${newThis.map(d => d.account).join(" · ") || "—"}</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">Pipeline movement</div>
        <div class="move-stat"><div class="ms-k">Slipped / stalled</div><div class="ms-v arrow-down">${IK("arrowdown", 18)} ${slipped.length}</div><div class="ms-note">deals moved back</div></div>
        <div class="move-stat"><div class="ms-k">Advanced</div><div class="ms-v arrow-up">${IK("arrowup", 18)} ${advanced.length}</div><div class="ms-note">deals moved forward</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">Expansion won · YTD</div>
        <div class="move-stat"><div class="ms-k">Upsell / cross-sell closed</div><div class="ms-v" style="color:var(--green)">${F.moneyShort(a.wonAmount)}</div><div class="ms-note">vs ${F.moneyShort(q)} expansion target</div></div>
        <div class="move-stat"><div class="ms-k">Additional MRR locked</div><div class="ms-v" style="color:var(--green)">${F.moneyShort(a.wonMrr)}</div><div class="ms-note">monthly recurring added</div></div>
      </div>
      <div class="kpi move-card"><div class="mc-title">Lost &amp; abandoned</div>
        <div class="move-stat"><div class="ms-k">Expansion abandoned</div><div class="ms-v" style="color:var(--amber)">${abandoned.length ? F.moneyShort(M.sum(abandoned, d => d.amount)) : "—"}</div><div class="ms-note">${abandoned.length} opp${abandoned.length === 1 ? "" : "s"}</div></div>
        <div class="move-stat"><div class="ms-k">Expansion lost</div><div class="ms-v" style="color:var(--neg)">—</div><div class="ms-note">no losses this week</div></div>
      </div>
    </div>`;

    const advRows = advanced.map(d => {
      const from = M.stageById("existing", d.move.from);
      return `<tr class="clickable" data-deal="${d.id}">
        <td class="acct">${d.account}</td>
        <td>${typeBadge(d)}</td>
        <td><span class="stage-move">${from ? badge(from.label, from.tone) : ""} ${IK("chevright", 14)} ${stageBadge(d)}</span></td>
        <td class="num">${F.moneyShort(d.amount)}</td>
        <td class="num">${d.mrr ? F.moneyShort(d.mrr) : "—"}</td>
        <td class="num" style="color:var(--brand)">${F.moneyShort(d.weighted)}</td></tr>`;
    }).join("");
    const advBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Account</th><th>Type</th><th>Stage movement</th><th class="num">Amount</th><th class="num">MRR</th><th class="num">Weighted</th></tr></thead>
      <tbody>${advRows || emptyRow(6)}</tbody></table></div>
      <div class="tbl-foot"><span class="pos">Total advanced: <b>${F.moneyShort(M.sum(advanced, d => d.amount))}</b></span><span>Weighted: <b>${F.moneyShort(M.sum(advanced, d => d.weighted))}</b></span><span class="muted">New this week: ${newThis.map(d => d.account + " (" + F.moneyShort(d.amount) + ")").join(" · ") || "—"}</span></div>`;

    const slipRows = slipped.map(d => `<tr class="clickable" data-deal="${d.id}">
      <td class="acct">${d.account}</td><td>${typeBadge(d)}</td>
      <td class="t2" style="font-size:12px">${d.move.reason}</td>
      <td class="num">${F.moneyShort(d.amount)}</td>
      <td class="num">${d.mrr ? F.moneyShort(d.mrr) : "—"}</td></tr>`).join("");
    const slipBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Account</th><th>Type</th><th>Reason</th><th class="num">Amount</th><th class="num">MRR</th></tr></thead>
      <tbody>${slipRows || emptyRow(5)}</tbody></table></div>
      <div class="tbl-foot"><span class="neg">Total at risk: <b>${F.moneyShort(M.sum(slipped, d => d.amount))}</b></span><span class="muted">Assign account-manager action by EOW</span></div>`;

    const progBody = `<div class="card-pad">${C.progress([
      { name: "Expansion target", fig: `${F.moneyShort(q)} · 100%`, pct: 100, tone: "gray" },
      { name: "Won to date", fig: `${F.moneyShort(a.wonAmount)} · ${wonPct}%`, pct: wonPct, tone: "green", figColor: "var(--green)" },
      { name: "Gap to target", fig: `${F.moneyShort(gap)} · ${Math.round(gap / q * 100)}%`, pct: Math.abs(gap / q * 100), tone: "red", figColor: "var(--neg)" }
    ])}<div class="note">${IK("info", 14)} Weighted pipeline (${F.moneyShort(a.openWeighted)}) covers ${Math.round(a.openWeighted / Math.abs(gap) * 100)}% of the remaining gap · 6 months left in year.</div></div>`;

    return `<div class="grid stagger">
      <div class="col-12">${cardsRow}</div>
      ${card({ col: 7, eyebrow: "↑ Advanced this week", title: "Expansion deals moved forward", icon: "trending", body: advBody, clickable: true, reportId: "ex-adv", lift: true })}
      ${card({ col: 5, eyebrow: "↓ Slipped this week", title: "Expansion stalled or pushed back", icon: "activity", body: slipBody, clickable: true, reportId: "ex-slip", lift: true })}
      ${card({ col: 12, eyebrow: "Expansion won vs annual target · YTD", title: "Target attainment", icon: "target", body: progBody, clickable: true, reportId: "ex-target", lift: true })}
    </div>`;
  }

  /* ===========================================================================
     6) REVENUE & EXPANSION RANKINGS  (ref image 5)
     ========================================================================= */
  function renderRevenue(ctx) {
    const f = ctx.filters;
    let base = DB.INSTALL_BASE.slice();
    const maxArr = Math.max(...base.map(b => b.arr));
    const totalArr = base.reduce((s, b) => s + b.arr, 0);
    const arrRows = base.map((b, i) => `<tr>
      <td class="rank">${i + 1}</td>
      <td class="acct">${b.account}</td>
      <td>${badge(b.category, CAT_COLORS[b.category] ? catTone(b.category) : "gray")}</td>
      <td class="t2" style="font-size:12px">${b.components.join(" · ")}</td>
      <td class="num">${F.moneyShort(b.arr)}</td>
      <td>${C.revBar(b.arr, maxArr)}</td></tr>`).join("");
    const arrBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>#</th><th>Account</th><th>Category</th><th>Components active</th><th class="num">Last-yr ARR</th><th>Revenue</th></tr></thead>
      <tbody>${arrRows}</tbody></table></div>
      <div class="tbl-foot"><span>Total ARR · ${base.length} accounts: <b>${F.moneyShort(totalArr)}</b></span><span class="muted">ARR = annual recurring revenue billed last 12 months · components currently contracted</span></div>`;

    const exp = M.filter(Object.assign({}, f, { pipeline: "existing" })).filter(M.isOpen)
      .sort((x, y) => y.amount - x.amount).slice(0, 10);
    const expRows = exp.map((d, i) => `<tr class="clickable" data-deal="${d.id}">
      <td class="rank">${i + 1}</td>
      <td class="acct">${d.account}</td>
      <td>${typeBadge(d)}</td>
      <td class="t2" style="font-size:12px">${d.svc || d.component}</td>
      <td class="num">${F.moneyShort(d.amount)}</td>
      <td class="num">${d.mrr ? F.moneyShort(d.mrr) : "—"}</td>
      <td>${stageBadge(d)}</td></tr>`).join("");
    const expBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>#</th><th>Account</th><th>Type</th><th>Component / service</th><th class="num">Amount</th><th class="num">MRR</th><th>Stage</th></tr></thead>
      <tbody>${expRows}</tbody></table></div>
      <div class="tbl-foot"><span>Total expansion pipeline: <b>${F.moneyShort(M.sum(exp, d => d.amount))}</b></span><span class="muted">Cross-sell = new component · Upsell = tier / service expansion on existing component</span></div>`;

    return `<div class="grid stagger">
      ${card({ col: 6, eyebrow: "Existing accounts · Last-year revenue", title: "Revenue ranking", sub: "Install base ranked by trailing-12-month ARR", icon: "list", body: arrBody, clickable: true, reportId: "rv-arr", lift: true })}
      ${card({ col: 6, eyebrow: "Top 10 expansion opportunities", title: "Upsell &amp; cross-sell — ranked by amount", sub: "Open expansion pipeline", icon: "trending", body: expBody, clickable: true, reportId: "rv-exp", lift: true })}
    </div>`;
  }
  function catTone(c) { return { "Bank": "blue", "Processor": "purple", "Fintech": "green", "Enterprise merchant": "amber" }[c] || "gray"; }

  /* ===========================================================================
     7) FORECAST & PIPELINE ANALYTICS  (most complex)
     ========================================================================= */
  function renderForecast(ctx) {
    const f = ctx.filters, deals = ctx.deals, a = agg(deals);
    const q = M.quota(f.pipeline);
    const commit = a.open.filter(d => d.prob >= 60);
    const commitAmt = M.sum(commit, d => d.amount);
    const bestCase = a.openAmount;
    const weightedForecast = a.wonAmount + a.openWeighted;
    const coverage = q ? (a.openAmount / Math.max(1, q - a.wonAmount)) : 0;
    const ser = M.monthly(f.pipeline);

    // pacing line: actual won cumulative vs linear target pace (12 mo)
    const pace = DB.MONTHLY.months.map((_, i) => Math.round(q / 12 * (i + 1)));
    const lineBody = C.line({
      labels: DB.MONTHLY.months,
      series: [
        { label: "Won (actual)", color: "#34d399", data: ser.wonCumulative },
        { label: "Target pace", color: "#ff7a59", data: pace }
      ]
    }) + C.legend([{ color: "#34d399", label: "Won — actual cumulative" }, { color: "#ff7a59", label: "Linear target pace" }]);

    const kpis = `<div class="grid">
      ${kpi({ col: 3, label: "Weighted forecast", value: F.moneyShort(weightedForecast), icon: "trending", accent: "var(--brand)", accentHex: "#ff7a59", sub: "won + weighted open" })}
      ${kpi({ col: 3, label: "Commit (≥60%)", value: F.moneyShort(commitAmt), icon: "check", accent: "var(--green)", accentHex: "#34d399", sub: `${commit.length} high-probability deals` })}
      ${kpi({ col: 3, label: "Best case", value: F.moneyShort(bestCase), icon: "bolt", accent: "var(--cyan)", accentHex: "#2fc6f6", sub: "full open pipeline" })}
      ${kpi({ col: 3, label: "Coverage ratio", value: coverage.toFixed(1) + "×", icon: "sliders", accent: "var(--purple)", accentHex: "#a78bfa", sub: "open pipeline ÷ remaining quota" })}
    </div>`;

    // forecast summary metric list
    const summary = `<div class="card-pad"><div class="metric-list">
      ${ml("Closed won · YTD", F.moneyShort(a.wonAmount), "var(--green)")}
      ${ml("Commit (≥60%)", F.moneyShort(commitAmt))}
      ${ml("Weighted open pipeline", F.moneyShort(a.openWeighted), "var(--brand)")}
      ${ml("Best case (all open)", F.moneyShort(bestCase))}
      ${ml("Annual quota", F.moneyShort(q))}
      ${ml("Remaining to quota", F.moneyShort(Math.max(0, q - a.wonAmount)), "var(--amber)")}
      ${ml("Weighted forecast vs quota", F.pct(Math.round(weightedForecast / q * 100)), weightedForecast >= q ? "var(--green)" : "var(--neg)")}
    </div></div>`;

    // stage funnel from open deals (by amount)
    const stageOrder = (DB.STAGES[f.pipeline === "existing" ? "existing" : "new_logos"]).filter(s => s.id !== "won" && s.id !== "lost");
    const funnelSteps = stageOrder.map(s => {
      const ds = a.open.filter(d => d.stage === s.id);
      return { label: s.label, value: M.sum(ds, d => d.amount), note: `${ds.length} deal${ds.length === 1 ? "" : "s"} · ${s.prob}% prob`, kind: "money" };
    }).filter(st => st.value > 0).sort((x, y) => y.value - x.value);
    // convert to count-based widths
    const funnelBody = C.funnel(funnelSteps.map(s => ({ label: s.label, value: s.value, note: s.note, kind: "count" })));

    // win rate & sales cycle
    const wonDeals = a.won;
    const avgCycle = wonDeals.length ? Math.round(M.sum(wonDeals, d => M.daysBetween(d.created, d.closeDate)) / wonDeals.length) : 0;
    const avgDeal = a.won.length ? Math.round(a.wonAmount / a.won.length) : 0;
    const wAvgProb = a.openAmount ? Math.round(M.sum(a.open, d => d.amount * d.prob) / a.openAmount) : 0;
    const cycleBody = `<div class="card-pad"><div class="metric-list">
      ${ml("Win rate (count)", F.pct(a.winRate), "var(--green)")}
      ${ml("Deals won / lost", `${a.won.length} / ${a.lost.length}`)}
      ${ml("Average won deal size", F.moneyShort(avgDeal))}
      ${ml("Average sales cycle", avgCycle + " days")}
      ${ml("Weighted avg. probability", F.pct(wAvgProb))}
      ${ml("Total contract value won", F.moneyShort(a.wonTcv), "var(--cyan)")}
    </div></div>`;

    // forecast by service line (weighted)
    const compMap = {};
    a.open.forEach(d => { compMap[d.component] = (compMap[d.component] || 0) + d.weighted; });
    const compRows = Object.keys(compMap).map(k => ({ name: k, value: compMap[k], color: COMP_COLORS[k] || "#8aa" })).sort((x, y) => y.value - x.value);
    const compBody = `<div class="card-pad">${C.breakdown([{ title: "Weighted pipeline by service line", total: a.openWeighted, rows: compRows }])}</div>`;

    // ATV vs TCV explainer table (top deals)
    const topTcv = a.open.slice().sort((x, y) => y.tcv - x.tcv).slice(0, 6);
    const tcvRows = topTcv.map(d => `<tr class="clickable" data-deal="${d.id}">
      <td class="acct">${d.account}</td>
      <td class="num">${d.mrr ? F.moneyShort(d.mrr) : "—"}</td>
      <td class="num">${d._m} mo</td>
      <td class="num">${F.moneyShort(d.amount)}</td>
      <td class="num" style="color:var(--cyan)">${F.moneyShort(d.tcv)}</td></tr>`).join("");
    const tcvBody = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Account</th><th class="num">MRR</th><th class="num">Active mo 2026</th><th class="num">Annual Target Value</th><th class="num">TCV (3yr)</th></tr></thead>
      <tbody>${tcvRows}</tbody></table></div>
      <div class="note">${IK("info", 14)} Annual Target Value (2026) = Activation + Prof. services + MRR × active months in 2026. TCV = Activation + Prof. services + 36 × MRR. The two metrics serve different purposes and are reported separately.</div>`;

    return `<div class="grid stagger">
      <div class="col-12">${kpis}</div>
      ${card({ col: 8, title: "Pipeline coverage &amp; pacing", sub: "Cumulative won vs linear target pace, 2026", icon: "trending", body: lineBody, clickable: true, reportId: "fc-pace", lift: true })}
      ${card({ col: 4, title: "Forecast summary", sub: "Commit · best case · weighted", icon: "sliders", body: summary, lift: true })}
      ${card({ col: 6, title: "Stage distribution", sub: "Open pipeline amount by stage", icon: "funnel", body: funnelBody, clickable: true, reportId: "fc-funnel", lift: true })}
      ${card({ col: 6, title: "Win rate &amp; sales cycle", sub: "Closed-deal analytics", icon: "clock", body: cycleBody, lift: true })}
      ${card({ col: 6, title: "Forecast by service line", sub: "Weighted pipeline split", icon: "pie", body: compBody, clickable: true, reportId: "fc-comp", lift: true })}
      ${card({ col: 6, title: "Annual Target Value vs TCV", sub: "Two revenue metrics, never mixed", icon: "dollar", body: tcvBody, lift: true })}
    </div>`;
  }
  function ml(k, v, color) { return `<div class="ml-row"><span class="ml-k">${k}</span><span class="ml-v" style="${color ? `color:${color}` : ""}">${v}</span></div>`; }

  /* --------------------------------------------------------- REGISTRY ----- */
  const REGISTRY = [
    { id: "overview", name: "Sales Overview", sub: "Executive summary", tier: "Core", icon: "grid", render: renderOverview },
    { id: "newlogos", name: "New Logos — Annual Target & Pipeline", sub: "Commit · weighted pipeline · Jan to date", tier: "Core", icon: "target", render: renderNewLogos },
    { id: "momentum", name: "Momentum", sub: "Week-over-week deal movement", tier: "Weekly", icon: "activity", render: renderMomentum },
    { id: "outbound", name: "Outbound Engine & Named Accounts", sub: "2-week outbound window · top-tier coverage", tier: "Top-funnel", icon: "radar", render: renderOutbound },
    { id: "expansion", name: "Existing Accounts — Upsell & Cross-sell", sub: "Expansion momentum · open opportunities", tier: "Growth", icon: "layers", render: renderExpansion },
    { id: "revenue", name: "Revenue & Expansion Rankings", sub: "Last-year revenue · top opportunities", tier: "Growth", icon: "list", render: renderRevenue },
    { id: "forecast", name: "Forecast & Pipeline Analytics", sub: "Win rates · velocity · coverage", tier: "Advanced", icon: "trending", render: renderForecast }
  ];

  return { REGISTRY, agg, ownerChip, badge, stageBadge };
})();
