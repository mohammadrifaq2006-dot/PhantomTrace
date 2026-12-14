export type AttackClassification =
  | "SQL Injection"
  | "XSS Payload"
  | "Command Injection"
  | "Path Traversal"
  | "SSRF Probe"
  | "Credential Stuffing"
  | "Secret Reconnaissance"
  | "Normal Probe";

export type ActorType = "Automated Bot" | "Human Adversary";

export type SophisticationTier =
  | "Script Kiddie"
  | "Automated Scanner"
  | "Targeted Intruder";

export type TrapTarget =
  | "/admin"
  | "/console"
  | "/api/trap/env"
  | "/api/trap/debug"
  | "/api/v1/debug";

export interface BehavioralMetrics {
  wpm: number;
  avgKeystrokeDelayMs: number;
  keystrokeCount: number;
  pasteDetected: boolean;
  webdriverDetected: boolean;
  dwellTimeMs: number;
  screenResolution?: string;
  timezone?: string;
  language?: string;
}

export interface GeoOrigin {
  country: string;
  countryCode: string;
  city: string;
  lat: number;
  lon: number;
  asn: string;
  isLocalSession?: boolean;
}

export interface CapturedPayload {
  username?: string;
  password?: string;
  apiToken?: string;
  command?: string;
  query?: string;
  rawSummary: string;
}

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  attackerId: string;
  fingerprintHash: string;
  sourceIp: string;
  userAgent: string;
  trapTarget: TrapTarget;
  method: string;
  classification: AttackClassification;
  mitreId: string;
  mitreName: string;
  mitreTactic: string;
  actorType: ActorType;
  actorSignals: string[];
  sophisticationTier: SophisticationTier;
  riskScore: number;
  identificationMs: number;
  aiSummary: string;
  aiEnriched?: boolean;
  payload: CapturedPayload;
  behavior: BehavioralMetrics;
  headers: Record<string, string>;
  geo: GeoOrigin;
  tarpitDelayMs: number;
  isSimulated?: boolean;
}

export interface ProfileInput {
  sourceIp: string;
  userAgent: string;
  trapTarget: TrapTarget;
  method: string;
  payload: CapturedPayload;
  behavior: BehavioralMetrics;
  headers: Record<string, string>;
  tarpitDelayMs?: number;
  isSimulated?: boolean;
  timestamp?: string;
}

export interface DashboardMetrics {
  totalCaptured: number;
  activeTraps: number;
  topAttackVector: string;
  meanIdentificationMs: number;
  threatLevel: "LOW" | "ELEVATED" | "HIGH" | "CRITICAL";
  threatScore: number;
  botRatio: number;
}
