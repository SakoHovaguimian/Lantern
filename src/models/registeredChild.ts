import type { PrettyLogger } from '../prettyLogger.js'

export interface RegisteredChild {
    logger: PrettyLogger
    ids: Readonly<Record<string, string | number>>
}
