"use client";

import React, { useMemo, useState } from "react";
import { Crosshair, Globe, Radio } from "lucide-react";
import type { TelemetryEvent } from "@/lib/types";
import { getClassificationColor } from "./ThreatBadges";

interface ThreatMapProps {
  events: TelemetryEvent[];
  selectedId: string | null;
  onSelectEvent: (event: TelemetryEvent) => void;
}

const SVG_WIDTH = 900;
const SVG_HEIGHT = 380;

// PhantomTrace Decoy Honeypot Core location (US-East Ashburn)
const TARGET_LON = -77.4874;
const TARGET_LAT = 39.0438;

function project(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon + 180) / 360) * SVG_WIDTH;
  const y = ((90 - lat) / 180) * SVG_HEIGHT;
  return { x, y };
}

// Simplified stylized cyber-continent polygon outlines for visual clarity without external map assets
const CONTINENT_PATHS = [
  // North America
  "M 70,55 L 220,42 L 268,92 L 240,145 L 195,168 L 160,152 L 118,125 L 82,92 Z",
  // South America
  "M 218,195 L 278,205 L 308,248 L 276,320 L 245,342 L 228,288 L 210,235 Z",
  // Europe
  "M 412,56 L 515,48 L 535,88 L 495,118 L 442,122 L 408,95 Z",
  // Africa
  "M 416,138 L 518,136 L 552,188 L 522,282 L 478,302 L 448,245 L 415,192 Z",
  // Asia
  "M 522,48 L 748,46 L 792,98 L 765,165 L 675,182 L 592,165 L 538,132 Z",
  // Oceania
  "M 712,238 L 792,235 L 808,295 L 748,306 L 708,272 Z",
];

