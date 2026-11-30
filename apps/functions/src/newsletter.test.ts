import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NewsItem, normalizeAnalysis, sortNews, escapeHtml, sanitizeUrl, renderNewsItem } from './newsletter.js'

function makeItem(overrides: Partial<NewsItem> = {}): NewsItem {
    return {
        source: 'Billboard',
        title: 'Title',
        link: 'https://example.com/news/1',
        summary: 'Summary',
        thumbnail: 'https://example.com/img/1.jpg',
        pubDate: new Date('2025-01-01T00:00:00Z'),
        ...overrides
    }
}

test('normalizeAnalysis: 정상 응답', () => {
    assert.deepEqual(normalizeAnalysis({ isValid: true, summary: '요약입니다', interestLevel: 80 }), {
        isValid: true,
        summary: '요약입니다',
        interestLevel: 80
    })
})

test('normalizeAnalysis: 필드 누락 시 기본값', () => {
    assert.deepEqual(normalizeAnalysis({}), { isValid: false, summary: '', interestLevel: 0 })
})

test('normalizeAnalysis: interestLevel이 NaN/Infinity면 0', () => {
    assert.equal(normalizeAnalysis({ isValid: true, summary: 's', interestLevel: NaN }).interestLevel, 0)
    assert.equal(normalizeAnalysis({ isValid: true, summary: 's', interestLevel: Infinity }).interestLevel, 0)
    assert.equal(normalizeAnalysis({ isValid: true, summary: 's', interestLevel: -Infinity }).interestLevel, 0)
})

test('normalizeAnalysis: 숫자 문자열은 0', () => {
    assert.equal(normalizeAnalysis({ isValid: true, summary: 's', interestLevel: '80' }).interestLevel, 0)
})

test('normalizeAnalysis: 범위 밖 값은 0~100으로 제한', () => {
    assert.equal(normalizeAnalysis({ isValid: true, summary: 's', interestLevel: -5 }).interestLevel, 0)
    assert.equal(normalizeAnalysis({ isValid: true, summary: 's', interestLevel: 150 }).interestLevel, 100)
})

test('normalizeAnalysis: null/배열/비객체 입력도 던지지 않음', () => {
    const fallback = { isValid: false, summary: '', interestLevel: 0 }
    assert.deepEqual(normalizeAnalysis(null), fallback)
    assert.deepEqual(normalizeAnalysis([1, 2]), fallback)
    assert.deepEqual(normalizeAnalysis('문자열'), fallback)
    assert.deepEqual(normalizeAnalysis(42), fallback)
    assert.deepEqual(normalizeAnalysis(undefined), fallback)
})

test("normalizeAnalysis: isValid가 문자열 'true'나 1이면 false", () => {
    assert.equal(normalizeAnalysis({ isValid: 'true', summary: 's', interestLevel: 10 }).isValid, false)
    assert.equal(normalizeAnalysis({ isValid: 1, summary: 's', interestLevel: 10 }).isValid, false)
})

test('normalizeAnalysis: summary가 문자열이 아니면 빈 문자열', () => {
    assert.equal(normalizeAnalysis({ isValid: true, summary: 123, interestLevel: 10 }).summary, '')
})

test('sortNews: interestLevel 내림차순', () => {
    const items = [
        makeItem({ title: 'low', interestLevel: 10 }),
        makeItem({ title: 'high', interestLevel: 90 }),
        makeItem({ title: 'mid', interestLevel: 50 })
    ]
    assert.deepEqual(sortNews(items).map(i => i.title), ['high', 'mid', 'low'])
})

test('sortNews: 동점이면 pubDate 최신순', () => {
    const items = [
        makeItem({ title: 'old', interestLevel: 50, pubDate: new Date('2025-01-01T00:00:00Z') }),
        makeItem({ title: 'new', interestLevel: 50, pubDate: new Date('2025-01-03T00:00:00Z') })
    ]
    assert.deepEqual(sortNews(items).map(i => i.title), ['new', 'old'])
})

test('sortNews: undefined interestLevel은 0으로 취급', () => {
    const items = [
        makeItem({ title: 'none' }),
        makeItem({ title: 'some', interestLevel: 1 })
    ]
    assert.deepEqual(sortNews(items).map(i => i.title), ['some', 'none'])
})

test('sortNews: 입력 배열을 변경하지 않고 새 배열 반환', () => {
    const items = [
        makeItem({ title: 'a', interestLevel: 1 }),
        makeItem({ title: 'b', interestLevel: 2 })
    ]
    const snapshot = [...items]
    const result = sortNews(items)
    assert.notEqual(result, items)
    assert.deepEqual(items, snapshot)
})

