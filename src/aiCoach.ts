export type AiCoachAction = 'swap_advice' | 'missed_target' | 'ask_coach'

export interface AiCoachResponse {
  reply: string
  modelUsed?: string
}

export async function requestAiCoach(
  action: AiCoachAction,
  context: Record<string, unknown>
): Promise<AiCoachResponse> {
  const response = await fetch('/api/ai-coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, context }),
  })

  const rawText = await response.text()
  let parsed: { reply?: string; modelUsed?: string; error?: string } = {}
  try {
    parsed = JSON.parse(rawText)
  } catch {
    if (!response.ok) {
      throw new Error('Endpoint /api/ai-coach belum aktif di lokal. Tes langsung di Vercel atau `vercel dev`.')
    }
  }

  if (!response.ok) {
    throw new Error(parsed.error || `Gagal memanggil AI Coach (${response.status}).`)
  }
  if (!parsed.reply) {
    throw new Error('AI Coach tidak mengembalikan saran.')
  }

  return { reply: parsed.reply, modelUsed: parsed.modelUsed }
}
