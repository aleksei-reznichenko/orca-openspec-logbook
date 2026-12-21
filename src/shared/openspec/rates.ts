/**
 * The prices a change's cost is worked out with, by `pnpm run timing` and by the worker for the panel's Time
 * view: dollars per million tokens, by model, for input (`in`), output (`out`, thinking included), tokens
 * read from the cache (`read`) and tokens written to the 5-minute and the 1-hour cache (`w5m`, `w1h`). The
 * cost is the API's price for the tokens a log's lines record, so the report shows it with "~": it leaves out what
 * isn't tokens, such as web searches, and the requests the lines don't record, such as subagents', and it
 * is no bill on a subscription. `scripts/openspec-timing.mjs` imports this file by Node's type stripping,
 * so it stays erasable TypeScript that imports nothing.
 *
 * A model gets a row only once a finished session's own total confirms it. Claude Code writes that total
 * near the end of a session's transcript (~/.claude/projects/<folder>/<session>.jsonl), in an entry of type
 * "cost-state": `modelUsage.<model>` holds the session's `inputTokens`, `outputTokens`,
 * `cacheReadInputTokens`, `cacheCreationEphemeral5mInputTokens` and `cacheCreationEphemeral1hInputTokens`,
 * and their `costUSD`. A row is confirmed when those five totals at its rates give that `costUSD` to the
 * cent, in a session without web searches. Fable 5.2 and Opus 5.5 were on 2026-12-19, in every finished
 * session here that used the model, and Opus 5.6 on 2026-12-21, in the one there was. That one wrote nothing to
 * the 5-minute cache, so the price of that is only the published one. Requests in fast mode have no row: no
 * session has confirmed their price.
 */

/** A model's prices: dollars per million tokens of each kind. */
export type Rate = { in: number; out: number; read: number; w5m: number; w1h: number }

export const rates: Readonly<Record<string, Rate>> = {
  'claude-fable-5-2': { in: 8, out: 40, read: 0.2, w5m: 10, w1h: 16 },
  'claude-opus-5-5': { in: 4, out: 20, read: 0.2, w5m: 5, w1h: 8 },
  'claude-opus-5-6': { in: 4, out: 20, read: 0.2, w5m: 5, w1h: 8 },
}

/** What a priced row holds: its model, whether it ran in fast mode, and its tokens by kind. */
export type PricedRow = { model: string; fast?: true | boolean } & { [kind in keyof Rate]?: number }

/**
 * The price in dollars of the tokens in `rows`, a line's `use` rows or sums of them. Nothing when the
 * table can't price one of them: its model has no row, or its requests ran in fast mode.
 */
export function costOf(rows: readonly PricedRow[]): number | undefined {
  let dollars = 0
  for (const row of rows) {
    const rate = row.fast ? undefined : rates[row.model]
    if (!rate) return undefined
    for (const kind of Object.keys(rate) as (keyof Rate)[]) dollars += ((row[kind] ?? 0) * rate[kind]) / 1e6
  }
  return dollars
}
