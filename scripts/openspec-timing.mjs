// Reports the agent's time on OpenSpec changes from the timing.jsonl logs that the hook in
// .claude/hooks/openspec-timing.mjs writes. For each change: its busy time (from a prompt to the end of
// the agent's turn) and wall-clock time by phase, and within a phase the busy time up to each artifact
// written (outside apply and verify) or each task ticked. Ticks are the only task boundaries: tasks ticked
// in one edit share the time.
// Usage: npm run timing [-- <part of a change's name>]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const changesDir = join(process.cwd(), 'openspec', 'changes')
const filter = process.argv[2]
const names = [
  ...folders(changesDir).filter((name) => name !== 'archive'),
  ...folders(join(changesDir, 'archive')).map((name) => `archive/${name}`),
].filter((name) => existsSync(join(changesDir, name, 'timing.jsonl')) && (!filter || name.includes(filter)))

if (names.length === 0) {
  process.stdout.write(`No timing.jsonl${filter ? ` for a change matching "${filter}"` : ''} in ${changesDir}\n`)
}
process.stdout.write(names.map(report).join('\n'))

function report(name) {
  const events = readFileSync(join(changesDir, name, 'timing.jsonl'), 'utf8')
    .split('\n')
    .flatMap((line) => {
      try {
        const event = line ? JSON.parse(line) : undefined
        return event ? [{ ...event, at: Date.parse(event.t) }] : []
      } catch {
        return []
      }
    })
    .sort((a, b) => a.at - b.at)
  const turns = busyIntervals(events)
  const busy = (from, to) =>
    turns.reduce((sum, [start, end]) => sum + Math.max(0, Math.min(to, end) - Math.max(from, start)), 0)
  const first = events[0].at
  const last = events.at(-1).at
  const titles = taskTitles(join(changesDir, name, 'tasks.md'))

  // Phases in the order they first start; each sums its spans, a span lasting until the next phase starts.
  const phases = new Map()
  const span = (phase, from) => {
    if (!phases.has(phase)) phases.set(phase, { busy: 0, wall: 0, items: new Map() })
    return { phase: phases.get(phase), name: phase, from }
  }
  const close = (current, to) => {
    current.phase.busy += busy(current.from, to)
    current.phase.wall += to - current.from
  }
  let current = span('(no phase)', first)
  let segment = first
  let tick
  for (const event of events) {
    if (event.e === 'phase') {
      close(current, event.at)
      current = span(event.phase, event.at)
      segment = event.at
      continue
    }
    const isTask = event.e === 'task' && event.done
    const isArtifact = event.e === 'artifact' && current.name !== 'apply' && current.name !== 'verify'
    if (!isTask && !isArtifact) continue
    const label = isTask ? `${event.id} ${titles.get(event.id) ?? ''}`.trim() : `${event.file} (${event.op})`
    const item = current.phase.items.get(label) ?? { ms: 0, with: undefined }
    item.ms += busy(segment, event.at)
    if (isTask && item.ms === 0 && tick?.at === event.at) item.with = tick.id
    current.phase.items.set(label, item)
    if (isTask) tick = event
    segment = event.at
  }
  close(current, last)
  if (phases.get('(no phase)')?.wall === 0) phases.delete('(no phase)')

  const sessions = new Set(events.map((event) => event.s)).size
  const lines = [
    name,
    `  ${sessions} session${sessions === 1 ? '' : 's'} · busy ${duration(busy(first, last))} · ${time(first)} → ${time(last)} (${duration(last - first)} wall)`,
    `  ${'phase'.padEnd(52)}${'busy'.padStart(9)}${'wall'.padStart(10)}`,
  ]
  for (const [phase, { busy: phaseBusy, wall, items }] of phases) {
    lines.push(`  ${phase.padEnd(52)}${duration(phaseBusy).padStart(9)}${duration(wall).padStart(10)}`)
    let rest = phaseBusy
    for (const [label, { ms, with: shared }] of items) {
      rest -= ms
      const shown = label.length > 48 ? `${label.slice(0, 47)}…` : label
      lines.push(`      ${shown.padEnd(48)}${(shared ? `with ${shared}` : duration(ms)).padStart(9)}`)
    }
    if (items.size > 0 && rest >= 1000)
      lines.push(`      ${'after the last of these'.padEnd(48)}${duration(rest).padStart(9)}`)
  }
  return `${lines.join('\n')}\n`
}

/** The agent's busy time as merged [start, end] ranges: each turn runs from its prompt to its session's last event before the next prompt. */
function busyIntervals(events) {
  const ranges = []
  const open = new Map()
  for (const event of events) {
    if (event.e === 'prompt') {
      open.set(event.s, [event.at, event.at])
      ranges.push(open.get(event.s))
    } else if (open.has(event.s)) {
      open.get(event.s)[1] = event.at
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  const merged = []
  for (const [start, end] of ranges) {
    const previous = merged.at(-1)
    if (previous && start <= previous[1]) previous[1] = Math.max(previous[1], end)
    else merged.push([start, end])
  }
  return merged
}

function taskTitles(path) {
  const text = existsSync(path) ? readFileSync(path, 'utf8') : ''
  return new Map([...text.matchAll(/^\s*- \[[ xX]\] (\d+(?:\.\d+)*)\s+(.*)$/gm)].map((match) => [match[1], match[2]]))
}

function folders(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
}

function duration(ms) {
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  if (seconds < 600) return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`
  return `${Math.floor(seconds / 3600)}h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}m`
}

function time(ms) {
  return new Date(ms).toLocaleString('sv-SE').slice(0, 16)
}
