import type { TelemetryEvent } from "./types";

function makeUid(): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(16)}-4000-8000-${Math.random()
    .toString(16)
    .slice(2, 14)}`;
}

export function createStixForensicBundle(event: TelemetryEvent) {
  return {
    type: "bundle",
    id: `bundle--${makeUid()}`,
    spec_version: "2.1",
    created: new Date().toISOString(),
    objects: [
      {
        type: "indicator",
        id: `indicator--${makeUid()}`,
        created: event.timestamp,
        modified: event.timestamp,
        name: `${event.classification} from ${event.attackerId}`,
        description: event.aiSummary,
        indicator_types: ["malicious-activity", "attribution"],
        pattern: `[ipv4-addr:value = '${event.sourceIp}']`,
        pattern_type: "stix",
        valid_from: event.timestamp,
        confidence: event.riskScore,
        labels: [
          event.actorType.toLowerCase().replace(/\s+/g, "-"),
          event.sophisticationTier.toLowerCase().replace(/\s+/g, "-"),
          event.mitreId,
        ],
      },
      {
        type: "attack-pattern",
        id: `attack-pattern--${makeUid()}`,
        name: `${event.mitreId}: ${event.mitreName}`,
        kill_chain_phases: [
          {
            kill_chain_name: "mitre-attack",
            phase_name: event.mitreTactic.toLowerCase().replace(/\s+/g, "-"),
          },
        ],
      },
      {
        type: "observed-data",
        id: `observed-data--${makeUid()}`,
        first_observed: event.timestamp,
        last_observed: event.timestamp,
        number_observed: 1,
        x_phantomtrace_forensics: {
          attacker_id: event.attackerId,
          fingerprint_sha256: event.fingerprintHash,
          trap_target: event.trapTarget,
          actor_type: event.actorType,
          actor_signals: event.actorSignals,
          risk_score: event.riskScore,
          identification_ms: event.identificationMs,
          captured_payload: event.payload,
          behavioral_metrics: event.behavior,
          geo_origin: event.geo,
          user_agent: event.userAgent,
          headers: event.headers,
        },
      },
    ],
  };
}
