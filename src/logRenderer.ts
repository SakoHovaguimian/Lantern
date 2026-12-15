import { STATUS_CODES } from 'node:http'

import { honoTable } from './honoTable.js'
import type { LogStyle } from './logFormat.js'
import { errorFields, formatValue, honoText, isSanitizedError } from './logValues.js'
import type { LogEvent } from './models/logEvent.js'
import type { LogOutputFormat } from './models/logOutputFormat.js'
import type { RequestLog } from './models/requestLog.js'
import { renderWidget } from './widgets.js'

// **************************************
// MARK: - COMPACT ROWS
// **************************************

function compactRows(
    style: LogStyle,
    parts: string[],
    time = ''
): string {

    const body = parts.filter(Boolean).join('  ')
    const singleLine = time ? `${body}  ${time}` : body

    if (!body.includes('\n') && style.length(singleLine) <= style.width) {
        return singleLine
    }

    const continuation = style.muted(style.ascii ? '   |  ' : '   │  ')
    const lines: string[] = []
    let line = ''

    for (const part of parts) {

        if (!part) {
            continue
        }

        const joined = line ? `${line}  ${part}` : part
        const reserve = !lines.length && time ? style.length(time) + 2 : 0
        const available = style.width - (lines.length ? 6 : reserve)

        if (!joined.includes('\n') && style.length(joined) <= available) {

            line = joined
            continue

        }

        if (line) {
            lines.push(line)
        }

        const wrapped = style.wrap(part, style.width - 6)
        line = wrapped.pop() ?? ''
        lines.push(...wrapped)

    }

    lines.push(line)

    if (time && style.length(lines[0]!) + style.length(time) + 2 <= style.width) {
        lines[0] += `  ${time}`
    } else if (time) {
        lines.push(...style.wrap(time, style.width - 6))
    }

    const rows = lines.map((text, index) => index ? continuation + text : text)
    return rows.join('\n')

}

// **************************************
// MARK: - EVENT SCOPE
// **************************************

function eventScope(
    style: LogStyle,
    event: LogEvent
) {

    const { service, ...fields } = event.context ?? {}
    const names = [event.name, service].filter(Boolean).map(name => `[${formatValue(name, false)}]`)
    const details = Object.keys(fields).length ? formatValue(fields, false) : ''

    return {
        label: style.muted(names.join(' ')),
        details: style.muted(details),
    }

}

// **************************************
// MARK: - HONO COMPACT MESSAGE
// **************************************

function honoMessage(style: LogStyle, event: LogEvent, time: string): string {

    const { message, data = [], traceId } = event
    const { label, details } = eventScope(style, event)
    const text = honoText(message, data)
    const trace = traceId ? style.muted(`  ${style.ascii ? '-' : '·'}  ${traceId}`) : ''
    const badge = style.badge(event.level)
    const body = [label, text, details].filter(Boolean).join('  ')
    const line = `${badge}  ${body}${time ? '  ' + time : ''}${trace}`
    const lines = line.split(/\n+/)

    if (lines.every(row => style.length(row) <= style.width)) {
        return lines.join('\n' + style.muted(style.ascii ? '   |  ' : '   │  '))
    }

    return compactRows(style, [badge, label, text, details, style.muted(traceId ?? '')], time)

}

// **************************************
// MARK: - ERROR DETAILS
// **************************************

function styledErrorFields(
    style: LogStyle,
    error: unknown
): [string, string][] {

    const fields = errorFields(error).map(([name, value]): [string, string] => {

        if (name === 'frame') {

            const lines = value.split('\n').map(line => line.startsWith('>') ? style.paint('error', line) : style.muted(line))
            return [name, lines.join('\n')]

        }

        if (name === 'source' || name === 'stack') {
            return [name, style.muted(value)]
        }

        if (name === 'code' || name === 'cause') {
            return [name, style.paint('warn', value)]
        }

        return [name, value]

    })

    return fields

}

// **************************************
// MARK: - REQUEST FIELDS
// **************************************

function requestFields(
    style: LogStyle,
    request: RequestLog
): [string, string][] {

    const fields: [string, string][] = []

    if (request.query !== undefined) {
        fields.push(['query', formatValue(request.query)])
    }

    if (request.requestBody !== undefined) {
        fields.push(['body', formatValue(request.requestBody)])
    }

    if (request.responseBody !== undefined) {
        fields.push(['response', formatValue(request.responseBody)])
    }

    if (request.source) {
        fields.push(['source', style.muted(request.source)])
    }

    return fields

}

