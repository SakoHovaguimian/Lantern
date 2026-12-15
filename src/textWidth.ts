// Handle SGR colors and OSC 8 source links emitted by the logger. Decorations
// never count toward cell width and must not bleed into adjacent table cells.
const decorations = /(\x1b\[[\d;]*m|\x1b\]8;[^\x07\x1b]*(?:\x07|\x1b\\))/g
const asciiText = /^[\x20-\x7e]*$/
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })
const wideCharacter = /[\u1100-\u115f\u2329\u232a\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff01-\uff60\uffe0-\uffe6\u{16fe0}-\u{18dff}\u{1aff0}-\u{1b2ff}\u{20000}-\u{3ffff}]/u
const reset = '\x1b[0m'
const closeLink = '\x1b]8;;\x1b\\'

// **************************************
// MARK: - GRAPHEME WIDTH
// **************************************

function graphemeWidth(value: string): number {

    if (/^[\p{Mark}\p{Control}\p{Format}]+$/u.test(value)) {
        return 0
    }

    const isWide = wideCharacter.test(value) || /\p{Emoji_Presentation}|\ufe0f|\u20e3/u.test(value)
    return isWide ? 2 : 1

}

// **************************************
// MARK: - VISIBLE WIDTH
// **************************************

export function textWidth(value: string): number {

    const text = value.replace(decorations, '')

    if (asciiText.test(text)) {
        return text.length
    }

    let cells = 0

    for (const { segment } of graphemes.segment(text)) {
        cells += graphemeWidth(segment)
    }

    return cells

}

// **************************************
// MARK: - WRAP DECORATED TEXT
// **************************************

export function wrapText(
    value: string,
    width: number,
    mode: 'wrap' | 'clip' = 'wrap'
): string[] {

    const limit = Math.max(1, Math.floor(width))
    const text = value.replaceAll('\t', '    ')

    if (!text.includes('\n') && textWidth(text) <= limit) {
        return [text]
    }

    const lines: string[] = []
    let content = ''
    let cells = 0
    let color = ''
    let link = ''
    let wordBoundary = false

    function endLine() {

        lines.push(content + (link ? closeLink : '') + (color ? reset : ''))
        content = color + link
        cells = 0
        wordBoundary = false

    }

    for (const part of text.split(decorations)) {

        if (part.startsWith('\x1b[')) {

            color = part === reset ? '' : part
            content += part
            continue

        }

        if (part.startsWith('\x1b]8;')) {

            link = part === closeLink || part === '\x1b]8;;\x07' ? '' : part
            content += part
            continue

        }

        for (const word of part.match(/\n| +|[^ \n]+/g) ?? []) {

            if (word === '\n') {

                endLine()
                continue

            }

            if (word.startsWith(' ') && cells && mode === 'wrap') {

                const gap = word.slice(0, limit - cells)
                content += gap
                cells += gap.length
                wordBoundary = true
                continue

            }

            const size = textWidth(word)

            if (wordBoundary && cells + size > limit) {

                content = content.trimEnd()
                endLine()

            }

            wordBoundary = false

            if (cells + size <= limit) {

                content += word
                cells += size
                continue

            }

            for (const { segment } of graphemes.segment(word)) {

                const columns = graphemeWidth(segment)

                if (cells && cells + columns > limit) {

                    endLine()

                    if (mode === 'clip') {
                        return lines
                    }

                }

                content += segment
                cells += columns

            }

        }

    }

    endLine()
    return lines

}
