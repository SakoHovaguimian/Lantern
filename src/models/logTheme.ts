import type { LogLevel } from './logLevel.js'

export const logThemeNames = ['obelisk', 'minimal', 'monochrome', 'light', 'highContrast', 'ascii'] as const

export type LogThemeName = typeof logThemeNames[number]
export type LogColor = `#${string}`

export interface LogTheme {
    extends?: LogThemeName
    levels?: Partial<Record<LogLevel, {
        label?: string
        icon?: string
        color?: LogColor
        background?: LogColor
    }>>
    muted?: LogColor
    strong?: LogColor
    track?: LogColor
}
