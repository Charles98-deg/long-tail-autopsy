"use client";

import * as Plot from "@observablehq/plot";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  SURVIVAL_CURVE_FIXTURE,
  type SurvivalPoint,
} from "@/lib/design-system-fixtures";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

type CohortFilter = "all" | "trending" | "control";

const SVG_NS = "http://www.w3.org/2000/svg";

function createVerticalGradient(
  id: string,
  hexColor: string,
  topOpacity: string
): SVGLinearGradientElement {
  const gradient = document.createElementNS(SVG_NS, "linearGradient");
  gradient.setAttribute("id", id);
  gradient.setAttribute("x1", "0");
  gradient.setAttribute("y1", "0");
  gradient.setAttribute("x2", "0");
  gradient.setAttribute("y2", "1");

  const stopTop = document.createElementNS(SVG_NS, "stop");
  stopTop.setAttribute("offset", "0%");
  stopTop.setAttribute("stop-color", hexColor);
  stopTop.setAttribute("stop-opacity", topOpacity);

  const stopBottom = document.createElementNS(SVG_NS, "stop");
  stopBottom.setAttribute("offset", "100%");
  stopBottom.setAttribute("stop-color", hexColor);
  stopBottom.setAttribute("stop-opacity", "0");

  gradient.appendChild(stopTop);
  gradient.appendChild(stopBottom);
  return gradient;
}

