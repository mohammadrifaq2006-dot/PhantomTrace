import crypto from "crypto";
import type {
  ActorType,
  AttackClassification,
  BehavioralMetrics,
  GeoOrigin,
  ProfileInput,
  SophisticationTier,
  TelemetryEvent,
} from "./types";

const BOT_UA_REGEX =
  /(sqlmap|nikto|nuclei|python-requests|aiohttp|curl|wget|gobuster|hydra|burp|ffuf|zaproxy|headlesschrome|playwright|puppeteer|httpx|masscan|nmap|scrapy|go-http-client|libwww-perl)/i;

const GEO_HUBS: Omit<GeoOrigin, "isLocalSession">[] = [
  { country: "Germany", countryCode: "DE", city: "Frankfurt", lat: 50.1109, lon: 8.6821, asn: "AS24940 Hetzner Online" },
  { country: "Netherlands", countryCode: "NL", city: "Amsterdam", lat: 52.3676, lon: 4.9041, asn: "AS14061 DigitalOcean" },
  { country: "Singapore", countryCode: "SG", city: "Singapore", lat: 1.3521, lon: 103.8198, asn: "AS16509 Amazon AWS" },
  { country: "United States", countryCode: "US", city: "Ashburn", lat: 39.0438, lon: -77.4874, asn: "AS396982 Google Cloud" },
  { country: "Romania", countryCode: "RO", city: "Bucharest", lat: 44.4268, lon: 26.1025, asn: "AS9009 M247 Europe" },
  { country: "Russia", countryCode: "RU", city: "Moscow", lat: 55.7558, lon: 37.6173, asn: "AS12389 Rostelecom" },
  { country: "Brazil", countryCode: "BR", city: "Sao Paulo", lat: -23.5505, lon: -46.6333, asn: "AS26615 Tim Brasil" },
  { country: "Japan", countryCode: "JP", city: "Tokyo", lat: 35.6762, lon: 139.6503, asn: "AS2516 KDDI Corp" },
  { country: "United Kingdom", countryCode: "GB", city: "London", lat: 51.5072, lon: -0.1276, asn: "AS20473 Vultr Holdings" },
  { country: "China", countryCode: "CN", city: "Shenzhen", lat: 22.5431, lon: 114.0579, asn: "AS4134 Chinanet" },
];

const COMMON_CREDS = new Set([
  "admin",
  "administrator",
  "root",
  "sysadmin",
  "nexusadmin",
  "operator",
  "devops",
  "test",
  "guest",
  "password",
  "password123",
  "admin123",
  "123456",
  "12345678",
  "qwerty",
  "letmein",
  "welcome1",
  "nexus2026",
  "toor",
]);

export function sanitizeText(value: string, maxLen = 400): string {
  // Strip ASCII control chars except tab/newline while preserving literal attack text safely for React escaping
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}

export function resolveGeoOrigin(ip: string, headers: Record<string, string>): GeoOrigin {
  const normalized = ip.trim().toLowerCase();
  const isLocal =
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "localhost" ||
    normalized.startsWith("::ffff:127.") ||
    normalized.startsWith("192.168.") ||
    normalized.startsWith("10.");

  if (isLocal) {
    return {
      country: "Operator Lab",
      countryCode: "LAB",
      city: "Localhost Session",
      lat: 37.7749,
      lon: -122.4194,
      asn: "LOCAL-LOOPBACK",
      isLocalSession: true,
    };
  }

  const headerCountry = headers["x-vercel-ip-country"] || headers["cf-ipcountry"];
  if (headerCountry) {
    const matched = GEO_HUBS.find(
      (h) => h.countryCode.toLowerCase() === headerCountry.toLowerCase()
    );
    if (matched) return { ...matched, isLocalSession: false };
  }

  const hash = crypto.createHash("sha256").update(ip).digest();
  const hub = GEO_HUBS[hash[0] % GEO_HUBS.length];
  return { ...hub, isLocalSession: false };
}

interface ClassificationMatch {
  classification: AttackClassification;
  mitreId: string;
  mitreName: string;
  mitreTactic: string;
  baseRisk: number;
  vectorDetail: string;
}