// **************************************
// MARK: - REQUEST ERROR DETAILS
// **************************************

function requestErrorFields(
    style: LogStyle,
    request: RequestLog,
    reason: string
): [string, string][] {

    const { error } = request
    const hono = style.layout === 'hono'
    const fields: [string, string][] = []

    if (error === undefined) {
        return fields
    }

    if (!isSanitizedError(error)) {
        return [[hono ? 'cause' : 'error', formatValue(error)]]
    }

    for (const [key, value] of styledErrorFields(style, error)) {

        if (key === 'source' && request.source) {
            continue
        }

        if (hono && key === 'error') {

            if (error.message.toLowerCase() !== reason.toLowerCase()) {
                fields.push(['cause', value])
            }

            continue

        }

        fields.push([hono && key === 'cause' ? 'caused by' : key, value])

    }

    return fields

}

// **************************************
// MARK: - RENDER REQUEST
// **************************************

function renderRequest(
    style: LogStyle,
    event: LogEvent,
    request: RequestLog,
    format: LogOutputFormat
): string {

    const { level, traceId } = event
    const { method, route, status, requestId, durationMs, error } = request
    const time = style.muted(event.time?.slice(11, 23) ?? '')
    const reason = STATUS_CODES[status] ?? 'Unknown status'
    const { label, details } = eventScope(style, event)
    const latency = style.latency(durationMs)
    const hono = style.layout === 'hono'
    const errorId = request.errorId !== requestId ? request.errorId : undefined
    const showRequestId = format === 'pretty' || status >= 400 || Boolean(request.errorId)
    const sharedTrace = traceId === errorId || (traceId === requestId && (showRequestId || !hono))
    const trace = sharedTrace ? undefined : traceId
    const methodLabel = hono || format !== 'pretty' ? style.pad(method, 6) : method
    const verb = style.paint('info', methodLabel, { bold: hono })
    const routeWidth = hono ? Math.min(22, Math.max(10, style.width - 52)) : 22
    const fields: [string, string][] = []
    const payload = requestFields(style, request)

    if (details) {
        payload.push(['context', details])
    }

    if (format === 'pretty') {

        fields.push(
            ['status', style.paint(level, `${status} ${reason}`, { bold: hono })],
            ['latency', latency],
            ['request', style.strong(requestId)]
        )

        if (errorId) {
            fields.push([hono ? 'error' : 'error ID', style.paint('error', errorId, { bold: hono })])
        }

        if (trace) {
            const row: [string, string] = ['trace', style.muted(trace)]
            if (hono) {
                fields.push(row)
            } else {
                payload.push(row)
            }
        }

        fields.push(...payload)
        fields.push(...requestErrorFields(style, request, reason))

        const path = style.strong(hono && time ? style.pad(route, routeWidth) : route)
        const endpoint = [label, verb, path].filter(Boolean).join(' ')
        return style.tree(level, endpoint, fields, time)

    }

    const badge = style.badge(level, String(status))
    const available = style.width - style.length(badge + verb + latency + time + label) - 9
    const path = style.strong(style.pad(route, Math.min(routeWidth, Math.max(0, available))))
    const header = compactRows(style, [badge, label, `${verb} ${path}`, latency], time)
    const rows = [header]

    if (hono) {

        const ids: string[] = []

        if (showRequestId) {
            ids.push(style.paint(level, reason), style.muted(requestId))
        }

        if (errorId) {
            ids.push(style.paint('error', errorId, { bold: true }))
        }

        if (trace) {
            ids.push(style.muted(`trace ${trace}`))
        }

        if (ids.length) {
            const prefix = style.muted(style.ascii ? '   +- ' : '   └─ ')
            const line = ids.join(style.muted(style.ascii ? '  -  ' : '  ·  '))
            rows.push(prefix + style.wrap(line, style.width - 6).join('\n      '))
        }

    } else {

        if (showRequestId) {
            fields.push([reason, requestId])
        }

        if (errorId) {
            fields.push(['error ID', style.paint('error', errorId)])
        }

        if (trace) {
            payload.push(['trace', trace])
        }

    }

    fields.push(...payload)

    if (isSanitizedError(error)) {

        if (hono && error.code === undefined) {

            if (error.message && error.message.toLowerCase() !== reason.toLowerCase()) {
                const firstLine = error.message.split('\n')[0] ?? ''
                rows.push('      ' + style.muted(style.fit(firstLine, style.width - 6)))
            }

        } else {
            const errorLabel = error.code !== undefined ? `error ${formatValue(error.code, false)}` : 'error'
            fields.push([errorLabel, error.message || error.name])
        }

        if (error.cause !== undefined) {
            fields.push(['cause', style.paint('warn', formatValue(error.cause, false))])
        }

    } else if (error !== undefined) {
        fields.push(['error', formatValue(error, false)])
    }

    for (const [index, [name, value]] of fields.entries()) {

        const joint = index === fields.length - 1 ? '   ╰─ ' : '   ├─ '
        const branch = style.ascii ? '   +- ' : joint
        const detail = compactRows(style, [style.muted(branch + name), value])
        rows.push(detail)

    }

    return rows.join('\n')

}

