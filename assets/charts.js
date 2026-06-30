/* ============================================================================
   CHART ENGINE — pure HTML/SVG/CSS, no dependencies.
   Returns HTML strings; CSS lives in styles.css. Animations triggered by
   Charts.animate() after mount.
   ========================================================================== */
window.Charts = (function () {
  "use strict";

  const fmt = window.Fmt; // set up in app.js (currency / number helpers)

  /* ---- 3D extruded stacked bar chart -------------------------------------
     opts = { months:[], series:[{key,label,color,data:[]}], target, height }
     Each bar is a stack of segments rendered with front/top/side faces. */
  function bars3d(opts) {
    const months = opts.months;
    const series = opts.series;
    const target = opts.target || 0;
    const stacks = months.map((m, i) => series.reduce((s, ser) => s + (ser.data[i] || 0), 0));
    const max = Math.max(target * 1.12, ...stacks) || 1;
    const H = opts.height || 248;

    // grid lines (4)
    let grid = "";
    for (let g = 1; g <= 4; g++) {
      const y = (g / 4) * 100;
      grid += `<div class="axis-line" style="bottom:${y}%"></div>`;
    }
    // target line
    let targetEl = "";
    if (target) {
      const ty = (target / max) * 100;
      targetEl = `<div class="target-line" style="bottom:${ty}%"></div>
                  <div class="target-tag" style="bottom:${ty}%">TARGET ${fmt.money(target)}</div>`;
    }

    // visible segments only; topmost (last) gets the top face
    const cols = months.map((m, i) => {
      const vis = series.map(ser => ({ c: ser.color, v: ser.data[i] || 0 })).filter(s => s.v > 0);
      let segs = "";
      vis.forEach((s, si) => {
        const h = (s.v / max) * H;
        const isTop = si === vis.length - 1;       // column-reverse => last DOM child is at top
        const topFace = isTop
          ? `<div class="face-top" style="background:${shade(s.c, 38)}"></div>` : "";
        segs += `
          <div class="bar3d-seg" data-grow style="--target-h:${h}px;height:0">
            <div class="face-front" style="background:linear-gradient(180deg, ${shade(s.c,16)}, ${shade(s.c,-10)})"></div>
            <div class="face-side" style="background:${shade(s.c,-30)}"></div>
            ${topFace}
          </div>`;
      });
      const total = stacks[i];
      return `
        <div class="bar3d-col" title="${m}: ${fmt.money(total)}">
          <div class="bar-cap">${fmt.moneyShort(total)}</div>
          <div class="bar3d-stack">${segs}</div>
          <div class="bar-label">${m}</div>
        </div>`;
    }).join("");

    return `<div class="bars3d" style="height:${H + 32}px">${grid}${targetEl}${cols}</div>`;
  }

  /* ---- legend ------------------------------------------------------------- */
  function legend(items) {
    return `<div class="legend">` + items.map(it =>
      it.line
        ? `<span class="lg"><span class="sw line"></span>${it.label}</span>`
        : `<span class="lg"><span class="sw" style="background:${it.color}"></span>${it.label}</span>`
    ).join("") + `</div>`;
  }

  /* ---- depth donut (conic gradient with 3D drop) -------------------------
     data = [{label, value, color}]  centerValue, centerLabel */
  function donut(data, centerValue, centerLabel) {
    const total = data.reduce((s, d) => s + d.value, 0) || 1;
    let acc = 0, stops = [];
    data.forEach(d => {
      const start = (acc / total) * 360;
      acc += d.value;
      const end = (acc / total) * 360;
      stops.push(`${d.color} ${start}deg ${end}deg`);
    });
    const ring =
      `<div class="donut">
         <div style="position:absolute;inset:0;border-radius:50%;
              background:conic-gradient(${stops.join(",")});
              filter:drop-shadow(0 10px 16px rgba(0,0,0,.5));
              -webkit-mask:radial-gradient(circle, transparent 52%, #000 53%);
              mask:radial-gradient(circle, transparent 52%, #000 53%);"></div>
         <div style="position:absolute;inset:8px;border-radius:50%;
              box-shadow:inset 0 2px 10px rgba(0,0,0,.4);pointer-events:none"></div>
         <div class="center">
           <div><div class="dc-v">${centerValue}</div><div class="dc-l">${centerLabel}</div></div>
         </div>
       </div>`;
    const rows = data.map(d =>
      `<div class="dl-row">
         <span class="sw" style="background:${d.color}"></span>
         <span class="dl-name">${d.label}</span>
         <span class="dl-val">${fmt.moneyShort(d.value)}</span>
         <span class="dl-pct">${Math.round(d.value / total * 100)}%</span>
       </div>`).join("");
    return `<div class="donut-wrap">${ring}<div class="donut-legend">${rows}</div></div>`;
  }

  /* ---- horizontal breakdown bars (grouped) -------------------------------
     groups = [{title, rows:[{name, value, color}]}]  baseTotal for % */
  function breakdown(groups) {
    return groups.map(g => {
      const total = g.total || g.rows.reduce((s, r) => s + r.value, 0) || 1;
      const max = Math.max(...g.rows.map(r => r.value)) || 1;
      const rows = g.rows.map(r => {
        const pct = Math.round(r.value / total * 100);
        const w = (r.value / max) * 100;
        return `
          <div class="bk-row">
            <div class="bk-top">
              <span class="bk-name">${r.name}</span>
              <span class="bk-fig"><b>${pct}%</b> · ${fmt.moneyShort(r.value)}</span>
            </div>
            <div class="bk-track">
              <div class="bk-fill" data-grow style="--target-w:${w}%;background:${r.color}"></div>
            </div>
          </div>`;
      }).join("");
      return `<div class="bk-group"><div class="bk-title">${g.title}</div>${rows}</div>`;
    }).join("");
  }

  /* ---- conversion funnel -------------------------------------------------- */
  function funnel(steps) {
    const max = Math.max(...steps.map(s => s.kind === "money" ? 0 : s.value)) || 1;
    const colors = ["#4f8cff", "#2fc6f6", "#2dd4bf", "#34d399", "#ff7a59"];
    let out = "";
    steps.forEach((s, i) => {
      const c = colors[i] || "#34d399";
      const w = s.kind === "money" ? 100 : (s.value / max) * 100;
      const val = s.kind === "money" ? fmt.moneyShort(s.value) : fmt.num(s.value);
      const rate = s.rate != null
        ? `<span class="fs-rate" style="color:${c};background:${rgba(c,.14)}">${s.rate}%</span>` : "";
      out += `
        <div class="funnel-step" style="color:${c}">
          <div class="fs-bar" data-grow style="--target-w:${w}%;width:0;background:${c}"></div>
          <div class="fs-v" style="color:${c}">${val}</div>
          <div class="fs-body"><div class="fs-name">${s.label}</div><div class="fs-note">${s.note || ""}</div></div>
          ${rate}
        </div>`;
      if (i < steps.length - 1) out += `<div class="funnel-conn">▼</div>`;
    });
    return `<div class="funnel">${out}</div>`;
  }

  /* ---- semicircular gauge (SVG) ------------------------------------------
     pct 0..100, label, sublabel, color */
  function gauge(pct, valueText, label, color) {
    color = color || "#34d399";
    const r = 92, cx = 115, cy = 115;
    const circ = Math.PI * r;               // half circle length
    const dash = (Math.min(pct, 100) / 100) * circ;
    return `
      <div class="gauge-wrap">
        <div class="gauge">
          <svg viewBox="0 0 230 130" width="230" height="130">
            <defs>
              <linearGradient id="gg" x1="0" x2="1">
                <stop offset="0" stop-color="${shade(color,-10)}"/>
                <stop offset="1" stop-color="${shade(color,30)}"/>
              </linearGradient>
            </defs>
            <path d="M ${cx-r} ${cy} A ${r} ${r} 0 0 1 ${cx+r} ${cy}"
                  fill="none" stroke="var(--surface-2)" stroke-width="16" stroke-linecap="round"/>
            <path d="M ${cx-r} ${cy} A ${r} ${r} 0 0 1 ${cx+r} ${cy}"
                  fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round"
                  stroke-dasharray="${dash} ${circ}" data-gauge style="filter:drop-shadow(0 0 8px ${rgba(color,.5)})"/>
          </svg>
          <div class="g-val"><div class="gv">${valueText}</div><div class="gl">${label}</div></div>
        </div>
      </div>`;
  }

  /* ---- target attainment progress bars ----------------------------------- */
  function progress(rows) {
    return rows.map(r => `
      <div class="prog">
        <div class="prog-top">
          <span class="prog-name">${r.name}</span>
          <span class="prog-fig" style="color:${r.figColor || 'var(--text)'}">${r.fig}</span>
        </div>
        <div class="prog-track">
          <div class="prog-fill ${r.tone || 'brand'}" data-grow style="--target-w:${Math.min(Math.abs(r.pct),100)}%;width:0"></div>
        </div>
      </div>`).join("");
  }

  /* ---- line / area trend (SVG) -------------------------------------------
     series=[{label,color,data:[]}], labels=[], money bool */
  function line(opts) {
    const W = 720, H = 220, padL = 8, padR = 8, padT = 16, padB = 26;
    const labels = opts.labels;
    const all = opts.series.flatMap(s => s.data);
    const max = Math.max(...all) * 1.1 || 1;
    const min = 0;
    const x = i => padL + (i / (labels.length - 1)) * (W - padL - padR);
    const y = v => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);

    let grid = "";
    for (let g = 0; g <= 4; g++) {
      const yy = padT + (g / 4) * (H - padT - padB);
      grid += `<line class="grid-l" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}"/>`;
    }
    let xlabels = labels.map((l, i) =>
      `<text class="axis-t" x="${x(i)}" y="${H - 6}" text-anchor="middle">${l}</text>`).join("");

    let paths = opts.series.map((s, si) => {
      const pts = s.data.map((v, i) => `${x(i)},${y(v)}`).join(" ");
      const area = `M ${x(0)},${y(0)} L ` + s.data.map((v, i) => `${x(i)},${y(v)}`).join(" L ") + ` L ${x(labels.length - 1)},${y(0)} Z`;
      const id = "ln" + si;
      const dots = s.data.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${s.color}" stroke="var(--bg-2)" stroke-width="2"/>`).join("");
      return `
        <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="${rgba(s.color,.34)}"/>
          <stop offset="1" stop-color="${rgba(s.color,0)}"/>
        </linearGradient></defs>
        <path d="${area}" fill="url(#${id})"/>
        <polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" data-line/>
        ${dots}`;
    }).join("");

    return `<div class="chart-area"><svg class="linechart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${H}px">${grid}${paths}${xlabels}</svg></div>`;
  }

  /* ---- vertical mini bar chart (simple) ----------------------------------- */
  function miniBars(items, color) {
    const max = Math.max(...items.map(i => i.value)) || 1;
    color = color || "#2fc6f6";
    const bars = items.map(it => {
      const h = (it.value / max) * 100;
      return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0">
        <div style="width:100%;display:flex;align-items:flex-end;height:120px">
          <div data-grow style="--target-h:${h}%;height:0;width:100%;border-radius:6px 6px 2px 2px;
               background:linear-gradient(180deg,${shade(color,24)},${shade(color,-12)});box-shadow:var(--shadow-1)"
               title="${it.label}: ${fmt.money(it.value)}"></div>
        </div>
        <div style="font-size:10.5px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">${it.label}</div>
      </div>`;
    }).join("");
    return `<div style="display:flex;gap:10px;align-items:flex-end;padding:14px 18px">${bars}</div>`;
  }

  /* ---- inline revenue bar (for ranked tables) ----------------------------- */
  function revBar(value, max) {
    const w = Math.max(4, (value / max) * 100);
    return `<span class="revbar-track"><span class="revbar" style="width:${w}%"></span></span>`;
  }

  /* ---- animate: trigger all data-grow / gauge on mount -------------------
     Uses setTimeout (not rAF) so the final state is reliably applied even in
     a backgrounded/throttled tab where requestAnimationFrame is paused. In a
     visible tab the CSS transitions still produce a smooth grow-in reveal. */
  function animate(root) {
    root = root || document;
    const grows = root.querySelectorAll("[data-grow]");
    grows.forEach((el, i) => {
      const th = el.style.getPropertyValue("--target-h");
      const tw = el.style.getPropertyValue("--target-w");
      setTimeout(() => {
        if (th) el.style.height = th;
        if (tw) el.style.width = tw;
      }, 50 + i * 10);
    });
    root.querySelectorAll("[data-gauge]").forEach(el => {
      const full = el.getAttribute("stroke-dasharray");
      el.style.transition = "none";
      el.setAttribute("stroke-dasharray", "0 9999");
      setTimeout(() => {
        el.style.transition = "stroke-dasharray 1.2s cubic-bezier(.2,.8,.2,1)";
        el.setAttribute("stroke-dasharray", full);
      }, 80);
    });
  }

  /* ---- color helpers ------------------------------------------------------ */
  function shade(hex, pct) {
    const c = hexToRgb(hex); if (!c) return hex;
    const t = pct < 0 ? 0 : 255, p = Math.abs(pct) / 100;
    const r = Math.round((t - c.r) * p) + c.r;
    const g = Math.round((t - c.g) * p) + c.g;
    const b = Math.round((t - c.b) * p) + c.b;
    return `rgb(${r},${g},${b})`;
  }
  function rgba(hex, a) { const c = hexToRgb(hex); return c ? `rgba(${c.r},${c.g},${c.b},${a})` : hex; }
  function hexToRgb(hex) {
    if (!hex || hex[0] !== "#") {
      const m = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(hex);
      return m ? { r: +m[1], g: +m[2], b: +m[3] } : null;
    }
    let h = hex.slice(1);
    if (h.length === 3) h = h.split("").map(x => x + x).join("");
    const n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  return { bars3d, legend, donut, breakdown, funnel, gauge, progress, line, miniBars, revBar, animate, shade, rgba };
})();
