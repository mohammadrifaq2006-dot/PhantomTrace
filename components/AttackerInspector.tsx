"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Cpu,
  Download,
  Fingerprint,
  Keyboard,
  ShieldAlert,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { createStixForensicBundle } from "@/lib/stix";
import type { TelemetryEvent } from "@/lib/types";
import {
  ActorBadge,
  getClassificationColor,
  getRiskTextColor,
  TierBadge,
} from "./ThreatBadges";

interface AttackerInspectorProps {
  event: TelemetryEvent | null;
  aiAvailable: boolean;
  onClose?: () => void;
  onEventUpdated?: (updated: TelemetryEvent) => void;
}

export function AttackerInspector({
  event,
  aiAvailable,
  onClose,
  onEventUpdated,
}: AttackerInspectorProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const [enriching, setEnriching] = useState(false);

  if (!event) {
    return (
      <div className="rounded-lg border border-[#143326] bg-[#050b09] p-6 text-center font-mono text-xs text-[#84a997]">
        Select any captured session from the live telemetry feed or map to
        inspect its Fast-Identify behavioral profile.
      </div>
    );
  }

  const classStyle = getClassificationColor(event.classification);

  function handleCopyFingerprint() {
    if (!event) return;
    navigator.clipboard?.writeText(event.fingerprintHash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1600);
  }

  function handleDownloadStix() {
    if (!event) return;
    const bundle = createStixForensicBundle(event);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `phantomtrace-${event.attackerId}-${event.id}.stix.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleAiEnrich() {
    if (!event || enriching) return;
    setEnriching(true);
    try {
      const res = await fetch(`/api/telemetry/${event.id}/enrich`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.event && onEventUpdated) {
          onEventUpdated(data.event);
        }
      }
    } finally {
      setEnriching(false);
    }
  }

  return (
    <aside className="rounded-lg border border-[#143326] bg-[#050b09] flex flex-col overflow-hidden">
      {/* Inspector Header */}
      <div className="px-4 py-3 border-b border-[#143326] bg-[#07120e] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Fingerprint className="w-4 h-4 text-[#00ff66] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-[#00ff66]">
                {event.attackerId}
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0c1f17] text-[#84a997] border border-[#184030]">
                {event.identificationMs}ms
              </span>
            </div>
            <p className="font-mono text-[10px] text-[#84a997] truncate">
              {event.sourceIp} • {event.geo.city}, {event.geo.country}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadStix}
            title="Download STIX 2.1 Forensic Bundle"
            className="inline-flex items-center gap-1.5 rounded border border-[#00ff66]/40 bg-[#00ff66]/10 hover:bg-[#00ff66]/20 px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#00ff66] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>STIX JSON</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="lg:hidden rounded border border-[#143326] p-1.5 text-[#84a997] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Inspector Body */}
      <div className="p-4 space-y-4 overflow-y-auto max-h-[760px]">
        {/* Risk + MITRE + Classification Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded border border-[#143326] bg-[#07110d] p-2.5">
            <div className="font-mono text-[10px] uppercase text-[#84a997]">
              Classification &amp; Risk
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${classStyle.badge}`}
              >
                {event.classification}
              </span>
              <span
                className={`font-mono text-base font-bold ${getRiskTextColor(
                  event.riskScore
                )}`}
              >
                {event.riskScore}
                <span className="text-[10px] text-[#84a997]">/100</span>
              </span>
            </div>
          </div>

          <div className="rounded border border-[#143326] bg-[#07110d] p-2.5">
            <div className="font-mono text-[10px] uppercase text-[#84a997]">
              MITRE ATT&amp;CK Mapping
            </div>
            <div className="mt-1.5 font-mono text-xs font-semibold text-[#00e5ff]">
              {event.mitreId} • {event.mitreTactic}
            </div>
            <div className="text-[11px] text-[#b4d4c5] truncate">
              {event.mitreName}
            </div>
          </div>
        </div>

        {/* SHA-256 Fingerprint */}
        <div className="rounded border border-[#143326] bg-[#07110d] p-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase text-[#84a997]">
              SHA-256 Attacker Fingerprint (IP + UA + Cadence)
            </span>
            <button
              type="button"
              onClick={handleCopyFingerprint}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-[#00e5ff] hover:underline cursor-pointer"
            >
              {copiedHash ? (
                <>
                  <Check className="w-3 h-3 text-[#00ff66]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" /> Copy
                </>
              )}
            </button>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#e2f5ec] break-all bg-[#030706] rounded px-2 py-1 border border-[#112a20]">
            {event.fingerprintHash}
          </div>
        </div>

        {/* Automation vs Human Classifier */}
        <div className="rounded border border-[#143326] bg-[#07110d] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase text-[#84a997] flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-[#00e5ff]" />
              Behavioral &amp; Keystroke Classifier
            </span>
            <ActorBadge actorType={event.actorType} />
          </div>

          <div className="grid grid-cols-4 gap-2 font-mono text-center">
            <div className="rounded bg-[#030706] border border-[#112a20] p-1.5">
              <div className="text-[9px] text-[#84a997]">DELAY</div>
              <div className="text-xs font-bold text-[#e2f5ec]">
                {event.behavior.avgKeystrokeDelayMs}ms
              </div>
            </div>
            <div className="rounded bg-[#030706] border border-[#112a20] p-1.5">
              <div className="text-[9px] text-[#84a997]">SPEED</div>
              <div className="text-xs font-bold text-[#e2f5ec]">
                {event.behavior.wpm} WPM
              </div>
            </div>
            <div className="rounded bg-[#030706] border border-[#112a20] p-1.5">
              <div className="text-[9px] text-[#84a997]">PASTE</div>
              <div
                className={`text-xs font-bold ${
                  event.behavior.pasteDetected
                    ? "text-[#ff2a55]"
                    : "text-[#00ff66]"
                }`}
              >
                {event.behavior.pasteDetected ? "YES" : "NO"}
              </div>
            </div>
            <div className="rounded bg-[#030706] border border-[#112a20] p-1.5">
              <div className="text-[9px] text-[#84a997]">HEADLESS</div>
              <div
                className={`text-xs font-bold ${
                  event.behavior.webdriverDetected
                    ? "text-[#ff2a55]"
                    : "text-[#00ff66]"
                }`}
              >
                {event.behavior.webdriverDetected ? "TRUE" : "FALSE"}
              </div>
            </div>
          </div>

          <ul className="space-y-1">
            {event.actorSignals.map((sig, i) => (
              <li
                key={i}
                className="font-mono text-[11px] text-[#b4d4c5] flex items-start gap-1.5"
              >
                <span className="text-[#00ff66]">›</span>
                <span>{sig}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* AI Behavioral Summary */}
        <div className="rounded border border-[#143326] bg-[#07110d] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase text-[#84a997] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#00ff66]" />
              Fast-Identify Threat Assessment
            </span>
            <TierBadge tier={event.sophisticationTier} />
          </div>

          <div className="text-xs leading-relaxed text-[#dff3e8] whitespace-pre-line bg-[#030706] rounded p-2.5 border border-[#112a20]">
            {event.aiSummary}
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="font-mono text-[10px] text-[#6d9180]">
              {event.aiEnriched
                ? "Enriched via External LLM"
                : "Deterministic Heuristic Engine (0ms external I/O)"}
            </span>
            {aiAvailable && (
              <button
                type="button"
                onClick={handleAiEnrich}
                disabled={enriching}
                className="inline-flex items-center gap-1 rounded border border-[#00e5ff]/40 bg-[#00e5ff]/10 hover:bg-[#00e5ff]/20 px-2 py-1 font-mono text-[10px] text-[#00e5ff] cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3" />
                {enriching ? "Analyzing..." : "Deep LLM Enrich"}
              </button>
            )}
          </div>
        </div>

        {/* Captured Sanitized Payload & Client Context */}
        <div className="rounded border border-[#143326] bg-[#07110d] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase text-[#84a997] flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#ff2a55]" />
              Captured Payload (Safely Neutralized)
            </span>
            <span className="font-mono text-[10px] text-[#84a997]">
              {event.method} {event.trapTarget} • Tarpit {event.tarpitDelayMs}ms
            </span>
          </div>

          <div className="rounded bg-[#030706] border border-[#112a20] p-2.5 font-mono text-[11px] space-y-1.5 break-all">
            {event.payload.username !== undefined && (
              <div>
                <span className="text-[#84a997]">username: </span>
                <span className="text-[#ff2a55]">{event.payload.username}</span>
              </div>
            )}
            {event.payload.password !== undefined && (
              <div>
                <span className="text-[#84a997]">password: </span>
                <span className="text-amber-300">{event.payload.password}</span>
              </div>
            )}
            {event.payload.apiToken !== undefined && (
              <div>
                <span className="text-[#84a997]">api_token: </span>
                <span className="text-[#00e5ff]">{event.payload.apiToken}</span>
              </div>
            )}
            {event.payload.command !== undefined && (
              <div>
                <span className="text-[#84a997]">command: </span>
                <span className="text-[#ff2a55]">{event.payload.command}</span>
              </div>
            )}
            {event.payload.query !== undefined && (
              <div>
                <span className="text-[#84a997]">request: </span>
                <span className="text-[#00e5ff]">{event.payload.query}</span>
              </div>
            )}
            <div>
              <span className="text-[#84a997]">user-agent: </span>
              <span className="text-[#b4d4c5]">{event.userAgent}</span>
            </div>
            <div className="text-[10px] text-[#6d9180] pt-1 border-t border-[#0f241b] flex items-center gap-1">
              <ShieldAlert className="w-3 h-3 text-[#00ff66]" />
              HTML/DOM execution disabled via React text-node escaping.
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