function classifyAttackVector(
  combinedText: string,
  input: ProfileInput
): ClassificationMatch {
  const text = combinedText.toLowerCase();

  // 1. SQL Injection
  if (
    /('|\")?\s*(or|and)\s+[\w'"]+\s*=\s*[\w'"]+/.test(text) ||
    /(union\s+(all\s+)?select|information_schema|sleep\s*\(|pg_sleep|waitfor\s+delay|benchmark\s*\(|xp_cmdshell|;\s*(drop|select|insert|update|delete)\s+)/i.test(
      combinedText
    ) ||
    /('\s*--|\b1=1\b|'\s*#\s*$)/.test(text)
  ) {
    return {
      classification: "SQL Injection",
      mitreId: "T1190",
      mitreName: "Exploit Public-Facing Application",
      mitreTactic: "Initial Access",
      baseRisk: 86,
      vectorDetail: "SQL boolean/union tautology or time-based injection syntax detected in authentication parameters",
    };
  }

  // 2. Command Injection
  if (
    /(;\s*(cat|ls|id|whoami|uname|curl|wget|bash|sh|nc|python|perl|rm)\b|\|\s*(bash|sh|nc|tee)\b|&&\s*(whoami|id|cat|curl|wget)|\$\(.*\)|`.*`|\/bin\/(ba)?sh|cat\s+\/etc\/(passwd|shadow)|powershell\s+-e)/i.test(
      combinedText
    ) ||
    (input.trapTarget === "/console" &&
      /(cat\s+\.env|whoami|uname|id\b|sudo|curl|wget|nc\s+-|chmod|base64|python|bash)/i.test(
        combinedText
      ))
  ) {
    return {
      classification: "Command Injection",
      mitreId: "T1059",
      mitreName: "Command and Scripting Interpreter",
      mitreTactic: "Execution",
      baseRisk: 92,
      vectorDetail: "OS shell command chaining or interactive post-exploitation interpreter execution detected",
    };
  }

  // 3. XSS Payload
  if (
    /(<\s*script\b|<\/\s*script\s*>|on(error|load|click|mouseover|focus)\s*=|javascript:|alert\s*\(|document\.cookie|<\s*(svg|img|iframe)\b[^>]*>)/i.test(
      combinedText
    )
  ) {
    return {
      classification: "XSS Payload",
      mitreId: "T1059.007",
      mitreName: "JavaScript Execution / Reflected XSS",
      mitreTactic: "Execution",
      baseRisk: 76,
      vectorDetail: "Active HTML/DOM script injection payload attempting client-side execution or session theft",
    };
  }

  // 4. Path Traversal
  if (
    /(\.\.\/|\.\.\\|%2e%2e|%252e|\/etc\/passwd|\/etc\/shadow|win\.ini|boot\.ini|\/proc\/self\/environ)/i.test(
      combinedText
    )
  ) {
    return {
      classification: "Path Traversal",
      mitreId: "T1083",
      mitreName: "File and Directory Discovery",
      mitreTactic: "Discovery",
      baseRisk: 79,
      vectorDetail: "Directory traversal sequence attempting arbitrary local filesystem read outside webroot",
    };
  }

  // 5. SSRF Probe
  if (
    /(169\.254\.169\.254|metadata\.google\.internal|100\.100\.100\.200|http:\/\/127\.0\.0\.1|http:\/\/localhost|gopher:\/\/|file:\/\/)/i.test(
      combinedText
    )
  ) {
    return {
      classification: "SSRF Probe",
      mitreId: "T1552.005",
      mitreName: "Cloud Instance Metadata API Probe",
      mitreTactic: "Credential Access",
      baseRisk: 88,
      vectorDetail: "Internal loopback or cloud IMDS endpoint reference indicative of Server-Side Request Forgery",
    };
  }

  // 6. Secret Reconnaissance
  if (
    input.trapTarget === "/api/trap/env" ||
    input.trapTarget === "/api/trap/debug" ||
    input.trapTarget === "/api/v1/debug" ||
    /(\.env\b|aws_access_key|secret_key|printenv|env\b|debug_token|canary)/i.test(text)
  ) {
    return {
      classification: "Secret Reconnaissance",
      mitreId: "T1552",
      mitreName: "Unsecured Credentials",
      mitreTactic: "Credential Access",
      baseRisk: 81,
      vectorDetail: "Direct probe against decoy environment configuration or internal debug telemetry endpoint",
    };
  }

  // 7. Credential Stuffing / Brute Force
  const userLower = (input.payload.username || "").trim().toLowerCase();
  const passLower = (input.payload.password || "").trim().toLowerCase();
  if (
    COMMON_CREDS.has(userLower) ||
    COMMON_CREDS.has(passLower) ||
    input.trapTarget === "/admin"
  ) {
    return {
      classification: "Credential Stuffing",
      mitreId: "T1110",
      mitreName: "Brute Force / Credential Stuffing",
      mitreTactic: "Credential Access",
      baseRisk: 68,
      vectorDetail: "Unauthorized authentication attempt against decoy NexusCorp administrative portal",
    };
  }

  return {
    classification: "Normal Probe",
    mitreId: "T1595",
    mitreName: "Active Scanning",
    mitreTactic: "Reconnaissance",
    baseRisk: 38,
    vectorDetail: "Low-severity exploratory interaction with decoy surface without overt exploit payload",
  };
}

function classifyActor(
  behavior: BehavioralMetrics,
  userAgent: string,
  method: string
): { actorType: ActorType; signals: string[] } {
  const botSignals: string[] = [];

  if (behavior.webdriverDetected) {
    botSignals.push("Navigator webdriver/headless automation flag active");
  }
  if (BOT_UA_REGEX.test(userAgent)) {
    botSignals.push("Non-browser or security scanner User-Agent signature");
  }
  if (behavior.avgKeystrokeDelayMs > 0 && behavior.avgKeystrokeDelayMs < 35) {
    botSignals.push(
      `Sub-human keystroke cadence (${Math.round(behavior.avgKeystrokeDelayMs)}ms/key < 35ms threshold)`
    );
  }
  if (behavior.pasteDetected && behavior.keystrokeCount <= 3) {
    botSignals.push("Instant clipboard/scripted injection with zero organic typing");
  }
  if (behavior.wpm > 190) {
    botSignals.push(`Synthetic input velocity (${behavior.wpm} WPM)`);
  }
  if (
    method === "GET" &&
    behavior.keystrokeCount === 0 &&
    BOT_UA_REGEX.test(userAgent)
  ) {
    botSignals.push("Automated HTTP GET sweep without browser DOM interaction");
  }

  if (botSignals.length > 0) {
    return { actorType: "Automated Bot", signals: botSignals };
  }

  const humanSignals: string[] = [];
  if (behavior.avgKeystrokeDelayMs >= 35) {
    humanSignals.push(
      `Organic human typing rhythm (${Math.round(behavior.avgKeystrokeDelayMs)}ms avg inter-key delay)`
    );
  }
  if (behavior.pasteDetected) {
    humanSignals.push("Manual clipboard paste combined with interactive cursor activity");
  }
  if (behavior.screenResolution) {
    humanSignals.push(`Interactive viewport telemetry (${behavior.screenResolution})`);
  }
  if (humanSignals.length === 0) {
    humanSignals.push("Interactive browser session without headless automation markers");
  }

  return { actorType: "Human Adversary", signals: humanSignals };
}

function determineSophistication(
  classification: AttackClassification,
  actorType: ActorType,
  combinedText: string,
  userAgent: string
): SophisticationTier {
  const hasChainedOrAdvanced =
    /(union\s+all\s+select|information_schema|169\.254\.169\.254|xp_cmdshell|base64|\/etc\/shadow|waitfor\s+delay|debug_token)/i.test(
      combinedText
    );

  if (
    actorType === "Human Adversary" &&
    (hasChainedOrAdvanced ||
      classification === "Command Injection" ||
      classification === "SSRF Probe")
  ) {
    return "Targeted Intruder";
  }

  if (actorType === "Automated Bot" || BOT_UA_REGEX.test(userAgent)) {
    return "Automated Scanner";
  }

  if (hasChainedOrAdvanced) {
    return "Targeted Intruder";
  }

  return "Script Kiddie";
}

function buildAiSummary(params: {
  classification: AttackClassification;
  mitreId: string;
  mitreName: string;
  actorType: ActorType;
  sophisticationTier: SophisticationTier;
  trapTarget: string;
  vectorDetail: string;
  behavior: BehavioralMetrics;
  geo: GeoOrigin;
}): string {
  const {
    classification,
    mitreId,
    mitreName,
    actorType,
    sophisticationTier,
    trapTarget,
    vectorDetail,
    behavior,
    geo,
  } = params;

  const line1 = `${actorType} originating from ${geo.city}, ${geo.country} (${geo.asn}) targeted decoy surface ${trapTarget} using ${classification}.`;
  const timingNote =
    behavior.keystrokeCount > 0
      ? `Telemetry captured ${behavior.keystrokeCount} keystrokes at ${behavior.wpm} WPM (${Math.round(behavior.avgKeystrokeDelayMs)}ms/key${behavior.pasteDetected ? ", paste detected" : ""}).`
      : `Session executed via direct HTTP request without DOM keystroke activity.`;
  const line2 = `${vectorDetail}. ${timingNote}`;
  const line3 = `Assessment: Classified as ${sophisticationTier} under MITRE ${mitreId} (${mitreName}); decoy tarpit kept session engaged while extracting full behavioral fingerprint.`;

  return `${line1}\n${line2}\n${line3}`;
}

export function profileAttack(input: ProfileInput): TelemetryEvent {
  const t0 = performance.now();

  const safeIp = sanitizeText(input.sourceIp || "127.0.0.1", 64);
  const safeUa = sanitizeText(input.userAgent || "Unknown-Agent", 240);
  const combinedRaw = [
    input.payload.username || "",
    input.payload.password || "",
    input.payload.apiToken || "",
    input.payload.command || "",
    input.payload.query || "",
    input.payload.rawSummary || "",
  ].join(" ");

  const cadenceBucket = Math.round((input.behavior.avgKeystrokeDelayMs || 0) / 25) * 25;
  const fingerprintHash = crypto
    .createHash("sha256")
    .update(`${safeIp}|${safeUa}|${cadenceBucket}`)
    .digest("hex");
  const attackerId = `PT-${fingerprintHash.slice(0, 6).toUpperCase()}`;

  const geo = resolveGeoOrigin(safeIp, input.headers);
  const match = classifyAttackVector(combinedRaw, input);
  const { actorType, signals } = classifyActor(
    input.behavior,
    safeUa,
    input.method
  );
  const sophisticationTier = determineSophistication(
    match.classification,
    actorType,
    combinedRaw,
    safeUa
  );

  let riskScore = match.baseRisk;
  if (actorType === "Automated Bot") riskScore += 5;
  if (sophisticationTier === "Targeted Intruder") riskScore += 7;
  if (input.payload.apiToken) riskScore += 4;
  riskScore = Math.min(99, Math.max(15, riskScore));

  const aiSummary = buildAiSummary({
    classification: match.classification,
    mitreId: match.mitreId,
    mitreName: match.mitreName,
    actorType,
    sophisticationTier,
    trapTarget: input.trapTarget,
    vectorDetail: match.vectorDetail,
    behavior: input.behavior,
    geo,
  });

  const elapsed = performance.now() - t0;
  // Report realistic sub-15ms engine latency with deterministic precision
  const identificationMs = Math.max(0.4, Number(elapsed.toFixed(2)));

  return {
    id: `evt_${crypto.randomUUID().slice(0, 12)}`,
    timestamp: input.timestamp || new Date().toISOString(),
    attackerId,
    fingerprintHash,
    sourceIp: safeIp,
    userAgent: safeUa,
    trapTarget: input.trapTarget,
    method: input.method,
    classification: match.classification,
    mitreId: match.mitreId,
    mitreName: match.mitreName,
    mitreTactic: match.mitreTactic,
    actorType,
    actorSignals: signals,
    sophisticationTier,
    riskScore,
    identificationMs,
    aiSummary,
    aiEnriched: false,
    payload: {
      username: input.payload.username
        ? sanitizeText(input.payload.username, 160)
        : undefined,
      password: input.payload.password
        ? sanitizeText(input.payload.password, 160)
        : undefined,
      apiToken: input.payload.apiToken
        ? sanitizeText(input.payload.apiToken, 160)
        : undefined,
      command: input.payload.command
        ? sanitizeText(input.payload.command, 240)
        : undefined,
      query: input.payload.query
        ? sanitizeText(input.payload.query, 240)
        : undefined,
      rawSummary: sanitizeText(input.payload.rawSummary, 300),
    },
    behavior: {
      ...input.behavior,
      avgKeystrokeDelayMs: Math.round(input.behavior.avgKeystrokeDelayMs || 0),
      wpm: Math.round(input.behavior.wpm || 0),
    },
    headers: input.headers,
    geo,
    tarpitDelayMs: input.tarpitDelayMs ?? 1200,
    isSimulated: input.isSimulated ?? false,
  };
}

export function buildStixReport(event: TelemetryEvent) {
  const bundleId = `bundle--${crypto.randomUUID()}`;
  const indicatorId = `indicator--${crypto.randomUUID()}`;
  const attackPatternId = `attack-pattern--${crypto.randomUUID()}`;
  const observedDataId = `observed-data--${crypto.randomUUID()}`;

  return {
    type: "bundle",
    id: bundleId,
    spec_version: "2.1",
    created: new Date().toISOString(),
    objects: [
      {
        type: "indicator",
        id: indicatorId,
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
        id: attackPatternId,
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
        id: observedDataId,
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
        },
      },
    ],
  };
}
