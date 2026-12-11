// Check timing (amendment items 2 and 20) and the two-level brake (item 21).
import { describe, expect, test } from "bun:test";
import { brakeAtRunStart, requestAllowed } from "../supabase/functions/collector/core/brake";
import { CHECK_HOURS, checkAction, dueAt, inEntryWindow, isLate, orderDue, windowOf }
  from "../supabase/functions/collector/core/schedule";

const t = (iso: string) => new Date(iso);
const due = t("2026-12-08T10:00:00Z");

describe("check timing", () => {
  test("five checks, counted from entry", () => {
    expect(CHECK_HOURS).toEqual([1, 6, 24, 48, 72]);
    expect(dueAt(t("2026-12-08T09:00:00Z"), 1)).toEqual(due);
  });
  test.each([
    ["2026-12-08T09:59:59Z", "wait"],
    ["2026-12-08T10:00:00Z", "take"],
    ["2026-12-08T11:00:00Z", "take"],
    ["2026-12-08T11:00:01Z", "missed"],
  ])("a run starting %s must %s", (run, action) => {
    expect(checkAction(t(run), due)).toBe(action);
  });
  test("late means more than 30 minutes", () => {
    expect(isLate(t("2026-12-08T10:30:00Z"), due)).toBe(false);
    expect(isLate(t("2026-12-08T10:30:01Z"), due)).toBe(true);
  });
  test("order is due time then address, never the arm", () => {
    const list = [
      { pool: "B", due, arm: "treated" },
      { pool: "C", due: t("2026-12-08T09:45:00Z"), arm: "treated" },
      { pool: "A", due, arm: "control" },
    ];
    expect(orderDue(list).map((x) => x.pool)).toEqual(["C", "A", "B"]);
    expect(list[0].pool).toBe("B"); // the input is left alone
  });
  test("entry window closes at the end of 11 Dec", () => {
    expect(inEntryWindow(t("2026-12-11T23:59:59Z"))).toBe(true);
    expect(inEntryWindow(t("2026-12-12T00:00:00Z"))).toBe(false);
  });
  test("window 2 takes entries from 15 Dec 01:15 to 27 Dec 23:59:59 UTC only", () => {
    expect(windowOf(t("2026-12-11T23:59:59Z"))).toBe(1);
    expect(windowOf(t("2026-12-12T00:00:00Z"))).toBe(null);
    expect(windowOf(t("2026-12-15T01:14:59Z"))).toBe(null);
    expect(windowOf(t("2026-12-15T01:15:00Z"))).toBe(2);
    expect(windowOf(t("2026-12-27T23:59:59Z"))).toBe(2);
    expect(windowOf(t("2026-12-28T00:00:00Z"))).toBe(null);
    expect(inEntryWindow(t("2026-12-20T12:00:00Z"))).toBe(true);
    expect(inEntryWindow(t("2026-12-14T12:00:00Z"))).toBe(false);
  });
});

describe("brake", () => {
  test.each([
    [14_999, 0.9, 0],
    [15_000, 0.9, 1],
    [0, 0.2, 0],
    [0, 0.19999, 1],
    [0, null, 0],
  ])("%p calls today, key share %p -> level %p", (count, share, level) => {
    expect(brakeAtRunStart(count, share)).toBe(level);
  });
  test("at 20,000 nothing leaves, except the second half of a started pair", () => {
    expect(requestAllowed(19_999, false)).toBe(true);
    expect(requestAllowed(20_000, false)).toBe(false);
    expect(requestAllowed(20_000, true)).toBe(true);
    expect(requestAllowed(20_001, true)).toBe(false);
  });
  test("the first run after a 20,000 stop enrols nothing, whatever the count", () => {
    expect(brakeAtRunStart(0, 0.9, true)).toBe(1);
  });
});
