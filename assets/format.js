/* ============================================================================
   FORMAT + ICONS  (loaded first — used everywhere)
   ========================================================================== */
window.Fmt = (function () {
  "use strict";
  const SYM = "€";
  function group(n) { return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  function money(v) {                       // €1,234,567
    const neg = v < 0; v = Math.round(Math.abs(v));
    return (neg ? "-" : "") + SYM + group(v);
  }
  function moneyShort(v) {                   // €1.5M / €380K / €0
    const neg = v < 0; v = Math.abs(v);
    let s;
    if (v >= 1e6) s = (v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1).replace(/\.0$/, "") + "M";
    else if (v >= 1e3) s = Math.round(v / 1e3) + "K";
    else s = String(Math.round(v));
    return (neg ? "-" : "") + SYM + s;
  }
  function moneyShortDec(v) {                 // €1.5M with one decimal for millions
    const neg = v < 0; v = Math.abs(v); let s;
    if (v >= 1e6) s = (v / 1e6).toFixed(1) + "M";
    else if (v >= 1e3) s = (v / 1e3).toFixed(0) + "K";
    else s = String(Math.round(v));
    return (neg ? "-" : "") + SYM + s;
  }
  function num(v) { return group(Math.round(v)); }
  function pct(v, d) { return (d != null ? v.toFixed(d) : Math.round(v)) + "%"; }
  function dateShort(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  function dateMed(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  }
  return { money, moneyShort, moneyShortDec, num, pct, dateShort, dateMed, SYM, group };
})();

/* ---- icon kit ------------------------------------------------------------- */
window.IK = (function () {
  const P = {
    grid:     '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    target:   '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    activity: '<path d="M3 12h4l3 8 4-16 3 8h4"/>',
    radar:    '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 12 19 5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
    layers:   '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    list:     '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.2"/><circle cx="3.5" cy="12" r="1.2"/><circle cx="3.5" cy="18" r="1.2"/>',
    trending: '<path d="M3 17 9 11l4 4 8-8"/><path d="M16 7h5v5"/>',
    search:   '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    bell:     '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 6.8 19l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1-2.7H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 6.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1H10a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8Z"/>',
    help:     '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-2 2-2 3"/><circle cx="12" cy="17" r=".6"/>',
    plus:     '<path d="M12 5v14M5 12h14"/>',
    share:    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5 8.6 10.5"/>',
    filter:   '<path d="M3 5h18l-7 8v6l-4-2v-4Z"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/>',
    user:     '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    chevdown: '<path d="m6 9 6 6 6-6"/>',
    chevright:'<path d="m9 6 6 6-6 6"/>',
    arrowup:  '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowdown:'<path d="M12 5v14M6 13l6 6 6-6"/>',
    x:        '<path d="M18 6 6 18M6 6l12 12"/>',
    check:    '<path d="M20 6 9 17l-5-5"/>',
    expand:   '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    info:     '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    building: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M9 16h6"/>',
    dollar:   '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
    pie:      '<path d="M12 3v9h9"/><path d="M21 12a9 9 0 1 1-9-9"/>',
    funnel:   '<path d="M3 5h18l-7 8v6l-4-2v-4Z"/>',
    menu:     '<path d="M3 6h18M3 12h18M3 18h18"/>',
    sun:      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5 4 4M20 20l-1-1M19 5l1-1M4 20l1-1"/>',
    moon:     '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    more:     '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',
    clock:    '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flame:    '<path d="M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3 1-3s3 1 4-6Z"/>',
    bolt:     '<path d="M13 2 4 14h6l-1 8 9-12h-6Z"/>',
    sprocket: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm0-6 1.6 2.3 2.7-.7.4 2.8 2.6 1-1.2 2.6 1.2 2.6-2.6 1-.4 2.8-2.7-.7L12 21.5l-1.6-2.3-2.7.7-.4-2.8-2.6-1 1.2-2.6L3.7 11l2.6-1 .4-2.8 2.7.7Z"/>',
    company:  '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 21V9h6v12"/>',
    handshake:'<path d="m11 17 2 2a1 1 0 0 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 0 0 3-3l-3.9-3.9a2 2 0 0 0-2.8 0l-1.3 1.3a2 2 0 0 1-2.8 0L9 8.5"/><path d="m21 3-6 6M3 21l6-6"/>',
    sliders:  '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    rocket:   '<path d="M5 13c-1.5 1-2 5-2 5s4-.5 5-2M12 15l-3-3a12 12 0 0 1 8-9 12 12 0 0 1-1 8l-4 4Z"/><circle cx="14.5" cy="9.5" r="1.5"/>',
  };
  function ic(name, size) {
    const p = P[name] || P.grid;
    const s = size || 24;
    return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  }
  ic.solid = function (name, size) {
    const p = P[name] || P.grid; const s = size || 24;
    return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" stroke="none">${p}</svg>`;
  };
  return ic;
})();
