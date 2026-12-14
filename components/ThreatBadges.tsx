import React from "react";
import { Bot, User } from "lucide-react";
import type {
  ActorType,
  AttackClassification,
  SophisticationTier,
} from "@/lib/types";

export function getClassificationColor(classification: AttackClassification) {
  switch (classification) {
    case "SQL Injection":
    case "Command Injection":
    case "SSRF Probe":
      return {
        badge: "bg-[#ff2a55]/15 text-[#ff2a55] border-[#ff2a55]/40",
        stroke: "#ff2a55",
      };
    case "XSS Payload":
    case "Path Traversal":
    case "Secret Reconnaissance":
      return {
        badge: "bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/40",
        stroke: "#00e5ff",
      };
    case "Credential Stuffing":
      return {
        badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
        stroke: "#fbbf24",
      };
    default:
      return {
        badge: "bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/40",
        stroke: "#00ff66",
      };
  }
}

export function getRiskTextColor(score: number): string {
  if (score >= 85) return "text-[#ff2a55]";
  if (score >= 65) return "text-amber-400";
  if (score >= 45) return "text-[#00e5ff]";
  return "text-[#00ff66]";
}

export function ActorBadge({
  actorType,
  compact = false,
}: {
  actorType: ActorType;
  compact?: boolean;
}) {
  const isBot = actorType === "Automated Bot";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${
        isBot
          ? "border-[#ff2a55]/40 bg-[#ff2a55]/12 text-[#ff2a55]"
          : "border-[#00e5ff]/40 bg-[#00e5ff]/12 text-[#00e5ff]"
      }`}
    >
      {isBot ? <Bot className="w-3 h-3" /> : <User className="w-3 h-3" />}
      {compact
        ? isBot
          ? "BOT"
          : "HUMAN"
        : isBot
        ? "[BOT / AUTOMATED SCRIPT]"
        : "[HUMAN OPERATOR]"}
    </span>
  );
}

export function TierBadge({ tier }: { tier: SophisticationTier }) {
  const styles: Record<SophisticationTier, string> = {
    "Targeted Intruder":
      "border-[#ff2a55]/50 bg-[#ff2a55]/15 text-[#ff2a55]",
    "Automated Scanner":
      "border-amber-400/50 bg-amber-400/15 text-amber-300",
    "Script Kiddie":
      "border-[#00e5ff]/50 bg-[#00e5ff]/15 text-[#00e5ff]",
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${styles[tier]}`}
    >
      {tier}
    </span>
  );
}
