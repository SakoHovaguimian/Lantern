import { appendFile, rename, stat } from 'node:fs/promises'

import type { LogFileOptions } from '../models/logFileOptions.js'
import type { LogTransport } from '../models/logTransport.js'

// **************************************
// MARK: - ROTATE
// **************************************

async function rotate(
    path: string,
    keep: number
): Promise<void> {

    for (let index = keep; index > 0; index--) {

        const previous = index === 1 ? path : `${path}.${index - 1}`

        try {
            await rename(previous, `${path}.${index}`)
        } catch (error) {

            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw error
            }

        }

    }

}

// **************************************
// MARK: - FILE TRANSPORT
// **************************************

export function fileTransport(
    path: string,
    options: LogFileOptions = {}
): LogTransport {

    const { maxBytes = 10 * 1024 * 1024, keep = 3 } = options

    if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
        throw new RangeError('maxBytes must be a positive integer')
    }

    if (!Number.isSafeInteger(keep) || keep < 1 || keep > 100) {
        throw new RangeError('keep must be between 1 and 100')
    }

    let tail = Promise.resolve()
    let size: number | undefined

    async function append(line: string) {

        if (size === undefined) {

            try {
                size = (await stat(path)).size
            } catch (error) {

                if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                    throw error
                }

                size = 0

            }

        }

        const bytes = Buffer.byteLength(line)

        if (size && size + bytes > maxBytes) {

            await rotate(path, keep)
            size = 0

        }

        await appendFile(path, line, { mode: 0o600 })
        size += bytes

    }

    const transport: LogTransport = {
        write(event) {

            const line = JSON.stringify(event) + '\n'
            const write = tail.then(() => append(line))

            // The caller observes the failure. Keep later writes independent.
            tail = write.catch(() => {
                size = undefined
            })

            return write

        },
        flush: () => tail,
    }

    return transport

}

export type { LogFileOptions } from '../models/logFileOptions.js'