/** Responsive Observable Plot 0h-72h liquidity survival curve with SVG linear gradients. */
export function SurvivalCurvePlot() {
  const rawId = useId();
  const safeId = rawId.replace(/:/g, "");
  const trendingGradId = `ta-grad-trending-${safeId}`;
  const controlGradId = `ta-grad-control-${safeId}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(0);
  const [filter, setFilter] = useState<CohortFilter>("all");

  const visibleData = useMemo(() => {
    if (filter === "trending") {
      return SURVIVAL_CURVE_FIXTURE.filter(
        (d) => d.cohort === "Trending Top 40"
      );
    }
    if (filter === "control") {
      return SURVIVAL_CURVE_FIXTURE.filter(
        (d) => d.cohort === "Matched Control"
      );
    }
    return SURVIVAL_CURVE_FIXTURE;
  }, [filter]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };

    updateWidth();
    const observer = new ResizeObserver(() => updateWidth());
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || width <= 0) return;

    const isCompact = width < 520;
    const height = isCompact ? 270 : 340;
    const trendingRows = visibleData.filter(
      (d) => d.cohort === "Trending Top 40"
    );
    const controlRows = visibleData.filter(
      (d) => d.cohort === "Matched Control"
    );

    const marks: Plot.Markish[] = [
      Plot.gridY({
        ticks: [0, 20, 40, 60, 80, 100],
        stroke: "#E2DDD5",
        strokeOpacity: 0.9,
      }),
      Plot.ruleY([0], { stroke: "#8C857B" }),
      Plot.ruleX([0], { stroke: "#E2DDD5" }),
    ];

    if (controlRows.length > 0) {
      marks.push(
        Plot.areaY(controlRows, {
          x: "hour",
          y: "survivalPct",
          curve: "step-after",
          fill: `url(#${controlGradId})`,
        }),
        Plot.lineY(controlRows, {
          x: "hour",
          y: "survivalPct",
          curve: "step-after",
          stroke: "#1E4E5F",
          strokeWidth: 2.25,
          strokeDasharray: "6,4",
        }),
        Plot.dot(controlRows, {
          x: "hour",
          y: "survivalPct",
          r: isCompact ? 2.5 : 3,
          fill: "#FFFFFF",
          stroke: "#1E4E5F",
          strokeWidth: 1.75,
        })
      );
    }

    if (trendingRows.length > 0) {
      marks.push(
        Plot.areaY(trendingRows, {
          x: "hour",
          y: "survivalPct",
          curve: "step-after",
          fill: `url(#${trendingGradId})`,
        }),
        Plot.lineY(trendingRows, {
          x: "hour",
          y: "survivalPct",
          curve: "step-after",
          stroke: "#C83E2B",
          strokeWidth: 2.5,
        }),
        Plot.dot(trendingRows, {
          x: "hour",
          y: "survivalPct",
          r: isCompact ? 2.5 : 3,
          fill: "#C83E2B",
        })
      );
    }

    marks.push(
      Plot.tip(
        visibleData,
        Plot.pointer({
          x: "hour",
          y: "survivalPct",
          title: (d: SurvivalPoint) =>
            `${d.cohort}\n+${d.hour}h · ${d.survivalPct.toFixed(1)}% still above 20% L(t0)\n${d.nAtRisk} pools at risk`,
          fill: "#FFFFFF",
          stroke: "#E2DDD5",
        })
      )
    );

    const chart = Plot.plot({
      width,
      height,
      marginTop: 18,
      marginRight: isCompact ? 14 : 24,
      marginBottom: 40,
      marginLeft: isCompact ? 42 : 52,
      style: {
        background: "transparent",
        color: "#57534E",
        fontFamily: "var(--font-mono), ui-monospace, monospace",
        fontSize: "12px",
        overflow: "visible",
      },
      x: {
        label: "Hours since entering 24h Top 40 (t0 -> +72h)",
        domain: [0, 72],
        ticks: [0, 1, 6, 24, 48, 72],
        tickFormat: (h) => (h === 0 ? "t0" : `+${h}h`),
      },
      y: {
        label: "Pools above 20% entry liquidity (%)",
        domain: [0, 100],
        ticks: [0, 20, 40, 60, 80, 100],
        tickFormat: (v) => `${v}%`,
      },
      marks,
    });

    // Inject SVG <defs> gradients cleanly with SVG namespace.
    const defs = document.createElementNS(SVG_NS, "defs");
    defs.appendChild(createVerticalGradient(trendingGradId, "#C83E2B", "0.18"));
    defs.appendChild(createVerticalGradient(controlGradId, "#1E4E5F", "0.14"));
    chart.insertBefore(defs, chart.firstChild);

    el.replaceChildren(chart);

    return () => {
      chart.remove();
    };
  }, [width, visibleData, trendingGradId, controlGradId]);

  return (
    <section id="chart" aria-labelledby="chart-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            04 · Observable Plot Prototype
          </p>
          <h2
            id="chart-heading"
            className="font-serif text-2xl leading-[1.15] tracking-[-0.01em] text-ink md:text-3xl"
          >
            0h–72h Liquidity Survival Curve
          </h2>
        </div>
        <Badge variant="dashed">Synthetic fixture · ResizeObserver</Badge>
      </div>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>Share of pools staying above 20% entry liquidity</CardTitle>
              <p className="font-sans text-sm text-ink-secondary">
                Step-after survival curve with linear SVG area gradients. Control uses a dashed line so cohorts stay distinct without color alone.
              </p>
            </div>

            {/* Cohort filter controls (44px touch targets) */}
            <div
              role="group"
              aria-label="Filter curve cohorts"
              className="flex flex-wrap items-center gap-2"
            >
              <Button
                type="button"
                size="sm"
                variant={filter === "all" ? "default" : "outline"}
                onClick={() => setFilter("all")}
              >
                Both arms
              </Button>
              <Button
                type="button"
                size="sm"
                variant={filter === "trending" ? "trending" : "outline"}
                onClick={() => setFilter("trending")}
              >
                Trending Top 40
              </Button>
              <Button
                type="button"
                size="sm"
                variant={filter === "control" ? "control" : "outline"}
                onClick={() => setFilter("control")}
              >
                Matched Control
              </Button>
            </div>
          </div>

          {/* Explicit text + pattern legend */}
          <div className="flex flex-wrap items-center gap-5 border-t border-hairline pt-3 text-xs">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-0.5 w-6 bg-trending"
              />
              <span className="font-sans font-medium text-ink">
                Trending Top 40 (solid · #C83E2B)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-0.5 w-6 border-t-2 border-dashed border-control"
              />
              <span className="font-sans font-medium text-ink">
                Matched Control (dashed · #1E4E5F)
              </span>
            </div>
            <span className="tabular-data text-ink-muted">
              Plot width: {width > 0 ? `${width}px` : "measuring…"}
            </span>
          </div>
        </CardHeader>

        <CardContent>
          <div
            ref={containerRef}
            className="h-[270px] w-full overflow-hidden md:h-[340px]"
            role="img"
            aria-label="0 to 72 hour synthetic liquidity survival curve comparing Trending Top 40 and Matched Control pools"
          />
        </CardContent>

        <CardFooter className="text-xs text-ink-secondary">
          <span>
            Check grid: <code className="font-mono">t0, +1h, +6h, +24h, +48h, +72h</code>
          </span>
          <span className="tabular-data">
            Synthetic calibration series (n = 120 vs 120)
          </span>
        </CardFooter>
      </Card>
    </section>
  );
}
