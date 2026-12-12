"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  TickMarkType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "./candles";
import { tickLabel } from "./timeTicks";

const cssRgb = (name: string, alpha = 1) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/);
  return v.length === 3 ? `rgba(${v.join(", ")}, ${alpha})` : `rgba(128, 128, 128, ${alpha})`;
};

/** The app's number font (TASA Orbiter), as the canvas needs it: a real family name, not a CSS variable. */
const numFont = () =>
  getComputedStyle(document.body).getPropertyValue("--font-display").trim() || "system-ui, sans-serif";

function theme() {
  const up = cssRgb("--positive");
  const down = cssRgb("--negative");
  return {
    layout: { textColor: cssRgb("--muted-foreground", 0.7) },
    crosshair: { vertLine: { color: cssRgb("--muted-foreground") }, horzLine: { visible: false, labelVisible: false } },
    series: { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false },
  };
}

/**
 * Candlestick view, drawn by TradingView Lightweight Charts™
 * (Copyright (c) TradingView, Inc., https://www.tradingview.com/, Apache-2.0).
 * Flat like the line chart: no grid, no price axis, faint time labels, no zoom or pan. The
 * TradingView mark is off the chart; the required attribution is the
 * "Charts by TradingView" link in the site footer.
 */
export default function CandleChart({
  candles,
  height,
  onHover,
}: {
  candles: Candle[];
  height: number;
  onHover: (h: { t: number; v: number } | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const byTime = useRef(new Map<number, Candle>());
  const hover = useRef(onHover);
  useLayoutEffect(() => {
    hover.current = onHover;
  });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const th = theme();
    const c = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: th.layout.textColor,
        fontSize: 11,
        fontFamily: numFont(),
        attributionLogo: false,
      },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } },
      rightPriceScale: { visible: false, scaleMargins: { top: 0.08, bottom: 0.08 } },
      leftPriceScale: { visible: false },
      timeScale: {
        visible: true,
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
        // Same quiet labels as the line chart, in IST.
        tickMarkFormatter: (time: unknown, type: TickMarkType) => {
          const t = (time as number) * 1000;
          if (type === TickMarkType.Year) return tickLabel(t, "year");
          if (type === TickMarkType.Month) return tickLabel(t, "month");
          if (type === TickMarkType.DayOfMonth) return tickLabel(t, "day");
          return tickLabel(t, "time");
        },
      },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: { color: th.crosshair.vertLine.color, width: 1, style: LineStyle.Solid, labelVisible: false },
        horzLine: { visible: false, labelVisible: false },
      },
      handleScroll: false,
      handleScale: false,
    });
    const s = c.addSeries(CandlestickSeries, { ...th.series, priceLineVisible: false, lastValueVisible: false });
    chart.current = c;
    series.current = s;

    c.subscribeCrosshairMove((p) => {
      const k = typeof p.time === "number" ? p.time : null;
      const cd = k != null ? byTime.current.get(k) : undefined;
      hover.current(cd && p.point ? { t: cd.t, v: cd.c } : null);
    });

    // The canvas draws text once; redraw when the web font is ready so the labels don't keep a fallback font.
    let live = true;
    document.fonts?.ready.then(() => live && c.applyOptions({ layout: { fontFamily: numFont() } }));

    // Follow the light and dark theme.
    const mo = new MutationObserver(() => {
      const t = theme();
      c.applyOptions({ layout: { textColor: t.layout.textColor }, crosshair: { vertLine: t.crosshair.vertLine } });
      s.applyOptions(t.series);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      live = false;
      mo.disconnect();
      c.remove();
      chart.current = null;
      series.current = null;
      hover.current(null);
    };
  }, []);

  useEffect(() => {
    const s = series.current;
    if (!s) return;
    const m = new Map<number, Candle>();
    s.setData(
      candles.map((cd) => {
        const time = Math.floor(cd.t / 1000);
        m.set(time, cd);
        return { time: time as UTCTimestamp, open: cd.o, high: cd.h, low: cd.l, close: cd.c };
      })
    );
    byTime.current = m;
    chart.current?.timeScale().fitContent();
  }, [candles]);

  return <div ref={box} className="absolute inset-0" style={{ height }} />;
}
