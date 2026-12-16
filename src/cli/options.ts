import {
    defineTheme,
    latencyUnits,
    logFormats,
    logLayouts,
    type LogLevel,
    type LogTheme,
    type LogThemeName,
    logThemeNames,
    logThresholds,
    type PrettyLoggerOptions,
} from '../index.js'
import { logLevels } from '../models/logLevel.js'
import { resolveLayout } from '../models/logLayout.js'
import { legacyThemeName, resolveThemeName } from '../models/logTheme.js'

import { sceneNames } from './examples.js'

function choice<T extends string>(value: string | null, choices: readonly T[], fallback: T): T {

    if (!value) {
        return fallback
    }

    const match = choices.find(option => option === value)

    if (!match) {
        throw new Error(`Choose one of ${choices.join(', ')}`)
    }

    return match

}

export function numberOption(value: string | null, fallback: number, min: number, max: number) {

    if (!value) {
        return fallback
    }

    const number = Number(value)

    if (!Number.isInteger(number) || number < min || number > max) {
        throw new Error(`Expected a whole number from ${min} to ${max}`)
    }

    return number

}

function fields(value: string | null): string[] | undefined {

    const names = value?.slice(0, 180).split(',').map(name => name.trim()).filter(Boolean)
    return names?.length ? names : undefined

}

function configureTheme(theme: LogThemeName, params: URLSearchParams) {

    const color = (name: string) => params.get(name)?.slice(0, 8) as LogTheme['muted'] || undefined
    const levels: LogTheme['levels'] = {}
    const muted = color('muted')
    const strong = color('strong')
    const track = color('track')

    for (const level of Object.keys(logLevels) as LogLevel[]) {

        const foreground = color(level)
        const background = color(`${level}.background`)
        const label = params.get(`${level}.label`)?.slice(0, 16) || undefined
        const icon = params.get(`${level}.icon`)?.slice(0, 8) || undefined

        if (foreground || background || label || icon) {

            levels[level] = {
                color: foreground,
                background,
                label,
                icon,
            }

        }

    }

    if (!muted && !strong && !track && !Object.keys(levels).length) {
        return theme
    }

    return defineTheme({
        extends: theme,
        levels,
        muted,
        strong,
        track,
    })

}

export function readPreview(params: URLSearchParams) {

    const preset = choice<LogThemeName>(params.get('theme'), [...logThemeNames, legacyThemeName], 'lantern')
    const theme = resolveThemeName(preset)
    const scene = choice(params.get('scene'), [...sceneNames, 'all'], 'everyday')
    const colors = params.has('colors') ? params.get('colors') === 'true' : undefined
    const samplePercent = numberOption(params.get('samplePercent'), 100, 0, 100)
    const format = choice(params.get('format'), logFormats, 'compact')
    const layout = format === 'compact' || format === 'pretty'
        ? choice(params.get('layout'), logLayouts, resolveLayout(format))
        : undefined

    const options: PrettyLoggerOptions = {
        theme: configureTheme(theme, params),
        format,
        layout,
        level: choice(params.get('level'), logThresholds, 'debug'),
        width: numberOption(params.get('width'), 80, 24, 200),
        icons: params.has('icons') ? params.get('icons') !== 'false' : undefined,
        timestamps: params.get('timestamps') !== 'false',
        ascii: params.has('ascii') ? params.get('ascii') === 'true' : undefined,
        colors,
        name: params.get('name')?.slice(0, 32) || undefined,
        payloads: params.get('payloads') === 'true',
        sampleRate: samplePercent / 100,
        collapseRepeats: params.get('collapseRepeats') === 'true',
        latency: {
            warnMs: numberOption(params.get('warnMs'), 500, 0, 60000),
            errorMs: numberOption(params.get('errorMs'), 1500, 0, 60000),
            maxMs: numberOption(params.get('maxMs'), 2000, 1, 60000),
            width: numberOption(params.get('barWidth'), 10, 0, 40),
            unit: choice(params.get('unit'), latencyUnits, 'ms'),
        },
        values: {
            redact: fields(params.get('redact')),
            maxDepth: numberOption(params.get('maxDepth'), 6, 0, 12),
            maxArrayLength: numberOption(params.get('maxArrayLength'), 30, 0, 100),
            maxFields: numberOption(params.get('maxFields'), 50, 0, 100),
            maxStringLength: numberOption(params.get('maxStringLength'), 1024, 0, 4096),
            maxFrames: numberOption(params.get('maxFrames'), 5, 0, 20),
            excludeFrames: fields(params.get('excludeFrames')),
            codeFrame: params.get('codeFrame') === 'true',
        },
    }

    return { options, scene, theme, traced: params.get('traced') !== 'false' }

}
