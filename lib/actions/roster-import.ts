'use server'

import Anthropic from '@anthropic-ai/sdk'

type SupportedMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'

export async function extractNamesFromImage(
  base64Data: string,
  mediaType: SupportedMediaType
): Promise<{ names: string[] } | { error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return { error: 'ANTHROPIC_API_KEY belum diatur di .env.local' }
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

    const message = await client.messages.create({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType,
                data: base64Data,
              },
            },
            {
              type: 'text',
              text: `Extract all account or player names from this screenshot.
Return ONLY a JSON array of strings in the exact order shown (top to bottom, left to right for multi-column lists).
No explanations, no markdown, just the JSON array.
Example: ["PlayerName1","PlayerName2","PlayerName3"]`,
            },
          ],
        },
      ],
    })

    const responseText =
      message.content[0].type === 'text' ? message.content[0].text.trim() : ''

    // Extract JSON array from response (handle any surrounding text)
    const match = responseText.match(/\[[\s\S]*\]/)
    if (!match) {
      return { error: 'Tidak dapat mengekstrak nama dari gambar. Pastikan screenshot berisi daftar nama yang jelas.' }
    }

    const parsed = JSON.parse(match[0]) as unknown[]
    const names = parsed
      .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
      .map((n) => n.trim())
      .slice(0, 30)

    if (names.length === 0) {
      return { error: 'Tidak ada nama yang terdeteksi dalam gambar.' }
    }

    return { names }
  } catch (err) {
    // Provide specific, actionable messages for common Anthropic API errors
    if (err && typeof err === 'object' && 'status' in err) {
      const status = (err as { status: number }).status
      if (status === 401) {
        return { error: 'API key tidak valid. Pastikan ANTHROPIC_API_KEY di .env.local sudah benar, lalu restart dev server.' }
      }
      if (status === 429) {
        return { error: 'Rate limit tercapai. Tunggu sebentar lalu coba lagi.' }
      }
      if (status === 400) {
        const body = (err as { error?: { message?: string } }).error?.message ?? ''
        const hint = body ? `: ${body}` : '. Gambar mungkin terlalu besar — coba crop atau kompres dulu.'
        return { error: `Gambar tidak dapat diproses${hint}` }
      }
    }
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan tidak dikenal'
    // Strip any JSON blobs from the message to avoid leaking raw API responses
    const cleanMessage = message.replace(/\{[\s\S]*\}/g, '').trim() || 'Terjadi kesalahan'
    return { error: `Gagal memproses gambar: ${cleanMessage}` }
  }
}
