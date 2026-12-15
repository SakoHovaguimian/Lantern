import type { RegisteredChild } from './models/registeredChild.js'

// One index per root. Field names and ID types are part of the key.
export class ChildLoggerRegistry {

    private readonly fields = new Map<string, Map<string | number, RegisteredChild>>()

    register(child: RegisteredChild): void {

        const entries = Object.entries(child.ids)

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
        return this.fields.get(field)?.get(id)
    }

    remove(child: RegisteredChild): void {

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
