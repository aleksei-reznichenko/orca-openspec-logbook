// Reports the agent's time and usage on OpenSpec changes from the timing.jsonl logs that the hook in
// .claude/hooks/openspec-timing.mjs writes. For each change: its busy time, the working time its lines
// record (a line that records none counts by the clock: the time since its session's previous line, and
// the report says how many it counted so), its requests and output tokens by model and effort, and its
// wall-clock time by phase, and within a phase the busy time up to each artifact written (outside apply
// and verify) or each task ticked. Ticks are the only task boundaries: tasks ticked in one edit share the
// time. Each of these also gets a cost, the price of its lines' tokens by the table in openspec-rates.mjs:
// nothing where the table can't price a request.
// Usage: npm run timing [-- <part of a change's name>]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { formatDuration as duration, itemEnds, readTimingLog, workingTimes } from '../src/shared/openspec/timing.ts'
import { costOf } from './openspec-rates.mjs'

const changesDir = join(process.cwd(), 'openspec', 'changes')
const filter = process.argv[2]
const names = [
  ...folders(changesDir).filter((name) => name !== 'archive'),
  ...folders(join(changesDir, 'archive')).map((name) => `archive/${name}`),
].filter((name) => existsSync(join(changesDir, name, 'timing.jsonl')) && (!filter || name.includes(filter)))
// The counts of a line's `use` row: requests, then tokens by kind.
const counts = ['req', 'in', 'out', 'think', 'read', 'w5m', 'w1h']

if (names.length === 0) {
  process.stdout.write(`No timing.jsonl${filter ? ` for a change matching "${filter}"` : ''} in ${changesDir}\n`)
}
process.stdout.write(names.map(report).join('\n'))

function report(name) {
  const events = readTimingLog(readFileSync(join(changesDir, name, 'timing.jsonl'), 'utf8'))
  const worked = workingTimes(events)
  const first = events[0].at
  const last = events.at(-1).at
  const titles = taskTitles(join(changesDir, name, 'tasks.md'))

  // Phases in the order they first start. A line counts what came before it, so a phase gets the lines
  // after its phase line, up to and including the next phase line; its wall time runs between the two.
  const phases = new Map()
  const span = (phase, from) => {
    if (!phases.has(phase)) phases.set(phase, { busy: 0, wall: 0, use: new Map(), items: new Map() })
    return { phase: phases.get(phase), name: phase, from }
  }
  let current = span('(no phase)', first)
  // An item gets the working time and the usage of its lines: those since the item before it, and its own.
  // The split is itemEnds(), which the panel's task times share.
  const ends = itemEnds(events)
  let tick
  const total = new Map()
  for (const [n, event] of events.entries()) {
    current.phase.busy += worked[n]
    addUse(current.phase.use, event.use)
    addUse(total, event.use)
    if (event.e === 'phase') {
      current.phase.wall += event.at - current.from
      current = span(event.phase, event.at)
      continue
    }
    const end = ends[n]
    if (!end) continue
    const isTask = end.e === 'task'
    const label = isTask ? `${end.id} ${titles.get(end.id) ?? ''}`.trim() : `${end.file} (${end.op})`
    const item = current.phase.items.get(label) ?? { ms: 0, use: new Map(), with: undefined }
    item.ms += worked[n]
    addUse(item.use, event.use)
    current.phase.items.set(label, item)
    // The rest is for the line that ends the item, a tick: one in the same edit as the tick before it shares its row.
    if (end !== event || !isTask) continue
    if (item.ms === 0 && tick?.at === event.at) item.with = tick.id
    tick = event
  }
  current.phase.wall += last - current.from
  if (phases.get('(no phase)')?.wall === 0) phases.delete('(no phase)')
  const busy = worked.reduce((sum, ms) => sum + ms, 0)

  const sessions = new Set(events.map((event) => event.s)).size
  const byClock = events.filter((event) => event.ms === undefined).length
  // The cost column shows only for a change with a request the table can price.
  const priced = [...total.values()].some((row) => costOf([row]) !== undefined)
  const cost = (use) => (priced ? dollars(costOf([...use.values()])) : '')
  // An item's row has no wall time: its cost goes under the phases'.
  const itemRow = ({ label, busy, use }) => {
    const spent = use ? cost(use) : ''
    return `      ${label.padEnd(48)}${busy.padStart(9)}${spent ? spent.padStart(20) : ''}`
  }
  const lines = [
    name,
    `  ${sessions} session${sessions === 1 ? '' : 's'} · busy ${duration(busy)} · ${time(first)} → ${time(last)} (${duration(last - first)} wall)`,
    ...[...total.values()].map((row) => `  ${usage(row)}`),
    ...(byClock > 0
      ? [`  ${byClock} of ${events.length} lines record no amounts: counted by the clock, with no usage`]
      : []),
    `  ${'phase'.padEnd(52)}${'busy'.padStart(9)}${'wall'.padStart(10)}${priced ? 'cost'.padStart(10) : ''}`,
  ]
  for (const [phase, { busy: phaseBusy, wall, use, items }] of phases) {
    const spent = cost(use)
    lines.push(
      `  ${phase.padEnd(52)}${duration(phaseBusy).padStart(9)}${duration(wall).padStart(10)}${spent ? spent.padStart(10) : ''}`
    )
    let rest = phaseBusy
    const restUse = new Map(use)
    for (const [label, { ms, use: itemUse, with: shared }] of items) {
      rest -= ms
      for (const [key, row] of itemUse) {
        const left = minus(restUse.get(key), row)
        if (left.req > 0) restUse.set(key, left)
        else restUse.delete(key)
      }
      const shown = label.length > 48 ? `${label.slice(0, 47)}…` : label
      // Tasks ticked in one edit share the time and the usage: the first of them shows both.
      lines.push(
        shared
          ? itemRow({ label: shown, busy: `with ${shared}` })
          : itemRow({ label: shown, busy: duration(ms), use: itemUse })
      )
    }
    if (items.size > 0 && rest >= 1000)
      lines.push(itemRow({ label: 'after the last of these', busy: duration(rest), use: restUse }))
  }
  return `${lines.join('\n')}\n`
}

/** Adds the `use` rows of a line, or of a sum of lines, to `sum`: a map of rows by model, effort and speed. */
function addUse(sum, rows = []) {
  for (const row of rows) {
    const key = `${row.model} ${row.effort ?? ''} ${row.fast ? 'fast' : ''}`
    const into = sum.get(key) ?? { model: row.model, effort: row.effort, fast: row.fast }
    for (const count of counts) into[count] = (into[count] ?? 0) + (row[count] ?? 0)
    sum.set(key, into)
  }
}

/** The row `from` less the counts of `row`, which was added to it. */
function minus(from, row) {
  return { ...from, ...Object.fromEntries(counts.map((count) => [count, from[count] - row[count]])) }
}

/** A change's usage on one model at one effort: "claude-opus-5-5 high · 137 requests · … · ~$9.43". */
function usage(row) {
  const thinking = row.think > 0 ? ` (${Math.round((100 * row.think) / row.out)}% thinking)` : ''
  return [
    [row.model, row.effort, row.fast ? 'fast' : ''].filter(Boolean).join(' '),
    `${number(row.req)} request${row.req === 1 ? '' : 's'}`,
    `${number(row.out)} output tokens${thinking}`,
    dollars(costOf([row])),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** A cost as the report writes it, "~$9.43": nothing for a cost the table couldn't work out. */
function dollars(cost) {
  return cost === undefined ? '' : `~$${cost.toFixed(2)}`
}

function number(count) {
  return count.toLocaleString('en-US')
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
