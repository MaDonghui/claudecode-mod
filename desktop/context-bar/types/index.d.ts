export type Limit = { kind: string; percentUsed: number; resetsAt?: string }
export type Category = { name: string; tokens: number; kind: 'used' | 'free' | 'buffer' | 'deferred' }
export type Breakdown = {
  categories: Category[]
  totalTokens: number
  maxTokens: number
  percentage: number
  autoCompactThreshold: number | null
}
export type Snap = {
  percent: number | null
  tokens: number | null
  window: number
  limits: Limit[]
  costUsd: number | null
}
export type Cache = { at: number; ttlMs: number }

declare module 'claude-code' {
  interface PluginState {
    'context-bar': { snap: Snap | null; cache: Cache | null; now: number; breakdown: Breakdown | null; isCompacting: boolean; isCopied: boolean; branch: string | null }
  }
}
