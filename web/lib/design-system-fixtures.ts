export const SYNTHETIC_FIXTURE_NOTICE =
  "Synthetic design fixture — not study data. All figures on /design-system are calibration placeholders for visual inspection.";

export interface ColorTokenItem {
  name: string;
  cssVar: string;
  hex: string;
  group: "surface" | "ink" | "semantic";
  role: string;
  sampleBgClass: string;
  sampleTextClass: string;
}

export const COLOR_TOKENS: ColorTokenItem[] = [
  {
    name: "Canvas",
    cssVar: "--canvas",
    hex: "#FAF8F5",
    group: "surface",
    role: "Archival newsprint page background",
    sampleBgClass: "bg-canvas border border-hairline",
    sampleTextClass: "text-ink",
  },
  {
    name: "Surface",
    cssVar: "--surface",
    hex: "#FFFFFF",
    group: "surface",
    role: "Elevated flat ledger cards & sheets",
    sampleBgClass: "bg-surface border border-hairline",
    sampleTextClass: "text-ink",
  },
  {
    name: "Subtle",
    cssVar: "--subtle",
    hex: "#F2EFE9",
    group: "surface",
    role: "Code blocks, ruler tracks & muted pills",
    sampleBgClass: "bg-subtle border border-hairline",
    sampleTextClass: "text-ink",
  },
  {
    name: "Hairline",
    cssVar: "--hairline",
    hex: "#E2DDD5",
    group: "surface",
    role: "1px structural dividers & chart grids",
    sampleBgClass: "bg-hairline border border-ink/15",
    sampleTextClass: "text-ink",
  },
  {
    name: "Ink",
    cssVar: "--ink",
    hex: "#141413",
    group: "ink",
    role: "Primary headlines, prose & tabular figures",
    sampleBgClass: "bg-ink",
    sampleTextClass: "text-surface",
  },
  {
    name: "Ink Secondary",
    cssVar: "--ink-secondary",
    hex: "#57534E",
    group: "ink",
    role: "Methodology notes, captions & attribution",
    sampleBgClass: "bg-ink-secondary",
    sampleTextClass: "text-surface",
  },
  {
    name: "Ink Muted",
    cssVar: "--ink-muted",
    hex: "#8C857B",
    group: "ink",
    role: "Archival stamps, units & dotted leaders",
    sampleBgClass: "bg-ink-muted",
    sampleTextClass: "text-surface",
  },
  {
    name: "Trending",
    cssVar: "--trending",
    hex: "#C83E2B",
    group: "semantic",
    role: "Top 40 Cohort & >=80% liquidity loss",
    sampleBgClass: "bg-trending",
    sampleTextClass: "text-surface",
  },
  {
    name: "Trending Soft",
    cssVar: "--trending-soft",
    hex: "#FDF2F0",
    group: "semantic",
    role: "Tinted surface for Trending badges & verdict wash",
    sampleBgClass: "bg-trending-soft border border-trending/30",
    sampleTextClass: "text-trending",
  },
  {
    name: "Control",
    cssVar: "--control",
    hex: "#1E4E5F",
    group: "semantic",
    role: "Matched Non-Trending Cohort & focus rings",
    sampleBgClass: "bg-control",
    sampleTextClass: "text-surface",
  },
  {
    name: "Control Soft",
    cssVar: "--control-soft",
    hex: "#F0F6F8",
    group: "semantic",
    role: "Tinted surface for Control badges & notes",
    sampleBgClass: "bg-control-soft border border-control/30",
    sampleTextClass: "text-control",
  },
  {
    name: "Verified",
    cssVar: "--verified",
    hex: "#2E6F40",
    group: "semantic",
    role: "Pre-registered rules & check pass state",
    sampleBgClass: "bg-verified",
    sampleTextClass: "text-surface",
  },
  {
    name: "Verified Soft",
    cssVar: "--verified-soft",
    hex: "#F1F7F3",
    group: "semantic",
    role: "Tinted surface for pre-registration stamps",
    sampleBgClass: "bg-verified-soft border border-verified/30",
    sampleTextClass: "text-verified",
  },
];

export interface SurvivalPoint {
  hour: number;
  cohort: "Trending Top 40" | "Matched Control";
  survivalPct: number;
  nAtRisk: number;
}

export const SURVIVAL_CURVE_FIXTURE: SurvivalPoint[] = [
  { hour: 0, cohort: "Trending Top 40", survivalPct: 100.0, nAtRisk: 120 },
  { hour: 1, cohort: "Trending Top 40", survivalPct: 91.7, nAtRisk: 110 },
  { hour: 3, cohort: "Trending Top 40", survivalPct: 80.8, nAtRisk: 97 },
  { hour: 6, cohort: "Trending Top 40", survivalPct: 68.3, nAtRisk: 82 },
  { hour: 12, cohort: "Trending Top 40", survivalPct: 55.0, nAtRisk: 66 },
  { hour: 18, cohort: "Trending Top 40", survivalPct: 47.5, nAtRisk: 57 },
  { hour: 24, cohort: "Trending Top 40", survivalPct: 40.8, nAtRisk: 49 },
  { hour: 36, cohort: "Trending Top 40", survivalPct: 35.0, nAtRisk: 42 },
  { hour: 48, cohort: "Trending Top 40", survivalPct: 30.8, nAtRisk: 37 },
  { hour: 60, cohort: "Trending Top 40", survivalPct: 28.3, nAtRisk: 34 },
  { hour: 72, cohort: "Trending Top 40", survivalPct: 26.7, nAtRisk: 32 },

  { hour: 0, cohort: "Matched Control", survivalPct: 100.0, nAtRisk: 120 },
  { hour: 1, cohort: "Matched Control", survivalPct: 96.7, nAtRisk: 116 },
  { hour: 3, cohort: "Matched Control", survivalPct: 92.5, nAtRisk: 111 },
  { hour: 6, cohort: "Matched Control", survivalPct: 87.5, nAtRisk: 105 },
  { hour: 12, cohort: "Matched Control", survivalPct: 80.0, nAtRisk: 96 },
  { hour: 18, cohort: "Matched Control", survivalPct: 75.0, nAtRisk: 90 },
  { hour: 24, cohort: "Matched Control", survivalPct: 70.8, nAtRisk: 85 },
  { hour: 36, cohort: "Matched Control", survivalPct: 66.7, nAtRisk: 80 },
  { hour: 48, cohort: "Matched Control", survivalPct: 63.3, nAtRisk: 76 },
  { hour: 60, cohort: "Matched Control", survivalPct: 60.8, nAtRisk: 73 },
  { hour: 72, cohort: "Matched Control", survivalPct: 59.2, nAtRisk: 71 },
];

