import type { Dict } from '@/core/types/types'

export type BookCoverTone = 'sage' | 'ochre' | 'slate' | 'clay' | 'neutral'

const SYSTEM_TONES: Record<string, BookCoverTone> = {
  wordCollect: 'ochre',
  wordWrong: 'clay',
  wordKnown: 'slate',
  articleCollect: 'slate',
}

const SYSTEM_LABELS: Record<string, string> = {
  wordCollect: 'COLLECT',
  wordWrong: 'WRONG',
  wordKnown: 'KNOWN',
  articleCollect: 'SAVED',
}

const TONE_KEYS: BookCoverTone[] = ['ochre', 'slate', 'clay', 'neutral', 'sage']

function bookIdentity(item?: Partial<Dict> | null): string[] {
  if (!item) return []
  return [item.id, item.enName]
    .filter(value => value !== undefined && value !== null && value !== '')
    .map(String)
}

export function isSameBookIdentity(a?: Partial<Dict> | null, b?: Partial<Dict> | null): boolean {
  const idsA = bookIdentity(a)
  if (!idsA.length) return false
  const idsB = bookIdentity(b)
  return idsA.some(id => idsB.includes(id))
}

export function getBookProgress(item?: Partial<Dict> | null): number {
  const total = Number(item?.length) || 0
  if (total <= 0) return 0
  if (item?.complete) return 100
  const value = Number((((Number(item?.lastLearnIndex) || 0) / total) * 100).toFixed())
  return Math.min(100, Math.max(0, value))
}

export function getBookCoverTone(item?: Partial<Dict> | null, isActive = false): BookCoverTone {
  if (isActive) return 'sage'
  const identity = String(item?.enName ?? item?.id ?? '')
  if (SYSTEM_TONES[identity]) return SYSTEM_TONES[identity]
  const seed = String(item?.id ?? item?.enName ?? item?.name ?? '')
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return TONE_KEYS[hash % TONE_KEYS.length]
}

export function getBookCoverLabel(item?: Partial<Dict> | null): string {
  if (!item) return 'WORDS'
  const identity = String(item.enName ?? item.id ?? '')
  if (SYSTEM_LABELS[identity]) return SYSTEM_LABELS[identity]
  if (item.system) return 'SELF'
  if (item.custom) return 'CUSTOM'
  const raw = item.enName || item.category || ''
  return raw.toUpperCase().replace(/[-_]+/g, ' ').slice(0, 10) || 'WORDS'
}
