import type { LogLayout } from './logLayout.js'
import { type LogLevel, logLevels } from './logLevel.js'
import { type LogColor, type LogTheme, type LogThemeName, resolveThemeName } from './logTheme.js'

const asciiIcons: Record<LogLevel, string> = {
    trace: '.',
    log: '*',
    info: 'i',
    success: '+',
    warn: '!',
    error: 'x',
    fatal: 'X',
    debug: '?',
    assert: '=',
}

const lightLevels: Record<LogLevel, [string, string]> = {
    trace: ['83;99;122', '236;240;245'],
    log: ['30;44;65', '228;234;241'],
    info: ['14;82;157', '222;239;255'],
    success: ['0;100;69', '215;247;232'],
    warn: ['133;72;0', '255;239;205'],
    error: ['170;30;58', '255;227;232'],
    fatal: ['255;255;255', '162;32;60'],
    debug: ['105;53;171', '239;229;255'],
    assert: ['0;98;116', '216;246;250'],
}

const highContrastLevels: Record<LogLevel, string> = {
    trace: '229;231;235',
    log: '255;255;255',
    info: '116;210;255',
    success: '110;255;160',
    warn: '255;232;77',
    error: '255;143;150',
    fatal: '255;109;117',
    debug: '222;177;255',
    assert: '97;251;252',
}

// **************************************
// MARK: - RGB COLOR
// **************************************

function rgb(
    color: LogColor | undefined,
    fallback: string
): string {

    if (color === undefined) {
        return fallback
    }

    if (!/^#[a-f\d]{6}$/i.test(color)) {
        throw new TypeError('Log colors must use #RRGGBB')
    }

    const value = Number.parseInt(color.slice(1), 16)
    return `${value >> 16};${(value >> 8) & 255};${value & 255}`

}

// **************************************
// MARK: - LEVEL COLORS
// **************************************

function levelColors(
    preset: LogThemeName,
    level: LogLevel
): [string, string] {

    const defaults = logLevels[level]

    switch (preset) {

        case 'light':
            return lightLevels[level]

        case 'highContrast':
            return [highContrastLevels[level], '0;0;0']

        case 'monochrome':
            return ['238;238;238', '58;58;58']

        case 'minimal':
            return [defaults.color, '']

        default:
            return [defaults.color, defaults.background]

    }

}

// **************************************
// MARK: - THEME PALETTE
// **************************************

export function themePalette(
    theme: LogTheme,
    ascii: boolean,
    layout: LogLayout = 'dense'
) {

    const preset = resolveThemeName(theme.extends)
    let muted = '156;174;198'
    let strong = '239;243;253'
    let track = layout === 'hono' && preset === 'lantern' ? '50;65;87' : '68;85;108'

    if (preset === 'light') {

        muted = '83;99;122'
        strong = '30;44;65'
        track = '175;190;211'

    } else if (preset === 'monochrome') {

        muted = '174;174;174'
        strong = '244;244;244'
        track = '98;98;98'

    } else if (preset === 'highContrast') {

        muted = '215;223;235'
        strong = '255;255;255'
        track = '138;154;179'

    }

    const levels = {} as Record<LogLevel, {
        title: string
        icon: string
        color: string
        background: string
    }>

    for (const level of Object.keys(logLevels) as LogLevel[]) {

        const [color, background] = levelColors(preset, level)
        const defaults = logLevels[level]
        const custom = theme.levels?.[level]
        const icon = ascii ? asciiIcons[level] : defaults.icon

        levels[level] = {
            title: custom?.label ?? defaults.title,
            icon: custom?.icon ?? icon,
            color: rgb(custom?.color, color),
            background: rgb(custom?.background, background),
        }

        if (/[\p{Control}]/u.test(levels[level].title + levels[level].icon)) {
            throw new TypeError('Log labels and icons must be single-line plain text')
        }

    }

    return {
        muted: rgb(theme.muted, muted),
        strong: rgb(theme.strong, strong),
        track: rgb(theme.track, track),
        levels,
    }

}
