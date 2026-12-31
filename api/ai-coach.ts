// Vercel Serverless Function (Option 2: API key stays strictly on the server)
// Set OPENROUTER_API_KEY (and optionally OPENROUTER_MODEL) in Vercel Environment Variables
// or in .env.local when running `vercel dev`.

interface IncomingRequest {
  method?: string
  body?: unknown
}

interface OutgoingResponse {
  status: (code: number) => OutgoingResponse
  json: (payload: unknown) => void
  setHeader: (name: string, value: string) => void
}

type CoachAction = 'swap_advice' | 'missed_target' | 'ask_coach'

interface CoachPayload {
  action: CoachAction
  context: Record<string, unknown>
}

const SYSTEM_PROMPT = `Kamu adalah AI Strength & Hypertrophy Coach untuk aplikasi GymPulse.
Aturan jawaban:
1. Gunakan Bahasa Indonesia yang santai, jelas, dan langsung ke inti (maksimal 3-5 poin singkat).
2. Selalu dasarkan analisis pada data sains yang dikirim (otot target, effective sets, movement pattern, fatigue reason, dan riwayat beban).
3. Jangan mengarang angka yang tidak ada di data.
4. Untuk perbandingan/ganti latihan: jelaskan mana yang lebih efektif untuk hipertrofi/keseimbangan volume dan alasannya.
5. Untuk target tidak tercapai: beri langkah konkret untuk sesi berikutnya (misal pertahankan beban, deload ringan, atau perbaiki tidur/nutrisi sesuai fatigue reason).`

function buildUserPrompt(action: CoachAction, context: Record<string, unknown>): string {
  const serialized = JSON.stringify(context, null, 2)

  if (action === 'swap_advice') {
    return `User sedang mempertimbangkan menambah/mengganti latihan pada menu hari ini. Bandingkan efektivitas kandidat latihan dengan latihan yang sudah ada di menu berdasarkan data berikut:\n\n${serialized}`
  }

  if (action === 'missed_target') {
    return `User baru menyelesaikan/menjalani sesi latihan dan ada target yang belum tercapai atau terasa berat. Berikan evaluasi dan rekomendasi spesifik untuk sesi berikutnya berdasarkan data berikut:\n\n${serialized}`
  }

  return `Jawab pertanyaan user tentang latihannya berdasarkan konteks data berikut:\n\n${serialized}`
}

export default async function handler(req: IncomingRequest, res: OutgoingResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).json({ error: 'Method not allowed. Gunakan POST.' })
    return
  }

  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    res.status(500).json({
      error:
        'OPENROUTER_API_KEY belum diset di server. Tambahkan di Environment Variables (Vercel) atau .env.local (saat pakai vercel dev).',
    })
    return
  }

  let body: CoachPayload | null = null
  try {
    body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as CoachPayload
  } catch {
    res.status(400).json({ error: 'Format JSON request tidak valid.' })
    return
  }

  if (!body || !body.action || !body.context) {
    res.status(400).json({ error: 'Field "action" dan "context" wajib diisi.' })
    return
  }

  const configuredModel = process.env.OPENROUTER_MODEL || 'openrouter/free'
  const candidateModels = [...new Set([
    configuredModel,
    'openrouter/free',
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-lightning:free',
  ])]

  try {
    let lastError = 'Gagal menghubungi OpenRouter API.'
    let lastStatus = 502

    for (const model of candidateModels) {
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': process.env.APP_URL || 'https://progres-tracker-red.vercel.app',
          'X-Title': 'GymPulse AI Coach',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 450,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildUserPrompt(body.action, body.context) },
          ],
        }),
      })

      const data = (await upstream.json()) as {
        choices?: { message?: { content?: string } }[]
        model?: string
        error?: { message?: string }
      }

      if (upstream.ok) {
        const reply = data?.choices?.[0]?.message?.content?.trim()
        if (reply) {
          res.status(200).json({
            reply,
            modelUsed: data.model || model,
          })
          return
        }
      } else {
        lastStatus = upstream.status
        lastError = data?.error?.message || lastError
        // Stop immediately on auth error (invalid key)
        if (upstream.status === 401 || upstream.status === 403) break
      }
    }

    res.status(lastStatus).json({ error: lastError })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan server.'
    res.status(500).json({ error: message })
  }
}
