import type { LatencyOptions } from './models/latencyOptions.js'
import type { LogColorOptions } from './models/logColorOptions.js'
import type { LogLayout } from './models/logLayout.js'
import type { LogLevel } from './models/logLevel.js'
import type { LogStyleOptions } from './models/logStyleOptions.js'
import { type LogTheme, type LogThemeName, resolveThemeName } from './models/logTheme.js'
import { themePalette } from './models/themePalette.js'
import { textWidth, wrapText } from './textWidth.js'

export type { LatencyOptions } from './models/latencyOptions.js'
export type { LogLevel } from './models/logLevel.js'
export type { LogStyleOptions } from './models/logStyleOptions.js'
export { type LogColor, type LogTheme, type LogThemeName, logThemeNames } from './models/logTheme.js'

const milliseconds = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const seconds = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

// **************************************
// MARK: - HTTP LEVEL
// **************************************

export function httpLevel(status: number): LogLevel {

    if (status >= 500) {
        return 'error'
    }

    if (status >= 400) {
        return 'warn'
    }

    if (status >= 200 && status < 300) {
        return 'success'
    }

    return 'info'

}

// **************************************
// MARK: - DEFINE THEME
// **************************************

export function defineTheme(theme: LogTheme): LogTheme {

    themePalette(theme, theme.extends === 'ascii')
    return theme

}

// **************************************
// MARK: - CREATE STYLE
// **************************************

export function createStyle(options: LogStyleOptions = {}): LogStyle {
    return new LogStyle(options)
}

export class LogStyle {

    readonly layout: LogLayout
    readonly theme: LogThemeName
    readonly width: number
    readonly ascii: boolean
    readonly icons: boolean
    readonly colors: boolean
    private readonly palette: ReturnType<typeof themePalette>
    private readonly timings: LatencyOptions

    constructor(options: LogStyleOptions) {

        const theme = typeof options.theme === 'string' ? { extends: options.theme } : options.theme ?? {}
        const runtime = typeof process === 'undefined' ? undefined : process
        const width = options.width ?? (runtime?.stdout?.columns || 80)
        const force = runtime?.env?.FORCE_COLOR
        const useColor = !runtime?.env?.NO_COLOR && force !== '0' && Boolean(runtime?.stdout?.isTTY || force)

        this.width = Number.isFinite(width) ? Math.min(4096, Math.max(16, Math.floor(width))) : 80
        this.ascii = options.ascii ?? theme.extends === 'ascii'
        this.icons = options.icons ?? theme.extends !== 'minimal'
        this.colors = options.colors ?? useColor
        this.layout = options.layout ?? 'dense'
        this.theme = resolveThemeName(theme.extends)
        this.palette = themePalette(theme, this.ascii, this.layout)
        this.timings = options.latency ?? {}

    }

    // **************************************
    // MARK: - LENGTH
    // **************************************

    length(value: string): number {
        return textWidth(value)
    }

    // **************************************
    // MARK: - WRAP
    // **************************************

    wrap(
        value: string,
        width: number
    ): string[] {
        return wrapText(value, width)
    }

    // **************************************
    // MARK: - FIT
    // **************************************

    fit(
        value: string,
        width: number
    ): string {

        if (textWidth(value) <= width) {
            return value
        }

        const suffix = this.ascii ? '...'.slice(0, width) : '…'

        if (width <= suffix.length) {
            return width > 0 ? suffix : ''
        }

        const available = width - suffix.length
        const [prefix = ''] = wrapText(value, available, 'clip')

        return textWidth(prefix) <= available ? prefix + suffix : suffix

    }

    // **************************************
    // MARK: - PAD
    // **************************************

    pad(
        value: string,
        width: number
    ): string {
        return value + ' '.repeat(Math.max(0, width - textWidth(value)))
    }

    // **************************************
    // MARK: - MUTED
    // **************************************

    muted(value: string): string {
        return this.color(this.palette.muted, value)
    }

    // **************************************
    // MARK: - RULE
    // **************************************

    rule(value: string): string {
        return this.color(this.palette.track, value)
    }

    // **************************************
    // MARK: - EMPHASIS
    // **************************************

    strong(value: string): string {
        return this.color(this.palette.strong, value, { bold: true })
    }

    // **************************************
    // MARK: - PAINT
    // **************************************

    paint(
        level: LogLevel,
        value: string,
        options?: LogColorOptions
    ): string {
        return this.color(this.palette.levels[level].color, value, options)
    }

    // **************************************
    // MARK: - BADGE
    // **************************************

    badge(
        level: LogLevel,
        label?: string
    ): string {

        const style = this.palette.levels[level]
        const title = this.levelTitle(level, label ?? this.pad(style.title, 7))

        return this.color(style.color, ` ${title} `, { bold: true, background: style.background })

    }

    // **************************************
    // MARK: - LATENCY LEVEL
    // **************************************

