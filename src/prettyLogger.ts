import { LogActivity } from './logActivity.js'
import { contextSnapshot, contextValue, hasContext } from './logContext.js'
import { httpLevel } from './logFormat.js'
import { LogOutput } from './logOutput.js'
import { cleanText, sanitize } from './logValues.js'
import type { ChildIdentifiers } from './models/childIdentifiers.js'
import type { ChildRegistrationOptions } from './models/childRegistrationOptions.js'
import type { LogContext } from './models/logContext.js'
import type { LogLevel } from './models/logLevel.js'
import type { PrettyLoggerOptions } from './models/prettyLoggerOptions.js'
import type { RegisteredChild } from './models/registeredChild.js'
import type { RequestLog } from './models/requestLog.js'
import type { TableOptions } from './models/tableOptions.js'
import { validateRequest } from './validateRequest.js'
import type { WidgetKind } from './widgets.js'

export class PrettyLogger {

    private readonly output: LogOutput
    private readonly bindings?: Record<string, unknown>

    constructor(
        options: PrettyLoggerOptions = {},
        parent?: { output: LogOutput, bindings: Record<string, unknown> }
    ) {

        this.output = parent?.output ?? new LogOutput(options)
        this.bindings = parent?.bindings

    }

    // **************************************
    // MARK: - LOG HTTP PAYLOADS
    // **************************************

    get logsHttpPayloads(): boolean {
        return this.output.options.payloads === true
    }

    // **************************************
    // MARK: - CHILD
    // **************************************

    child(bindings: Record<string, unknown>): PrettyLogger {

        const scope = { ...this.bindings, ...bindings }
        return new PrettyLogger(this.output.options, { output: this.output, bindings: scope })

    }

    // **************************************
    // MARK: - REGISTER CHILD
    // **************************************

    /** Index a child until removal, expiry or cancellation. Duplicate IDs throw. */
    registerChild(
        identifiers: ChildIdentifiers,
        options?: ChildRegistrationOptions
    ): PrettyLogger {
        return this.register(identifiers, options).logger
    }

    /** Keep the IDs available until the callback returns, resolves or rejects. */
    async withRegisteredChild<T>(
        identifiers: ChildIdentifiers,
        run: (child: PrettyLogger) => T | Promise<T>
    ): Promise<T> {

        const registration = this.register(identifiers)

        try {
            return await run(registration.logger)
        } finally {
            // Remove only this registration, even if the callback reused an ID.
            this.output.children.remove(registration)
        }

    }

    private register(
        identifiers: ChildIdentifiers,
        options?: ChildRegistrationOptions
    ): RegisteredChild {

        const ids = { ...identifiers }

        if (this.hasConflictingIds(ids)) {
            throw new Error('Child identifiers conflict with the current logger or async context')
        }

        const registration = { logger: this.child(ids), ids }
        this.output.children.register(registration, options)

        return registration

    }

    // **************************************
    // MARK: - GET CHILD
    // **************************************

    /** Look up an operation from any service sharing this root, keeping the calling service's fields. */
    getChild(field: string, id: string | number): PrettyLogger | undefined {

        const child = this.output.children.get(field, id)

        if (!child || this.hasConflictingIds(child.ids)) {
            return undefined
        }

        return this.bindings ? child.logger.child(this.bindings) : child.logger

    }

    // **************************************
    // MARK: - REMOVE CHILD
    // **************************************

    /** Remove the registration and all its aliases. Existing references still work. */
    removeChild(field: string, id: string | number): boolean {

        const child = this.output.children.get(field, id)

        if (!child || this.hasConflictingIds(child.ids)) {
            return false
        }

        this.output.children.remove(child)
        return true

    }

    private hasConflictingIds(ids: ChildIdentifiers): boolean {

        const scope = this.output.context.getStore()

        for (const [name, value] of Object.entries(ids)) {

            if (scope && Object.hasOwn(scope, name) && scope[name] !== value) {
                return true
            }

            if (this.bindings && Object.hasOwn(this.bindings, name) && this.bindings[name] !== value) {
                return true
            }

        }

        return false

    }

    // **************************************
    // MARK: - WITH CONTEXT
    // **************************************

    withContext<T>(
        fields: Record<string, unknown>,
        run: () => T
    ): T {

        // Use a fresh dictionary so arbitrary field names are safe to assign and nested writes stay local.
        const scope: Record<string, unknown> = Object.create(null)
        Object.assign(scope, this.output.context.getStore(), fields)
        return this.output.context.run(scope, run)

    }

    // **************************************
    // MARK: - READ CONTEXT
    // **************************************

