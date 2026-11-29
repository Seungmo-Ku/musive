export interface NewsItem {
    source: string
    title: string
    link: string
    summary: string
    thumbnail: string
    pubDate: Date
    interestLevel?: number
}

export interface AnalyzeResponse {
    isValid: boolean
    summary: string
    interestLevel: number
}

export function normalizeAnalysis(raw: unknown): AnalyzeResponse {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        return { isValid: false, summary: '', interestLevel: 0 }
    }
    const record = raw as Record<string, unknown>
    const isValid = record.isValid === true
    const summary = typeof record.summary === 'string' ? record.summary : ''
    let interestLevel = 0
    if (typeof record.interestLevel === 'number' && Number.isFinite(record.interestLevel)) {
        interestLevel = Math.min(100, Math.max(0, record.interestLevel))
    }
    return { isValid, summary, interestLevel }
}

export function sortNews(items: NewsItem[]): NewsItem[] {
    return [...items].sort((a, b) => {
        const scoreDiff = (b.interestLevel ?? 0) - (a.interestLevel ?? 0)
        if (scoreDiff !== 0) return scoreDiff
        return b.pubDate.getTime() - a.pubDate.getTime()
    })
}

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

export function sanitizeUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null // RSS 값이 객체로 들어오는 경우 방어
    const trimmed = value.trim()
    if (!trimmed) return null
    try {
        const url = new URL(trimmed)
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
        return url.href
    } catch {
        return null
    }
}

export function renderNewsItem(item: NewsItem): string {
    const source = escapeHtml(item.source)
    const title = escapeHtml(item.title)
    const summary = escapeHtml(item.summary)
    const link = sanitizeUrl(item.link)
    const thumbnail = sanitizeUrl(item.thumbnail)
    const anchorOpen = link ? `<a href='${escapeHtml(link)}' style='text-decoration: none; color: #111;'>` : ''
    const anchorClose = link ? '</a>' : ''
    const image = thumbnail ? `<img src='${escapeHtml(thumbnail)}' style='width: 100%; border-radius: 12px; margin-bottom: 15px; box-shadow: 0 4px 12px rgba(0,0,0,0.05);' />` : ''
    return `
                <div style='margin-bottom: 40px; border-bottom: 1px solid #eee; padding-bottom: 30px;'>
                    <div style='font-size: 11px; color: #ff0050; font-weight: 800; text-transform: uppercase; margin-bottom: 8px;'>
                        ${source}
                    </div>
                    ${anchorOpen}
                        ${image}
                        <h3 style='margin: 0 0 12px 0; font-size: 22px; line-height: 1.3;'>${title}</h3>
                    ${anchorClose}
                    <p style='font-size: 16px; color: #444; line-height: 1.6; margin: 0; word-break: keep-all;'>
                        ${summary}
                    </p>
                </div>
            `
}
