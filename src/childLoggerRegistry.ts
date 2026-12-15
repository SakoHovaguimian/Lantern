import { addAbortListener } from 'node:events'

import type { ChildRegistrationOptions } from './models/childRegistrationOptions.js'
import type { RegisteredChild } from './models/registeredChild.js'

// One index per root. Field names and ID types are part of the key.
export class ChildLoggerRegistry {

    private readonly fields = new Map<string, Map<string | number, RegisteredChild>>()

    register(child: RegisteredChild, options: ChildRegistrationOptions = {}): void {

        if (!options || typeof options !== 'object' || Array.isArray(options)) {
            throw new TypeError('registerChild() options must be an object')
        }

        const entries = Object.entries(child.ids)
        const { ttlMs, signal } = options

        for (const key of Object.keys(options)) {
            if (key !== 'ttlMs' && key !== 'signal') {
                throw new TypeError('registerChild() options must use ttlMs or signal')
            }
        }

        if (ttlMs !== undefined && (!Number.isInteger(ttlMs) || ttlMs < 1 || ttlMs > 2_147_483_647)) {
            throw new RangeError('ttlMs must be an integer from 1 to 2147483647')
        }

        if (signal !== undefined) {
            signal.throwIfAborted()
        }

        if (!entries.length) {
            throw new TypeError('Register a child with at least one identifier')
        }

        // Check every alias before adding any of them. A collision must never replace live work.
        for (const [field, id] of entries) {

            const validId = typeof id === 'string' ? id.trim().length > 0 : Number.isFinite(id)

            if (!field.trim() || !validId) {
                throw new TypeError('Child identifiers require a field name and a nonblank string or finite number')
            }

            if (this.get(field, id)) {
                throw new Error(`A child is already registered for this ${field}`)
            }

        }

        if (signal) {
            child.abortListener = addAbortListener(signal, () => this.remove(child))
        }

        if (ttlMs !== undefined) {
            child.expiresAt = performance.now() + ttlMs
            child.timer = setTimeout(() => this.remove(child), ttlMs).unref()
        }

        for (const [field, id] of entries) {

            let index = this.fields.get(field)

            if (!index) {
                index = new Map()
                this.fields.set(field, index)
            }

            index.set(id, child)

        }

    }

    get(field: string, id: string | number): RegisteredChild | undefined {

        const child = this.fields.get(field)?.get(id)

        // A busy event loop can delay the timer beyond the deadline.
        if (child?.expiresAt !== undefined && performance.now() >= child.expiresAt) {
            this.remove(child)
            return undefined
        }

        return child

    }

    remove(child: RegisteredChild): void {

        clearTimeout(child.timer)
        child.abortListener?.[Symbol.dispose]()

        for (const [name, value] of Object.entries(child.ids)) {

            const index = this.fields.get(name)

            if (index?.get(value) !== child) {
                continue
            }

            index.delete(value)

            if (!index.size) {
                this.fields.delete(name)
            }

        }

    }

}
