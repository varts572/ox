export interface AiJsonRequest {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}

export function isAiProviderConfigured(): boolean {
  const url = process.env.AI_API_URL?.trim() ?? '';
  const key = process.env.AI_API_KEY?.trim() ?? '';
  return (
    url.startsWith('https://') &&
    key.length > 12 &&
    !key.includes('ganti_dengan')
  );
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

export async function callAiJsonCompletion(
  req: AiJsonRequest,
): Promise<unknown | null> {
  if (!isAiProviderConfigured()) {
    return null;
  }

  const url = process.env.AI_API_URL!.trim();
  const apiKey = process.env.AI_API_KEY!.trim();
  const model = process.env.AI_MODEL?.trim() || 'gpt-4o-mini';
  const timeoutMs = req.timeoutMs ?? 10_000;

  try {
    const isGeminiRest =
      url.includes('generativelanguage.googleapis.com') ||
      url.includes(':generateContent');

    if (isGeminiRest) {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: req.systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: req.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) return null;
      const data = await response.json();
      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
      if (typeof text !== 'string') return null;
      return JSON.parse(stripMarkdownFences(text));
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.25,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: req.systemPrompt },
          { role: 'user', content: req.userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return null;
    return JSON.parse(stripMarkdownFences(content));
  } catch {
    return null;
  }
}