    /** Read a snapshot of this logger's fields with the current async scope applied. */
    getContext(): LogContext {
        return contextSnapshot(this.bindings, this.output.context.getStore())
    }

    /** Read a single field, or undefined when absent. */
    getContextValue(key: string): unknown {
        return contextValue(key, this.bindings, this.output.context.getStore())
    }

    /** Check for a field by name, or for any fields when no name is supplied. */
    hasContext(key?: string): boolean {
        return hasContext(key, this.bindings, this.output.context.getStore())
    }

    // **************************************
    // MARK: - UPDATE CONTEXT
    // **************************************

    /** Merge fields into the active async scope. Throws outside a scope. */
    setContext(fields: LogContext): void {
        Object.assign(this.requireScope('setContext'), fields)
    }

    /** Set one field for all loggers sharing this async scope. Throws outside a scope. */
    setContextValue(key: string, value: unknown): void {
        this.requireScope('setContextValue')[key] = value
    }

    /** Delete a scoped field and return whether it existed. Throws outside a scope. */
    removeContextValue(key: string): boolean {
        const scope = this.requireScope('removeContextValue')
        return Object.hasOwn(scope, key) && delete scope[key]
    }

    private requireScope(method: string): Record<string, unknown> {

        const scope = this.output.context.getStore()

        if (!scope) {
            throw new Error(`${method}() requires an active async scope. Use withContext() or request middleware on the same root logger.`)
        }

        return scope

    }

    // **************************************
    // MARK: - IS ENABLED
    // **************************************

    isEnabled(level: LogLevel): boolean {
        return this.output.enabled(level)
    }

    // **************************************
    // MARK: - LOG
    // **************************************

    log(...messages: unknown[]): void {
        this.message('log', messages)
    }

    // **************************************
    // MARK: - TRACE
    // **************************************

    trace(...messages: unknown[]): void {
        this.message('trace', messages)
    }

    // **************************************
    // MARK: - DEBUG
    // **************************************

    debug(...messages: unknown[]): void {
        this.message('debug', messages)
    }

    // **************************************
    // MARK: - INFO
    // **************************************

    info(...messages: unknown[]): void {
        this.message('info', messages)
    }

    // **************************************
    // MARK: - SUCCESS
    // **************************************

    success(...messages: unknown[]): void {
        this.message('success', messages)
    }

    // **************************************
    // MARK: - WARN
    // **************************************

    warn(...messages: unknown[]): void {
        this.message('warn', messages)
    }

    // **************************************
    // MARK: - ERROR
    // **************************************

    error(...messages: unknown[]): void {
        this.message('error', messages)
    }

    // **************************************
    // MARK: - FATAL
    // **************************************

    fatal(...messages: unknown[]): void {
        this.message('fatal', messages)
    }

    // **************************************
    // MARK: - ASSERT
    // **************************************

    assert(
        condition: unknown,
        ...messages: unknown[]
    ): void {

        if (!condition) {
            this.message('assert', messages.length ? messages : ['Assertion failed'])
        }

    }

    // **************************************
    // MARK: - LAZY
    // **************************************

    lazy(
        level: LogLevel,
        build: () => unknown
    ): void {
        this.output.emit(level, this.bindings, () => this.messageDetails([build()]))
    }

    // **************************************
    // MARK: - REQUEST
    // **************************************

    request(request: RequestLog): void {

        const options = this.output.options

        this.output.emit(httpLevel(request?.status), this.bindings, () => {

            validateRequest(request)

            const record: RequestLog = {
                method: cleanText(request.method),
                route: cleanText(request.route.split('?')[0] || '/'),
                request_id: cleanText(request.request_id),
                error_id: request.error_id && cleanText(request.error_id),
                source: request.source && cleanText(request.source),
                status: request.status,
                durationMs: request.durationMs,
            }

            if (request.error !== undefined) {
                record.error = sanitize(request.error, options.values)
            }

            if (this.logsHttpPayloads) {

                for (const field of ['query', 'requestBody', 'responseBody'] as const) {

                    if (request[field] !== undefined) {
                        record[field] = sanitize(request[field], options.values)
                    }

                }

            }

            return { request: record }

        })

    }

    // **************************************
    // MARK: - TITLE
    // **************************************

    title(
        text: string,
        subtitle?: string
    ): void {
        this.widget('title', text, subtitle)
    }

    // **************************************
    // MARK: - SECTION
    // **************************************

    section(
        text: string,
        subtitle?: string
    ): void {
        this.widget('section', text, subtitle)
    }

    // **************************************
    // MARK: - DIVIDER
    // **************************************

    divider(
        text = '',
        subtitle?: string
    ): void {
        this.widget('divider', text, subtitle)
    }

