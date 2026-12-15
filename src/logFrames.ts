import { readFileSync, realpathSync, statSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { LogSource } from './models/logSource.js'

const root = process.cwd() + sep
const rootUrl = pathToFileURL(root).href
const localEnvironments = new Set([undefined, 'development', 'local', 'dev', 'test'])

// **************************************
// MARK: - PROJECT SOURCE LOCATION
// **************************************

function location(frame: string): string {

    // V8 has already applied any active source maps (tsx, --enable-source-maps).
    const relative = frame.replace(rootUrl, '').replace(root, '').replaceAll('\\', '/')
    return relative.replace(/\.([cm]?[tj]sx?)\?[^:()]+(?=:\d+:\d+)/, '.$1')

}

// **************************************
// MARK: - LOCAL SOURCE EXCERPT
// **************************************

function excerpt(frame: string): string | undefined {

    if (!localEnvironments.has(process.env.NODE_ENV) || !localEnvironments.has(process.env.APP_ENV)) {
        return undefined
    }

    const match = /(?:^|\()(src\/[\w./ -]+\.[cm]?[jt]sx?):(\d+):\d+\)?$/.exec(frame)
    const file = match?.[1]
    const line = Number(match?.[2])

    if (!file || file.includes('..') || !line) {
        return undefined
    }

    try {

        const path = resolve(root, file)

        if (realpathSync(path) !== path) {
            return undefined
        }

        const stats = statSync(path)

        if (!stats.isFile() || stats.size > 256 * 1024) {
            return undefined
        }

        const lines = readFileSync(path, 'utf8').split(/\r?\n/)

        if (line > lines.length) {
            return undefined
        }

        const rows: string[] = []
        const width = String(line + 2).length

        for (let index = Math.max(1, line - 2); index <= Math.min(line + 2, lines.length); index++) {

            const marker = index === line ? '>' : ' '
            rows.push(`${marker} ${String(index).padStart(width)}  ${lines[index - 1]}`)

        }

        return rows.join('\n')

    } catch {
        return undefined
    }

}

export const projectSource: LogSource = { location, excerpt }
