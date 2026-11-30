import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Breakdown, Cache, Snap } from '../types'

const snapAtom = atom({ plugin: 'context-bar', key: 'snap' } as const, null)
const cacheAtom = atom({ plugin: 'context-bar', key: 'cache' } as const, null)
const nowAtom = atom({ plugin: 'context-bar', key: 'now' } as const, 0)
const compactingAtom = atom({ plugin: 'context-bar', key: 'isCompacting' } as const, false)
const breakdownAtom = atom({ plugin: 'context-bar', key: 'breakdown' } as const, null)
// True for a moment after the branch is copied: the label says so.
const copiedAtom = atom({ plugin: 'context-bar', key: 'isCopied' } as const, false)
// The git branch the session's folder is on; null outside a repository.
const branchAtom = atom({ plugin: 'context-bar', key: 'branch' } as const, null)

const FIVE_MIN = 300_000
const ONE_HOUR = 3_600_000

const COPIED_COLOR = '#4caf6e'
// The band's own colour: a hovered label keeps it, no chip, and lights its
// icon and name together instead.
const BAND_BG = '#252425'

// Prompt-cache warmth, 0 to 1, shown as the bar's colour: full colour while
// at least a third of the TTL is left (20 of 60 minutes), fading to grey
// from there, all grey once it has expired. Full before the first request.
function warmthOf(cache: Cache | null, now: number): number {
  if (!cache) return 1
  const leftMs = cache.at + cache.ttlMs - now
  return Math.max(0, Math.min(1, leftMs / (cache.ttlMs / 3)))
}

// `hex` mixed toward its own grey (same lightness) as warmth falls.
function fade(hex: string, warmth: number) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  const grey = 0.3 * r + 0.59 * g + 0.11 * b
  return (
    '#' +
    [r, g, b]
      .map(c =>
        Math.round(grey + (c - grey) * warmth)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

async function refresh($: EngineInterface, withBreakdown = false) {
  const usage = await $.session.usage(withBreakdown ? { breakdown: 'summary' } : undefined)
  const snap: Snap = {
    percent: usage.context.percent ?? null,
    tokens: usage.context.tokens ?? null,
    window: usage.context.window,
    limits: usage.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })),
    costUsd: usage.cost?.usd ?? null,
  }
  await update($, snapAtom, () => snap)
  const b = usage.context.breakdown
  if (b) {
    const breakdown: Breakdown = {
      categories: b.categories.map(c => ({ name: c.name, tokens: c.tokens, kind: c.kind })),
      totalTokens: b.totalTokens,
      maxTokens: b.maxTokens,
      percentage: b.percentage,
      autoCompactThreshold: b.isAutoCompactEnabled ? (b.autoCompactThreshold ?? null) : null,
    }
    await update($, breakdownAtom, () => breakdown)
  }
  const now = await $.clock.now()
  await update($, nowAtom, () => now)
  // Asked each refresh, so a checkout made mid-session shows within 10s.
  const copy = await $.vcs.detect({ path: '.' }).catch(() => null)
  const branch = copy?.branch ?? null
  await update($, branchAtom, () => branch)
}

const K = (n: number) => (n >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : `${n}`)

// Segment colours as the desktop's own Context panel draws them.
const CATEGORY_COLORS: Record<string, string> = {
  Messages: '#4a8df8',
  'MCP tools': '#d9622b',
  'System tools': '#3a9b7a',
  'Since last update': '#8b7ff0',
}
// The tray's colours, sampled from the desktop's dark theme.

const BAR_W = 240
const BAR_H = 5
const GAP = 2.5

// The native panel's order: messages first, the buffer last.
const ORDER = [
  'Messages',
  'MCP tools',
  'System tools',
  'System prompt',
  'Skills',
  'Memory files',
  'MCP server instructions',
  'Since last update',
]
const rank = (name: string, kind: string) =>
  kind === 'buffer' ? 99 : ORDER.indexOf(name) === -1 ? 50 : ORDER.indexOf(name)

