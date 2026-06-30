/* ============================================================================
   SALES HUB — DEMO DATA  (single source of truth)
   ----------------------------------------------------------------------------
   Every dashboard derives its numbers from this one dataset, so all KPIs
   reconcile across reports — exactly as required for executive reporting.

   Revenue model (per the engagement brief):
     • Activation Services .......... one-off implementation fee
     • SaaS Subscription ............ Monthly Recurring Revenue (MRR)
     • Professional Services ........ one-off or recurring

   Two metrics, never mixed:
     • Annual Target Value (2026) = activation + proSvc(2026)
                                    + MRR x active subscription months in 2026
       -> primary metric for quota attainment ("amount" on every report)
     • Total Contract Value (TCV) = activation + proSvc + (36 x MRR)
       -> 3-year commercial value, reported separately
   ========================================================================== */

window.DB = (function () {
  "use strict";

  const REPORTING_YEAR = 2026;
  const TODAY = new Date(2026, 5, 30); // 30 Jun 2026 — "Jan to date" window

  /* ----- reference data ---------------------------------------------------- */
  const CURRENCY = { code: "EUR", symbol: "€" };

  const OWNERS = {
    "rossi":  { id: "rossi",  name: "Alessandro Rossi", initials: "AR", color: "#ff7a59", region: "EMEA" },
    "chen":   { id: "chen",   name: "Mia Chen",         initials: "MC", color: "#38bdf8", region: "EMEA" },
    "dupont": { id: "dupont", name: "Léa Dupont",       initials: "LD", color: "#a78bfa", region: "Europe" },
    "okafor": { id: "okafor", name: "Samuel Okafor",    initials: "SO", color: "#34d399", region: "Africa" },
    "nair":   { id: "nair",   name: "Kavya Nair",       initials: "KN", color: "#fbbf24", region: "MEA" }
  };

  // Pipeline stage definitions (order = funnel order). prob = HubSpot deal probability.
  const STAGES = {
    new_logos: [
      { id: "discovery",   label: "Discovery",        prob: 5,   tone: "slate"  },
      { id: "nda",         label: "NDA phase",        prob: 10,  tone: "slate"  },
      { id: "nda_comm",    label: "NDA + Commercial", prob: 10,  tone: "gray"   },
      { id: "poc",         label: "POC / Proposal",   prob: 15,  tone: "amber"  },
      { id: "rfi",         label: "RFI submitted",    prob: 20,  tone: "purple" },
      { id: "prop_ready",  label: "Proposal ready",   prob: 30,  tone: "teal"   },
      { id: "prop_sent",   label: "Proposal sent",    prob: 35,  tone: "blue"   },
      { id: "negotiation", label: "Negotiation",      prob: 60,  tone: "indigo" },
      { id: "closing",     label: "Closing",          prob: 70,  tone: "green"  },
      { id: "pending_po",  label: "Pending PO",       prob: 80,  tone: "green2" },
      { id: "won",         label: "Closed Won",       prob: 100, tone: "won"    },
      { id: "lost",        label: "Closed Lost",      prob: 0,   tone: "lost"   }
    ],
    existing: [
      { id: "early",       label: "Early discussion", prob: 10,  tone: "slate"  },
      { id: "drafting",    label: "Drafting",         prob: 20,  tone: "gray"   },
      { id: "in_disc",     label: "In discussion",    prob: 25,  tone: "blue"   },
      { id: "poc",         label: "POC / Proposal",   prob: 35,  tone: "amber"  },
      { id: "prop_ready",  label: "Proposal ready",   prob: 40,  tone: "teal"   },
      { id: "prop_sent",   label: "Proposal sent",    prob: 50,  tone: "blue"   },
      { id: "negotiation", label: "Negotiation",      prob: 65,  tone: "indigo" },
      { id: "won",         label: "Closed Won",       prob: 100, tone: "won"    },
      { id: "lost",        label: "Closed Lost",      prob: 0,   tone: "lost"   }
    ]
  };

  const PIPELINES = {
    new_logos: { id: "new_logos", label: "New Logos",         short: "New Logos" },
    existing:  { id: "existing",  label: "Existing Customers", short: "Existing" }
  };

  // Service lines / product components (used for breakdowns)
  const COMPONENTS = [
    "Disputes Resolution", "Reconciliation", "Schemes Compliance",
    "Payments Modernization", "Network Fees", "Data Insights", "Interfaces Monitoring"
  ];
  const CATEGORIES = ["Bank", "Processor", "Fintech", "Enterprise merchant"];
  const SALES_CATEGORIES = [
    "Subscription fixed fee", "Subscription variable fee", "Activation fees", "Professional services"
  ];

  /* ----- helper to keep deal records terse --------------------------------- */
  // d(account, country, region, category, component, salesCat, pipeline, stageId,
  //   owner, activation, proSvc, mrr, contractStart, created, extra)
  function d(o) { return o; }

  /* ========================================================================
     DEALS  — active + closed, both pipelines.  amount / tcv / weighted are
     computed at the bottom from the raw revenue components.
     ====================================================================== */
  const DEALS = [
    /* ---------- NEW LOGOS — ACTIVE (13 open opportunities) ---------------- */
    d({ id:"NL-1042", account:"Meridian Pay",        country:"United Arab Emirates", region:"UAE",     category:"Fintech",            component:"Payments Modernization", salesCat:"Subscription fixed fee",    pipeline:"new_logos", stage:"pending_po",  owner:"rossi",  activation:8000,  proSvc:5000,  mrr:6000,  contractStart:"2026-01-01", created:"2025-11-12", lastActivity:"2026-06-27", keyContact:"Head of Digital", move:{dir:"up",from:"negotiation",to:"pending_po"} }),
    d({ id:"NL-1037", account:"Cedar Trust Bank",     country:"Saudi Arabia",         region:"KSA",     category:"Bank",               component:"Reconciliation",         salesCat:"Subscription fixed fee",    pipeline:"new_logos", stage:"closing",     owner:"chen",   activation:6000,  proSvc:4000,  mrr:5000,  contractStart:"2026-01-01", created:"2025-10-30", lastActivity:"2026-06-19", keyContact:"COO",            move:{dir:"down",reason:"Expected to close — internal approval delay"} }),
    d({ id:"NL-1051", account:"Northwind Processing", country:"France",               region:"Europe",  category:"Processor",          component:"Schemes Compliance",     salesCat:"Subscription variable fee", pipeline:"new_logos", stage:"negotiation", owner:"dupont", activation:24000, proSvc:14000, mrr:5000,  contractStart:"2026-01-01", created:"2025-12-02", lastActivity:"2026-06-25", keyContact:"VP Operations" }),
    d({ id:"NL-1063", account:"Aurora Bank",          country:"United States",        region:"Americas",category:"Bank",               component:"Disputes Resolution",    salesCat:"Activation fees",           pipeline:"new_logos", stage:"prop_sent",   owner:"okafor", activation:35000, proSvc:18000, mrr:4000,  contractStart:"2026-01-01", created:"2026-01-15", lastActivity:"2026-06-22", keyContact:"Head of Cards" }),
    d({ id:"NL-1068", account:"Solaris Fin",          country:"United Kingdom",       region:"Europe",  category:"Fintech",            component:"Data Insights",          salesCat:"Professional services",     pipeline:"new_logos", stage:"prop_ready",  owner:"nair",   activation:18000, proSvc:30000, mrr:4000,  contractStart:"2026-01-01", created:"2026-02-03", lastActivity:"2026-06-28", keyContact:"CEO",            move:{dir:"up",from:"drafting",to:"prop_ready"} }),
    d({ id:"NL-1071", account:"Halcyon Credit Union", country:"Serbia",               region:"Europe",  category:"Bank",               component:"Disputes Resolution",    salesCat:"Subscription fixed fee",    pipeline:"new_logos", stage:"poc",         owner:"rossi",  activation:20000, proSvc:16000, mrr:12000, contractStart:"2026-01-01", created:"2026-02-20", lastActivity:"2026-06-26", keyContact:"Head of Risk",   move:{dir:"up",from:"discovery",to:"poc"} }),
    d({ id:"NL-1074", account:"Vantage Bank",         country:"Jordan",               region:"MEA",     category:"Bank",               component:"Reconciliation",         salesCat:"Subscription fixed fee",    pipeline:"new_logos", stage:"poc",         owner:"chen",   activation:16000, proSvc:12000, mrr:11000, contractStart:"2026-01-01", created:"2026-03-01", lastActivity:"2026-06-24", keyContact:"CFO",            move:{dir:"up",from:"discovery",to:"poc"} }),
    d({ id:"NL-1080", account:"Cobalt Credit",        country:"Bahrain",              region:"MEA",     category:"Bank",               component:"Network Fees",           salesCat:"Subscription variable fee", pipeline:"new_logos", stage:"rfi",         owner:"dupont", activation:18000, proSvc:10000, mrr:7500,  contractStart:"2026-01-01", created:"2026-03-18", lastActivity:"2026-06-10", keyContact:"Head of Payments", move:{dir:"down",reason:"Proposal sent 2 weeks ago, no response"} }),
    d({ id:"NL-1083", account:"Zenith Bank",          country:"Tunisia",              region:"Africa",  category:"Bank",               component:"Schemes Compliance",     salesCat:"Subscription fixed fee",    pipeline:"new_logos", stage:"poc",         owner:"okafor", activation:16000, proSvc:12000, mrr:10000, contractStart:"2026-01-01", created:"2026-03-22", lastActivity:"2026-06-09", keyContact:"CTO",            move:{dir:"down",reason:"RFI submitted, awaiting evaluation committee"} }),
    d({ id:"NL-1088", account:"Atlas Payments",       country:"Morocco",              region:"Africa",  category:"Processor",          component:"Payments Modernization", salesCat:"Activation fees",           pipeline:"new_logos", stage:"poc",         owner:"nair",   activation:35000, proSvc:10000, mrr:5000,  contractStart:"2026-01-01", created:"2026-04-04", lastActivity:"2026-06-21", keyContact:"VP Product",     move:{dir:"up",from:"discovery",to:"poc"} }),
    d({ id:"NL-1091", account:"Lumen Bank",           country:"Spain",                region:"Europe",  category:"Bank",               component:"Interfaces Monitoring",  salesCat:"Subscription fixed fee",    pipeline:"new_logos", stage:"nda",         owner:"rossi",  activation:10000, proSvc:9000,  mrr:8000,  contractStart:"2026-01-01", created:"2026-04-19", lastActivity:"2026-06-05", keyContact:"Head of IT",     move:{dir:"down",reason:"Stuck in NDA, legal review ongoing"} }),
    d({ id:"NL-1095", account:"Orbit Money",          country:"United Arab Emirates", region:"UAE",     category:"Fintech",            component:"Data Insights",          salesCat:"Subscription variable fee", pipeline:"new_logos", stage:"nda_comm",    owner:"chen",   activation:14000, proSvc:8000,  mrr:9000,  contractStart:"2026-01-01", created:"2026-05-02", lastActivity:"2026-06-03", keyContact:"Founder",        move:{dir:"down",reason:"Commercial discussions paused, no next step"} }),
    d({ id:"NL-1099", account:"Helios Retail Group",  country:"Italy",                region:"Europe",  category:"Enterprise merchant",component:"Network Fees",           salesCat:"Subscription fixed fee",    pipeline:"new_logos", stage:"nda",         owner:"dupont", activation:10000, proSvc:6000,  mrr:7000,  contractStart:"2026-01-01", created:"2026-05-20", lastActivity:"2026-06-18", keyContact:"Head of Finance" }),

    /* ---------- NEW LOGOS — CLOSED WON (YTD 2026) ------------------------- */
    d({ id:"NL-0981", account:"Sahel Bank",       country:"Senegal",       region:"Africa",  category:"Bank",      component:"Schemes Compliance",     salesCat:"Activation fees",        pipeline:"new_logos", stage:"won", owner:"dupont", activation:40000, proSvc:10000, mrr:5000, contractStart:"2026-02-01", created:"2025-09-10", closeDate:"2026-01-30", lastActivity:"2026-01-30", keyContact:"COO" }),
    d({ id:"NL-0994", account:"Banque Atlantique",country:"Côte d'Ivoire", region:"Africa",  category:"Bank",      component:"Reconciliation",         salesCat:"Subscription fixed fee", pipeline:"new_logos", stage:"won", owner:"chen",   activation:30000, proSvc:20000, mrr:8000, contractStart:"2026-03-01", created:"2025-10-01", closeDate:"2026-02-15", lastActivity:"2026-02-15", keyContact:"CIO" }),
    d({ id:"NL-1003", account:"Nimbus Wallet",    country:"Germany",       region:"Europe",  category:"Fintech",   component:"Data Insights",          salesCat:"Subscription variable fee", pipeline:"new_logos", stage:"won", owner:"rossi", activation:18000, proSvc:12000, mrr:6000, contractStart:"2026-04-01", created:"2025-11-05", closeDate:"2026-03-20", lastActivity:"2026-03-20", keyContact:"CEO" }),
    d({ id:"NL-1018", account:"Crest Bank",       country:"Kenya",         region:"Africa",  category:"Bank",      component:"Payments Modernization", salesCat:"Subscription fixed fee", pipeline:"new_logos", stage:"won", owner:"nair",   activation:25000, proSvc:14000, mrr:6000, contractStart:"2026-05-01", created:"2025-12-01", closeDate:"2026-04-25", lastActivity:"2026-04-25", keyContact:"Head of Digital" }),
    d({ id:"NL-1026", account:"Pioneer Pay",      country:"Nigeria",       region:"Africa",  category:"Processor", component:"Network Fees",           salesCat:"Subscription fixed fee", pipeline:"new_logos", stage:"won", owner:"okafor", activation:22000, proSvc:8000,  mrr:7000, contractStart:"2026-06-01", created:"2026-01-08", closeDate:"2026-05-10", lastActivity:"2026-05-10", keyContact:"VP Operations" }),

    /* ---------- NEW LOGOS — CLOSED LOST (YTD 2026) ------------------------ */
    d({ id:"NL-0975", account:"Delta Bank", country:"Egypt",  region:"MEA",    category:"Bank",    component:"Disputes Resolution", salesCat:"Subscription fixed fee", pipeline:"new_logos", stage:"lost", owner:"rossi", activation:20000, proSvc:15000, mrr:5000, contractStart:"2026-01-01", created:"2025-08-15", closeDate:"2026-03-05", lastActivity:"2026-03-05", keyContact:"CTO", lostReason:"Budget cut — project deferred to 2027" }),
    d({ id:"NL-1009", account:"Onyx Fintech",country:"Israel", region:"MEA",    category:"Fintech", component:"Data Insights",       salesCat:"Subscription variable fee", pipeline:"new_logos", stage:"lost", owner:"chen", activation:12000, proSvc:8000,  mrr:6000, contractStart:"2026-01-01", created:"2025-11-20", closeDate:"2026-05-18", lastActivity:"2026-05-18", keyContact:"Founder", lostReason:"Lost to incumbent vendor" }),

    /* ---------- EXISTING CUSTOMERS — ACTIVE expansion (upsell/cross-sell) - */
    d({ id:"EX-2210", account:"Continental Bank Group", country:"France",        region:"Europe", category:"Bank",      component:"Payments Modernization", salesCat:"Subscription fixed fee",    pipeline:"existing", stage:"negotiation", owner:"dupont", expType:"Cross-sell", svc:"Payments Modernization platform",      activation:0, proSvc:8000,  mrr:7000, contractStart:"2026-01-01", created:"2026-02-10", lastActivity:"2026-06-27", keyContact:"Head of Cards", move:{dir:"up",from:"poc",to:"negotiation"} }),
    d({ id:"EX-2214", account:"Helix Pay Systems",     country:"United Kingdom",region:"Europe", category:"Fintech",   component:"Disputes Resolution",    salesCat:"Subscription fixed fee",    pipeline:"existing", stage:"prop_sent",   owner:"chen",   expType:"Cross-sell", svc:"Disputes Resolution module",          activation:0, proSvc:6000,  mrr:6000, contractStart:"2026-01-01", created:"2026-03-05", lastActivity:"2026-06-26", keyContact:"COO",          move:{dir:"up",from:"in_disc",to:"prop_sent"} }),
    d({ id:"EX-2219", account:"Banque du Levant",      country:"Lebanon",       region:"MEA",    category:"Bank",      component:"Data Insights",          salesCat:"Professional services",     pipeline:"existing", stage:"prop_sent",   owner:"rossi",  expType:"Upsell",     svc:"Data Insights add-on + Prof. services",activation:0, proSvc:20000, mrr:5000, contractStart:"2026-01-01", created:"2026-03-15", lastActivity:"2026-06-20", keyContact:"CIO" }),
    d({ id:"EX-2225", account:"EcoFin Group",          country:"Togo",          region:"Africa", category:"Bank",      component:"Network Fees",           salesCat:"Subscription variable fee", pipeline:"existing", stage:"poc",         owner:"okafor", expType:"Cross-sell", svc:"Network Fees + Schemes Compliance",   activation:0, proSvc:8000,  mrr:5000, contractStart:"2026-01-01", created:"2026-06-24", lastActivity:"2026-06-28", keyContact:"Head of Ops", newThisWeek:true },),
    d({ id:"EX-2228", account:"Saharan Bank",          country:"Algeria",       region:"Africa", category:"Bank",      component:"Subscription",           salesCat:"Subscription variable fee", pipeline:"existing", stage:"prop_ready",  owner:"dupont", expType:"Upsell",     svc:"Variable subscription tier upgrade",  activation:0, proSvc:0,     mrr:5000, contractStart:"2026-01-01", created:"2026-04-02", lastActivity:"2026-06-15", keyContact:"CFO",          move:{dir:"up",from:"drafting",to:"prop_ready"} }),
    d({ id:"EX-2231", account:"Thread Payments",       country:"United Kingdom",region:"Europe", category:"Fintech",   component:"Data Insights",          salesCat:"Subscription fixed fee",    pipeline:"existing", stage:"poc",         owner:"chen",   expType:"Cross-sell", svc:"Data Insights module",                activation:0, proSvc:4000,  mrr:4000, contractStart:"2026-01-01", created:"2026-04-20", lastActivity:"2026-06-12", keyContact:"Head of Risk" }),
    d({ id:"EX-2235", account:"Atlas Mountain Bank",   country:"Morocco",       region:"Africa", category:"Bank",      component:"Interfaces Monitoring",  salesCat:"Subscription fixed fee",    pipeline:"existing", stage:"in_disc",     owner:"nair",   expType:"Cross-sell", svc:"Interfaces Monitoring",               activation:0, proSvc:3000,  mrr:4000, contractStart:"2026-01-01", created:"2026-05-01", lastActivity:"2026-06-08", keyContact:"Head of IT",   move:{dir:"down",reason:"Budget freeze — Q2 review pending"} }),
    d({ id:"EX-2239", account:"SwiftMerchant",         country:"Netherlands",   region:"Europe", category:"Fintech",   component:"Reconciliation",         salesCat:"Subscription fixed fee",    pipeline:"existing", stage:"in_disc",     owner:"dupont", expType:"Cross-sell", svc:"Data Insights + Reconciliation",      activation:0, proSvc:4000,  mrr:4000, contractStart:"2026-01-01", created:"2026-05-12", lastActivity:"2026-06-11", keyContact:"CTO" }),
    d({ id:"EX-2242", account:"Gulf Commerce Bank",    country:"Qatar",         region:"MEA",    category:"Bank",      component:"Professional Services",  salesCat:"Professional services",     pipeline:"existing", stage:"prop_sent",   owner:"rossi",  expType:"Upsell",     svc:"Professional services · impl. support",activation:0,proSvc:48000, mrr:0,    contractStart:"2026-01-01", created:"2026-04-28", lastActivity:"2026-06-17", keyContact:"Programme Director" }),
    d({ id:"EX-2247", account:"Indus Mobile Money",    country:"India",         region:"APAC",   category:"Fintech",   component:"Payments Modernization", salesCat:"Subscription fixed fee",    pipeline:"existing", stage:"early",       owner:"nair",   expType:"Cross-sell", svc:"Payments Modernization",              activation:0, proSvc:6000,  mrr:3000, contractStart:"2026-01-01", created:"2026-05-26", lastActivity:"2026-06-02", keyContact:"VP Product" }),
    d({ id:"EX-2251", account:"Meridian Retail",       country:"Italy",         region:"Europe", category:"Enterprise merchant", component:"Disputes Resolution", salesCat:"Subscription fixed fee", pipeline:"existing", stage:"drafting",    owner:"dupont", expType:"Cross-sell", svc:"Disputes Resolution",                 activation:0, proSvc:3000,  mrr:2000, contractStart:"2026-01-01", created:"2026-06-25", lastActivity:"2026-06-27", keyContact:"Head of Finance", newThisWeek:true }),

    /* ---------- EXISTING CUSTOMERS — CLOSED WON expansion (YTD) ----------- */
    d({ id:"EX-2180", account:"Pearl Bank",       country:"Philippines", region:"APAC",   category:"Bank",    component:"Reconciliation",   salesCat:"Subscription fixed fee", pipeline:"existing", stage:"won", owner:"chen",   expType:"Upsell",     svc:"Tier upgrade + Reconciliation", activation:0, proSvc:6000,  mrr:4000, contractStart:"2026-02-01", created:"2025-12-10", closeDate:"2026-02-22", lastActivity:"2026-02-22", keyContact:"COO" }),
    d({ id:"EX-2192", account:"Vertex Processing", country:"Germany",    region:"Europe", category:"Processor",component:"Network Fees",     salesCat:"Subscription fixed fee", pipeline:"existing", stage:"won", owner:"dupont", expType:"Cross-sell", svc:"Network Fees module",           activation:0, proSvc:4000,  mrr:4000, contractStart:"2026-04-01", created:"2026-01-20", closeDate:"2026-04-12", lastActivity:"2026-04-12", keyContact:"VP Operations" }),
    d({ id:"EX-2201", account:"Lumière Finance",   country:"France",     region:"Europe", category:"Fintech", component:"Data Insights",    salesCat:"Subscription variable fee", pipeline:"existing", stage:"won", owner:"rossi", expType:"Upsell", svc:"Data Insights tier upgrade", activation:0, proSvc:2000,  mrr:3000, contractStart:"2026-05-01", created:"2026-02-15", closeDate:"2026-05-08", lastActivity:"2026-05-08", keyContact:"Head of Data" }),

    /* ---------- EXISTING CUSTOMERS — ABANDONED / LOST (YTD) --------------- */
    d({ id:"EX-2175", account:"Onyx Bank", country:"South Africa", region:"Africa", category:"Processor", component:"Network Fees", salesCat:"Subscription fixed fee", pipeline:"existing", stage:"lost", owner:"okafor", expType:"Upsell", svc:"Network Fees tier upgrade", activation:0, proSvc:4000, mrr:2000, contractStart:"2026-01-01", created:"2026-01-30", closeDate:"2026-06-09", lastActivity:"2026-06-09", keyContact:"CFO", lostReason:"Abandoned — no budget sponsor", abandoned:true })
  ];

  /* ========================================================================
     INSTALL BASE — current customers, last-12-month ARR (for revenue ranking)
     ARR = annual recurring revenue billed over the last 12 months.
     ====================================================================== */
  const INSTALL_BASE = [
    { account:"Continental Bank Group", category:"Bank",                components:["Schemes Compliance","Reconciliation","Network Fees"], arr:185000 },
    { account:"Helix Pay Systems",      category:"Fintech",             components:["Reconciliation","Disputes Resolution"],              arr:162000 },
    { account:"Banque du Levant",       category:"Bank",                components:["Schemes Compliance","Interfaces Monitoring"],        arr:138000 },
    { account:"Saharan Bank",           category:"Bank",                components:["Disputes Resolution","Reconciliation"],              arr:124000 },
    { account:"SwiftMerchant",          category:"Fintech",             components:["Disputes Resolution","Schemes Compliance"],          arr:112000 },
    { account:"Atlas Mountain Bank",    category:"Bank",                components:["Disputes Resolution","Reconciliation"],              arr:105000 },
    { account:"EcoFin Group",           category:"Bank",                components:["Disputes Resolution","Network Fees"],                arr:98000  },
    { account:"Gulf Commerce Bank",     category:"Bank",                components:["Disputes Resolution","Reconciliation"],              arr:92000  },
    { account:"Vertex Processing",      category:"Processor",           components:["Network Fees","Schemes Compliance"],                arr:88000  },
    { account:"Indus Mobile Money",     category:"Fintech",             components:["Disputes Resolution","Schemes Compliance"],          arr:82000  },
    { account:"Pearl Bank",             category:"Bank",                components:["Disputes Resolution","Reconciliation"],              arr:78000  },
    { account:"Cobalt Card Services",   category:"Fintech",             components:["Schemes Compliance","Interfaces Monitoring"],        arr:74000  },
    { account:"Meridian Retail",        category:"Enterprise merchant", components:["Disputes Resolution"],                               arr:70000  },
    { account:"Vantage Processing",     category:"Processor",           components:["Network Fees","Reconciliation"],                     arr:68000  },
    { account:"Lumière Finance",        category:"Fintech",             components:["Schemes Compliance","Disputes Resolution"],          arr:65000  },
    { account:"Crest Bank Ltd",         category:"Bank",                components:["Disputes Resolution","Schemes Compliance"],          arr:62000  },
    { account:"Onyx Bank",              category:"Processor",           components:["Network Fees"],                                      arr:58000  },
    { account:"Nimbus Trust",           category:"Bank",                components:["Disputes Resolution"],                               arr:55000  },
    { account:"Sahel Union Bank",       category:"Bank",                components:["Disputes Resolution"],                               arr:52000  },
    { account:"Loop Payments",          category:"Fintech",             components:["Reconciliation"],                                    arr:48000  },
    { account:"Orbit Merchant Group",   category:"Fintech",             components:["Disputes Resolution"],                               arr:45000  },
    { account:"Helios Air Group",       category:"Enterprise merchant", components:["Disputes Resolution"],                               arr:42000  }
  ];

  /* ========================================================================
     OUTBOUND ENGINE  — sequences, conversion funnel, campaigns, named accts
     ====================================================================== */
  const OUTBOUND = {
    window: "2-week outbound window",
    kpis: {
      prospectsInSequence: 214,
      meetingsBooked2w: 18,
      meetingsTarget: 40,
      touchToMeeting: 62,           // touches per meeting
      meetingToQualified: 28,       // %
      qualifiedFromMeetings: 5,
      pipelineFromOutbound: 380000,
      perMeetingValue: 21000,
      perMeetingTarget: 30000
    },
    funnel: [
      { label:"Prospects in sequence",  value:214,    note:"identified + actively contacted", kind:"count" },
      { label:"Meetings booked",        value:18,     note:"8.4% book rate",                   kind:"count", rate:8.4 },
      { label:"Meetings held",          value:12,     note:"67% show rate",                    kind:"count", rate:67 },
      { label:"Qualified opportunities",value:5,      note:"42% of held meetings",             kind:"count", rate:42 },
      { label:"Pipeline generated",     value:380000, note:"€76K avg per qualified opp",       kind:"money", rate:null }
    ],
    campaigns: [
      { name:"Banks Q2 Push",   segment:"European tier-1 banks",     contacts:48, mtgs:7, rate:14.6, status:"Active" },
      { name:"Fintech Series B+",segment:"Funded fintechs >€50M",     contacts:62, mtgs:5, rate:8.1,  status:"Active" },
      { name:"Processors EU",   segment:"DACH & Benelux processors",  contacts:39, mtgs:3, rate:7.7,  status:"Active" },
      { name:"MENA Expansion",  segment:"Banks & processors — GCC",   contacts:41, mtgs:2, rate:4.9,  status:"Slow"   },
      { name:"US Credit Unions",segment:"Credit unions >$1B assets",  contacts:24, mtgs:1, rate:4.2,  status:"Review" }
    ],
    namedAccounts: { total:40, reached:27, activeConversation:14, activeOpportunity:9 },
    topLeads: [
      { account:"Hyperion Bank", category:"Bank",      contact:"CTO",              opened:"12 Mar", lastActivity:"3 days ago", status:"Warm",          nextAction:"Send business case · book demo",     owner:"rossi" },
      { account:"Solaris Fin",   category:"Fintech",   contact:"CEO",              opened:"28 Mar", lastActivity:"1 day ago",  status:"Warm",          nextAction:"Confirm pain points · qualify budget",owner:"chen" },
      { account:"Arcadia Pay",   category:"Processor", contact:"VP Product",       opened:"05 Apr", lastActivity:"9 days ago", status:"In discussion", nextAction:"Re-engage · schedule discovery",      owner:"dupont" },
      { account:"Zeta Merchants",category:"Merchant",  contact:"CFO",              opened:"10 Apr", lastActivity:"7 days ago", status:"In discussion", nextAction:"Send ROI model · secure next meeting",owner:"rossi" },
      { account:"Cobalt Credit", category:"Bank",      contact:"Head of Payments", opened:"18 Apr", lastActivity:"2 days ago", status:"Lead",          nextAction:"Qualify to VP level · define use case",owner:"chen" }
    ]
  };

  /* ========================================================================
     TARGETS & MONTHLY ATTAINMENT  (Jan -> Jun 2026, "Jan to date")
     ====================================================================== */
  const TARGETS = {
    new_logos: { annual: 1000000 },   // 2026 new-business quota
    existing:  { annual: 400000 }     // 2026 expansion quota
  };

  // Cumulative new sales won + weighted open pipeline, by month (€).
  // wonCumulative reconciles with the sum of Closed-Won deals' annual target value.
  // wonCumulative reconciles exactly with the Closed-Won deals' Annual Target Value;
  // weightedOpen ends at the live weighted value of the current open pipeline.
  const MONTHLY = {
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    new_logos: {
      wonCumulative:   [105000, 235000, 319000, 406000, 485000, 485000],
      weightedOpen:    [300000, 330000, 350000, 365000, 378000, 387000]
    },
    existing: {
      wonCumulative:   [0, 50000, 50000, 90000, 116000, 116000],
      weightedOpen:    [180000, 205000, 225000, 245000, 256000, 264000]
    }
  };

  return {
    REPORTING_YEAR, TODAY, CURRENCY, OWNERS, STAGES, PIPELINES,
    COMPONENTS, CATEGORIES, SALES_CATEGORIES,
    DEALS, INSTALL_BASE, OUTBOUND, TARGETS, MONTHLY
  };
})();
