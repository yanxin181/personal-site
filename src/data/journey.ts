import { marked } from 'marked'
import DOMPurify from 'dompurify'

export type JourneyType = '作品' | '技术博客' | '随想'
export interface JourneyEntry { slug: string; title: string; type: JourneyType; summary: string; tags: string[]; cover?: string; coverNote?: string; date?: string; html: string }
const files = import.meta.glob('../content/journey/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>

function readEntry(path: string, raw: string): JourneyEntry {
  const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/)
  if (!match) throw new Error(`记录缺少元信息：${path}`)
  const fields: Record<string, unknown> = {}
  for (const line of match[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    const split = line.indexOf(':')
    if (split < 1) throw new Error(`无法读取记录元信息：${path}`)
    const key = line.slice(0, split).trim(), value = line.slice(split + 1).trim()
    try { fields[key] = JSON.parse(value) } catch { fields[key] = value }
  }
  if (typeof fields.title !== 'string' || typeof fields.summary !== 'string' || !['作品', '技术博客', '随想'].includes(String(fields.type)) || !Array.isArray(fields.tags) || !fields.tags.every(tag => typeof tag === 'string')) throw new Error(`记录元信息不完整：${path}`)
  const slug = path.split('/').pop()!.replace(/\.md$/, '')
  // Local Markdown is sanitized before rendering; raw HTML and unsafe URLs must
  // not become executable markup in a published article.
  const html = DOMPurify.sanitize(marked.parse(match[2]!, { async: false }))
  return { slug, title: fields.title, type: fields.type as JourneyType, summary: fields.summary, tags: fields.tags as string[],
    cover: typeof fields.cover === 'string' && fields.cover.startsWith('/') && !fields.cover.startsWith('//') ? fields.cover : undefined,
    coverNote: typeof fields.coverNote === 'string' ? fields.coverNote : undefined, date: typeof fields.date === 'string' ? fields.date : undefined, html }
}

export const journeyEntries = Object.entries(files).map(([path, raw]) => readEntry(path, raw))
  .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.title.localeCompare(b.title, 'zh-CN'))
