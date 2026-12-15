import type { LogStyle } from './logFormat.js'
import type { TableOptions } from './models/tableOptions.js'
import type { WidgetKind } from './models/widgetKind.js'
import { renderTable } from './widgetTable.js'
import { fieldRows, formatCell, highlightJson } from './widgetValues.js'

export { type WidgetKind, widgetKinds } from './models/widgetKind.js'

// **************************************
// MARK: - TITLES AND SEPARATORS
// **************************************

function heading(
    style: LogStyle,
    kind: 'title' | 'section' | 'divider',
    text: string,
    subtitle: string
): string {

    const divider = kind === 'divider'
    const line = style.ascii ? '-' : '─'

    if (divider && !text) {
        return style.rule(line.repeat(style.width))
    }

    let start = style.paint('info', style.ascii ? '==' : '━━')

    if (divider) {
        start = style.rule(line.repeat(2))
    } else if (kind === 'section') {
        start = style.paint('info', style.ascii ? '>' : '▸')
    }

    const title = divider ? style.muted(text) : style.strong(text)
    const prefix = start + '  '
    const lines = style.wrap(title, style.width - style.length(prefix))
    const titleLines = lines.join('\n' + ' '.repeat(style.length(prefix)))
    const rows = [prefix + titleLines]
    const space = style.width - style.length(rows[0]!) - 2

    if (kind !== 'section' && lines.length === 1 && space > 2) {
        rows[0] += '  ' + style.rule(line.repeat(space))
    }

    if (subtitle) {

        const padding = ' '.repeat(style.length(prefix))
        const description = style.wrap(subtitle, style.width - padding.length).map(value => padding + style.muted(value))
        rows.push(...description)

    }

    return rows.join('\n')

}

// **************************************
// MARK: - BOXES AND BANNERS
// **************************************

function box(
    style: LogStyle,
    kind: 'box' | 'banner',
    text: string,
    subtitle: string
): string {

    const isBanner = kind === 'banner'
    const maxWidth = style.width - 6
    const content = style.wrap(text, maxWidth).map(line => style.strong(line))
    const detail = subtitle ? style.wrap(subtitle, maxWidth).map(line => style.muted(line)) : []
    const sizes = [...content, ...detail].map(line => style.length(line))
    const width = isBanner ? Math.min(66, maxWidth) : Math.min(12, maxWidth)
    const inner = Math.max(width, ...sizes)
    const border = (style.ascii ? '-' : '─').repeat(inner + 4)
    const vertical = style.rule(style.ascii ? '|' : '│')
    const top = style.ascii ? '+' + border + '+' : '╭' + border + '╮'
    const bottom = style.ascii ? '+' + border + '+' : '╰' + border + '╯'
    const values = isBanner ? ['', ...content, ...detail, ''] : [...content, ...detail]
    const rows = values.map(line => vertical + '  ' + style.pad(line, inner) + '  ' + vertical)

    return [style.rule(top), ...rows, style.rule(bottom)].join('\n')

}

// **************************************
// MARK: - NESTED TREE
// **************************************

function objectTree(
    style: LogStyle,
    data: unknown
): string {

    const lines: string[] = []

    function visit(
        value: unknown,
        indent: string
    ) {

        if (!value || typeof value !== 'object' || !Object.keys(value).length) {

            lines.push(...style.wrap(formatCell(style, value), style.width))
            return

        }

        const fields = Object.entries(value)

        for (const [index, [key, child]] of fields.entries()) {

            const last = index === fields.length - 1
            const tail = style.ascii ? '+- ' : '╰─ '
            const middle = style.ascii ? '+- ' : '├─ '
            const guide = style.ascii ? '|  ' : '│  '
            const branch = style.rule(last ? tail : middle)
            const nextIndent = indent + style.rule(last ? '   ' : guide)
            const width = style.width - style.length(nextIndent)
            const nested = child && typeof child === 'object' && Object.keys(child).length && width > 8
            const label = Array.isArray(value) ? `[${key}]` : key
            const field = style.paint('info', label)
            const row = nested ? field : field + style.muted('  ') + formatCell(style, child)
            const wrapped = style.wrap(row, width)

            for (const [part, text] of wrapped.entries()) {
                lines.push((part ? nextIndent : indent + branch) + text)
            }

            if (nested) {
                visit(child, nextIndent)
            }

        }

    }

    visit(data, '')
    return lines.join('\n')

}