    // **************************************
    // MARK: - BOX
    // **************************************

    box(
        text: string,
        subtitle?: string
    ): void {
        this.widget('box', text, subtitle)
    }

    // **************************************
    // MARK: - BANNER
    // **************************************

    banner(
        text: string,
        subtitle?: string
    ): void {
        this.widget('banner', text, subtitle)
    }

    // **************************************
    // MARK: - TREE
    // **************************************

    tree(data: unknown): void {
        this.widget('tree', data)
    }

    // **************************************
    // MARK: - KEY VALUE
    // **************************************

    keyValue(data: unknown): void {
        this.widget('keyValue', data)
    }

    // **************************************
    // MARK: - SUMMARY
    // **************************************

    summary(data: unknown): void {
        this.widget('summary', data)
    }

    // **************************************
    // MARK: - JSON
    // **************************************

    json(data: unknown): void {
        this.widget('json', data)
    }

    // **************************************
    // MARK: - LIST
    // **************************************

    list(
        items: readonly unknown[],
        options?: { ordered?: boolean }
    ): void {
        this.widget('list', items, options)
    }

    // **************************************
    // MARK: - TABLE
    // **************************************

    table(
        data: unknown,
        options?: TableOptions
    ): void {
        this.widget('table', data, options)
    }

    // **************************************
    // MARK: - DIFF
    // **************************************

    diff(
        before: unknown,
        after: unknown
    ): void {
        this.widget('diff', before, after)
    }

    // **************************************
    // MARK: - TIMER
    // **************************************

    timer(label: string): LogActivity {
        return new LogActivity(this.output, this.bindings, { kind: 'timer', message: label })
    }

    // **************************************
    // MARK: - SPINNER
    // **************************************

    spinner(label: string): LogActivity {
        return new LogActivity(this.output, this.bindings, { kind: 'spinner', message: label })
    }

    // **************************************
    // MARK: - PROGRESS
    // **************************************

    progress(
        label: string,
        total: number
    ): LogActivity {

        return new LogActivity(this.output, this.bindings, {
            kind: 'progress',
            message: label,
            total: Number.isFinite(total) ? Math.max(0, total) : 0,
        })

    }

    // **************************************
    // MARK: - MEASURE
    // **************************************

    async measure<T>(
        label: string,
        operation: () => T | Promise<T>
    ): Promise<T> {

        const timer = this.timer(label)

        try {

            const result = await operation()
            timer.success()

            return result

        } catch (error) {

            timer.fail(error)
            throw error

        }

    }

    // **************************************
    // MARK: - STEP
    // **************************************

    step(label: string): void {
        this.output.emit('info', this.bindings, () => ({ kind: 'step', message: cleanText(label) }))
    }

    // **************************************
    // MARK: - SPACE
    // **************************************

    space(count = 1): void {

        if (Number.isFinite(count) && count >= 1) {
            this.output.emit('info', this.bindings, () => ({ kind: 'space', current: Math.min(Math.floor(count), 100) }))
        }

    }

    // **************************************
    // MARK: - RAW
    // **************************************

    raw(text: string): void {
        this.output.emit('info', this.bindings, () => ({ kind: 'raw', message: cleanText(text) }))
    }

    // **************************************
    // MARK: - CLEAR
    // **************************************

    clear(): void {

        if (this.output.live && this.isEnabled('info')) {
            console.clear()
        }

    }

    // **************************************
    // MARK: - FLUSH
    // **************************************

    flush(): Promise<void> {
        return this.output.flush()
    }

    // **************************************
    // MARK: - MESSAGE
    // **************************************

    private message(
        level: LogLevel,
        messages: unknown[]
    ): void {
        this.output.emit(level, this.bindings, () => this.messageDetails(messages))
    }

    // **************************************
    // MARK: - MESSAGE DETAILS
    // **************************************

    private messageDetails(messages: unknown[]) {

        const values = messages.filter(value => value !== undefined)
        const message = typeof values[0] === 'string' ? sanitize(values.shift(), this.output.options.values) as string : undefined
        const data = values.length ? values.map(value => sanitize(value, this.output.options.values)) : undefined

        return { message, data }

    }

    // **************************************
    // MARK: - WIDGET
    // **************************************

    private widget(
        kind: WidgetKind,
        ...args: unknown[]
    ): void {

        this.output.emit('info', this.bindings, () => {

            if (args.at(-1) === undefined) {
                args.pop()
            }

            const data = args.map((value, index) => {

                const isLayout = index === 1 && (kind === 'table' || kind === 'list')
                return sanitize(value, isLayout ? undefined : this.output.options.values)

            })

            return { kind, data }

        })

    }

}