test('escapeHtml: 5개 문자 이스케이프', () => {
    assert.equal(escapeHtml(`<a href="x">&'`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;')
})

test('escapeHtml: &는 한 번만 이스케이프', () => {
    assert.equal(escapeHtml('&'), '&amp;')
    assert.equal(escapeHtml('&lt;'), '&amp;lt;')
})

test('sanitizeUrl: http/https 허용', () => {
    assert.equal(sanitizeUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1')
    assert.equal(sanitizeUrl('http://example.com'), 'http://example.com/')
    assert.equal(sanitizeUrl('  https://example.com/path  '), 'https://example.com/path')
})

test('sanitizeUrl: 위험/상대 URL 거부', () => {
    assert.equal(sanitizeUrl(''), null)
    assert.equal(sanitizeUrl('   '), null)
    assert.equal(sanitizeUrl('/relative/path'), null)
    assert.equal(sanitizeUrl('news/1'), null)
    assert.equal(sanitizeUrl('//host.com/path'), null)
    assert.equal(sanitizeUrl('JaVaScRiPt:alert(1)'), null)
    assert.equal(sanitizeUrl(' javascript:alert(1)'), null)
    assert.equal(sanitizeUrl('java\nscript:alert(1)'), null)
    assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), null)
    assert.equal(sanitizeUrl('vbscript:msgbox(1)'), null)
    assert.equal(sanitizeUrl('ftp://example.com/file'), null)
    assert.equal(sanitizeUrl({ href: 'https://example.com' }), null)
    assert.equal(sanitizeUrl(undefined), null)
})

test('renderNewsItem: 정상 링크+썸네일 HTML 구조', () => {
    const html = renderNewsItem(makeItem())
    const expected = `
                <div style='margin-bottom: 40px; border-bottom: 1px solid #eee; padding-bottom: 30px;'>
                    <div style='font-size: 11px; color: #ff0050; font-weight: 800; text-transform: uppercase; margin-bottom: 8px;'>
                        Billboard
                    </div>
                    <a href='https://example.com/news/1' style='text-decoration: none; color: #111;'>
                        <img src='https://example.com/img/1.jpg' style='width: 100%; border-radius: 12px; margin-bottom: 15px; box-shadow: 0 4px 12px rgba(0,0,0,0.05);' />
                        <h3 style='margin: 0 0 12px 0; font-size: 22px; line-height: 1.3;'>Title</h3>
                    </a>
                    <p style='font-size: 16px; color: #444; line-height: 1.6; margin: 0; word-break: keep-all;'>
                        Summary
                    </p>
                </div>
            `
    assert.equal(html, expected)
})

test('renderNewsItem: source/title/summary 이스케이프', () => {
    const html = renderNewsItem(makeItem({
        source: '<b>Source</b>',
        title: '<script>alert(1)</script>',
        summary: 'A & B "C"'
    }))
    assert.ok(html.includes('&lt;b&gt;Source&lt;/b&gt;'))
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
    assert.ok(html.includes('A &amp; B &quot;C&quot;'))
    assert.ok(!html.includes('<script>'))
})

test("renderNewsItem: 속성 내 ' 포함 URL도 안전하게 렌더링", () => {
    const html = renderNewsItem(makeItem({ link: "https://example.com/?q='" }))
    // URL 직렬화가 ' 를 %27로 인코딩하고 escapeHtml까지 거치므로 속성 탈출 불가
    assert.ok(html.includes("href='https://example.com/?q=%27'"))
    assert.ok(!html.includes("href='https://example.com/?q='"))
})

test("renderNewsItem: 경로의 '와 &는 링크와 이미지 모두 이스케이프", () => {
    const url = "https://example.com/x'onerror='alert(1)?a=1&b=2"
    const html = renderNewsItem(makeItem({ link: url, thumbnail: url }))
    const escaped = 'https://example.com/x&#39;onerror=&#39;alert(1)?a=1&amp;b=2'
    assert.ok(html.includes(`<a href='${escaped}'`))
    assert.ok(html.includes(`<img src='${escaped}'`))
})

test('renderNewsItem: javascript: 링크면 <a> 없이 img/h3만 출력', () => {
    const html = renderNewsItem(makeItem({ link: 'javascript:alert(1)' }))
    assert.ok(!html.includes('<a'))
    assert.ok(html.includes('<img'))
    assert.ok(html.includes('<h3'))
})

test('renderNewsItem: 빈/잘못된 썸네일이면 <img> 없음', () => {
    assert.ok(!renderNewsItem(makeItem({ thumbnail: '' })).includes('<img'))
    assert.ok(!renderNewsItem(makeItem({ thumbnail: 'javascript:alert(1)' })).includes('<img'))
    assert.ok(!renderNewsItem(makeItem({ thumbnail: '/relative/img.jpg' })).includes('<img'))
})
