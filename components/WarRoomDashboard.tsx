"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertOctagon,
  Bug,
  ExternalLink,
  FileWarning,
  Filter,
  Flame,
  Gauge,
  KeyRound,
  Radar,
  RefreshCw,
  Search,
  Shield,
  Terminal,
  Zap,
} from "lucide-react";
import type {
  AttackClassification,
  DashboardMetrics,
  TelemetryEvent,
} from "@/lib/types";
import { AttackerInspector } from "./AttackerInspector";
import {
  ActorBadge,
  getClassificationColor,
  getRiskTextColor,
} from "./ThreatBadges";
import { ThreatMap } from "./ThreatMap";

const DEFAULT_METRICS: DashboardMetrics = {
  totalCaptured: 0,
  activeTraps: 4,
  topAttackVector: "Loading...",
  meanIdentificationMs: 0,
  threatLevel: "ELEVATED",
  threatScore: 0,
  botRatio: 0,
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function WarRoomDashboard() {
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics>(DEFAULT_METRICS);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [streamStatus, setStreamStatus] = useState<
    "connecting" | "live" | "polling"
  >("connecting");
  const [simulating, setSimulating] = useState<string | null>(null);
  const [vectorFilter, setVectorFilter] = useState<
    "ALL" | AttackClassification
  >("ALL");
  const [actorFilter, setActorFilter] = useState<
    "ALL" | "Automated Bot" | "Human Adversary"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch("/api/telemetry", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.events)) {
        setEvents(data.events);
        setSelectedId((prev) => prev ?? data.events[0]?.id ?? null);
      }
      if (data.metrics) setMetrics(data.metrics);
      if (typeof data.aiAvailable === "boolean") {
        setAiAvailable(data.aiAvailable);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    let es: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    // Immediate HTTP fetch via async promise callback so initial render never waits
    fetch("/api/telemetry", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.events)) {
          setEvents(data.events);
          setSelectedId((prev) => prev ?? data.events[0]?.id ?? null);
        }
        if (data.metrics) setMetrics(data.metrics);
        if (typeof data.aiAvailable === "boolean") {
          setAiAvailable(data.aiAvailable);
        }
      })
      .catch(() => {
        // Ignore transient fetch errors
      });

    try {
      es = new EventSource("/api/telemetry?stream=1");

      es.addEventListener("init", (e: MessageEvent) => {
        if (!active) return;
        const data = JSON.parse(e.data);
        if (Array.isArray(data.events)) {
          setEvents(data.events);
          setSelectedId((prev) => prev ?? data.events[0]?.id ?? null);
        }
        if (data.metrics) setMetrics(data.metrics);
        if (typeof data.aiAvailable === "boolean") {
          setAiAvailable(data.aiAvailable);
        }
        setStreamStatus("live");
      });

      es.addEventListener("attack", (e: MessageEvent) => {
        if (!active) return;
        const data = JSON.parse(e.data);
        if (data.event) {
          const incoming: TelemetryEvent = data.event;
          setEvents((prev) => {
            if (prev.some((p) => p.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 150);
          });
          setSelectedId(incoming.id);
          setFlashId(incoming.id);
          setTimeout(() => setFlashId(null), 2000);
        }
        if (data.metrics) setMetrics(data.metrics);
        setStreamStatus("live");
      });

      es.onerror = () => {
        if (!active) return;
        setStreamStatus("polling");
        if (!pollTimer) {
          pollTimer = setInterval(fetchSnapshot, 3000);
        }
      };
    } catch {
      pollTimer = setInterval(fetchSnapshot, 3000);
    }

    return () => {
      active = false;
      if (es) es.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [fetchSnapshot]);

  async function triggerSimulation(
    scenario: "sqli" | "bruteforce" | "env_probe" | "xss" | "cmdi"
  ) {
    setSimulating(scenario);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.event) {
          setEvents((prev) => {
            if (prev.some((p) => p.id === data.event.id)) return prev;
            return [data.event, ...prev].slice(0, 150);
          });
          setSelectedId(data.event.id);
          setFlashId(data.event.id);
          setTimeout(() => setFlashId(null), 2000);
        }
        if (data.metrics) setMetrics(data.metrics);
      }
    } finally {
      setSimulating(null);
    }
  }

  async function handleResetDemo() {
    const res = await fetch("/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    if (res.ok) {
      const data = await res.json();
      setEvents(data.events || []);
      setMetrics(data.metrics || DEFAULT_METRICS);
      setSelectedId(data.events?.[0]?.id ?? null);
    }
  }

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      if (vectorFilter !== "ALL" && evt.classification !== vectorFilter) {
        return false;
      }
      if (actorFilter !== "ALL" && evt.actorType !== actorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        evt.attackerId.toLowerCase().includes(q) ||
        evt.sourceIp.toLowerCase().includes(q) ||
        evt.mitreId.toLowerCase().includes(q) ||
        evt.trapTarget.toLowerCase().includes(q) ||
        evt.payload.rawSummary.toLowerCase().includes(q)
      );
    });
  }, [events, vectorFilter, actorFilter, searchQuery]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedId) ?? events[0] ?? null,
    [events, selectedId]
  );

  const threatColorMap: Record<DashboardMetrics["threatLevel"], string> = {
    CRITICAL: "text-[#ff2a55] border-[#ff2a55]/50 bg-[#ff2a55]/15",
    HIGH: "text-amber-300 border-amber-400/50 bg-amber-400/15",
    ELEVATED: "text-[#00e5ff] border-[#00e5ff]/50 bg-[#00e5ff]/15",
    LOW: "text-[#00ff66] border-[#00ff66]/50 bg-[#00ff66]/15",
  };

  return (
    <div className="min-h-screen bg-[#030706] text-[#e2f5ec] flex flex-col">
      {/* Top Cyber Command Header */}
      <header className="border-b border-[#143326] bg-[#040a08]/95 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md border border-[#00ff66]/50 bg-[#00ff66]/10 flex items-center justify-center shadow-[0_0_15px_rgba(0,255,102,0.18)]">
              <Radar className="w-5 h-5 text-[#00ff66]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-mono text-base sm:text-lg font-bold tracking-wider text-[#e2f5ec]">
                  PHANTOM<span className="text-[#00ff66]">TRACE</span>
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    streamStatus === "live"
                      ? "border-[#00ff66]/50 bg-[#00ff66]/10 text-[#00ff66]"
                      : "border-[#00e5ff]/50 bg-[#00e5ff]/10 text-[#00e5ff]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      streamStatus === "live"
                        ? "bg-[#00ff66] animate-ping"
                        : "bg-[#00e5ff]"
                    }`}
                  />
                  {streamStatus === "live" ? "SSE STREAM LIVE" : "LIVE SYNC"}
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#7ca390]">
                AI Honeypot &amp; Fast-Identify Attacker Behavior Profiler
              </p>
            </div>
          </div>

          {/* Decoy Trap Portal Launchers */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/admin"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-[#00ff66]/50 bg-[#00ff66]/12 hover:bg-[#00ff66]/22 px-3 py-1.5 font-mono text-xs font-semibold text-[#00ff66] transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Attack /admin Decoy Trap</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-[#00e5ff]/40 bg-[#00e5ff]/10 hover:bg-[#00e5ff]/20 px-2.5 py-1.5 font-mono text-xs text-[#00e5ff] transition-colors"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>/console Trap</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/api/trap/env"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-[#1a4734] bg-[#07120e] hover:border-[#00e5ff]/40 px-2.5 py-1.5 font-mono text-xs text-[#b4d4c5] transition-colors"
            >
              <FileWarning className="w-3.5 h-3.5 text-amber-400" />
              <span>.env Canary</span>
            </a>
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset seeded telemetry"
              className="inline-flex items-center gap-1 rounded border border-[#1a4734] bg-[#07120e] hover:border-[#00ff66]/40 px-2.5 py-1.5 font-mono text-xs text-[#84a997] hover:text-[#e2f5ec] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-4 space-y-4">
        {/* Simulate Live Attack Control Bar */}
        <section className="rounded-lg border border-[#143326] bg-[#060f0c] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs">
            <Zap className="w-4 h-4 text-[#ff2a55]" />
            <span className="font-semibold text-[#e2f5ec] uppercase tracking-wider">
              Simulate Live Attack:
            </span>
            <span className="text-[#7ca390] hidden md:inline">
              Fire synthetic telemetry through the Fast-Identify Profiler
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={simulating !== null}
              onClick={() => triggerSimulation("sqli")}
              className="inline-flex items-center gap-1.5 rounded border border-[#ff2a55]/45 bg-[#ff2a55]/12 hover:bg-[#ff2a55]/25 px-3 py-1.5 font-mono text-xs font-medium text-[#ff2a55] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Bug className="w-3.5 h-3.5" />
              {simulating === "sqli" ? "Injecting..." : "Simulate SQLi"}
            </button>

            <button
              type="button"
              disabled={simulating !== null}
              onClick={() => triggerSimulation("bruteforce")}
              className="inline-flex items-center gap-1.5 rounded border border-amber-400/45 bg-amber-400/12 hover:bg-amber-400/25 px-3 py-1.5 font-mono text-xs font-medium text-amber-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {simulating === "bruteforce"
                ? "Running Bot..."
                : "Simulate Brute-Force Bot"}
            </button>

            <button
              type="button"
              disabled={simulating !== null}
              onClick={() => triggerSimulation("env_probe")}
              className="inline-flex items-center gap-1.5 rounded border border-[#00e5ff]/45 bg-[#00e5ff]/12 hover:bg-[#00e5ff]/25 px-3 py-1.5 font-mono text-xs font-medium text-[#00e5ff] transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileWarning className="w-3.5 h-3.5" />
              {simulating === "env_probe"
                ? "Probing..."
                : "Simulate .env Leak Probe"}
            </button>

            <button
              type="button"
              disabled={simulating !== null}
              onClick={() => triggerSimulation("xss")}
              className="inline-flex items-center gap-1.5 rounded border border-[#1d4c39] bg-[#091712] hover:border-[#00e5ff]/50 px-2.5 py-1.5 font-mono text-xs text-[#b4d4c5] transition-colors cursor-pointer disabled:opacity-50"
            >
              XSS Probe
            </button>

            <button
              type="button"
              disabled={simulating !== null}
              onClick={() => triggerSimulation("cmdi")}
              className="inline-flex items-center gap-1.5 rounded border border-[#1d4c39] bg-[#091712] hover:border-[#ff2a55]/50 px-2.5 py-1.5 font-mono text-xs text-[#b4d4c5] transition-colors cursor-pointer disabled:opacity-50"
            >
              Shell Cmd
            </button>
          </div>
        </section>

        {/* Top Threat Telemetry Strip */}
        <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="rounded-lg border border-[#143326] bg-[#050b09] p-3.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#84a997]">
              <span>Captured Sessions</span>
              <Activity className="w-3.5 h-3.5 text-[#00ff66]" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-[#e2f5ec]">
              {metrics.totalCaptured}
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#7ca390]">
              {metrics.botRatio}% automated bot traffic
            </div>
          </div>

          <div className="rounded-lg border border-[#143326] bg-[#050b09] p-3.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#84a997]">
              <span>Active Traps</span>
              <Shield className="w-3.5 h-3.5 text-[#00e5ff]" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-[#00e5ff]">
              {metrics.activeTraps}
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#7ca390] truncate">
              /admin • /console • .env • /debug
            </div>
          </div>

          <div className="rounded-lg border border-[#143326] bg-[#050b09] p-3.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#84a997]">
              <span>Top Attack Vector</span>
              <Flame className="w-3.5 h-3.5 text-[#ff2a55]" />
            </div>
            <div className="mt-1.5 font-mono text-base sm:text-lg font-bold text-[#ff2a55] truncate">
              {metrics.topAttackVector}
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#7ca390]">
              Primary MITRE vector observed
            </div>
          </div>

          <div className="rounded-lg border border-[#143326] bg-[#050b09] p-3.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#84a997]">
              <span>Mean ID Speed</span>
              <Zap className="w-3.5 h-3.5 text-[#00ff66]" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#00ff66]">
                {metrics.meanIdentificationMs}ms
              </span>
              <span className="font-mono text-[10px] text-[#00ff66]/80">
                (&lt; 12ms SLA)
              </span>
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#7ca390]">
              Zero-latency heuristic profiler
            </div>
          </div>

          <div className="col-span-2 md:col-span-1 rounded-lg border border-[#143326] bg-[#050b09] p-3.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#84a997]">
              <span>Threat Level Gauge</span>
              <Gauge className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-xs font-bold ${
                  threatColorMap[metrics.threatLevel]
                }`}
              >
                <AlertOctagon className="w-3.5 h-3.5" />
                {metrics.threatLevel}
              </span>
              <span className="font-mono text-sm font-bold text-[#e2f5ec]">
                {metrics.threatScore}/100
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#0d2219] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#00ff66] via-amber-400 to-[#ff2a55]"
                style={{ width: `${metrics.threatScore}%` }}
              />
            </div>
          </div>
        </section>

        {/* Main Split Workspace: Map + Feed | Forensic Inspector */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 7 Columns: Threat Map & Live Stream */}
          <div className="lg:col-span-7 space-y-4">
            <ThreatMap
              events={events}
              selectedId={selectedEvent?.id ?? null}
              onSelectEvent={(evt) => {
                setSelectedId(evt.id);
                setMobileDrawerOpen(true);
              }}
            />

            {/* Live Telemetry Event Stream */}
            <div className="rounded-lg border border-[#143326] bg-[#050b09] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#143326] bg-[#07120e] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#00ff66] animate-pulse" />
                  <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#e2f5ec]">
                    Live Captured Telemetry Stream
                  </h2>
                  <span className="font-mono text-[10px] text-[#84a997]">
                    ({filteredEvents.length})
                  </span>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#6d9180] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter IP, ID, payload..."
                      className="rounded border border-[#143326] bg-[#030706] pl-7 pr-2.5 py-1 font-mono text-[11px] text-[#e2f5ec] placeholder-[#5a7d6c] focus:border-[#00ff66] focus:outline-none w-44"
                    />
                  </div>

                  <div className="inline-flex items-center gap-1 rounded border border-[#143326] bg-[#030706] px-2 py-1">
                    <Filter className="w-3 h-3 text-[#84a997]" />
                    <select
                      aria-label="Filter by vector"
                      value={vectorFilter}
                      onChange={(e) =>
                        setVectorFilter(
                          e.target.value as "ALL" | AttackClassification
                        )
                      }
                      className="bg-transparent font-mono text-[11px] text-[#e2f5ec] focus:outline-none cursor-pointer"
                    >
                      <option value="ALL" className="bg-[#050b09]">
                        All Vectors
                      </option>
                      <option value="SQL Injection" className="bg-[#050b09]">
                        SQL Injection
                      </option>
                      <option
                        value="Credential Stuffing"
                        className="bg-[#050b09]"
                      >
                        Credential Stuffing
                      </option>
                      <option
                        value="Secret Reconnaissance"
                        className="bg-[#050b09]"
                      >
                        Secret Recon
                      </option>
                      <option
                        value="Command Injection"
                        className="bg-[#050b09]"
                      >
                        Command Injection
                      </option>
                      <option value="XSS Payload" className="bg-[#050b09]">
                        XSS Payload
                      </option>
                      <option value="Path Traversal" className="bg-[#050b09]">
                        Path Traversal
                      </option>
                    </select>
                  </div>

                  <select
                    aria-label="Filter by actor type"
                    value={actorFilter}
                    onChange={(e) =>
                      setActorFilter(
                        e.target.value as
                          | "ALL"
                          | "Automated Bot"
                          | "Human Adversary"
                      )
                    }
                    className="rounded border border-[#143326] bg-[#030706] px-2 py-1 font-mono text-[11px] text-[#e2f5ec] focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="bg-[#050b09]">
                      All Actors
                    </option>
                    <option value="Automated Bot" className="bg-[#050b09]">
                      Bots Only
                    </option>
                    <option value="Human Adversary" className="bg-[#050b09]">
                      Human Only
                    </option>
                  </select>
                </div>
              </div>

              {/* Event Rows */}
              <div className="divide-y divide-[#0f261c] max-h-[440px] overflow-y-auto">
                {filteredEvents.length === 0 ? (
                  <div className="p-8 text-center font-mono text-xs text-[#7ca390]">
                    No telemetry events match your current filters.
                  </div>
                ) : (
                  filteredEvents.map((evt) => {
                    const isSelected = evt.id === selectedEvent?.id;
                    const isFlashing = evt.id === flashId;
                    const classStyle = getClassificationColor(
                      evt.classification
                    );

                    return (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(evt.id);
                          setMobileDrawerOpen(true);
                        }}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer block ${
                          isFlashing
                            ? "bg-[#00ff66]/15"
                            : isSelected
                            ? "bg-[#0b1f17] border-l-2 border-l-[#00ff66]"
                            : "hover:bg-[#081510]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#00ff66]">
                              {evt.attackerId}
                            </span>
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${classStyle.badge}`}
                            >
                              {evt.classification}
                            </span>
                            <ActorBadge actorType={evt.actorType} compact />
                            <span className="font-mono text-[10px] text-[#00e5ff] bg-[#00e5ff]/10 border border-[#00e5ff]/30 rounded px-1.5 py-0.5">
                              {evt.mitreId}
                            </span>
                            {evt.geo.isLocalSession && (
                              <span className="font-mono text-[10px] text-[#00ff66] bg-[#00ff66]/10 border border-[#00ff66]/30 rounded px-1.5 py-0.5">
                                YOUR SESSION
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 font-mono text-[11px]">
                            <span
                              className={`font-bold ${getRiskTextColor(
                                evt.riskScore
                              )}`}
                            >
                              RISK {evt.riskScore}
                            </span>
                            <span className="text-[#7ca390]">
                              {formatTime(evt.timestamp)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                          <div className="text-[#b4d4c5] truncate max-w-xl">
                            <span className="text-[#7ca390]">
                              [{evt.trapTarget}]
                            </span>{" "}
                            {evt.payload.rawSummary}
                          </div>
                          <div className="text-[10px] text-[#7ca390] shrink-0">
                            {evt.sourceIp} • {evt.geo.city}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right 5 Columns: Desktop Fast-Identify Inspector */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
            <AttackerInspector
              event={selectedEvent}
              aiAvailable={aiAvailable}
              onEventUpdated={(updated) => {
                setEvents((prev) =>
                  prev.map((e) => (e.id === updated.id ? updated : e))
                );
              }}
            />
          </div>
        </section>
      </main>

      {/* Mobile Drawer Overlay for Inspector */}
      {mobileDrawerOpen && selectedEvent && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <AttackerInspector
              event={selectedEvent}
              aiAvailable={aiAvailable}
              onClose={() => setMobileDrawerOpen(false)}
              onEventUpdated={(updated) => {
                setEvents((prev) =>
                  prev.map((e) => (e.id === updated.id ? updated : e))
                );
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
