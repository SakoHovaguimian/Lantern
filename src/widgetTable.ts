import type { LogStyle } from './logFormat.js'
import type { TableOptions } from './models/tableOptions.js'
import { fieldRows, formatCell } from './widgetValues.js'

// **************************************
// MARK: - NORMALIZE TABLE ROWS
// **************************************

function tableRows(data: unknown): Record<string, unknown>[] {

    if (Array.isArray(data)) {

        const rows = data.map(item => {

            if (item !== null && typeof item === 'object' && !Array.isArray(item) && Object.keys(item).length) {
                return item
            }

            return { value: item }

        })

        return rows

    }

    if (data && typeof data === 'object') {

        const entries = Object.entries(data).map(([key, value]) => ({ key, value }))
        return entries

    }

    return data === undefined ? [] : [{ value: data }]

}

// **************************************
// MARK: - SIZE COLUMNS
// **************************************

function columnWidths(
    natural: number[],
    available: number
): number[] {

    const widths = [...natural]

    // Reserve space for compact columns before dividing the remainder.
    const order = natural.map((_, index) => index).sort((a, b) => natural[a]! - natural[b]!)

    for (const [rank, index] of order.entries()) {

        const allowance = Math.floor(available / (natural.length - rank))
        const width = Math.min(allowance, widths[index]!)
        widths[index] = width
        available -= width

    }

    return widths

}

// **************************************
// MARK: - STACK NARROW ROWS
// **************************************

function stackedTable(
    style: LogStyle,
    rows: Record<string, unknown>[],
    columns: string[],
    title: string
): string {

    const lines = title ? style.wrap(style.strong(title), style.width) : []

    for (const [index, row] of rows.entries()) {

        const selected = columns.filter(key => Object.hasOwn(row, key)).map(key => [key, row[key]])
        const number = ` ${index + 1} `
        const bar = style.ascii ? '-' : '─'
        lines.push(style.paint('info', number) + style.rule(bar.repeat(style.width - number.length)))
        lines.push(...fieldRows(style, Object.fromEntries(selected)))

    }

    return lines.join('\n')

}

// **************************************
// MARK: - TABLE
// **************************************

export function renderTable(
    style: LogStyle,
    data: unknown,
    options: TableOptions = {}
): string {

    const rows = tableRows(data)
    const title = typeof options?.title === 'string' ? options.title.replaceAll('\t', '    ') : ''
    const selected = Array.isArray(options?.columns) ? options.columns.filter(key => typeof key === 'string') : []
    const tail = Array.isArray(data) ? data.at(-1) : undefined
    const omitted = typeof tail === 'string' && /^… \d+ more$/.test(tail) ? tail : ''

    // A truncated array has a final count, not a new column named "value".
    if (omitted) {
        rows.pop()
    }

    const keys = selected.length ? selected : rows.flatMap(row => Object.keys(row))
    const columns = [...new Set(keys)]
    const available = style.width - 6 - Math.max(0, columns.length - 1) * 3
    const footer = omitted ? '\n' + style.muted(omitted) : ''

    if (!rows.length || !columns.length) {

        const empty = title ? style.strong(title) + '  ' : ''
        return style.wrap(empty + style.muted(omitted || 'No rows'), style.width).join('\n')

    }

    if (available < columns.length * 4) {
        return stackedTable(style, rows, columns, title) + footer
    }

    const cells = rows.map(row => {

        const values = columns.map(key => {

            if (!Object.hasOwn(row, key)) {
                return style.muted(style.ascii ? '-' : '—')
            }

            return formatCell(style, row[key])

        })

        return values

    })

    const rightAligned = columns.map(key => {

        const values = rows.filter(row => Object.hasOwn(row, key)).map(row => row[key]).filter(value => value != null)
        const numeric = values.every(value => typeof value === 'number' || (typeof value === 'string' && /^[-+]?\d[\d,.]*\s*(?:ms|s|%|[KMG]?B)?$/i.test(value)))

        return values.length > 0 && numeric

    })

    const natural = columns.map((key, index) => {

        const lines = cells.flatMap(row => row[index]!.split('\n'))
        const lengths = lines.map(text => style.length(text))

        return Math.max(1, style.length(key), ...lengths)

    })

    const widths = columnWidths(natural, available)
    const tooNarrow = widths.some((width, index) => width < Math.min(natural[index]!, 8))

    if (tooNarrow) {
        return stackedTable(style, rows, columns, title) + footer
    }

    const vertical = style.rule(style.ascii ? '|' : '│')
    const line = style.ascii ? '-' : '─'
    const contentWidth = widths.reduce((sum, size) => sum + size, 0) + (columns.length - 1) * 3
    const innerWidth = Math.min(style.width - 2, Math.max(contentWidth + 4, style.length(title) + 6))
    const bar = line.repeat(innerWidth)
    const padding = ' '.repeat(innerWidth - contentWidth - 2)
    const lines: string[] = []

    function appendRow(values: string[]) {

        const wrapped = values.map((value, index) => style.wrap(value, widths[index]!))
        const heights = wrapped.map(parts => parts.length)

        for (let index = 0; index < Math.max(...heights); index++) {

            const items = wrapped.map((parts, column) => {

                const text = parts[index] ?? ''
                const gap = ' '.repeat(Math.max(0, widths[column]! - style.length(text)))

                return rightAligned[column] ? gap + text : text + gap

            })

            lines.push(vertical + '  ' + items.join('   ') + padding + vertical)

        }

    }

    if (title && style.length(title) + 6 <= innerWidth && !title.includes('\n')) {

        const remaining = line.repeat(innerWidth - style.length(title) - 4)
        const start = style.ascii ? '+-' : '╭─'
        const end = style.ascii ? '+' : '╮'
        lines.push(style.rule(start) + ' ' + style.strong(title) + ' ' + style.rule(line + remaining + end))

    } else {

        if (title) {
            lines.push(...style.wrap(style.strong(title), style.width))
        }

        lines.push(style.rule(style.ascii ? '+' + bar + '+' : '╭' + bar + '╮'))

    }

    const headers = columns.map(key => style.paint('info', key))
    appendRow(headers)
    lines.push(style.rule(style.ascii ? '+' + bar + '+' : '├' + bar + '┤'))

    for (const row of cells) {
        appendRow(row)
    }

    lines.push(style.rule(style.ascii ? '+' + bar + '+' : '╰' + bar + '╯'))
    return lines.join('\n') + footer

}