// The native panel's segmented bar: neighbouring categories of one colour
// merge into one segment (the greys), each segment softly rounded, a gap
// between, free space left as track.
function stackedBar(bd: Breakdown | null, pct: number, warmth: number) {
  const raw = bd
    ? [...bd.categories]
        .filter(c => c.kind === 'used' || c.kind === 'buffer')
        .sort((a, b) => rank(a.name, a.kind) - rank(b.name, b.kind))
        .map(c => ({
          w: (c.tokens / bd.maxTokens) * BAR_W,
          color: c.kind === 'buffer' ? '#4a4a4a' : (CATEGORY_COLORS[c.name] ?? '#9a9a9a'),
        }))
    : [{ w: (pct / 100) * BAR_W, color: '#4a8df8' }]
  const segs: { w: number; color: string }[] = []
  for (const s of raw) {
    const last = segs[segs.length - 1]
    if (last && last.color === s.color) last.w += s.w
    else segs.push({ ...s })
  }
  let x = 0
  const rects = segs
    .filter(s => s.w >= 1)
    .map(s => {
      const w = Math.max(1.5, s.w - GAP)
      const r = `<rect x="${x.toFixed(2)}" width="${w.toFixed(2)}" height="${BAR_H}" rx="1.5" fill="${fade(s.color, warmth)}"/>`
      x += s.w
      return r
    })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BAR_W}" height="${BAR_H}" viewBox="0 0 ${BAR_W} ${BAR_H}"><rect width="${BAR_W}" height="${BAR_H}" rx="${BAR_H / 2}" fill="#2c2c2c"/>${rects.join('')}</svg>`
}

