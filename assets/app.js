/* ============================================================================
   APP SHELL — chrome, routing, filters, report modal, deal drawer, menus
   ========================================================================== */
(function () {
  "use strict";
  const F = window.Fmt, IK = window.IK, M = window.Model, D = window.Dashboards, C = window.Charts;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const RANGES = [
    { key: "year",  label: "This year",          start: new Date(2026, 0, 1),  end: new Date(2026, 11, 31) },
    { key: "q2",    label: "This quarter · Q2",   start: new Date(2026, 3, 1),  end: new Date(2026, 5, 30) },
    { key: "month", label: "This month · Jun",    start: new Date(2026, 5, 1),  end: new Date(2026, 5, 30) },
    { key: "l30",   label: "Last 30 days",        start: new Date(2026, 5, 1),  end: new Date(2026, 5, 30) },
    { key: "all",   label: "All time",            start: new Date(2000, 0, 1),  end: new Date(2100, 0, 1) }
  ];

  const State = {
    dashboard: "overview",
    filters: { pipeline: "all", owner: "all", range: RANGES[0] },
    ctx: null
  };

  /* ----------------------------------------------------------- THEME ----- */
  function initTheme() {
    const saved = localStorage.getItem("sh-theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    updateThemeBtn(saved);
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("sh-theme", next);
    updateThemeBtn(next);
    renderCanvas(); // recolor charts
  }
  function updateThemeBtn(t) {
    const b = $("#theme-btn"); if (b) b.innerHTML = IK(t === "dark" ? "sun" : "moon", 18);
  }

  /* --------------------------------------------------------- SIDEBAR ----- */
  function buildSidebar() {
    const list = $("#side-list");
    const groups = { Core: [], Weekly: [], "Top-funnel": [], Growth: [], Advanced: [] };
    D.REGISTRY.forEach(d => (groups[d.tier] = groups[d.tier] || []).push(d));
    let html = "";
    Object.keys(groups).forEach(g => {
      if (!groups[g].length) return;
      html += `<div class="side-group-label">${g}</div>`;
      groups[g].forEach(d => {
        const name = d.name.split("—")[0].trim();
        html += `<div class="side-item ${d.id === State.dashboard ? "active" : ""}" data-dash="${d.id}">
          <span class="si-ico">${IK(d.icon, 16)}</span>
          <span class="si-txt">${name}<small>${d.sub}</small></span>
        </div>`;
      });
    });
    list.innerHTML = html;
    $$(".side-item", list).forEach(el => el.onclick = () => setDashboard(el.dataset.dash));
  }

  /* --------------------------------------------------------- SUBBAR ------ */
  function buildSubbar() {
    const d = D.REGISTRY.find(x => x.id === State.dashboard);
    $("#subbar").innerHTML = `
      <div class="dash-switcher" id="dash-switcher">
        <span class="ds-ico">${IK(d.icon, 18)}</span>
        <div><h1>${d.name} <span class="caret">${IK("chevdown", 12)}</span></h1>
          <div class="ds-sub">${d.sub} · ${D.REGISTRY.length} dashboards in this view</div></div>
      </div>
      <div class="subbar-spacer"></div>
      <button class="btn ghost" id="btn-add">${IK("plus", 15)} Add report</button>
      <button class="btn ghost" id="btn-share">${IK("share", 15)} Share</button>
      <button class="btn primary" id="btn-actions">${IK("bolt", 15)} Actions ${IK("chevdown", 12)}</button>`;

    $("#dash-switcher").onclick = (e) => openDashMenu(e.currentTarget);
    $("#btn-add").onclick = () => toast("Report library — pick from 40+ saved reports (demo).");
    $("#btn-share").onclick = () => toast("Share link copied — view-only dashboard access (demo).");
    $("#btn-actions").onclick = (e) => openMenu(e.currentTarget, [
      { icon: "download", label: "Export dashboard (PDF)" },
      { icon: "calendar", label: "Schedule email delivery" },
      { icon: "settings", label: "Manage dashboard access" },
      { icon: "plus", label: "Clone this dashboard" }
    ], it => toast(it.label + " (demo)"));
  }

  function openDashMenu(anchor) {
    const items = D.REGISTRY.map(d => ({
      icon: d.icon, label: d.name.split("—")[0].trim(), sub: d.sub, value: d.id,
      active: d.id === State.dashboard
    }));
    openMenu(anchor, items, it => setDashboard(it.value), { rich: true, label: "Switch dashboard" });
  }

  /* ------------------------------------------------------- FILTER BAR ---- */
  function buildFilterbar() {
    const fb = $("#filterbar");
    const f = State.filters;
    const ownerLabel = f.owner === "all" ? "All owners" : DB.OWNERS[f.owner].name;
    fb.innerHTML = `
      <span class="fb-label">${IK("filter", 13)} Filters</span>
      <div class="seg" id="seg-pipeline">
        <button data-pipe="all" class="${f.pipeline === "all" ? "active" : ""}">Both pipelines</button>
        <button data-pipe="new_logos" class="${f.pipeline === "new_logos" ? "active" : ""}">New Logos</button>
        <button data-pipe="existing" class="${f.pipeline === "existing" ? "active" : ""}">Existing</button>
      </div>
      <div class="filter ${f.owner !== "all" ? "has-value" : ""}" id="flt-owner">${IK("user", 14)} <span>Owner:</span> <b>${ownerLabel}</b> <span class="caret">${IK("chevdown", 11)}</span></div>
      <div class="filter ${f.range.key !== "year" ? "has-value" : ""}" id="flt-range">${IK("calendar", 14)} <span>Close date:</span> <b>${f.range.label}</b> <span class="caret">${IK("chevdown", 11)}</span></div>
      <div class="filter" id="flt-add">${IK("plus", 13)} Add filter</div>
      <div class="subbar-spacer"></div>
      <div class="pill-hint">${IK("info", 13)} ${scopeCount()} records in scope</div>
      ${(f.pipeline !== "all" || f.owner !== "all" || f.range.key !== "year") ? `<span class="filter-reset" id="flt-reset">Reset all</span>` : ""}`;

    $$("#seg-pipeline button").forEach(b => b.onclick = () => { State.filters.pipeline = b.dataset.pipe; rerender(); });
    $("#flt-owner").onclick = (e) => {
      const items = [{ label: "All owners", value: "all", active: f.owner === "all" }]
        .concat(Object.values(DB.OWNERS).map(o => ({ label: o.name, sub: o.region + " · " + o.id, value: o.id, active: f.owner === o.id, chip: o })));
      openMenu(e.currentTarget, items, it => { State.filters.owner = it.value; rerender(); }, { label: "Filter by deal owner", owner: true });
    };
    $("#flt-range").onclick = (e) => {
      openMenu(e.currentTarget, RANGES.map(r => ({ label: r.label, value: r.key, active: f.range.key === r.key })),
        it => { State.filters.range = RANGES.find(r => r.key === it.value); rerender(); }, { label: "Close date range" });
    };
    $("#flt-add").onclick = () => toast("Property filters: stage, amount, region, component, MRR… (demo).");
    if ($("#flt-reset")) $("#flt-reset").onclick = () => { State.filters = { pipeline: "all", owner: "all", range: RANGES[0] }; rerender(); };
  }
  function scopeCount() { return M.filter(State.filters).length; }

  /* --------------------------------------------------------- CANVAS ------ */
  function renderCanvas() {
    const d = D.REGISTRY.find(x => x.id === State.dashboard);
    const ctx = { filters: State.filters, deals: M.filter(State.filters) };
    State.ctx = ctx;
    const canvas = $("#canvas");
    canvas.innerHTML = `<div class="canvas-inner">${d.render(ctx)}</div>`;
    C.animate(canvas);
    wireCards(canvas);
  }
  function wireCards(root) {
    $$("[data-deal]", root).forEach(el => el.onclick = (e) => {
      if (e.target.closest(".report-menu-btn")) return;
      openDeal(el.dataset.deal);
    });
    $$(".card[data-report]", root).forEach(card => {
      const rid = card.getAttribute("data-report");
      card.addEventListener("click", (e) => {
        if (e.target.closest(".report-menu-btn") || e.target.closest("[data-deal]")) return;
        openReport(rid, card);
      });
    });
    $$(".report-menu-btn", root).forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      openMenu(b, [
        { icon: "expand", label: "Open report" },
        { icon: "download", label: "Export (CSV)" },
        { icon: "plus", label: "Clone report" },
        { icon: "settings", label: "Edit report" }
      ], it => { if (it.label === "Open report") openReport(b.dataset.reportMenu, b.closest(".card")); else toast(it.label + " (demo)"); });
    });
  }

  function setDashboard(id) {
    State.dashboard = id;
    buildSidebar(); buildSubbar(); renderCanvas();
    $("#canvas").scrollTop = 0;
    $("#sidebar") && $("#sidebar").classList.remove("mobile-open");
  }
  function rerender() { buildFilterbar(); renderCanvas(); }

  /* ---------------------------------------------------- REPORT MODAL ----- */
  function openReport(reportId, cardEl) {
    const title = $(".ch-title", cardEl) ? $(".ch-title", cardEl).textContent.trim() : "Report";
    const eyebrow = $(".eyebrow", cardEl) ? $(".eyebrow", cardEl).textContent.trim() : "";
    const sub = $(".ch-sub", cardEl) ? $(".ch-sub", cardEl).textContent.trim() : "";

    // clone visualization (strip head + hints)
    const clone = cardEl.cloneNode(true);
    ["expand-hint", "card-head"].forEach(c => { const e = clone.querySelector("." + c); if (e) e.remove(); });
    const vizHtml = clone.innerHTML;

    // underlying records
    const isArr = reportId === "rv-arr";
    let tableHtml;
    if (isArr) {
      const rows = DB.INSTALL_BASE.map((b, i) => `<tr><td class="rank">${i + 1}</td><td class="acct">${b.account}</td><td>${b.category}</td><td class="t2">${b.components.join(" · ")}</td><td class="num">${F.money(b.arr)}</td></tr>`).join("");
      tableHtml = `<table class="tbl"><thead><tr><th>#</th><th>Account</th><th>Category</th><th>Components</th><th class="num">ARR (12mo)</th></tr></thead><tbody>${rows}</tbody></table>`;
    } else {
      const deals = State.ctx.deals;
      const rows = deals.map(d => `<tr class="clickable" data-deal="${d.id}">
        <td class="acct">${d.account}</td>
        <td>${d.pipeline === "new_logos" ? "New Logos" : "Existing"}</td>
        <td>${D.stageBadge(d)}</td>
        <td>${D.ownerChip(d.owner, true)}</td>
        <td class="num">${F.money(d.amount)}</td>
        <td class="num">${d.mrr ? F.money(d.mrr) : "—"}</td>
        <td class="num" style="color:var(--brand)">${F.money(d.weighted)}</td>
        <td class="num" style="color:var(--cyan)">${F.money(d.tcv)}</td></tr>`).join("");
      tableHtml = `<table class="tbl"><thead><tr><th>Account</th><th>Pipeline</th><th>Stage</th><th>Owner</th><th class="num">Annual Target Value</th><th class="num">MRR</th><th class="num">Weighted</th><th class="num">TCV</th></tr></thead><tbody>${rows}</tbody></table>`;
    }

    const fchips = `<span class="badge b-blue">Pipeline: ${pipeLabel()}</span>
      <span class="badge b-purple">Owner: ${State.filters.owner === "all" ? "All" : DB.OWNERS[State.filters.owner].name}</span>
      <span class="badge b-teal">Close date: ${State.filters.range.label}</span>`;

    const body = `
      <div class="modal-tabs">
        <div class="modal-tab active" data-tab="viz">Visualization</div>
        <div class="modal-tab" data-tab="data">Underlying data · ${isArr ? DB.INSTALL_BASE.length : State.ctx.deals.length}</div>
        <div class="modal-tab" data-tab="about">About this report</div>
      </div>
      <div class="modal-body">
        <div data-pane="viz">${vizHtml}</div>
        <div data-pane="data" style="display:none"><div class="tbl-wrap">${tableHtml}</div></div>
        <div data-pane="about" style="display:none">
          <p class="t2" style="line-height:1.7">${reportAbout(reportId)}</p>
          <div class="section-title" style="margin:18px 0 12px"><h3>Filters applied</h3><div class="st-line"></div></div>
          <div class="row wrap gap10">${fchips}</div>
          <div class="calc-box" style="margin-top:18px">
            <div class="cb-title">Metric definitions</div>
            <div class="cb-row"><span>Annual Target Value (2026)</span><span class="mono">Activation + Prof. svc (2026) + MRR × active months in 2026</span></div>
            <div class="cb-row"><span>Total Contract Value (TCV)</span><span class="mono">Activation + Prof. svc + 36 × MRR</span></div>
            <div class="cb-row"><span>Weighted amount</span><span class="mono">Annual Target Value × stage probability</span></div>
          </div>
          <div class="note" style="border:none;padding-left:0">${IK("info", 14)} Sample dataset — figures are representative demo data. All KPIs reconcile across every dashboard from a single source of truth.</div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn ghost" id="rep-csv">${IK("download", 15)} Export CSV</button>
        <button class="btn ghost" id="rep-clone">${IK("plus", 15)} Clone</button>
        <div class="subbar-spacer"></div>
        <button class="btn" id="rep-close2">Close</button>
      </div>`;

    $("#modal").innerHTML = `
      <div class="modal-head">
        <div class="mh-ico">${IK("pie", 20)}</div>
        <div style="flex:1">${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}<h2>${title}</h2><div class="mh-sub">${sub || "Saved report"}</div></div>
        <button class="close-x" id="rep-close">${IK("x", 16)}</button>
      </div>${body}`;
    $("#overlay").classList.add("open");

    // wire
    $("#rep-close").onclick = closeReport; $("#rep-close2").onclick = closeReport;
    $("#rep-csv").onclick = () => toast("CSV exported to downloads (demo).");
    $("#rep-clone").onclick = () => toast("Report cloned to your library (demo).");
    $$(".modal-tab").forEach(t => t.onclick = () => {
      $$(".modal-tab").forEach(x => x.classList.remove("active")); t.classList.add("active");
      $$("[data-pane]").forEach(p => p.style.display = p.dataset.pane === t.dataset.tab ? "" : "none");
    });
    $$("#modal [data-deal]").forEach(el => el.onclick = () => { closeReport(); setTimeout(() => openDeal(el.dataset.deal), 220); });
    C.animate($("#modal"));
  }
  function closeReport() { $("#overlay").classList.remove("open"); }
  function pipeLabel() { const p = State.filters.pipeline; return p === "new_logos" ? "New Logos" : p === "existing" ? "Existing Customers" : "Both pipelines"; }

  function reportAbout(id) {
    const map = {
      "ov-hero": "Tracks new sales won against the 2026 annual target, with weighted open pipeline stacked on top to show projected attainment. Won figures reconcile exactly with the Closed-Won deals in the underlying data.",
      "nl-hero": "Primary quota-attainment report. Cumulative bookings (Annual Target Value of Closed-Won deals) plotted against the annual target, with weighted open pipeline showing the path to close the gap.",
      "nl-table": "Every open opportunity ranked by weighted amount (Annual Target Value × probability). The single operational list used in weekly pipeline reviews.",
      "nl-breakdown": "Composition of the open pipeline across service component, client category and sales category — used to spot concentration risk.",
      "ob-funnel": "Cold-outbound conversion funnel from prospects in sequence through to qualified pipeline generated. Each step shows the conversion rate to the next.",
      "ob-leads": "Top-tier named-account leads in active discussion, with the next action and owner accountable for advancing each to opportunity stage.",
      "ex-target": "Expansion bookings (upsell + cross-sell) versus the annual expansion target, with the remaining gap and the weighted pipeline available to close it.",
      "rv-arr": "Install base ranked by trailing-12-month annual recurring revenue, with the service components currently contracted per account.",
      "rv-exp": "The ten largest open expansion opportunities by Annual Target Value, split by upsell vs cross-sell motion.",
      "fc-pace": "Cumulative won bookings versus a linear target pace line — the fastest read on whether the team is ahead of or behind plan.",
      "fc-funnel": "Open pipeline distributed across deal stages, surfacing where value concentrates and where conversion bottlenecks form."
    };
    return map[id] || "This report draws from the same single source of truth as every other dashboard, so all metrics reconcile. The Underlying-data tab lists the exact records behind the visualization, filtered by the current dashboard filters.";
  }

  /* ----------------------------------------------------- DEAL DRAWER ----- */
  function openDeal(id) {
    const d = M.ALL.find(x => x.id === id); if (!d) return;
    const o = DB.OWNERS[d.owner];
    const closeRow = d.closeDate ? row("Close date", F.dateShort(d.closeDate)) : row("Expected close", "In progress");
    const mrrLine = d.mrr ? `${F.money(d.mrr)}/mo` : "—";
    const lostLine = d.lostReason ? `<div class="badge b-lost" style="margin-top:6px">${d.lostReason}</div>` : "";
    const calc = `
      <div class="calc-box">
        <div class="cb-title">Annual Target Value · 2026</div>
        <div class="cb-row"><span>Activation (one-off)</span><span class="mono">${F.money(d.activation || 0)}</span></div>
        <div class="cb-row"><span>Professional services</span><span class="mono">${F.money(d.proSvc || 0)}</span></div>
        <div class="cb-row"><span>MRR × active months (${d._m} of 12)</span><span class="mono">${F.money((d.mrr || 0) * d._m)}</span></div>
        <div class="cb-row total"><span>Annual Target Value</span><span class="mono">${F.money(d.amount)}</span></div>
      </div>
      <div class="calc-box" style="margin-top:12px">
        <div class="cb-title">Total Contract Value · 3-year</div>
        <div class="cb-row"><span>Activation + Professional services</span><span class="mono">${F.money((d.activation || 0) + (d.proSvc || 0))}</span></div>
        <div class="cb-row"><span>36 × MRR</span><span class="mono">${F.money(36 * (d.mrr || 0))}</span></div>
        <div class="cb-row total"><span>TCV</span><span class="mono">${F.money(d.tcv)}</span></div>
      </div>`;

    $("#drawer").innerHTML = `
      <div class="drawer-head">
        <button class="close-x dh-close" id="dr-close">${IK("x", 16)}</button>
        <div class="eyebrow">${d.pipeline === "new_logos" ? "New Logos" : "Existing Customers"} · ${d.id}</div>
        <div class="dh-acct">${d.account}</div>
        <div class="dh-meta">${d.region} · ${d.country} · ${d.category}</div>
        <div class="row gap10" style="margin-top:10px">${D.stageBadge(d)}${d.expType ? D.badge(d.expType, d.expType === "Upsell" ? "up" : "cross") : ""}<span class="badge b-slate">${d.prob}% probability</span></div>
        <div class="drawer-amount">
          <div class="da"><div class="da-k">Annual Target Value</div><div class="da-v">${F.moneyShort(d.amount)}</div></div>
          <div class="da"><div class="da-k">Weighted</div><div class="da-v" style="color:var(--brand)">${F.moneyShort(d.weighted)}</div></div>
          <div class="da"><div class="da-k">TCV</div><div class="da-v" style="color:var(--cyan)">${F.moneyShort(d.tcv)}</div></div>
        </div>${lostLine}
      </div>
      <div class="drawer-body">
        ${row("Owner", `${D.ownerChip(d.owner, true)}`)}
        ${row("Service component", d.component)}
        ${d.svc ? row("Expansion scope", d.svc) : ""}
        ${row("Sales category", d.salesCat)}
        ${row("Key contact", d.keyContact || "—")}
        ${row("MRR", mrrLine)}
        ${row("Activation fee", F.money(d.activation || 0))}
        ${row("Professional services", F.money(d.proSvc || 0))}
        ${row("Subscription start", F.dateShort(d.contractStart))}
        ${row("Created", F.dateShort(d.created))}
        ${closeRow}
        ${row("Last activity", F.dateShort(d.lastActivity))}
        ${calc}
        <div class="note" style="border:none;padding-left:0">${IK("info", 14)} Annual Target Value drives quota; TCV is reported separately. Both derive from the same revenue components.</div>
      </div>`;
    $("#drawer").classList.add("open");
    $("#scrim").classList.add("open");
    $("#dr-close").onclick = closeDeal;
  }
  function row(k, v) { return `<div class="drawer-prop"><span class="dp-k">${k}</span><span class="dp-v">${v}</span></div>`; }
  function closeDeal() { $("#drawer").classList.remove("open"); $("#scrim").classList.remove("open"); }

  /* ----------------------------------------------------------- MENU ------ */
  let activeMenu = null;
  function openMenu(anchor, items, onPick, opts) {
    opts = opts || {};
    closeMenu();
    const m = document.createElement("div");
    m.className = "menu";
    let html = opts.label ? `<div class="menu-label">${opts.label}</div>` : "";
    items.forEach((it, i) => {
      if (opts.rich) {
        html += `<div class="menu-item ${it.active ? "active" : ""}" data-i="${i}">
          <span class="mi-ico">${IK(it.icon || "grid", 15)}</span>
          <span class="mi-txt">${it.label}<small>${it.sub || ""}</small></span>
          <span class="mi-check">${IK("check", 14)}</span></div>`;
      } else if (opts.owner && it.chip) {
        html += `<div class="menu-item ${it.active ? "active" : ""}" data-i="${i}">
          <span class="owner-chip" style="background:${it.chip.color};width:24px;height:24px">${it.chip.initials}</span>
          <span class="mi-txt">${it.label}<small>${it.sub || ""}</small></span>
          <span class="mi-check">${IK("check", 14)}</span></div>`;
      } else {
        html += `<div class="menu-item ${it.active ? "active" : ""}" data-i="${i}">
          ${it.icon ? `<span class="mi-ico">${IK(it.icon, 15)}</span>` : ""}
          <span class="mi-txt">${it.label}</span>
          <span class="mi-check">${IK("check", 14)}</span></div>`;
      }
    });
    m.innerHTML = html;
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const mw = Math.max(220, m.offsetWidth);
    let left = r.left; if (left + mw > window.innerWidth - 12) left = window.innerWidth - mw - 12;
    m.style.left = left + "px";
    m.style.top = (r.bottom + 6) + "px";
    requestAnimationFrame(() => m.classList.add("open"));
    $$(".menu-item", m).forEach(el => el.onclick = () => { onPick(items[+el.dataset.i]); closeMenu(); });
    activeMenu = m;
  }
  function closeMenu() { if (activeMenu) { activeMenu.remove(); activeMenu = null; } }
  document.addEventListener("click", (e) => {
    if (activeMenu && !activeMenu.contains(e.target) &&
      !e.target.closest("#dash-switcher,#flt-owner,#flt-range,#btn-actions,.report-menu-btn")) closeMenu();
  });
  window.addEventListener("resize", closeMenu);

  /* ---------------------------------------------------------- SEARCH ----- */
  function initSearch() {
    const box = $("#search");
    box.onclick = (e) => {
      const items = D.REGISTRY.map(d => ({ icon: d.icon, label: d.name.split("—")[0].trim(), sub: "Dashboard · " + d.sub, value: "dash:" + d.id, active: false }))
        .concat(M.ALL.slice(0, 6).map(d => ({ icon: "building", label: d.account, sub: "Deal · " + F.moneyShort(d.amount) + " · " + (d._stage ? d._stage.label : ""), value: "deal:" + d.id })));
      openMenu(box, items, it => {
        if (it.value.startsWith("dash:")) setDashboard(it.value.slice(5));
        else openDeal(it.value.slice(5));
      }, { rich: true, label: "Jump to dashboard or deal" });
    };
  }

  /* ----------------------------------------------------------- TOAST ----- */
  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.innerHTML = `${IK("info", 16)}<span>${msg}</span>`;
    t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* --------------------------------------------------- TOPNAV WIRING ----- */
  function initChrome() {
    $("#theme-btn").onclick = toggleTheme;
    $("#help-btn").onclick = () => toast("Knowledge base · keyboard shortcut ⌘K to search (demo).");
    $("#bell-btn").onclick = () => toast("3 new notifications: 2 deals advanced, 1 close date this week.");
    $("#settings-btn").onclick = () => toast("Reporting settings — fiscal year, currency, defaults (demo).");
    $("#menu-btn").onclick = () => $("#sidebar").classList.toggle("mobile-open");
    $("#collapse-btn").onclick = () => $("#sidebar").classList.toggle("collapsed");
    $$("#topnav-menu a").forEach(a => a.onclick = (e) => {
      e.preventDefault();
      $$("#topnav-menu a").forEach(x => x.classList.remove("active"));
      a.classList.add("active");
      if (a.dataset.nav !== "reports") toast(`${a.textContent.trim()} workspace — switch back to Reports for dashboards (demo).`);
    });
    $("#scrim").onclick = closeDeal;
    $("#overlay").onclick = (e) => { if (e.target.id === "overlay") closeReport(); };
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeReport(); closeDeal(); closeMenu(); } });
  }

  /* ------------------------------------------------------------ INIT ----- */
  function init() {
    initTheme();
    buildSidebar(); buildSubbar(); buildFilterbar(); renderCanvas();
    initChrome(); initSearch();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
