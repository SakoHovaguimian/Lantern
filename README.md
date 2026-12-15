# Obelisk Logger

Readable terminal logs and structured JSON from the same calls. Print tables, time work, and follow a request through asynchronous services. The core uses Node built-ins and includes TypeScript declarations.

## Install from GitHub

Use Node.js 22.12 or later. Run this command in your project to install or upgrade to [Obelisk Logger 1.1.0](https://github.com/SakoHovaguimian/obelisk-logger/releases/tag/1.1.0). npm downloads the prebuilt package from GitHub.

```sh
npm install https://github.com/SakoHovaguimian/obelisk-logger/releases/download/1.1.0/obelisk-logger-1.1.0.tgz
```

Run `npx obelisk-logs` to open the [local playground](http://127.0.0.1:4317). Choose **Compare** to switch between the original Hono Template output and the live renderer.

```ts
import { log } from 'obelisk-logger'

log.info('Order saved', { orderId: 42, itemCount: 3 })
log.warn('Retrying', { attempt: 2, maxAttempts: 3 })
log.table([
    { orderId: 42, status: 'new' },
    { orderId: 43, status: 'sent' },
])
```

![Obelisk compact messages, status badges, latency bars and a service table](https://raw.githubusercontent.com/SakoHovaguimian/obelisk-logger/main/docs/everyday.png)

## Explore the output

Run `npx obelisk-logs` after installing the package and open [the local playground](http://127.0.0.1:4317). Use `--port=4318` if the port is busy. The page renders [sample calls](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/cli/examples.ts) with the actual logger. Select a scene, adjust the controls, then copy the configuration or output. The URL retains those settings. Use sample values only.

| Try it | Command |
| --- | --- |
| Compare five calls with the original Hono Template | `npx obelisk-logs --terminal --scene=compare --format=pretty --layout=hono` |
| Compare both layouts with the same HTTP traffic | `npx obelisk-logs --terminal --scene=requests --format=pretty --layout=hono --layout=dense` |
| Print the catalog | `npx obelisk-logs --terminal --level=trace` |
| Compare six themes and four formats for each example | `npx obelisk-logs --all --scene=all --level=trace` |
| Cross two widths with both icon settings | `npx obelisk-logs --terminal --scene=everyday --width=42 --width=80 --icons=true --icons=false` |
| Stack wide tables on a narrow terminal | `npx obelisk-logs --terminal --scene=tables --width=36` |
| Inspect a nested cause and sample source | `npx obelisk-logs --terminal --scene=errors --format=pretty --codeFrame=true` |
| See live progress and a spinner | `npx obelisk-logs --live` |
| Pipe machine-readable examples to another tool | `npx obelisk-logs --terminal --format=json` |
| Measure rendering without terminal writes | `npx obelisk-logs-bench` |

Scenes are `everyday`, `compare`, `levels`, `requests`, `errors`, `tables`, `headings`, `data`, `tasks` and `all`. Repeat any preview flag to print every combination of its values with the other repeated flags. The `--all` switch selects every built-in theme and format. Combination labels go to stderr. The page exposes the visual settings, including individual badge colors, icons, labels, latency thresholds, width, filters and data limits. Pass its query parameters as `--name=value` flags. For example, try `--timestamps=false --icons=false --barWidth=0 --warnMs=250 --success.label=DONE`. Runtime callbacks and destinations stay in code.

## Everyday calls

Both `import { log } from 'obelisk-logger'` and `const { log } = require('obelisk-logger')` work. Use `createLogger` to configure output and `child` to add context.

![Original compact output and current output for the same messages and rows](https://raw.githubusercontent.com/SakoHovaguimian/obelisk-logger/main/docs/compare.png)

The playground opens in **Pretty** with the **Hono Template** layout. Open [Compare](http://127.0.0.1:4317/?scene=compare&format=pretty&layout=hono&width=80) to switch between the live renderer and the December 14 capture. “Exact match” means the sample output including spaces and color codes is identical. The reference uses 80 columns, the original colors and icons, and a fixed clock.

| Logger settings | Text output |
| --- | --- |
| `createLogger({ format: 'pretty' })` | Hono Template trees with aligned HTTP methods, paths, status and timing fields. |
| `createLogger({ layout: 'hono' })` | Original Compact badges and spacing. When a message accompanies an object, the object stays on the structured event and is hidden in the text. |
| `createLogger()` | Dense Compact lines with inline object fields and adaptive tables. This remains the library default. |
| `createLogger({ format: 'pretty', layout: 'dense' })` | Trees with a single newline between entries and adaptive tables. |

Hono Template uses indexed Node tables for simple data that fits the terminal. Titles, selected columns, nested rows and narrow widths use the adaptive table renderer. Plain and JSON output ignore `layout`. HTTP payloads still require `payloads: true`.

```ts
import { createLogger } from 'obelisk-logger'

const appLogger = createLogger({ level: 'info' })
const orders = appLogger.child({ service: 'Orders' })
orders.success('Payment received', { orderId: 42 })
const stock = 8
orders.assert(stock > 0, 'Out of stock', { stock })
orders.lazy('debug', () => ({ orderId: 42, status: 'paid' }))
```

Pass an Error object as a separate argument to keep its code, metadata, cause, aggregate errors and available stack locations.

| Method or option | Behavior |
| --- | --- |
| `trace`, `debug`, `log`, `info`, `success`, `warn`, `error`, `fatal` | Accept a message and additional values. `fatal` leaves shutdown to the caller. |
| `assert(condition, ...messages)` | Prints at error severity only when the condition is falsy. |
| `level`, `isEnabled(level)`, `lazy(level, build)` | Thresholds are `trace`, `debug` (default), `info`, `warn`, `error`, `fatal`, `silent`. Log, success and printing commands use info severity. Lazy builders run after filtering and sampling. |
| `child(fields)`, `withContext(fields, run)` | Child fields override parent fields. Async context follows work started inside the callback and takes precedence on collisions. Children share destinations and flushing. |
| `sampleRate`, `collapseRepeats` | A rate from 0 to 1 samples below warn. Repeat collapsing summarizes consecutive matching events on the next different event or flush. Fatal events always print if enabled. |
| `request(record)` | Uses [RequestLog](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/requestLog.ts). The badge reflects HTTP status. The bar reflects elapsed time. |
| `flush()` | Await pending writes, repeat summaries and transport flush hooks before explicit shutdown. |

### Service context

Extend `LoggerService` to share a root logger while keeping one child per service. The child is created on first use. The protected `this.logger` has the full API.

```ts
import { LoggerService, log } from 'obelisk-logger'

class Orders extends LoggerService {
    readonly serviceName = 'Orders'

    saved(orderId: number) {
        this.logger.success('Order saved', { orderId })
    }
}

new Orders(log).saved(42)
```

## Printing and timing

![Banner, title, section, aligned fields, numbered list, box and divider](https://raw.githubusercontent.com/SakoHovaguimian/obelisk-logger/main/docs/headings.png)

```ts
log.banner('OBELISK', 'Orders API  ·  Development')
log.title('Deployment')
log.section('Services')
log.keyValue({ PostgreSQL: 'Ready', Valkey: 'Connected' })
log.divider('Checks')
log.list(['Compile TypeScript', 'Start server'], { ordered: true })
log.box('Server ready', 'http://localhost:3000')
log.raw('Press Ctrl+C to stop')
```

| Method | Use |
| --- | --- |
| `table(data, { title, columns })` | Both options are optional. Render records, arrays, scalar lists or key-value objects. Narrow layouts stack fields by row. |
| `tree(data)`, `json(data)`, `diff(before, after)` | Traverse nested values, highlight JSON or show changed paths. Long JSON lines stay intact for copying. |
| `step(label)`, `summary(fields)` | Label one step and report totals. |
| `space(count)`, `raw(text)`, `clear()` | Insert blank lines, print cleaned text without a badge or clear an interactive display. JSON mode always emits records. |
| `timer(label)`, `spinner(label)`, `progress(label, total)` | Finish with `success(message?)`, `fail(error)` or `stop()`. Call `update(completed)` on a progress bar. Captured output, plain text and JSON get static events. |
| `measure(label, operation)` | Await a synchronous or asynchronous operation, log its duration and return the result. Failures are logged and rethrown. |

```ts
const timer = log.timer('Import')
const progress = log.progress('Orders', rows.length)

try {

    for (const [index, row] of rows.entries()) {

        await saveOrder(row)
        progress.update(index + 1)

    }

    progress.success()
    timer.success('Import complete')

} catch (error) {

    progress.stop()
    timer.fail(error)
    throw error

}
```

[See all table layouts](https://raw.githubusercontent.com/SakoHovaguimian/obelisk-logger/main/docs/tables.png) or open the [tables scene](http://127.0.0.1:4317/?scene=tables).

## Configuration

Pass [options](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/prettyLoggerOptions.ts) to `createLogger`. The core checks the terminal, `NO_COLOR` and `FORCE_COLOR` for styling. Application-specific environment variables belong in the calling app.

| Option | Default and choices |
| --- | --- |
| `format` | `compact` for short messages, `pretty` for trees, `plain` for ASCII decoration or `json` for one event per line. |
| `verbose` | `false`. When format is unset, true selects pretty trees. |
| `level` | `debug` by default. Set `silent` to disable events. |
| `theme` | `obelisk`, `minimal`, `monochrome`, `light`, `highContrast` or `ascii`. |
| `payloads` | `false` for every format. Enable only for trusted development data. |
| `colors` | Detect each stream independently. Plain and JSON omit styling. |

```ts
import { createLogger, defineTheme } from 'obelisk-logger'

const theme = defineTheme({
    extends: 'obelisk',
    levels: {
        success: {
            icon: '✓',
            color: '#5BE6AF',
            background: '#11382F',
            label: 'DONE',
        },
    },
})

const logger = createLogger({
    theme,
    name: 'API',
    format: 'pretty',
    timestamps: false,
    latency: {
        warnMs: 500,
        errorMs: 1500,
        maxMs: 2000,
        width: 10,
        unit: 'auto',
    },
    values: {
        redact: ['email', 'items.*.address'],
        maxFrames: 3,
    },
})
```

- `icons`, `ascii`, `width` and `live` control display. Set `latency.width` to zero for elapsed time alone. Units are `ms`, `s` and `auto`. Only the bar saturates at `maxMs`.
- `timestamps` defaults to UTC time in text and ISO timestamps in JSON. Set `clock` to a function returning a Date to reproduce output. Supply `traceId` or set `useTraceId: true` to generate one. Existing `useIcons` and `useTraceId: false` remain supported.
- [Value options](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/logValueOptions.ts) default to 6 nested levels, 30 array entries, 50 fields, 1,024 characters per string and 5 stack locations. The sanitizer bounds total work, masks common credentials and handles cycles, dates, bigint, maps, sets and binary buffers. A bare redaction key matches at any depth. Paths and wildcards are relative to each argument, including each HTTP payload.
- `values.excludeFrames` adds stack location filters. Opt into `values.codeFrame` in local development for a short excerpt from project JS or TS files under `src/`. Use source maps with `tsx` or Node's `--enable-source-maps`. Terminals with file-link support can open the reported file, line and column.
- Free text, path segments, stack frames and source code may contain sensitive data. Review fields before logging. The Hono adapter only uses validated JSON, query data and response objects supplied via `ContextLogResponseKey` when enabled. It never consumes request or response streams for logging.

## Destinations and adapters

Warnings and higher severities go to stderr. Other events go to stdout. Supply `write(text, stream)` to redirect formatted output. Each [transport](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/logTransport.ts) receives a sanitized [event](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/logEvent.ts) separately. Use `onError` to report writer or transport failures through a separate channel.

```ts
import { createLogger } from 'obelisk-logger'
import { fileTransport } from 'obelisk-logger/file'
import { openTelemetryTransport } from 'obelisk-logger/openTelemetry'

const logger = createLogger({
    format: 'json',
    transports: [
        fileTransport('./api.log', { maxBytes: 10485760, keep: 3 }),
        openTelemetryTransport(telemetryLogger),
    ],
    onError: error => console.error('Log destination failed', error),
})

logger.info('Worker started')
await logger.flush()
```

The optional file destination writes newline-delimited JSON. Use a dedicated path with an existing parent directory and one writer. It owns the numbered backups, rotating to `.1`, `.2` and so on. OpenTelemetry accepts a configured logger with `emit`. The application owns provider setup, exporting and shutdown. Neither destination is enabled by default.

| Integration | Usage |
| --- | --- |
| [Hono](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/adapters/hono.ts) | `app.use('*', honoLogger(logger))`. Install `hono` and import `honoLogger` from `obelisk-logger/hono`. |
| [Express and Fastify](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/adapters/http.ts) | `app.use(expressLogger(logger))` or `app.addHook('onRequest', fastifyLogger(logger))`. Import from `obelisk-logger/http`. Completion uses the response status. Early disconnects use 499. |
| [Fetch, Bun and Next.js Node routes](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/adapters/http.ts) | Import from `obelisk-logger/http` and wrap a handler using `withRequestLogger(logger, handler)`. The wrapper preserves the response and rethrows failures. |
| [Browser](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/adapters/browser.ts) | Import `browserLog` or `createBrowserLogger` from `obelisk-logger/browser`. It uses native expandable objects, CSS badges, groups, tables and JSON. |
| [Pino](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/adapters/pino.ts) | `node server.js \| npx obelisk-pino --pretty` or import `createPinoPrinter` from `obelisk-logger/pino` and call `.print(line)`. The CLI also accepts plain lines. Piped error stacks never trigger local source reads. |

## Local development

Run `npm ci`, `npm run check` and `npm run build` in the repository. Start the built playground with `npm run dev:logs`. Use `npm pack --dry-run` to review the published files. The browser entry stays independent of the Node.js logger. Only the Hono adapter needs the optional Hono peer dependency.

## License

[MIT](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/LICENSE)
