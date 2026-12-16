#!/usr/bin/env node
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

import { logFormats, logLayouts, logThemeNames } from '../index.js'
import { themePalette } from '../models/themePalette.js'

import { handleClosedPipe } from './cliOutput.js'
import { liveTasks, preview, sceneNames } from './examples.js'
import { numberOption, readPreview } from './options.js'

const assets = new Map<string, [string, string]>([
    ['/', ['index.html', 'text/html; charset=utf-8']],
    ['/style.css', ['style.css', 'text/css; charset=utf-8']],
    ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
    ['/lantern.png', ['lantern.png', 'image/png']],
])

function serve(port: number) {

    const host = '127.0.0.1'
    const origin = `http://${host}:${port}`

    const server = createServer(async (request, response) => {

        response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
        response.setHeader('Cache-Control', 'no-store')
        response.setHeader('X-Content-Type-Options', 'nosniff')

        const localGet = request.method === 'GET' && request.headers.host === `${host}:${port}`

        if (!localGet || !request.url || request.url.length > 8192) {

            response.writeHead(400).end()
            return

        }

        try {

            const { pathname, searchParams } = new URL(request.url, origin)

            if (pathname === '/preview') {

                const { options, scene, theme, traced } = readPreview(searchParams)
                const sections = await preview(options, scene, traced)
                const palette = themePalette({ extends: theme }, options.ascii ?? theme === 'ascii', options.layout)
                response.setHeader('Content-Type', 'application/json')
                response.end(JSON.stringify({ sections, options, palette }))

                return

            }

            const asset = assets.get(pathname)

            if (!asset) {

                response.writeHead(404).end()
                return

            }

            const [file, type] = asset
            const body = await readFile(new URL(file, import.meta.url))
            response.setHeader('Content-Type', type)
            response.end(body)

        } catch (error) {

            response.writeHead(400)
            response.end(error instanceof Error ? error.message : 'Could not render the preview.')

        }

    })

    server.listen(port, host, () => console.log(`Lantern logger playground   ${origin}\n`))

}

// Expand one repeated flag at a time. Even large sweeps only hold one preview in memory.
function* combinations(params: URLSearchParams, keys: string[]): Generator<URLSearchParams> {

    const [key, ...remaining] = keys

    if (!key) {

        yield params
        return

    }

    for (const value of new Set(params.getAll(key))) {

        const selected = new URLSearchParams(params)
        selected.set(key, value)
        yield* combinations(selected, remaining)

    }

}

async function terminal(params: URLSearchParams) {

    if (params.has('all')) {

        params.delete('theme')
        params.delete('format')

        for (const theme of logThemeNames) {
            params.append('theme', theme)
        }

        for (const format of logFormats) {
            params.append('format', format)
        }

    } else if (!params.has('scene')) {
        params.set('scene', 'all')
    }

    const axes = [...new Set(params.keys())].filter(key => params.getAll(key).length > 1)

    for (const selected of combinations(params, axes)) {

        const { options, scene, traced } = readPreview(selected)

        if (axes.length) {

            const heading = axes.map(key => `${key}=${selected.get(key)}`).join('  ')
            process.stderr.write(`\n${heading}\n\n`)

        }

        const sections = await preview(options, scene, traced)

        for (const [index, { name, output }] of sections.entries()) {

            if (scene === 'compare' && options.format === 'json' && index === 0) {
                continue
            }

            if (scene === 'all' && options.format !== 'json' && index > 0 && output) {
                process.stdout.write('\n')
            }

            if (scene === 'compare' && options.format !== 'json') {
                process.stdout.write(`\n${name}\n\n`)
            }

            if (output && !process.stdout.write(output.endsWith('\n') ? output : `${output}\n`)) {
                await once(process.stdout, 'drain')
            }

        }

    }

}

process.stdout.on('error', handleClosedPipe)
process.stderr.on('error', handleClosedPipe)

const params = new URLSearchParams()

for (const arg of process.argv.slice(2)) {

    const [key = '', ...values] = arg.replace(/^--/, '').split('=')
    params.append(key, values.length ? values.join('=') : 'true')

}

if (params.has('help')) {

    console.log(`lantern-logs [--port=4317]
lantern-logs --terminal [--scene=all] [--format=pretty] [--layout=hono] [--theme=lantern] [--width=80]
lantern-logs --all [--scene=everyday]
lantern-logs --live

Scenes    ${sceneNames.join(', ')}, all
Themes    ${logThemeNames.join(', ')}
Formats   ${logFormats.join(', ')}
Layouts   ${logLayouts.join(', ')}

Repeat a flag to render every combination of the supplied values.
Use the playground to try combinations. Its query parameters also work as --name=value flags.`)

} else if (params.has('live')) {
    await liveTasks(readPreview(params).options)
} else if (params.has('terminal') || params.has('all')) {
    await terminal(params)
} else {
    serve(numberOption(params.get('port'), 4317, 1024, 65535))
}
