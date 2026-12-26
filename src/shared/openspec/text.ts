/**
 * How many characters of a text that a person or an agent writes in a line or two, a change's goal or a workspace's
 * note, the panel gets at most: almost four times what agents are told to write for a goal. Orca refuses a layout
 * with a text over 16,384, and keeps the last one, so a longer text would stop the panel from updating.
 */
const TEXT_LIMIT = 300

/** `text`, cut to `TEXT_LIMIT` characters, the last an ellipsis, when it is longer. */
export function shortened(text: string): string {
  // By code points, so the cut doesn't part the two halves of an emoji.
  const characters = [...text]
  return characters.length <= TEXT_LIMIT
    ? text
    : `${characters
        .slice(0, TEXT_LIMIT - 1)
        .join('')
        .trimEnd()}…`
}