// **************************************
// MARK: - PROGRESS BAR
// **************************************

export function progressBar(
    style: LogStyle,
    current: number,
    total: number
): string {

    const width = Math.max(4, Math.min(16, style.width - 68))
    const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0
    const cells = Math.floor(width * ratio)
    const fill = style.paint('success', (style.ascii ? '#' : '█').repeat(cells))
    const remaining = style.rule((style.ascii ? '-' : '─').repeat(width - cells))
    const percentage = `${Math.floor(ratio * 100)}%`.padStart(4)

    return `${fill}${remaining}  ${percentage}  ${style.muted(`${current} / ${total}`)}`

}

// **************************************
// MARK: - RENDER EVENT
// **************************************

export function renderEvent(
    event: LogEvent,
    style: LogStyle,
    format: LogOutputFormat
): string {

    const { level, kind, data = [], message = '', request, durationMs, traceId } = event

    if (event.repetitions) {
        return style.muted(`   ${style.ascii ? '+-' : '╰─'} Repeated ${event.repetitions} more time${event.repetitions === 1 ? '' : 's'}`)
    }

    if (request) {
        return renderRequest(style, event, request, format)
    }

    if (kind === 'space') {
        return '\n'.repeat(Math.max(0, (event.current ?? 1) - 1))
    }

    if (kind === 'raw') {
        return message
    }

    const time = style.muted(event.time?.slice(11, 23) ?? '')

    if (kind === 'table' && style.layout === 'hono' && data.length === 1) {

        const table = honoTable(style, data[0])

        if (table) {
            const badge = style.badge('debug', 'TABLE  ')
            const trace = traceId ? style.muted(`  ·  ${traceId}`) : ''
            const header = compactRows(style, [badge], time + trace)
            return header + '\n' + table
        }

    }

    if (kind && kind !== 'timer' && kind !== 'step' && kind !== 'progress' && kind !== 'spinner') {
        return renderWidget(style, kind, data)
    }

    if (!kind && style.layout === 'hono' && format === 'compact') {
        return honoMessage(style, event, time)
    }

    const { label, details } = eventScope(style, event)
    const progress = kind === 'progress' ? progressBar(style, event.current ?? 0, event.total ?? 0) : ''
    const elapsed = durationMs !== undefined && !progress ? style.latency(durationMs) : ''
    const title = kind === 'step' ? 'STEP   ' : undefined

    if (format !== 'pretty' || kind) {

        const parts = [style.badge(level, title), label, message, progress, elapsed]

        for (const value of data) {

            if (isSanitizedError(value) && value.cause !== undefined) {

                const code = value.code === undefined ? '' : `  code=${formatValue(value.code, false)}`
                parts.push(style.paint('error', `${value.name}: ${value.message}${code}`))
                parts.push(style.muted(`caused by ${formatValue(value.cause, false)}`))

            } else {

                const detail = formatValue(value, false)
                parts.push(isSanitizedError(value) ? style.paint('error', detail) : style.muted(detail))

            }

        }

        parts.push(details, style.muted(traceId ?? ''))
        return compactRows(style, parts, time)

    }

    const fields: [string, string][] = []
    const [headline, ...lines] = message.split('\n')

    if (lines.length) {
        fields.push(['message', lines.join('\n')])
    }

    for (const value of data) {

        if (isSanitizedError(value)) {
            fields.push(...styledErrorFields(style, value))
        } else {
            fields.push([typeof value === 'string' ? 'message' : 'data', formatValue(value)])
        }

    }

    if (details) {
        fields.push(['context', details])
    }

    if (traceId) {
        fields.push(['trace', style.muted(traceId)])
    }

    const heading = [label, style.strong(headline ?? '')].filter(Boolean).join(' ')
    return style.tree(level, heading, fields, time)

}
