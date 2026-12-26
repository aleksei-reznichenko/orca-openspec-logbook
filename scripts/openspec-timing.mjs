// Reports the agent's time and usage on OpenSpec changes from the timing.jsonl logs that the hook in
// claude-plugin/hooks/openspec-timing.mjs writes. For each change: its busy time, the working time its lines
// record (a line that records none counts by the clock: the time since its session's previous line, and
// the report says how many it counted so), its requests and output tokens by model and effort, and its
// wall-clock time by phase, and within a phase the busy time up to each artifact written (outside apply
// and verify) or each task ticked. Ticks are the only task boundaries: tasks ticked in one edit share the
// time. Each of these also gets a cost, the price of its lines' tokens by the table in src/shared/openspec/rates.ts:
// nothing where the table can't price a request.
// Usage: pnpm run timing [<part of a change's name>]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { costOf } from '../src/shared/openspec/rates.ts'
import {
  formatDuration as duration,
  readTimingLog,
  timingBreakdown,
} from '../src/shared/openspec/timing.ts'

const changesDir = join(process.cwd(), 'openspec', 'changes')
const filter = process.argv[2]
const names = [
  ...folders(changesDir).filter((name) => name !== 'archive'),
  ...folders(join(changesDir, 'archive')).map((name) => `archive/${name}`),
].filter(
  (name) =>
    existsSync(join(changesDir, name, 'timing.jsonl'))
    && (!filter || name.includes(filter))
)

if (names.length === 0) {
  process.stdout.write(
    `No timing.jsonl${filter ? ` for a change matching "${filter}"` : ''} in ${changesDir}\n`
  )
}
process.stdout.write(names.map(report).join('\n'))

function report(name) {
  const events = readTimingLog(
    readFileSync(join(changesDir, name, 'timing.jsonl'), 'utf8')
  )
  // The split by phase and item, with each part's usage and cost, is timingBreakdown(), which the panel's
  // Time view shares.
  const breakdown = timingBreakdown(events, costOf)
  const first = events[0].at
  const last = events.at(-1).at
  const titles = taskTitles(join(changesDir, name, 'tasks.md'))
  const sessions = new Set(events.map((event) => event.s)).size
  const byClock = events.filter((event) => event.ms === undefined).length
  // The cost column shows only for a change with a request the table can price.
  const priced = breakdown.anyPriced
  const cost = (part) => (priced ? dollars(part.cost) : '')
  // An item's row has no wall time: its cost goes under the phases'.
  const itemRow = ({ label, busy, spent = '' }) =>
    `      ${label.padEnd(48)}${busy.padStart(9)}${spent ? spent.padStart(20) : ''}`
  const lines = [
    name,
    `  ${sessions} session${sessions === 1 ? '' : 's'} · busy ${duration(breakdown.ms)} · ${time(first)} → ${time(last)} (${duration(last - first)} wall)`,
    ...breakdown.use.map((row) => `  ${usage(row)}`),
    ...(byClock > 0
      ? [
          `  ${byClock} of ${events.length} lines record no amounts: counted by the clock, with no usage`,
        ]
      : []),
    `  ${'phase'.padEnd(52)}${'busy'.padStart(9)}${'wall'.padStart(10)}${priced ? 'cost'.padStart(10) : ''}`,
  ]
  for (const phase of breakdown.phases) {
    const spent = cost(phase)
    lines.push(
      `  ${(phase.phase ?? '(no phase)').padEnd(52)}${duration(phase.ms).padStart(9)}${duration(phase.wallMs).padStart(10)}${spent ? spent.padStart(10) : ''}`
    )
    for (const item of phase.items) {
      const label =
        item.kind === 'task'
          ? `${item.id} ${titles.get(item.id) ?? ''}`.trim()
          : item.kind === 'artifact'
            ? `${item.file} (${item.op})`
            : 'after the last of these'
      const shown = label.length > 48 ? `${label.slice(0, 47)}…` : label
      // Tasks ticked in one edit share the time and the usage: the first of them shows both.
      lines.push(
        item.kind === 'task' && item.with
          ? itemRow({ label: shown, busy: `with ${item.with}` })
          : itemRow({
              label: shown,
              busy: duration(item.ms),
              spent: cost(item),
            })
      )
    }
  }
  return `${lines.join('\n')}\n`
}

/** A change's usage on one model at one effort: "claude-opus-5-5 high · 137 requests · … · ~$9.43". */
function usage(row) {
  const thinking =
    row.think > 0
      ? ` (${Math.round((100 * row.think) / row.out)}% thinking)`
      : ''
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
  return new Map(
    [...text.matchAll(/^\s*- \[[ xX]\] (\d+(?:\.\d+)*)\s+(.*)$/gm)].map(
      (match) => [match[1], match[2]]
    )
  )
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
