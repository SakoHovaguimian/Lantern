import type { BrowserLoggerOptions } from './models/browserLoggerOptions.js'
import { logLayouts } from './models/logLayout.js'
import { logFormats } from './models/logOutputFormat.js'
import { logThresholds } from './models/logThreshold.js'
import type { PrettyLoggerOptions } from './models/prettyLoggerOptions.js'

// Keep runtime checks for JavaScript and spread objects in sync with the public types.
const shared = {
    name: true,
    level: true,
    format: true,
    theme: true,
    icons: true,
    colors: true,
    timestamps: true,
    values: true,
} as const

const browserOptions: Record<keyof BrowserLoggerOptions, true> = { ...shared, console: true }
const nodeOptions: Record<keyof PrettyLoggerOptions, true> = {
    ...shared,
    layout: true,
    width: true,
    latency: true,
    ascii: true,
    payloads: true,
    sampleRate: true,
    collapseRepeats: true,
    live: true,
    write: true,
    transports: true,
    onError: true,
    clock: true,
}

export function validateOptions(
    options: PrettyLoggerOptions | BrowserLoggerOptions,
    platform: 'node' | 'browser'
): void {

    const allowed = platform === 'node' ? nodeOptions : browserOptions

    if (!options || typeof options !== 'object' || Array.isArray(options)) {
        throw new TypeError('Logger options must be an object')
    }

    for (const key of Object.keys(options)) {
        if (!Object.hasOwn(allowed, key)) {
            throw new TypeError(`Unknown logger option ${JSON.stringify(key)}. Supported options are ${Object.keys(allowed).join(', ')}`)
        }
    }

    if (options.level !== undefined && !logThresholds.includes(options.level)) {
        throw new TypeError(`level must be one of ${logThresholds.join(', ')}`)
    }

    if (options.format !== undefined && !logFormats.includes(options.format)) {
        throw new TypeError(`format must be one of ${logFormats.join(', ')}`)
    }

    if ('layout' in options && options.layout !== undefined && !logLayouts.includes(options.layout)) {
        throw new TypeError(`layout must be one of ${logLayouts.join(', ')}`)
    }

    if ('sampleRate' in options && options.sampleRate !== undefined) {
        const rate = options.sampleRate
        if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
            throw new RangeError('sampleRate must be a number from 0 to 1')
        }
    }

}
