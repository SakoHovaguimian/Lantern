import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'

import { createStyle, type LogStyle } from './logFormat.js'
import { renderEvent } from './logRenderer.js'
import { cleanText, sanitize } from './logValues.js'
import type { LogDetails, LogEvent } from './models/logEvent.js'
import { resolveLayout, type LogLayout } from './models/logLayout.js'
import type { LogLevel } from './models/logLevel.js'
import type { LogOutputFormat } from './models/logOutputFormat.js'
import { severity } from './models/logThreshold.js'
import type { PrettyLoggerOptions } from './models/prettyLoggerOptions.js'

export class LogOutput {

    readonly options: PrettyLoggerOptions
    readonly format: LogOutputFormat
    private readonly layout: LogLayout
    readonly context = new AsyncLocalStorage<Record<string, unknown>>()
    readonly live: boolean
    private readonly traceId?: string
    private readonly pending = new Set<Promise<void>>()
    private readonly styles = new Map<'stdout' | 'stderr', LogStyle>()
    private lastEvent?: LogEvent
    private lastKey?: string
    private repeats = 0
    private activeLine?: symbol

    constructor(options: PrettyLoggerOptions) {

        this.options = options
        this.format = options.format ?? (options.verbose ? 'pretty' : 'compact')
        this.layout = resolveLayout(this.format, options.layout)
        const traceId = options.traceId || (options.useTraceId ? randomUUID() : undefined)
        this.traceId = traceId && options.useTraceId !== false ? cleanText(traceId) : undefined

        const canAnimate = this.format === 'compact' || this.format === 'pretty'
        this.live = Boolean(canAnimate && options.live !== false && !options.write && process.stdout.isTTY)

    }

    // **************************************
    // MARK: - ENABLED
    // **************************************

    enabled(level: LogLevel): boolean {
        return severity[level] >= severity[this.options.level ?? 'debug']
    }

    // **************************************
    // MARK: - STYLE
    // **************************************

    style(stream: 'stdout' | 'stderr' = 'stdout'): LogStyle {

        const existing = this.styles.get(stream)
        const width = this.options.width ?? process[stream].columns ?? 80

        if (existing && existing.width === width) {
            return existing
        }

        const plain = this.format === 'plain'
        const force = process.env.FORCE_COLOR
        const autoColor = !process.env.NO_COLOR && force !== '0' && Boolean(process[stream].isTTY || force)

        const style = createStyle({
            ...this.options,
            layout: this.layout,
            width,
            ascii: plain || this.options.ascii,
            icons: plain ? false : this.options.icons ?? this.options.useIcons,
            colors: !plain && (this.options.colors ?? autoColor),
        })

        this.styles.set(stream, style)
        return style

    }

    // **************************************
    // MARK: - EMIT
    // **************************************

    emit(
        level: LogLevel,
        bindings: Record<string, unknown> | undefined,
        build: () => LogDetails
    ): void {

        if (!this.enabled(level)) {
            return
        }

        const sampleRate = this.options.sampleRate ?? 1
        const canSample = severity[level] < severity.warn && sampleRate < 1

        if (canSample && Math.random() >= sampleRate) {
            return
        }

        try {

            const details = build()
            const context = this.eventContext(bindings, details.request?.requestId)

            const event: LogEvent = {
                level,
                time: this.options.timestamps === false ? undefined : (this.options.clock?.() ?? new Date()).toISOString(),
                name: this.options.name && cleanText(this.options.name),
                traceId: this.traceId,
                context,
                ...details,
            }

            if (this.options.collapseRepeats && level !== 'fatal') {

                const key = JSON.stringify({ ...event, time: undefined })

                if (key === this.lastKey) {

                    this.repeats++
                    return

                }

                this.finishRepeats()
                this.lastEvent = event
                this.lastKey = key

            } else if (this.lastEvent) {
                this.finishRepeats()
            }

            this.deliver(event)

        } catch (error) {
            this.report(error)
        }

    }

    // **************************************
    // MARK: - PREVIEW
    // **************************************

    preview(
        owner: symbol,
        line: string
    ): void {

        if (!this.live || !this.enabled('info')) {
            return
        }

        if (this.activeLine && this.activeLine !== owner) {
            return
        }

        this.activeLine = owner
        const style = this.style()
        process.stdout.write(`\r\x1b[2K${style.fit(line.replaceAll('\n', ' '), style.width - 1)}`)

    }

    // **************************************
    // MARK: - CLEAR PREVIEW
    // **************************************

    clearPreview(owner?: symbol): void {

        if (this.activeLine && (!owner || this.activeLine === owner)) {

            this.activeLine = undefined
            process.stdout.write('\r\x1b[2K')

        }

    }

    // **************************************
    // MARK: - FLUSH
    // **************************************

    async flush(): Promise<void> {

        this.finishRepeats()
        await Promise.all(this.pending)

        for (const transport of this.options.transports ?? []) {

            try {
                await transport.flush?.()
            } catch (error) {
                this.report(error)
            }

        }

        if (!this.options.write) {

            const drains = [process.stdout, process.stderr].map((stream) => {

                const drained = new Promise<void>((resolve) => {
                    stream.write('', () => resolve())
                })

                return drained

            })

            await Promise.all(drains)

        }

    }

    // **************************************
    // MARK: - EVENT CONTEXT
    // **************************************

    private eventContext(
        bindings?: Record<string, unknown>,
        requestId?: string
    ): Record<string, unknown> | undefined {

        const scope = this.context.getStore()

        if (!scope && !bindings) {
            return undefined
        }

        const fields = { ...bindings, ...scope }

        if (requestId && fields.requestId === requestId) {
            delete fields.requestId
        }

        if (!Object.keys(fields).length) {
            return undefined
        }

        const context = sanitize(fields, this.options.values)

        if (context && typeof context === 'object' && !Array.isArray(context)) {
            return context as Record<string, unknown>
        }

        return undefined

    }

    // **************************************
    // MARK: - FINISH REPEATS
    // **************************************

    private finishRepeats(): void {

        if (this.lastEvent && this.repeats > 0) {
            this.deliver({ ...this.lastEvent, repetitions: this.repeats })
        }

        this.repeats = 0
        this.lastKey = undefined
        this.lastEvent = undefined

    }

    // **************************************
    // MARK: - DELIVER
    // **************************************

    private deliver(event: LogEvent): void {

        const stream = severity[event.level] >= severity.warn ? 'stderr' : 'stdout'
        const rendered = this.format === 'json' ? JSON.stringify(event) : renderEvent(event, this.style(stream), this.format)
        const separate = this.layout === 'hono' && !event.kind && !event.repetitions
        const text = rendered + (separate ? '\n\n' : '\n')
        this.clearPreview()

        if (this.options.write) {
            this.track(() => this.options.write?.(text, stream))
        } else {
            process[stream].write(text)
        }

        for (const transport of this.options.transports ?? []) {
            this.track(() => transport.write(event))
        }

    }

    // **************************************
    // MARK: - TRACK
    // **************************************

    private track(write: () => void | Promise<void>): void {

        try {

            const result = write()

            if (result) {

                const pending = Promise.resolve(result).catch((error) => this.report(error))
                this.pending.add(pending)
                void pending.finally(() => this.pending.delete(pending))

            }

        } catch (error) {
            this.report(error)
        }

    }

    // **************************************
    // MARK: - REPORT
    // **************************************

    private report(error: unknown): void {

        try {
            this.options.onError?.(error)
        } catch {
            // An unavailable destination must not interrupt the calling application.
        }

    }

}