export function ThreatMap({
  events,
  selectedId,
  onSelectEvent,
}: ThreatMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const core = useMemo(() => project(TARGET_LAT, TARGET_LON), []);

  // Plot latest 14 unique or recent attacks for clean readable arcs
  const visibleAttacks = useMemo(() => events.slice(0, 14), [events]);

  const hoveredEvent = useMemo(
    () => visibleAttacks.find((e) => e.id === hoveredId) ?? null,
    [visibleAttacks, hoveredId]
  );

  return (
    <div className="relative rounded-lg border border-[#143326] bg-[#050b09] overflow-hidden">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#143326] bg-[#07120e]">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#00e5ff]" />
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#e2f5ec]">
            Live Threat Vector Telemetry Map
          </h2>
          <span className="hidden sm:inline-flex items-center gap-1 rounded bg-[#00ff66]/10 border border-[#00ff66]/30 px-1.5 py-0.5 font-mono text-[10px] text-[#00ff66]">
            <Radio className="w-3 h-3 animate-pulse" />
            {visibleAttacks.length} ACTIVE ARCS
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono text-[10px] text-[#84a997]">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#ff2a55]" />
            Exploit / SQLi
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#00e5ff]" />
            Recon / XSS
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#00ff66]" />
            Localhost / Decoy Core
          </span>
        </div>
      </div>

      {/* SVG Map Canvas */}
      <div className="relative w-full aspect-[900/360] min-h-[230px] bg-[radial-gradient(ellipse_at_center,#0a1d16_0%,#030706_75%)]">
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          className="w-full h-full block select-none"
          role="img"
          aria-label="Live attack vector map"
        >
          <defs>
            <pattern
              id="cyber-grid"
              width="45"
              height="38"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 45 0 L 0 0 0 38"
                fill="none"
                stroke="#0f291e"
                strokeWidth="0.7"
              />
            </pattern>
            <filter id="glow-dot" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Background Cyber Grid */}
          <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="url(#cyber-grid)" />

          {/* Equator & Meridian subtle lines */}
          <line
            x1="0"
            y1={SVG_HEIGHT / 2}
            x2={SVG_WIDTH}
            y2={SVG_HEIGHT / 2}
            stroke="#133628"
            strokeDasharray="4 4"
            strokeWidth="0.8"
          />
          <line
            x1={SVG_WIDTH / 2}
            y1="0"
            x2={SVG_WIDTH / 2}
            y2={SVG_HEIGHT}
            stroke="#133628"
            strokeDasharray="4 4"
            strokeWidth="0.8"
          />

          {/* Stylized Continents */}
          <g fill="#0b1f17" stroke="#163b2c" strokeWidth="1.2">
            {CONTINENT_PATHS.map((d, idx) => (
              <path key={idx} d={d} />
            ))}
          </g>

          {/* Animated Threat Arcs */}
          {visibleAttacks.map((evt, idx) => {
            const origin = project(evt.geo.lat, evt.geo.lon);
            // Offset localhost slightly west so the arc is visually distinct
            const ox = evt.geo.isLocalSession ? origin.x - 42 : origin.x;
            const oy = evt.geo.isLocalSession ? origin.y + 8 : origin.y;

            const midX = (ox + core.x) / 2;
            const dist = Math.hypot(core.x - ox, core.y - oy);
            const curveLift = Math.max(28, Math.min(110, dist * 0.28));
            const midY = Math.min(ox === core.x ? core.y - 40 : (oy + core.y) / 2) - curveLift;

            const { stroke } = getClassificationColor(evt.classification);
            const color = evt.geo.isLocalSession ? "#00ff66" : stroke;
            const isSelected = evt.id === selectedId;
            const isLatest = idx === 0;

            const pathD = `M ${ox} ${oy} Q ${midX} ${midY} ${core.x} ${core.y}`;

            return (
              <g
                key={evt.id}
                className="cursor-pointer"
                onClick={() => onSelectEvent(evt)}
                onMouseEnter={() => setHoveredId(evt.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                {/* Base Faint Trajectory */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={color}
                  strokeOpacity={isSelected ? 0.65 : 0.22}
                  strokeWidth={isSelected ? 2 : 1.1}
                />

                {/* Animated Pulse Dashed Arc */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={color}
                  strokeWidth={isSelected || isLatest ? 2.2 : 1.4}
                  strokeDasharray="6 10"
                  className="animate-arc-flow"
                  strokeOpacity={isSelected || isLatest ? 0.95 : 0.65}
                />

                {/* Origin Pulse Ring */}
                {(isSelected || isLatest) && (
                  <circle
                    cx={ox}
                    cy={oy}
                    r={9}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.2"
                    strokeOpacity="0.6"
                  >
                    <animate
                      attributeName="r"
                      values="4;14;4"
                      dur="2.2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="stroke-opacity"
                      values="0.8;0;0.8"
                      dur="2.2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}

                {/* Origin Node Dot */}
                <circle
                  cx={ox}
                  cy={oy}
                  r={isSelected ? 5.5 : 4}
                  fill={color}
                  stroke="#030706"
                  strokeWidth="1.5"
                  filter="url(#glow-dot)"
                />
              </g>
            );
          })}

          {/* PhantomTrace Decoy Honeypot Core Node */}
          <g transform={`translate(${core.x}, ${core.y})`}>
            <circle
              r="18"
              fill="none"
              stroke="#00ff66"
              strokeOpacity="0.35"
              strokeWidth="1"
            >
              <animate
                attributeName="r"
                values="10;24;10"
                dur="3s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="stroke-opacity"
                values="0.6;0.05;0.6"
                dur="3s"
                repeatCount="indefinite"
              />
            </circle>
            <circle
              r="6"
              fill="#00ff66"
              stroke="#030706"
              strokeWidth="2"
              filter="url(#glow-dot)"
            />
            <text
              x="12"
              y="-10"
              fill="#00ff66"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
            >
              PHANTOMTRACE DECOY CORE
            </text>
          </g>
        </svg>

        {/* Hover Telemetry Tooltip */}
        {hoveredEvent && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded border border-[#1a4734] bg-[#040a08]/95 px-3 py-2 font-mono text-[11px] shadow-xl backdrop-blur-xs">
            <div className="flex items-center gap-2 text-[#00ff66] font-semibold">
              <Crosshair className="w-3.5 h-3.5" />
              <span>{hoveredEvent.attackerId}</span>
              <span className="text-[#84a997]">•</span>
              <span className="text-[#e2f5ec]">{hoveredEvent.sourceIp}</span>
            </div>
            <div className="text-[#84a997] mt-0.5">
              {hoveredEvent.geo.city}, {hoveredEvent.geo.country} ({hoveredEvent.geo.asn})
            </div>
            <div className="text-[#00e5ff] mt-0.5">
              {hoveredEvent.classification} → {hoveredEvent.trapTarget} (Risk{" "}
              {hoveredEvent.riskScore}/100)
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