export const HERO_VERDICT_FIXTURE = {
  studyWindow: "SYNTHETIC SPECIMEN · PRE-REGISTERED v0.4",
  headline: "73.3% of synthetic Top 40 pools lost >=80% liquidity within 72h",
  trendingCollapseRate: "73.3%",
  trendingCount: "88 / 120 pools",
  controlCollapseRate: "40.8%",
  controlCount: "49 / 120 matched pools",
  diffPoints: "+32.5 pp",
  ci95: "95% CI: +20.1 to +44.9 pp",
  methodTag: "w >= 0.8 · 24h Top 40 · matched on age & entry liquidity",
};

export interface PollReading {
  window: "t0" | "+1h" | "+6h" | "+24h" | "+48h" | "+72h";
  poolUsd: string;
  tokenUsd: string;
  ratioPct: string;
}

export const POOL_AUTOPSY_FIXTURE = {
  pairName: "SAMPLE_TOKEN / SOL",
  poolAddressFull: "6xKpR4mN8vT2wQ7zL3cY9hF5dJ1bA6sE4uW8kM2n9vQm",
  dex: "Raydium CPMM",
  rankAtEntry: "#14 on 24h trending",
  enteredAtUtc: "2026-12-03 08:15 UTC",
  ageAtEntry: "6h 20m",
  wShare: "0.94",
  statusLabel: "Token liquidity collapsed",
  statusSentence:
    "At 2026-12-04 08:15 UTC, in one reading, this pool's liquidity and its token's total liquidity were both at or below 20% of their levels at entry.",
  outsideMainGroupReason:
    "Specimen toggle: if w < 0.8 (e.g. 0.62), the pool carries the Outside main group badge because a full drain of this pool alone cannot drop token total liquidity T below 20%.",
  entryLiquidity: "$284,500",
  latestLiquidity: "$21,400",
  entryTokenTotal: "$302,600",
  latestTokenTotal: "$23,100",
  solscanUrl: "https://solscan.io/",
  pollStrip: [
    { window: "t0", poolUsd: "$284.5k", tokenUsd: "$302.6k", ratioPct: "100%" },
    { window: "+1h", poolUsd: "$261.2k", tokenUsd: "$279.0k", ratioPct: "92%" },
    { window: "+6h", poolUsd: "$148.9k", tokenUsd: "$159.4k", ratioPct: "52%" },
    { window: "+24h", poolUsd: "$41.2k", tokenUsd: "$44.8k", ratioPct: "15%" },
    { window: "+48h", poolUsd: "$24.8k", tokenUsd: "$26.9k", ratioPct: "9%" },
    { window: "+72h", poolUsd: "$21.4k", tokenUsd: "$23.1k", ratioPct: "8%" },
  ] satisfies PollReading[],
  citationText:
    'Trending Autopsy (Synthetic Design Fixture). "SAMPLE_TOKEN / SOL: Token liquidity collapsed (2026-12-03 08:15 UTC)." Method v0.4, Powered by Coingecko.',
};

export const TABULAR_ALIGNMENT_FIXTURE = [
  {
    pair: "SAMPLE_ALPHA / SOL",
    poolAddress: "6xKpR4mN8vT2wQ7zL3cY9hF5dJ1bA6sE4uW8kM2n9vQm",
    dex: "Raydium",
    entry: "$2,470,000",
    latest: "$1,980,000",
    w: "0.96",
    delta: "-19.8%",
    status: "No 80% drop seen",
  },
  {
    pair: "SAMPLE_BETA / USDC",
    poolAddress: "9aLmT5xP2kR7vN4wQ8cY3hF6dJ1bS9eU4zW2kM7p3xRt",
    dex: "Meteora",
    entry: "$284,500",
    latest: "$21,400",
    w: "0.94",
    delta: "-92.5%",
    status: "Token liquidity collapsed",
  },
  {
    pair: "SAMPLE_GAMMA / SOL",
    poolAddress: "3dVqN8mP5xK2wR9zL4cT7hF1bJ6sE3uY8kM5nW2q4mNp",
    dex: "PumpSwap",
    entry: "$42,180",
    latest: "$3,890",
    w: "0.58",
    delta: "-90.8%",
    status: "Pool drop only",
  },
  {
    pair: "SAMPLE_DELTA / SOL",
    poolAddress: "5fWrK9nQ3vP7mT2xL6cY4hD8jB1sA5eU9zW3kM6p8rTv",
    dex: "Orca",
    entry: "$9,640",
    latest: "— (no data)",
    w: "0.89",
    delta: "—",
    status: "Data gap",
  },
];
