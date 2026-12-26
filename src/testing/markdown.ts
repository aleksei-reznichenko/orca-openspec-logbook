import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Block, ListItem, Span } from '../shared/openspec'

/** Spans in short: bold text in `<b>`, italics in `<i>`, code in `<c>`. */
export function shortSpans(spans: readonly Span[]): string {
  return spans
    .map(({ text, bold, em, code }) => {
      const plain = code ? `<c>${text}</c>` : text
      const inner = em ? `<i>${plain}</i>` : plain
      return bold ? `<b>${inner}</b>` : inner
    })
    .join('')
}

/** An item in short: its text, or an array of its text and what is under it. */
const shortItem = ({ spans, under }: ListItem): unknown =>
  under.length === 0
    ? shortSpans(spans)
    : [shortSpans(spans), ...under.map(shortBlock)]

/**
 * A block in short: `text: …`, `heading: …`, `{ list }`, with the `start` of a numbered one, `{ code }` with its language,
 * or `{ markdown }` with its items where it is a list.
 */
export function shortBlock(block: Block): unknown {
  if (block.kind === 'list')
    return {
      list: block.items.map(shortItem),
      ...(block.start === undefined ? {} : { start: block.start }),
    }
  if (block.kind === 'code')
    return {
      code: block.content,
      ...(block.language === undefined ? {} : { language: block.language }),
    }
  if (block.kind !== 'markdown')
    return `${block.kind}: ${shortSpans(block.spans)}`
  return block.items === undefined
    ? { markdown: block.content }
    : { markdown: block.content, items: block.items }
}

/** The folder of this repository's changes. */
const changesDir = fileURLToPath(
  new URL('../../openspec/changes/', import.meta.url)
)

/** This repository's changes, archived and active, that have a `file`, such as `proposal.md`: each one's name and that file's text. */
export function ownFiles(file: string): { name: string; text: string }[] {
  const entries = (dir: string) =>
    readdirSync(`${changesDir}${dir}`, { withFileTypes: true })
  return ['archive/', '']
    .flatMap((dir) =>
      entries(dir).flatMap((entry) =>
        entry.isDirectory() ? [`${dir}${entry.name}`] : []
      )
    )
    .filter((name) => entries(name).some((entry) => entry.name === file))
    .map((name) => ({
      name,
      text: readFileSync(`${changesDir}${name}/${file}`, 'utf8'),
    }))
}

/** The words of a text, without the signs of Markdown. */
export const wordsOf = (text: string) => text.match(/[\p{L}\p{N}]+/gu) ?? []

/** All the text of some blocks, in order, with the numbers of a numbered list and the language of a code block. */
export function allText(blocks: readonly Block[]): string {
  return blocks
    .map((block) => {
      if (block.kind === 'markdown') return block.content
      if (block.kind === 'code')
        return `${block.language ?? ''}\n${block.content}`
      if (block.kind !== 'list')
        return block.spans.map((span) => span.text).join('')
      const { items, start } = block
      return items
        .map((item, i) => {
          const text = allText([
            { kind: 'text', spans: item.spans },
            ...item.under,
          ])
          return start === undefined ? text : `${start + i}. ${text}`
        })
        .join('\n')
    })
    .join('\n')
}