// **************************************
// MARK: - DIFF
// **************************************

function difference(
    style: LogStyle,
    before: unknown,
    after: unknown
): string {

    const changes: string[] = []

    function append(
        sign: '+' | '-',
        path: string,
        value: unknown
    ) {

        const name = path ? path + '  ' : ''
        const lines = style.wrap(name + JSON.stringify(value), style.width - 3)
        const level = sign === '+' ? 'success' : 'error'

        for (const [index, text] of lines.entries()) {
            changes.push(style.paint(level, (index === 0 ? ` ${sign} ` : '   ') + text))
        }

    }

    function compare(
        left: unknown,
        right: unknown,
        path: string
    ) {

        if (Object.is(left, right)) {
            return
        }

        const sameStructure = Array.isArray(left) === Array.isArray(right)

        if (left && right && typeof left === 'object' && typeof right === 'object' && sameStructure) {

            const keys = new Set([...Object.keys(left), ...Object.keys(right)])

            for (const key of keys) {

                const previous = Object.getOwnPropertyDescriptor(left, key)?.value
                const next = Object.getOwnPropertyDescriptor(right, key)?.value
                const field = path ? path + '.' + key : key
                compare(previous, next, Array.isArray(left) ? `${path}[${key}]` : field)

            }

            return

        }

        if (left !== undefined) {
            append('-', path, left)
        }

        if (right !== undefined) {
            append('+', path, right)
        }

    }

    compare(before, after, '')
    return changes.length ? changes.join('\n') : style.muted('No changes')

}

// **************************************
// MARK: - LIST
// **************************************

function list(
    style: LogStyle,
    data: unknown,
    ordered: boolean
): string {

    const items = Array.isArray(data) ? data : [data]
    const lines: string[] = []
    const bullet = style.ascii ? '-' : '•'

    for (const [index, item] of items.entries()) {

        const label = ordered ? String(index + 1).padStart(String(items.length).length) + '.' : bullet
        const prefix = style.paint('info', label) + '  '
        const values = style.wrap(formatCell(style, item), style.width - label.length - 2)

        for (const [part, text] of values.entries()) {
            lines.push((part ? ' '.repeat(label.length + 2) : prefix) + text)
        }

    }

    return lines.length ? lines.join('\n') : style.muted('No items')

}

// **************************************
// MARK: - RENDER WIDGET
// **************************************

export function renderWidget(
    style: LogStyle,
    kind: WidgetKind,
    args: unknown[]
): string {

    const [value, detail] = args

    switch (kind) {

        case 'title':
        case 'section':
        case 'divider':
            return heading(style, kind, String(value ?? ''), String(detail ?? ''))

        case 'box':
        case 'banner':
            return box(style, kind, String(value ?? ''), String(detail ?? ''))

        case 'table':
            return renderTable(style, value, detail as TableOptions | undefined)

        case 'keyValue':
            return fieldRows(style, value).join('\n')

        case 'summary':
            return [heading(style, 'section', 'Summary', ''), ...fieldRows(style, value)].join('\n')

        case 'list':
            return list(style, value, Boolean((detail as { ordered?: boolean })?.ordered))

        case 'json':
            return highlightJson(style, JSON.stringify(value, null, 2) ?? 'null')

        case 'diff':
            return difference(style, value, detail)

        case 'tree':
            return objectTree(style, value)

    }

}
