export interface ChildRegistrationOptions {
    /** Expire this registration after a fixed number of milliseconds. */
    ttlMs?: number
    /** Release all IDs when the operation is cancelled. */
    signal?: AbortSignal
}
