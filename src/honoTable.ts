import { Console } from 'node:console'
import { Writable } from 'node:stream'

import type { LogStyle } from './logFormat.js'

// Capture the same table as console.table without bypassing the logger's writer.
// Leave complex records, custom columns and narrow terminals to the adaptive renderer.
export function honoTable(style: LogStyle, data: unknown): string | undefined {

    if (style.ascii || !data || typeof data !== 'object') {
        return
    }

    const rows = Object.values(data)
    const tail = Array.isArray(data) ? data.at(-1) : undefined
    const keys = new Set<string>()

    if (!rows.length || (typeof tail === 'string' && /^… \d+ more$/.test(tail))) {
        return
    }

    for (const row of rows) {

        if (!row || typeof row !== 'object') {
            continue
        }

        for (const [key, value] of Object.entries(row)) {

            keys.add(key)

            if (keys.size * 3 > style.width || (value && typeof value === 'object')) {
                return
            }

        }

    }

    let output = ''
    const stdout = new Writable({
        write(chunk, _encoding, done) {
            output += chunk.toString()
            done()
        },
    })

    // Node's fixed green/yellow palette is for the original dark background.
    const printer = new Console({ stdout, colorMode: style.colors && style.theme === 'obelisk' })
    printer.table(data)
    stdout.end()

    if (output && output.split('\n').every(line => style.length(line) <= style.width)) {
        return output
    }

}
