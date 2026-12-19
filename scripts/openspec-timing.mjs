// Reports the agent's time on OpenSpec changes from the timing.jsonl logs that the hook in
// .claude/hooks/openspec-timing.mjs writes. For each change: its busy time (from a prompt to the end of
// the agent's turn) and wall-clock time by phase, and within a phase the busy time up to each artifact
// written (outside apply and verify) or each task ticked. Ticks are the only task boundaries: tasks ticked
// in one edit share the time.
// Usage: npm run timing [-- <part of a change's name>]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { busyIntervals, formatDuration as duration, readTimingLog } from '../src/shared/openspec/timing.ts'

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
  const events = readTimingLog(readFileSync(join(changesDir, name, 'timing.jsonl'), 'utf8'))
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

function time(ms) {
  return new Date(ms).toLocaleString('sv-SE').slice(0, 16)
}
