import { Box } from 'orca'
import { assert, mount, test } from 'orca/testing'
import { boxes, nodes } from '../../testing'
import { countBadge, countWords, progressPercent, shareBadge } from './progress'

test('fills a progress line to the rounded share, but only an empty count shows none and only a full one all', () => {
  assert.deepEqual(
    [progressPercent(2, 6), progressPercent(4, 6), progressPercent(2, 11)],
    [33, 67, 18]
  )
  assert.deepEqual([progressPercent(0, 4), progressPercent(4, 4)], [0, 100])
  assert.equal(progressPercent(1, 300), 1, 'a checked task always shows')
  assert.equal(progressPercent(299, 300), 99, 'an unchecked task always shows')
})

/** What a share badge draws: its text, and its line's fill and name, or `empty` for an empty track. */
async function badge(
  props: Parameters<typeof shareBadge>[0]
): Promise<{ text?: string; line?: unknown }> {
  const view = await mount(() => <Box>{shareBadge(props)}</Box>)
  const progress = view.find({ type: 'Progress' })
  const box = view.find({ testId: props.key })
  assert.ok(box, 'the badge shows')
  const line = progress
    ? { value: progress.props.value, label: progress.props.label }
    : view
          .findAll({ type: 'Box' })
          .some((part) => part.props.background === 'muted')
      ? 'empty'
      : undefined
  return { text: view.find({ type: 'Text' })?.text, line }
}

test('draws an amount with a line filled to its share and named for screen readers', async () => {
  assert.deepEqual(
    await badge({
      key: 'b',
      text: '24m',
      share: 0.75,
      label: '75% of the busy time',
    }),
    {
      text: '24m',
      line: { value: 75, label: '75% of the busy time' },
    }
  )
})

test("fills a tiny share's line a little, a nearly whole one not all, and none for nothing", async () => {
  assert.deepEqual(
    (await badge({ key: 'b', text: '4s', share: 0.0005, label: 'x' })).line,
    { value: 1, label: 'x' }
  )
  assert.deepEqual(
    (await badge({ key: 'b', text: '2h', share: 0.999, label: 'x' })).line,
    { value: 99, label: 'x' }
  )
  assert.equal(
    (await badge({ key: 'b', text: '0s', share: 0, label: 'x' })).line,
    'empty'
  )
})

test("draws the text alone without a share, keeping the line's place empty", async () => {
  assert.deepEqual(await badge({ key: 'b', text: 'with 1.2' }), {
    text: 'with 1.2',
    line: undefined,
  })
})

test('draws an amount in the colors of a count that is done, or of one with tasks left, and else muted beside the accent', async () => {
  /** The text's tone, or "muted", and the tones of the strips that fill the line. */
  const colors = async (tone?: 'success' | 'warning') => {
    const view = await mount(() => (
      <Box>
        {shareBadge({ key: 'b', text: '24m', share: 0.75, label: 'x', tone })}
      </Box>
    ))
    const words = view.find({ type: 'Text' })?.props
    const strips = nodes(view).filter(({ props }) => props?.border)
    return [
      words?.tone ?? (words?.muted ? 'muted' : 'plain'),
      ...new Set(strips.map(({ props }) => props?.border)),
    ]
  }
  assert.deepEqual(await colors('success'), ['success', 'accent'])
  assert.deepEqual(await colors('warning'), ['warning', 'warning'])
  assert.deepEqual(await colors(), ['muted', 'accent'])
})

test('writes a count as a row does: both numbers while some are checked, else the total', () => {
  assert.deepEqual(
    [countWords(2, 11), countWords(0, 4), countWords(16, 16)],
    ['2/11', '4', '16']
  )
})

test("names a count's line by its tasks, as before", async () => {
  const view = await mount(() => (
    <Box>{countBadge({ key: 'c', checked: 2, total: 4 })}</Box>
  ))
  assert.equal(
    view.find({ type: 'Progress' })?.props.label,
    '2 of 4 tasks done'
  )
})

test('draws a line 5px tall, filled by strips as wide as its share, yellow until it is full', async () => {
  /** The box of a count's line and, when it holds a Progress, the strips after it. */
  const line = async (checked: number) => {
    const view = await mount(() => (
      <Box>{countBadge({ key: 'c', checked, total: 4 })}</Box>
    ))
    const [, box] = boxes(nodes(view).find(({ key }) => key === 'c')?.children)
    const { width, height, radius, background, justify, scroll } =
      box?.props ?? {}
    return {
      track: [width, height, radius, background],
      // What Progress takes past the line's 5px has to go past its top, where nothing scrolls to it.
      clips: [justify, scroll],
      strips: boxes(box?.children)
        .slice(1)
        .map(({ props }) => [props?.width, props?.height, props?.border]),
    }
  }
  const track = [24, 5, 'full', 'muted']
  const strips = (width: string, tone: string) =>
    Array.from({ length: 5 }, () => [width, 0, tone])
  assert.deepEqual(await line(0), {
    track,
    clips: [undefined, undefined],
    strips: [],
  })
  assert.deepEqual(await line(1), {
    track,
    clips: ['end', 'x'],
    strips: strips('25%', 'warning'),
  })
  assert.deepEqual(await line(4), {
    track,
    clips: ['end', 'x'],
    strips: strips('100%', 'accent'),
  })
})
