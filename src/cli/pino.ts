#!/usr/bin/env node
import { once } from 'node:events'
import { createInterface } from 'node:readline'

import { createPinoPrinter } from '../adapters/pino.js'

import { handleClosedPipe } from './cliOutput.js'

process.stdout.on('error', handleClosedPipe)
process.stderr.on('error', handleClosedPipe)

const format = process.argv.includes('--pretty') ? 'pretty' : 'compact'
const printer = createPinoPrinter({ format })
const input = createInterface({ input: process.stdin, crlfDelay: Infinity })

for await (const line of input) {

    printer.print(line)

    for (const stream of [process.stdout, process.stderr]) {

        if (stream.writableNeedDrain) {
            await once(stream, 'drain')
        }

    }

}

await printer.flush()
