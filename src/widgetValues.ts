import type { LogStyle } from './logFormat.js'

// **************************************
// MARK: - JSON SYNTAX
// **************************************

export function highlightJson(
    style: LogStyle,
    json: string
): string {

    if (!style.colors) {
        return json
    }

    const token = /"(?:\\.|[^"\\])*"(?::)?|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null/g

    const highlighted = json.replace(token, value => {

        if (value.endsWith(':')) {
            return style.paint('info', value.slice(0, -1)) + style.rule(':')
        }

        if (value.startsWith('"')) {
            return style.paint('success', value)
        }

        if (value === 'null') {
            return style.muted(value)
        }

        const isBoolean = value === 'true' || value === 'false'
        return style.paint(isBoolean ? 'debug' : 'warn', value)

    })

    return highlighted

}

// **************************************
// MARK: - FORMAT VALUE
// **************************************

export function formatCell(
    style: LogStyle,
    value: unknown
): string {

    if (value === undefined || value === null) {
        return style.muted(value === null ? 'null' : '')
    }

    if (typeof value === 'object') {
        return highlightJson(style, JSON.stringify(value))
    }

    if (typeof value === 'number') {
        return style.paint('assert', String(value))
    }

    const text = String(value).replaceAll('\t', '    ')

    if (/^(ok|yes|true|active|connected|ready|pass(ed)?|complete(d)?|healthy|success|sent|online)$/i.test(text)) {
        return style.paint('success', text)
    }

    if (/^(warning|pending|retry(ing)?|skipped|queued|degraded|slow|delayed)$/i.test(text)) {
        return style.paint('warn', text)
    }

    if (/^(error|failed|failure|offline|unhealthy|disconnected)$/i.test(text)) {
        return style.paint('error', text)
    }

    if (/^(no|false|inactive|disabled)$/i.test(text)) {
        return style.muted(text)
    }

    return text || style.muted('""')

}

// **************************************
// MARK: - ALIGNED FIELDS
// **************************************

export function fieldRows(
    style: LogStyle,
    value: unknown
): string[] {

    if (value === null || typeof value !== 'object') {
        return style.wrap(formatCell(style, value), style.width)
    }

    const fields = Object.entries(value)

    if (!fields.length) {
        return [style.muted(Array.isArray(value) ? '[]' : '{}')]
    }

    const widths = fields.map(([key]) => style.length(key))
    const labelWidth = Math.min(Math.floor(style.width * 0.4), Math.max(...widths))
    const lines: string[] = []

    for (const [key, field] of fields) {

        const labels = style.wrap(key, labelWidth)
        const values = style.wrap(formatCell(style, field), style.width - labelWidth - 2)

        for (let index = 0; index < Math.max(labels.length, values.length); index++) {

            const label = style.pad(labels[index] ?? '', labelWidth)
            lines.push(style.muted(label) + '  ' + (values[index] ?? ''))

        }

    }

    return lines

}
