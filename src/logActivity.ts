import type { LogOutput } from './logOutput.js'
import { progressBar } from './logRenderer.js'
import { cleanText, sanitize } from './logValues.js'
import type { ActivityDetails } from './models/logEvent.js'

export class LogActivity {

    private readonly output: LogOutput
    private readonly bindings?: Record<string, unknown>
    private readonly details: ActivityDetails
    private readonly started = performance.now()
    private readonly owner = Symbol()
    private interval?: NodeJS.Timeout
    private finished = false

    constructor(
        output: LogOutput,
        bindings: Record<string, unknown> | undefined,
        details: ActivityDetails
    ) {

        this.output = output
        this.bindings = bindings
        this.details = { ...details, message: cleanText(details.message ?? '') }

        if (details.kind === 'spinner' && output.enabled('info')) {
            this.startSpinner()
        }

    }

    // **************************************
    // MARK: - UPDATE
    // **************************************

    update(current: number): void {

        if (this.finished || this.details.kind !== 'progress' || !Number.isFinite(current)) {
            return
        }

        const total = this.details.total ?? 0
        this.details.current = Math.max(0, Math.min(current, total))

        if (this.output.live) {

            const bar = progressBar(this.output.style(), this.details.current, total)
            this.output.preview(this.owner, `${bar}  ${this.details.message}`)

        } else {
            this.output.emit('info', this.bindings, () => ({ ...this.details }))
        }

    }

    // **************************************
    // MARK: - SUCCESS
    // **************************************

    success(
        message?: string,
        durationMs?: number
    ): void {

        if (!this.finish()) {
            return
        }

        this.output.emit('success', this.bindings, () => ({
            ...this.details,
            current: this.details.total,
            message: message === undefined ? this.details.message : cleanText(message),
            durationMs: durationMs ?? this.elapsed(),
        }))

    }

    // **************************************
    // MARK: - FAIL
    // **************************************

    fail(error?: unknown): void {

        if (!this.finish()) {
            return
        }

        this.output.emit('error', this.bindings, () => ({
            ...this.details,
            durationMs: this.elapsed(),
            data: error === undefined ? undefined : [sanitize(error, this.output.options.values)],
        }))

    }

    // **************************************
    // MARK: - STOP
    // **************************************

    stop(): void {
        this.finish()
    }

    // **************************************
    // MARK: - START SPINNER
    // **************************************

    private startSpinner(): void {

        if (!this.output.live) {

            this.output.emit('info', this.bindings, () => ({ ...this.details }))
            return

        }

        const style = this.output.style()
        const frames = style.ascii ? '|/-\\' : '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
        let frame = 0

        const draw = () => {

            const icon = style.paint('info', frames.charAt(frame++ % frames.length))
            this.output.preview(this.owner, ` ${icon}  ${this.details.message}`)

        }

        draw()
        this.interval = setInterval(draw, 90)
        this.interval.unref()

    }

    // **************************************
    // MARK: - ELAPSED
    // **************************************

    private elapsed(): number {
        return Math.round((performance.now() - this.started) * 100) / 100
    }

    // **************************************
    // MARK: - FINISH
    // **************************************

    private finish(): boolean {

        if (this.finished) {
            return false
        }

        this.finished = true
        clearInterval(this.interval)
        this.output.clearPreview(this.owner)

        return true

    }

}
