"use client";

import { useCallback, useEffect, useRef } from "react";
import type { BehavioralMetrics } from "./types";

export function useSilentTelemetry() {
  const mountTimeRef = useRef<number>(0);
  const keyTimestampsRef = useRef<number[]>([]);
  const pasteDetectedRef = useRef<boolean>(false);

  useEffect(() => {
    mountTimeRef.current = Date.now();
  }, []);

  const recordKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (
      e.key === "Shift" ||
      e.key === "Control" ||
      e.key === "Alt" ||
      e.key === "Meta" ||
      e.key === "Tab" ||
      e.key === "Enter"
    ) {
      return;
    }
    keyTimestampsRef.current.push(performance.now());
  }, []);

  const recordPaste = useCallback(() => {
    pasteDetectedRef.current = true;
  }, []);

  const snapshotAndReset = useCallback((): BehavioralMetrics => {
    const timestamps = keyTimestampsRef.current;
    const keystrokeCount = timestamps.length;

    let avgKeystrokeDelayMs = 0;
    let wpm = 0;

    if (keystrokeCount >= 2) {
      let sumDiffs = 0;
      for (let i = 1; i < timestamps.length; i++) {
        const diff = timestamps[i] - timestamps[i - 1];
        // Ignore long pauses (>3s) when computing active typing cadence
        sumDiffs += Math.min(diff, 3000);
      }
      avgKeystrokeDelayMs = Math.round(sumDiffs / (timestamps.length - 1));
      const totalDurationMs = Math.max(
        200,
        timestamps[timestamps.length - 1] - timestamps[0]
      );
      wpm = Math.round((keystrokeCount / 5) / (totalDurationMs / 60000));
    } else if (keystrokeCount === 1) {
      avgKeystrokeDelayMs = 120;
      wpm = 24;
    }

    const metrics: BehavioralMetrics = {
      wpm: Math.min(999, wpm),
      avgKeystrokeDelayMs,
      keystrokeCount,
      pasteDetected: pasteDetectedRef.current,
      webdriverDetected:
        typeof navigator !== "undefined" && Boolean(navigator.webdriver),
      dwellTimeMs: Date.now() - mountTimeRef.current,
      screenResolution:
        typeof window !== "undefined"
          ? `${window.screen.width}x${window.screen.height}`
          : undefined,
      timezone:
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : undefined,
      language:
        typeof navigator !== "undefined" ? navigator.language : undefined,
    };

    // Reset per-attempt counters so sequential attempts have clean cadence readings
    keyTimestampsRef.current = [];
    pasteDetectedRef.current = false;
    return metrics;
  }, []);

  return {
    recordKeyDown,
    recordPaste,
    snapshotAndReset,
  };
}
