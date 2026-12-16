import type { LogLevel } from './logLevel.js'

export const logThemeNames = ['lantern', 'minimal', 'monochrome', 'light', 'highContrast', 'ascii'] as const

// Accept existing presets without listing a duplicate theme in the playground.
export const legacyThemeName = 'obelisk'
export type LogThemeName = typeof logThemeNames[number] | typeof legacyThemeName
export type LogColor = `#${string}`

export function resolveThemeName(name: LogThemeName = 'lantern') {
    return name === legacyThemeName ? 'lantern' : name
}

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
