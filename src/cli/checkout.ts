import type { LogSource } from '../models/logSource.js'

// Keep previews deterministic and never read files from the project running the CLI.
const location = 'saveOrder (src/orders.ts:18:11)'

export function checkoutError(error: Error): Error {

    error.stack = `${error.name}: ${error.message}\n    at ${location}\n    at checkout (src/checkout.ts:42:5)`
    return error

}

export const demoSource: LogSource = {
    location: frame => frame,
    excerpt: frame => frame === location ? `  16  async function saveOrder(order) {
  17      const row = normalize(order)
> 18      await db.insert(row)
  19      return row.id
  20  }` : undefined,
}