// "✓ Branch copied" (or "✓ Path copied"), as an image that fades in, holds and fades out over
// COPIED_MS: Text can't animate, an Svg's own CSS can. Not a Button, so it
// draws no chip and no hover.
const COPIED_MS = 1600
function copiedNote(color: string, what: string) {
  const css =
    `text{font:12px -apple-system,system-ui,sans-serif;fill:${color};opacity:0;animation:f ${COPIED_MS}ms ease-in-out forwards}` +
    // In and out mirror each other: rise in from below, rise out above, same
    // length and easing.
    '@keyframes f{0%{opacity:0;transform:translateY(3px)}20%{opacity:1;transform:translateY(0)}80%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-3px)}}' +
    '@media (prefers-reduced-motion:reduce){text{animation:none;opacity:1}}'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="16" viewBox="0 0 120 16"><style>${css}</style><text x="8" y="12">✓ ${what} copied</text></svg>`
}

// A branch icon, in the dim label's grey: a trunk, a side branch curving
// off it, a node at each end. A Button holds only text, so it sits beside;
// it is part of the name, gone while the copied note shows.
const iconSvg = (paths: string, color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
// A branch: two ring nodes on the trunk, a third on a branch that curves in.
const BRANCH_PATHS =
  '<circle cx="6" cy="5.5" r="2.5"/><circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/>' +
  '<path d="M6 8v8"/><path d="M18 8v1.5a3.5 3.5 0 0 1-3.5 3.5H9.5A3.5 3.5 0 0 0 6 16.5"/>'
// Outside a repository the label is the folder: a rounded folder, same style.
const FOLDER_PATHS =
  '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6c.6 0 1.2.3 1.6.7L12 7h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>' +
  '<path d="M3 10h18"/>'
// The dim label's grey at rest, the full label's on hover.
const ICON_DIM = '#a3a3a3'
const ICON_LIT = '#ececec'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($, true)
    // Keeps the cache countdown and colour moving between turns.
    $.clock.every(10_000, () => refresh($))
    return result
  })

  // Main-loop requests only: a subagent's cache is its own.
  on('turn.step', async function* ($, e, next) {
    const result = yield* next(e)
    const usage = result.usage
    if (e.agentId === undefined && usage) {
      const at = await $.clock.now()
      const wrote1h = (usage.ephemeral_1h_input_tokens ?? 0) > 0
      const wrote5m = (usage.ephemeral_5m_input_tokens ?? 0) > 0
      await update($, cacheAtom, prev => ({
        at,
        ttlMs: wrote5m ? FIVE_MIN : wrote1h ? ONE_HOUR : (prev?.ttlMs ?? FIVE_MIN),
      }))
      await refresh($)
    }
    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await refresh($, true)
    return result
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    await update($, compactingAtom, () => false)
    await refresh($, true)
    return result
  })

  // Above the prompt: the branch (click copies its name) on the left; on the
  // right the native-style usage line, then a tray of Compact and the cache.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)
    const snap = await read($, snapAtom)
    const bd = await read($, breakdownAtom)
    const cache = await read($, cacheAtom)
    const now = await read($, nowAtom)
    const warmth = warmthOf(cache, now)
    const pct = bd?.percentage ?? snap?.percent ?? 0
    const total = bd?.totalTokens ?? snap?.tokens ?? 0
    const max = bd?.maxTokens ?? snap?.window ?? 0
    const isCompacting = await read($, compactingAtom)
    const isCopied = await read($, copiedAtom)
    const cwd = await $.session.cwd()
    // The branch; outside a repository, the folder's name.
    const branch = await read($, branchAtom)
    const paths = branch ? BRANCH_PATHS : FOLDER_PATHS
    const label = branch ?? cwd.split('/').filter(Boolean).pop() ?? cwd
    const { Box, Text, Svg, Button } = $.ui.resolve(e)

    // Compact as the desktop's native button (a plain one shows only on hover),
    // the bar's colour says the cache; no tray border, so the row stays low.
    const tray = { paddingLeft: 0, paddingRight: 0 } as const

    return (
      <Box flexDirection="row" alignItems="center">
        {/* The icon and the name are one control: hovering either brightens
            both; no chip, so the row keeps its height. */}
        <Box key="label" flexDirection="row" alignItems="center" gap={0.5}>
          {!isCopied && (
            <Box key="label-icon">
              <Svg alt={branch ? 'Branch' : 'Folder'} width={12} height={12} source={iconSvg(paths, ICON_DIM)} />
              {/* The lit icon, laid over the dim one and shown on hover. */}
              <Box position="absolute" top={0} left={0} display="none" hover={{ scope: 'label', display: 'flex' }}>
                <Svg alt="" width={12} height={12} source={iconSvg(paths, ICON_LIT)} />
              </Box>
            </Box>
          )}
          {isCopied ? (
            <Box key="copied">
              <Svg
                alt={`${branch ? 'Branch' : 'Path'} copied`}
                width={120}
                height={16}
                source={copiedNote(COPIED_COLOR, branch ? 'Branch' : 'Path')}
              />
            </Box>
          ) : (
            <Button
              key="branch"
              plain
              dimColor
              hover={{ scope: 'label', backgroundColor: BAND_BG, dimColor: false }}
              onPress={async () => {
                // The branch name; outside a repository, the folder's path.
                const r = await $.ui.copy({ text: branch ?? cwd, surface: e.surface })
                if (!r.isCopied) {
                  $.ui.toast(`Copy failed: ${r.reason}`)
                  return
                }
                // Said in the label itself for a moment, no toast.
                await update($, copiedAtom, () => true)
                $.clock.after(COPIED_MS, () => update($, copiedAtom, () => false))
              }}
            >
              <Text size="footnote">{label}</Text>
            </Button>
          )}
        </Box>
        <Box flexGrow={1} />
        <Box flexDirection="row" alignItems="center" gap={2}>
          {/* The native Context panel's header: "% used" and the totals on one
              line, the segmented bar under them at the same width. */}
          <Box flexDirection="column" gap={0.25}>
            <Box flexDirection="row" justifyContent="space-between" gap={3}>
              <Text size="footnote">{pct}% used</Text>
              <Text size="footnote" dimColor>
                {K(total)} / {K(max)}
              </Text>
            </Box>
            <Svg
              alt={`${pct}% of the context window used`}
              width={BAR_W}
              height={BAR_H}
              source={stackedBar(bd, pct, warmth)}
            />
          </Box>
          <Box {...tray} flexDirection="row" alignItems="center" gap={1.5}>
            <Button
              key="compact"
              label={isCompacting ? 'Compacting…' : 'Compact'}
              onPress={async () => {
                if (await read($, compactingAtom)) return
                if (e.props.isWorking) {
                  $.ui.toast('Compact runs between turns: wait for this turn to finish')
                  return
                }
                await update($, compactingAtom, () => true)
                // Not awaited: a press has 10s and /compact takes longer. The
                // session.compact hook clears the flag when it lands.
                void $.command.run({ command: 'compact' }).catch(async err => {
                  $.ui.toast(`Compact failed: ${err instanceof Error ? err.message : String(err)}`)
                  await update($, compactingAtom, () => false)
                })
              }}
            />
          </Box>
        </Box>
      </Box>
    )
  })
}
