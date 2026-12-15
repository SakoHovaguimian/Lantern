import type { PrettyLogger } from '../prettyLogger.js'
import type { ChildIdentifiers } from './childIdentifiers.js'

export interface RegisteredChild {
    logger: PrettyLogger
    ids: ChildIdentifiers
    expiresAt?: number
    timer?: NodeJS.Timeout
    abortListener?: Disposable
}
