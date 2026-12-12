// The only door from the website to the database. See docs/CONTRACT.md.
// Show pool_name and dex_id as text only (textContent), never as HTML.
export const BOARD_FIELDS = [
  "pool_address",
  "pool_name",
  "dex_id",
  "rank_at_entry",
  "t0",
  "age_at_t0_s",
  "w",
  "group_label",
  "control_count",
  "l0_usd",
  "chk_1h_state",
  "chk_1h_l_usd",
  "chk_6h_state",
  "chk_6h_l_usd",
  "chk_24h_state",
  "chk_24h_l_usd",
  "chk_48h_state",
  "chk_48h_l_usd",
  "chk_72h_state",
  "chk_72h_l_usd",
  "collector_last_run_at",
  "collector_last_status",
];
export const RESULT_FIELDS = [
  "id",
  "label",
  "trending_share",
  "control_share",
  "difference",
  "ci_low",
  "ci_high",
  "matched_sets",
  "snapshot_sha256",
  "scored_at",
  "reveal_at",
  "claim",
  "sets_left_out",
  "trending_pools",
  "control_pools",
  "trending_unknown_share",
  "control_unknown_share",
  "data_quality_limited",
  "pool_drop_trending_share",
  "pool_drop_control_share",
  "pool_drop_difference",
  "pool_drop_ci_low",
  "pool_drop_ci_high",
  "migration_share_trending",
  "migration_share_control",
  "details",
];

export const STATUS_FIELDS = [
  "id",
  "last_run_at",
  "last_status",
  "last_pages_ok",
  "last_calls",
  "high_alerts_1h",
  "brake_stopped",
];

export const COIN_FIELDS = [
  "event_id",
  "pool",
  "study_window",
  "role",
  "t0",
  "grp",
  "l0",
  "l_1h",
  "l_6h",
  "l_24h",
  "l_48h",
  "l_72h",
  "status",
  "status_words",
  "status_at_h",
  "published_at",
];

export const SCOREBOARD_FIELDS = [
  "day",
  "written_at",
  "finished_sets",
  "comparable_sets",
  "trending_share",
  "control_share",
  "difference",
  "ci_low",
  "ci_high",
  "trending_unknown_share",
  "control_unknown_share",
  "data_quality_limited",
  "label",
  "next_check_sets",
  "answer",
  "answer_check",
  "checks",
];

export const boardUrl = (base) => `${base}/rest/v1/board_v?select=${BOARD_FIELDS.join(",")}&order=t0.desc`;
export const resultUrl = (base) => `${base}/rest/v1/result_v?select=${RESULT_FIELDS.join(",")}`;

export const statusUrl = (base) => `${base}/rest/v1/status_v?select=${STATUS_FIELDS.join(",")}`;
// Rolling rules v1 (items 7 and 9): coin results, and the latest scoreboard rows.
export const coinsUrl = (base) => `${base}/rest/v1/coin_results_v?select=${COIN_FIELDS.join(",")}&order=t0.desc`;
export const scoreboardUrl = (base) => `${base}/rest/v1/scoreboard_v?select=${SCOREBOARD_FIELDS.join(",")}&order=day.desc&limit=1`;
