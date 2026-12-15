import type { LogSource } from './logSource.js'

export interface LogValueOptions {
    /** A custom source mapper for virtual files. Replaces filesystem lookups. */
    source?: LogSource
    /** A key at any depth or a path relative to one argument, e.g. users.*.email. */
    redact?: readonly string[]
    maxDepth?: number
    maxArrayLength?: number
    maxFields?: number
    maxStringLength?: number
    maxFrames?: number
    /** Substrings excluded in addition to dependency and Node internals. */
    excludeFrames?: readonly string[]
    /** Opt into a local source excerpt, disabled in production. */
    codeFrame?: boolean
}
