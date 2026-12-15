# Obelisk Logger

Readable terminal logs and structured JSON from the same calls. Print tables, time work, and follow a request through asynchronous services. The core uses Node built-ins and includes TypeScript declarations.

## Install from GitHub

The current source includes [child lookup by ID](#look-up-a-child-by-id) and [snake_case ID fields](#request-and-trace-ids). To try them before the next release, run `npm ci`, `npm run build` and `npm run dev:logs` in this checkout. The screenshots below show the earlier field names from the released version.

Use Node.js 22.12 or later. Run this command in your project to install or upgrade to [Obelisk Logger 1.1.0](https://github.com/SakoHovaguimian/obelisk-logger/releases/tag/1.1.0). npm downloads the prebuilt package from GitHub.

```sh
npm install https://github.com/SakoHovaguimian/obelisk-logger/releases/download/1.1.0/obelisk-logger-1.1.0.tgz
```

Run `npx obelisk-logs` to open the [local playground](http://127.0.0.1:4317). Choose **Compare** to switch between the original Hono Template output and the live renderer.

```ts
import { log } from 'obelisk-logger'

log.info('Order saved', { order_id: 42, item_count: 3 })
log.warn('Retrying', { attempt: 2, max_attempts: 3 })
log.table([
    { order_id: 42, status: 'new' },
    { order_id: 43, status: 'sent' },
])
```

![Obelisk compact messages, status badges, latency bars and a service table](https://raw.githubusercontent.com/SakoHovaguimian/obelisk-logger/main/docs/everyday.png)

[Choosing context](#choosing-context) · [Media upload walkthrough](#follow-a-media-upload) · [Configuration](#configuration) · [Environment variables](#environment-variables) · [Destinations and adapters](#destinations-and-adapters)

## Explore the output

Run `npx obelisk-logs` after installing the package and open [the local playground](http://127.0.0.1:4317). Use `--port=4318` if the port is busy. The page renders [sample calls](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/cli/examples.ts) with the actual logger. Select a scene, adjust the controls, then copy the configuration or output. The URL retains those settings. Use sample values only.

| Try it | Command |
| --- | --- |
| Compare five calls with the original Hono Template | `npx obelisk-logs --terminal --scene=compare --format=pretty --layout=hono` |
| Compare both layouts with the same HTTP traffic | `npx obelisk-logs --terminal --scene=requests --format=pretty --layout=hono --layout=dense` |
| Follow two uploads across services in this checkout | `node dist/cli/index.js --terminal --scene=context --format=json` |
| Print the catalog | `npx obelisk-logs --terminal --level=trace` |
| Compare six themes and four formats for each example | `npx obelisk-logs --all --scene=all --level=trace` |
| Cross two widths with both icon settings | `npx obelisk-logs --terminal --scene=everyday --width=42 --width=80 --icons=true --icons=false` |
| Stack wide tables on a narrow terminal | `npx obelisk-logs --terminal --scene=tables --width=36` |
| Inspect a nested cause and sample source | `npx obelisk-logs --terminal --scene=errors --format=pretty --codeFrame=true` |
| See live progress and a spinner | `npx obelisk-logs --live` |
| Pipe machine-readable examples to another tool | `npx obelisk-logs --terminal --format=json` |
| Measure rendering without terminal writes | `npx obelisk-logs-bench` |

Scenes are `everyday`, `compare`, `levels`, `requests`, `context`, `errors`, `tables`, `headings`, `data`, `tasks` and `all`. Repeat any preview flag to print every combination of its values with the other repeated flags. The `--all` switch selects every built-in theme and format. Combination labels go to stderr. The page exposes the visual settings, including individual badge colors, icons, labels, latency thresholds, width, filters and data limits. Pass its query parameters as `--name=value` flags. For example, try `--timestamps=false --icons=false --barWidth=0 --warnMs=250 --success.label=DONE`. Runtime callbacks and destinations stay in code.

## Everyday calls

Both `import { log } from 'obelisk-logger'` and `const { log } = require('obelisk-logger')` work. Use `createLogger` to configure output and `child` to add context.

![Original compact output and current output for the same messages and rows](https://raw.githubusercontent.com/SakoHovaguimian/obelisk-logger/main/docs/compare.png)

The playground opens in **Pretty** with the **Hono Template** layout. Open [Compare](http://127.0.0.1:4317/?scene=compare&format=pretty&layout=hono&width=80) to switch between the live renderer and the December 14 Hono formatter's output with the same sample fields. “Exact match” means the sample output including spaces and color codes is identical. The reference uses 80 columns, the original colors and icons, and a fixed clock.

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
orders.success('Payment received', { order_id: 42 })
const stock = 8
orders.assert(stock > 0, 'Out of stock', { stock })
orders.lazy('debug', () => ({ order_id: 42, status: 'paid' }))
```

Pass an Error object as a separate argument to keep its code, metadata, cause, aggregate errors and available stack locations.

| Method or option | Behavior |
| --- | --- |
| `trace`, `debug`, `log`, `info`, `success`, `warn`, `error`, `fatal` | Accept a message and additional values. `fatal` leaves shutdown to the caller. |
| `assert(condition, ...messages)` | Prints at error severity only when the condition is falsy. |
| `level`, `isEnabled(level)`, `lazy(level, build)` | Thresholds are `trace`, `debug` (default), `info`, `warn`, `error`, `fatal`, `silent`. Log, success and printing commands use info severity. Lazy builders run after filtering and sampling. |
| `child(fields)`, `withContext(fields, run)` | Child fields override parent fields. Async context follows work started inside the callback and takes precedence on collisions. Children share destinations and flushing. |
| [`registerChild(ids)`, `getChild(field, id)`, `removeChild(field, id)`](#look-up-a-child-by-id) | Find an operation by any of its registered IDs from services sharing a Node logger. |
| `sampleRate`, `collapseRepeats` | A rate from 0 to 1 samples below warn. Repeat collapsing summarizes consecutive matching events on the next different event or flush. Fatal events always print if enabled. |
| `request(record)` | Uses [RequestLog](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/requestLog.ts). The badge reflects HTTP status. The bar reflects elapsed time. |
| `flush()` | Await pending writes, repeat summaries and transport flush hooks before explicit shutdown. |

## Choosing context

Create one root logger per application. The Node logger offers three ways to attach fields.

| When you need to… | Use | Lifetime |
| --- | --- | --- |
| Identify the service that wrote a log | `appLogger.child({ service: 'MediaRepo' })` | As long as you use that child |
| Follow a request through awaited calls | `appLogger.withContext({ request_id }, run)` | The callback and async work it starts |
| Find an upload from an independent callback that only has its ID | `appLogger.registerChild({ media_id })` and `getChild('media_id', media_id)` | Until `removeChild` releases the registration |

For a controller that simply awaits a service and repository, use `withContext`. Each layer can log through its own child without looking anything up. Use the registry when the same operation also needs to be found by ID outside that async chain.

### Service context

Extend `LoggerService` to share a root logger while keeping one child per service. The child is created on first use. The protected `this.logger` has the full API.

```ts
import { LoggerService, log } from 'obelisk-logger'

class Orders extends LoggerService {
    readonly serviceName = 'Orders'

    saved(order_id: number) {
        this.logger.success('Order saved', { order_id })
    }
}

new Orders(log).saved(42)
```

### Request and trace IDs

**Upgrading from 1.1.0** requires changing the ID fields in manual `log.request()` calls and JSON consumers to `request_id` and optional `error_id`. Use the same spelling for custom fields in registration, lookup, removal and redaction rules. The logger preserves the keys you supply.

The Node logger no longer generates a trace ID at construction. In Node or the browser, pass an existing trace ID to `child({ trace_id })`. In Node you can also use `withContext({ trace_id }, run)`. JSON consumers should read `context.trace_id`. The `trace()` severity is unchanged.

```ts
import { log } from 'obelisk-logger'

const storage = log.child({ service: 'Storage' })

log.withContext({ trace_id: 'tr_A' }, () => {
    storage.info('Upload started')
    log.info('Preparing preview')
})
```

For a Hono request, `honoLogger(log)` already runs downstream handlers with `request_id` in async context. Log directly through the shared root or any service child. The HTTP summary carries `request.request_id` and, for errors, `request.error_id`. Hono stores those IDs under `request_id` and `error_id` and keeps the HTTP headers `x-request-id` and `x-error-id`.

### Look up a child by ID

Use `registerChild` when an independent callback knows an ID and needs the other fields. Each supplied field is a separate way to find the same child. Ordinary `child` and `withContext` calls never register anything.

```ts
import { createLogger } from 'obelisk-logger'

const appLogger = createLogger({ format: 'json' })
const storage = appLogger.child({ service: 'Storage' })

// Register once when the upload starts.
const upload = appLogger.registerChild({ trace_id: 'tr_A', request_id: 'req_91', media_id: 42 })
upload.info('Upload queued')

// A later callback only receives the media ID.
function onStored(media_id: number) {
    const logger = storage.getChild('media_id', media_id)
    if (!logger) return

    try {
        logger.success('Original stored')
    } finally {
        storage.removeChild('media_id', media_id)
    }
}

appLogger.getChild('trace_id', 'tr_A')?.debug('Preparing preview')
appLogger.getChild('request_id', 'req_91')?.info('Upload accepted')
onStored(42)
```

The Storage event contains `service: "Storage"` alongside all three IDs. In a `LoggerService` subclass, use `this.logger.getChild('media_id', media_id)` the same way. Open [Context](http://127.0.0.1:4317/?scene=context) in the playground to see two uploads finish out of order.

- **Choose unique keys.** IDs can be nonblank strings or finite numbers. The number `42` and string `"42"` are distinct. If several uploads share a request, register each by its unique media ID and leave the shared request ID in `withContext`. Avoid using an untrusted request header as a unique key.
- **Keep the right context.** Each root has its own index. Only the supplied IDs are indexed. The calling service keeps its fields, and async fields are read at log time. Empty, invalid, duplicate or conflicting registrations throw before any key is added. If an ID is missing or any registered ID conflicts with the caller's fields or active context, lookup returns `undefined` and removal returns `false`.
- **Clean up.** Registrations stay in memory until removed. Remove by any one ID when work finishes, fails or is cancelled. A successful removal releases all aliases and returns `true`. Across workers, replicas or restarts, carry the IDs in the job or request and recreate context at the destination.

### Follow a media upload

This runnable Node example follows an upload from `MediaController` through `MediaService` and `MediaRepo`, then back to the controller. A map stands in for the database. The controller owns the registration. The service and repository each look it up using the media ID they already need for the record.

```js
import { randomUUID } from 'node:crypto'
import { createLogger } from 'obelisk-logger'

const appLogger = createLogger({ format: 'json', timestamps: false })
const controller = appLogger.child({ service: 'MediaController' })
const service = appLogger.child({ service: 'MediaService' })
const repo = appLogger.child({ service: 'MediaRepo' })
const records = new Map()

async function uploadMedia(file) {
    const media_id = randomUUID()
    const upload = controller.registerChild({ media_id })

    try {
        upload.info('Upload started')
        const media = await storeMedia(media_id, file)
        upload.success('Upload complete')
        return media
    } catch (error) {
        upload.error('Upload failed', error)
        throw error
    } finally {
        controller.removeChild('media_id', media_id)
    }
}

async function storeMedia(media_id, file) {
    const logger = service.getChild('media_id', media_id) ?? service.child({ media_id })
    logger.info('Reading file', { size_bytes: file.size })
    const bytes = await file.arrayBuffer()
    return createMedia({ id: media_id, size_bytes: bytes.byteLength })
}

function createMedia(input) {
    const logger = repo.getChild('media_id', input.id) ?? repo.child({ media_id: input.id })
    records.set(input.id, input)
    logger.success('Media saved')
    return input
}

// In Hono, honoLogger(appLogger) supplies the request context.
const file = new File(['Sample upload'], 'example.txt')
await appLogger.withContext({ request_id: 'req_91' }, () => uploadMedia(file))
```

All four events share `request_id` and `media_id`. The service name changes at each step. The controller awaits the work before its `finally` block runs, so the registration is available through the database write and released even if reading the file fails.

If a separate callback finishes the upload after the HTTP response, move cleanup to the operation's completion, failure and cancellation handlers. A lookup restores the registered fields. It does not restore a previous request's async context.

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

Pass [options](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/prettyLoggerOptions.ts) to `createLogger`. The core checks the terminal, `NO_COLOR` and `FORCE_COLOR` for styling. See the [environment reference](#environment-variables) for the full mapping from Obelisk settings to options.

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
- `timestamps` defaults to UTC time in text and ISO timestamps in JSON. Set `clock` to a function returning a Date to reproduce output. Existing `useIcons` settings remain supported.
- [Value options](https://github.com/SakoHovaguimian/obelisk-logger/blob/main/src/models/logValueOptions.ts) default to 6 nested levels, 30 array entries, 50 fields, 1,024 characters per string and 5 stack locations. The sanitizer bounds total work, masks common credentials and handles cycles, dates, bigint, maps, sets and binary buffers. A bare redaction key matches at any depth. Paths and wildcards are relative to each argument, including each HTTP payload.
- `values.excludeFrames` adds stack location filters. Opt into `values.codeFrame` in local development for a short excerpt from project JS or TS files under `src/`. Use source maps with `tsx` or Node's `--enable-source-maps`. Terminals with file-link support can open the reported file, line and column.
- Free text, path segments, stack frames and source code may contain sensitive data. Review fields before logging. The Hono adapter only uses validated JSON, query data and response objects supplied via `ContextLogResponseKey` when enabled. It never consumes request or response streams for logging.

## Environment variables

These variables are a suggested mapping for applications such as the Obelisk API. **Parse the settings at startup and pass the options to `createLogger`.** The package does not load `.env` or automatically apply `LOG_*` or `VERBOSE_LOGGING`.

The tables show the recommended development values and the corresponding options. Omitting all options gives the same behavior except for `values.redact`. The example adds three rules to the built-in credential masking. For production, use `LOG_FORMAT=json` and `LOG_LEVEL=info`, with HTTP payloads and source excerpts off.

When mapping the variables, convert numbers and lowercase booleans to their native types. Split field lists on commas and trim the entries. Omit blank settings and omit display overrides set to `auto`. Keep `latency.unit` as a string, including `auto`.

<details>
<summary>Copy all 30 recommended settings for development</summary>

```dotenv
LOG_FORMAT=compact
LOG_LEVEL=debug
LOG_NAME=
VERBOSE_LOGGING=false
LOG_SAMPLE_RATE=1
LOG_COLLAPSE_REPEATS=false

LOG_THEME=obelisk
LOG_TIMESTAMPS=true
LOG_COLORS=auto
LOG_ICONS=auto
LOG_ASCII=auto
LOG_WIDTH=auto
LOG_LIVE=true

LOG_HTTP_PAYLOADS=false
LOG_LATENCY_WARN_MS=500
LOG_LATENCY_ERROR_MS=1500
LOG_LATENCY_MAX_MS=2000
LOG_LATENCY_WIDTH=10
LOG_LATENCY_UNIT=ms

LOG_REDACT=email,phone,items.*.address
LOG_MAX_DEPTH=6
LOG_MAX_ARRAY_LENGTH=30
LOG_MAX_FIELDS=50
LOG_MAX_STRING_LENGTH=1024
LOG_MAX_FRAMES=5
LOG_EXCLUDE_FRAMES=
LOG_CODE_FRAME=false

LOG_FILE_PATH=
LOG_FILE_MAX_BYTES=10485760
LOG_FILE_KEEP=3
```

</details>

### Output and filtering

| Variable | Recommended | Option | Behavior |
| --- | --- | --- | --- |
| `LOG_FORMAT` | `compact` | `format` | `compact` for short lines, `pretty` for trees, `plain` for ASCII or `json` for one event per line. |
| `LOG_LEVEL` | `debug` | `level` | Minimum severity. Choose `trace`, `debug`, `info`, `warn`, `error`, `fatal` or `silent`. |
| `LOG_NAME` | Leave blank | `name` | Optional prefix, such as `API`. Leave blank to show only the service name when present. |
| `VERBOSE_LOGGING` | `false` | `verbose` | Selects `pretty` only when `LOG_FORMAT` is unset. |
| `LOG_SAMPLE_RATE` | `1` | `sampleRate` | Fraction of events below `warn` to keep, from `0` to `1`. Use `0.1` for about 10%. |
| `LOG_COLLAPSE_REPEATS` | `false` | `collapseRepeats` | Summarize consecutive duplicates on the next different event or flush. |

### Terminal appearance

For `LOG_COLORS`, `LOG_ICONS` and `LOG_ASCII`, choose `auto`, `true` or `false`.

| Variable | Recommended | Option | Behavior |
| --- | --- | --- | --- |
| `LOG_THEME` | `obelisk` | `theme` | Choose `obelisk`, `minimal`, `monochrome`, `light`, `highContrast` or `ascii`. |
| `LOG_TIMESTAMPS` | `true` | `timestamps` | Show UTC time in text and ISO timestamps in JSON. |
| `LOG_COLORS` | `auto` | `colors` | Detect color support per stream. Plain and JSON output always omit color. |
| `LOG_ICONS` | `auto` | `icons` | Follow the theme. The minimal theme hides icons by default. |
| `LOG_ASCII` | `auto` | `ascii` | Follow the theme for ASCII borders and symbols. Plain output always uses ASCII decoration. |
| `LOG_WIDTH` | `auto` | `width` | Use the terminal width, falling back to 80 columns, or set 16–4096 columns. |
| `LOG_LIVE` | `true` | `live` | Animate progress bars and spinners in interactive compact or pretty output. |

### HTTP and latency

The status badge reflects the HTTP result. The bar reflects elapsed time. A slow 200 response can have a green badge and a red bar.

| Variable | Recommended | Option | Behavior |
| --- | --- | --- | --- |
| `LOG_HTTP_PAYLOADS` | `false` | `payloads` | Include query parameters, validated JSON and supplied response data. Keep off for shared logs. |
| `LOG_LATENCY_WARN_MS` | `500` | `latency.warnMs` | Show the warning color at or above this duration in milliseconds. |
| `LOG_LATENCY_ERROR_MS` | `1500` | `latency.errorMs` | Show the error color at or above this duration in milliseconds. |
| `LOG_LATENCY_MAX_MS` | `2000` | `latency.maxMs` | Duration in milliseconds that fills the bar. Must be positive. Elapsed time keeps counting. |
| `LOG_LATENCY_WIDTH` | `10` | `latency.width` | Bar width in columns, from 0 to 4096. Use `0` to show elapsed time alone. |
| `LOG_LATENCY_UNIT` | `ms` | `latency.unit` | Choose `ms`, `s` or `auto`. Automatic units switch to seconds at 1000 ms. |

### Privacy and error details

| Variable | Recommended | Option | Behavior |
| --- | --- | --- | --- |
| `LOG_REDACT` | `email,phone,items.*.address` | `values.redact` | Extra keys or wildcard paths, separated by commas. Built-in credential masking stays on. |
| `LOG_MAX_DEPTH` | `6` | `values.maxDepth` | Nested levels to display, from 0 to 20. |
| `LOG_MAX_ARRAY_LENGTH` | `30` | `values.maxArrayLength` | Entries per array, from 0 to 500. |
| `LOG_MAX_FIELDS` | `50` | `values.maxFields` | Fields per object, from 0 to 500. |
| `LOG_MAX_STRING_LENGTH` | `1024` | `values.maxStringLength` | Characters per string, from 0 to 65536. |
| `LOG_MAX_FRAMES` | `5` | `values.maxFrames` | Stack locations per error, from 0 to 50. Use `0` to hide them. |
| `LOG_EXCLUDE_FRAMES` | Leave blank | `values.excludeFrames` | Comma-separated substrings to skip in addition to Node internals and dependencies. |
| `LOG_CODE_FRAME` | `false` | `values.codeFrame` | Show a local source excerpt from `src/` when available. Keep off for shared logs. |

### File output

Pass the path and the two rotation options to [`fileTransport`](#destinations-and-adapters). Use an existing directory and one writer per file.

| Variable | Recommended | Option | Behavior |
| --- | --- | --- | --- |
| `LOG_FILE_PATH` | Leave blank | `fileTransport(path)` | Leave blank to disable disk output. Set a dedicated path such as `./api.log` to also write JSON lines. |
| `LOG_FILE_MAX_BYTES` | `10485760` | `maxBytes` | Rotate the file at this size in bytes. The default is 10 MiB. Use a positive integer. |
| `LOG_FILE_KEEP` | `3` | `keep` | Number of rotated backups to keep, from 1 to 100. |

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
