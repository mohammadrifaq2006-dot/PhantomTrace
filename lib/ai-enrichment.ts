import type { TelemetryEvent } from "./types";

/**
 * Optional LLM Threat Narrative Enrichment.
 * Uses GEMINI_API_KEY or OPENAI_API_KEY when present in environment variables.
 * Falls back gracefully to the deterministic Fast-Identify Engine when offline/unconfigured.
 */
export async function enrichEventWithAI(
  event: TelemetryEvent
): Promise<{ summary: string; enriched: boolean; provider?: string }> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;

  if (!geminiKey && !openAiKey) {
    return { summary: event.aiSummary, enriched: false };
  }

  const prompt = [
    "You are a Principal SOC Threat Intelligence Analyst.",
    "Write a concise 3-line executive behavioral threat assessment for this honeypot capture.",
    "Do not use markdown headers or bullet points. Keep each line sharp and factual.",
    `Attacker ID: ${event.attackerId}`,
    `Source: ${event.sourceIp} (${event.geo.city}, ${event.geo.country}, ${event.geo.asn})`,
    `Target Trap: ${event.trapTarget}`,
    `Classification: ${event.classification} (${event.mitreId} - ${event.mitreName})`,
    `Actor Type: ${event.actorType} | Tier: ${event.sophisticationTier} | Risk: ${event.riskScore}/100`,
    `Keystroke Cadence: ${event.behavior.wpm} WPM, ${event.behavior.avgKeystrokeDelayMs}ms delay, paste=${event.behavior.pasteDetected}`,
    `Payload Summary: ${event.payload.rawSummary}`,
  ].join("\n");

  try {
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 220 },
          }),
          signal: AbortSignal.timeout(6000),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return { summary: text, enriched: true, provider: "gemini" };
        }
      }
    }

    if (openAiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
          max_tokens: 220,
        }),
        signal: AbortSignal.timeout(6000),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) {
          return { summary: text, enriched: true, provider: "openai" };
        }
      }
    }
  } catch {
    // Silent fallback to deterministic engine on timeout or network error
  }

  return { summary: event.aiSummary, enriched: false };
}