    latencyLevel(durationMs: number): LogLevel {

        if (durationMs >= (this.timings.errorMs ?? 1500)) {
            return 'error'
        }

        if (durationMs >= (this.timings.warnMs ?? 500)) {
            return 'warn'
        }

        return 'success'

    }

    // **************************************
    // MARK: - LATENCY
    // **************************************

    latency(durationMs: number): string {

        const { width = 10, unit = 'ms', maxMs = 2000 } = this.timings
        // A wrapped bar also needs six cells for its continuation guide.
        const cells = Math.min(this.width - 16, Math.max(0, Math.floor(width)))
        const empty = this.ascii ? '-' : '─'

        if (!Number.isFinite(durationMs) || durationMs < 0) {
            return this.muted(cells ? empty.repeat(cells) + '       n/a' : 'n/a')
        }

        const useSeconds = unit === 's' || (unit === 'auto' && durationMs >= 1000)
        const elapsed = useSeconds ? `${seconds.format(durationMs / 1000)} s` : `${milliseconds.format(durationMs)} ms`
        const color = this.palette.levels[this.latencyLevel(durationMs)].color

        if (!cells) {
            return this.color(color, elapsed, { bold: true })
        }

        const ratio = Math.min(1, durationMs / Math.max(1, maxMs))
        const units = Math.max(durationMs > 0 ? 1 : 0, Math.round(ratio * cells * 8))

        const filled = this.ascii
            ? '#'.repeat(Math.ceil(units / 8))
            : '█'.repeat(Math.floor(units / 8)) + ' ▏▎▍▌▋▊▉'.charAt(units % 8).trim()

        const track = this.rule(empty.repeat(cells - filled.length))
        return `${this.color(color, filled)}${track}  ${this.color(color, elapsed.padStart(8), { bold: true })}`

    }

    // **************************************
    // MARK: - PRETTY TREE
    // **************************************

    tree(
        level: LogLevel,
        headline: string,
        fields: [string, string][],
        timestamp?: string
    ): string {

        const title = this.levelTitle(level, this.palette.levels[level].title)
        const corner = this.ascii ? '+-' : '╭─'
        const line = this.ascii ? '--' : '──'
        const branch = this.paint(level, this.ascii ? '|  ' : '│  ')
        const lastBranch = this.paint(level, this.ascii ? '+- ' : '╰─ ')
        const titleWidth = textWidth(title) + (this.layout === 'hono' ? 1 : 2)
        const labelWidth = Math.min(Math.max(8, this.width - 15), Math.max(11, titleWidth))
        const levelName = textWidth(title) < labelWidth ? title : this.palette.levels[level].title
        const label = this.pad(this.fit(levelName, labelWidth - 1), labelWidth)
        // Bold box-drawing glyphs can fall back to a wider font than the vertical guide.
        const prefix = fields.length && !this.ascii
            ? this.paint(level, `${corner} `) + this.paint(level, label, { bold: true })
            : this.paint(level, `${fields.length ? corner : line} ${label}`, { bold: true })
        const width = this.width - labelWidth - 3
        const rows: string[] = []
        const time = timestamp ? `  ${timestamp}` : ''
        const wrapTimestamp = time && textWidth(headline + time) > width
        const lines = wrapText(wrapTimestamp ? headline : headline + time, width)

        for (const [index, value] of lines.entries()) {

            const continuation = fields.length ? branch : '   '
            const start = index === 0 ? prefix : continuation + ' '.repeat(labelWidth)
            rows.push(start + value)

        }

        if (wrapTimestamp && timestamp) {

            const continuation = fields.length ? branch : '   '
            const indent = textWidth(timestamp) <= width ? ' '.repeat(labelWidth) : ''
            rows.push(continuation + indent + timestamp)

        }

        for (const [fieldIndex, [name, value]] of fields.entries()) {

            const wrappedValue = wrapText(value, width)

            for (const [index, text] of wrappedValue.entries()) {

                const last = fieldIndex === fields.length - 1 && index === wrappedValue.length - 1
                const key = index === 0 ? this.fit(name, labelWidth - 1) : ''
                rows.push((last ? lastBranch : branch) + this.muted(this.pad(key, labelWidth)) + text)

            }

        }

        return rows.join('\n')

    }

    // **************************************
    // MARK: - LEVEL TITLE
    // **************************************

    private levelTitle(
        level: LogLevel,
        label: string
    ): string {

        const icon = this.palette.levels[level].icon
        return this.icons && icon ? `${icon} ${label}` : label

    }

    // **************************************
    // MARK: - COLOR
    // **************************************

    private color(
        rgb: string,
        value: string,
        options: LogColorOptions = {}
    ): string {

        if (!this.colors || !value) {
            return value
        }

        const fill = options.background ? `;48;2;${options.background}` : ''
        const prefix = `\x1b[${options.bold ? '1;' : ''}38;2;${rgb}${fill}m`
        const lines = value.split('\n').map(line => `${prefix}${line}\x1b[0m`)

        return lines.join('\n')

    }

}
