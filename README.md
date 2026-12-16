<p align="center">
    <img src="https://raw.githubusercontent.com/SakoHovaguimian/Lantern/main/Assets/Lantern.png" width="168" alt="A golden lantern with a four-pointed star inside its flame">
</p>

<h1 align="center">Lantern</h1>

Readable terminal logs and structured JSON from the same calls. Print tables, time work, and follow a request through asynchronous services. The core uses Node built-ins and includes TypeScript declarations.

## Install

Use Node.js 22.12 or later and install [Lantern from npm](https://www.npmjs.com/package/lantern-logger).

```sh
npm install lantern-logger
```

<details>
<summary>Install from GitHub instead</summary>

To pin [Lantern 1.2.3](https://github.com/SakoHovaguimian/Lantern/releases/tag/1.2.3), install the release archive directly.

```sh
npm install https://github.com/SakoHovaguimian/Lantern/releases/download/1.2.3/lantern-logger-1.2.3.tgz
```

</details>

![Lantern compact messages, status badges, latency bars and a service table](https://raw.githubusercontent.com/SakoHovaguimian/Lantern/main/docs/everyday.png)

Lantern uses compact output by default. Switch to [pretty mode](#pretty-mode) to see request details on separate lines.

## Quick start

Create one shared server logger in `src/lib/logger.ts`, then pick [Hono](#hono) or [Next.js](#nextjs-app-router). This setup shows detailed logs locally and writes one JSON event per line in production.

```ts
import { createLogger } from 'lantern-logger'

const production = process.env.NODE_ENV === 'production'

export const logger = createLogger({
    format: production ? 'json' : 'pretty',
    level: production ? 'info' : 'debug',
})
```

### Hono

In `src/index.ts`, register the middleware before your routes. If you already have a Hono app, reuse it. The middleware adds a request ID to logs and response headers, then logs the matched route, status and duration.

```ts
import { Hono } from 'hono'
import { honoLogger } from 'lantern-logger/hono'
import { logger } from './lib/logger.js'

const app = new Hono()
app.use('*', honoLogger(logger))

app.get('/users', c => {
    logger.info('Fetching users')
    const users = [
        { id: 1, role: 'admin' },
        { id: 2, role: 'member' },
    ]

    if (logger.isEnabled('debug')) {
        logger.table(users, { title: 'Users' })
    }
    logger.success('Fetched users', { count: users.length })
    return c.json(users)
})

export default app
```

### Next.js App Router

Wrap each Node.js Route Handler you want to log. Save this example as `src/app/api/users/route.ts`. It assumes `@/` points to `src/`.

```ts
import { withRequestLogger } from 'lantern-logger/http'
import { logger } from '@/lib/logger'

export const GET = withRequestLogger(logger, (request: Request) => {
    logger.info('Fetching users')
    const role = new URL(request.url).searchParams.get('role')
    const users = [
        { id: 1, role: 'admin' },
        { id: 2, role: 'member' },
    ].filter(user => !role || user.role === role)

    if (logger.isEnabled('debug')) {
        logger.table(users, { title: 'Matching users', columns: ['id', 'role'] })
    }
    logger.summary({ matched: users.length, filtered: Boolean(role) })
    return Response.json({ users })
})
```

Try `GET /api/users?role=member`. The wrapper records the status Next.js signals for `redirect()`, `permanentRedirect()` and `notFound()`, then rethrows so Next.js completes the response. In Client Components, import `browserLog` from `lantern-logger/browser`.

Both examples share the request ID with service calls that use the same logger or its children. Tables log at info level, so the debug guard keeps the sample rows out of production logs with this configuration. When using real data, pass only fields you intend to log. The `columns` option controls display.

<details>
<summary>Upgrading from a version before 1.2.0</summary>

Install Lantern using [either method](#install), change imports to `lantern-logger` and use `lantern-logs`, `lantern-pino` or `lantern-logs-bench` for the CLI. The default theme is now `lantern`. Update custom OpenTelemetry queries to use the `lantern.*` attribute prefix. Standard HTTP attributes are unchanged.

If you are coming from 1.1.0 or earlier, use [snake_case request IDs](#request-and-trace-ids). Configure display with `format` and `icons`. Put `trace_id` in context. Unknown top-level logger options now throw at construction. See [Logging failures](#logging-failures) for runtime diagnostics.

</details>

[Choosing context](#choosing-context) · [Media upload walkthrough](#follow-a-media-upload) · [Configuration](#configuration) · [Environment variables](#environment-variables) · [Destinations and adapters](#destinations-and-adapters)

## Explore the output

Run `npx lantern-logs` after installing the package and open [the local playground](http://127.0.0.1:4317). Use `--port=4318` if the port is busy. The page renders [sample calls](https://github.com/SakoHovaguimian/Lantern/blob/main/src/cli/examples.ts) with the actual logger. Select a scene, adjust the controls, then copy the configuration or output. The URL retains those settings. Use sample values only.

| Try it | Command |
| --- | --- |
| Compare five calls with the original Hono Template | `npx lantern-logs --terminal --scene=compare --format=pretty --layout=hono` |
| Compare both layouts with the same HTTP traffic | `npx lantern-logs --terminal --scene=requests --format=pretty --layout=hono --layout=dense` |
| Follow a media upload through the controller, service and repository | `npx lantern-logs --terminal --scene=context --format=json` |
| Compare the upload with and without a trace ID | `npx lantern-logs --terminal --scene=context --traced=true --traced=false` |
| Look up two uploads that finish out of order | `npx lantern-logs --terminal --scene=registry --format=json` |
| Print the catalog | `npx lantern-logs --terminal --level=trace` |
| Compare six themes and four formats for each example | `npx lantern-logs --all --scene=all --level=trace` |
| Cross two widths with both icon settings | `npx lantern-logs --terminal --scene=everyday --width=42 --width=80 --icons=true --icons=false` |
| Stack wide tables on a narrow terminal | `npx lantern-logs --terminal --scene=tables --width=36` |
| Inspect a nested cause and sample source | `npx lantern-logs --terminal --scene=errors --format=pretty --codeFrame=true` |
| See live progress and a spinner | `npx lantern-logs --live` |
| Pipe machine-readable examples to another tool | `npx lantern-logs --terminal --format=json` |
| Measure rendering without terminal writes | `npx lantern-logs-bench` |

Scenes are `everyday`, `compare`, `levels`, `requests`, `context`, `registry`, `errors`, `tables`, `headings`, `data`, `tasks` and `all`. Repeat any preview flag to print every combination of its values with the other repeated flags. The `--all` switch selects every built-in theme and format. Combination labels go to stderr. The page exposes the visual settings, including individual badge colors, icons, labels, latency thresholds, width, filters and data limits. Pass its query parameters as `--name=value` flags. For example, try `--timestamps=false --icons=false --barWidth=0 --warnMs=250 --success.label=DONE`. Runtime callbacks and destinations stay in code.

### Pretty mode

![Lantern pretty logs for two Hono requests. A cache miss takes 588 ms and a hit takes 114 ms. Each cache entry shares a request ID with its HTTP summary.](https://raw.githubusercontent.com/SakoHovaguimian/Lantern/main/docs/pretty.png)

Follow each request ID from the cache log to the HTTP response. The first request fills the cache and the second reads from it. The [Hono example](https://github.com/SakoHovaguimian/Lantern/blob/main/examples/notification-cache.mjs) uses `format: 'pretty'`, `level: 'trace'` and `payloads: true` with sample data and simulated delays.

Run `node examples/notification-cache.mjs` from a [built checkout](#local-development) to see it in your terminal.

## Everyday calls

Both `import { log } from 'lantern-logger'` and `const { log } = require('lantern-logger')` work. Use `createLogger` to configure output and `child` to add context.

```ts
import { log } from 'lantern-logger'

log.info('Order saved', { order_id: 42, item_count: 3 })
log.warn('Retrying', { attempt: 2, max_attempts: 3 })
log.table([
    { order_id: 42, status: 'new' },
    { order_id: 43, status: 'sent' },
])
```

![Original compact output and current output for the same messages and rows](https://raw.githubusercontent.com/SakoHovaguimian/Lantern/main/docs/compare.png)

The playground opens in **Pretty** with the **Hono Template** layout. Open [Compare](http://127.0.0.1:4317/?scene=compare&format=pretty&layout=hono&width=80) to switch between the live renderer and the December 14 Hono formatter's output with the same sample fields. “Exact match” means the sample output including spaces and color codes is identical. The reference uses 80 columns, the original colors and icons, and a fixed clock.

| Logger settings | Text output |
| --- | --- |
| `createLogger({ format: 'pretty' })` | Hono Template trees with aligned HTTP methods, paths, status and timing fields. |
| `createLogger({ layout: 'hono' })` | Original Compact badges and spacing. When a message accompanies an object, the object stays on the structured event and is hidden in the text. |
| `createLogger()` | Dense Compact lines with inline object fields and adaptive tables. This remains the library default. |
| `createLogger({ format: 'pretty', layout: 'dense' })` | Trees with a single newline between entries and adaptive tables. |

Hono Template uses indexed Node tables for simple data that fits the terminal. Titles, selected columns, nested rows and narrow widths use the adaptive table renderer. Plain and JSON output ignore `layout`. HTTP payloads still require `payloads: true`.

```ts
import { createLogger } from 'lantern-logger'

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
| [`getContext()`, `getContextValue(key)`, `hasContext(key?)`](#read-the-active-context) | Read the fields available to this logger at the point of the call. |
| [`setContext(fields)`, `setContextValue(key, value)`, `removeContextValue(key)`](#update-the-active-context) | Update the active Node async scope. All three throw outside a scope. |
| [`registerChild(ids, options?)`, `getChild(field, id)`, `removeChild(field, id)`](#look-up-a-child-by-id) | Find an operation by any registered ID from services sharing a Node logger. Set `ttlMs` or `signal` for automatic cleanup. |
| [`withRegisteredChild(ids, run)`](#automatic-cleanup) | Register a child for the callback and release its IDs on success or failure. Returns a promise for the callback result. |
| `sampleRate`, `collapseRepeats` | A rate from 0 to 1 samples below warn. Repeat collapsing summarizes consecutive matching events on the next different event or flush. Fatal events always print if enabled. |
| `request(record)` | Uses [RequestLog](https://github.com/SakoHovaguimian/Lantern/blob/main/src/models/requestLog.ts). The badge reflects HTTP status. The bar reflects elapsed time. |
| `flush()` | Await pending writes, repeat summaries and transport flush hooks before explicit shutdown. |

## Choosing context

Create one root logger per application. Choose a lifetime for each set of fields.

| When you need to… | Use | Lifetime |
| --- | --- | --- |
| Identify the service that wrote a log | `appLogger.child({ service: 'MediaRepo' })` | As long as you use that child |
| Follow a request through awaited calls | `appLogger.withContext({ request_id }, run)` | The callback and async work it starts |
| Add a trace to a request already scoped by middleware | `controller.setContextValue('trace_id', randomUUID())` | Until removal, replacement or the end of that scope |
| Look up an ID while a job runs | `await appLogger.withRegisteredChild({ media_id }, run)` | Until the callback completes or fails |
| Find an upload from a separate callback | `appLogger.registerChild({ media_id }, { ttlMs: 60_000, signal })` | Until removal, expiry or cancellation, whichever comes first |

For a controller that awaits a service and repository, share one request scope. Each layer can log through its own child. Use a nested `withContext` for isolated work and the registry for lookups by ID from an independent callback.

### Service context

Extend `LoggerService` to share a root logger while keeping one child per service. The child is created on first use. The protected `this.logger` has the full API.

```ts
import { LoggerService, log } from 'lantern-logger'

class Orders extends LoggerService {
    readonly serviceName = 'Orders'

    saved(order_id: number) {
        this.logger.success('Order saved', { order_id })
    }
}

new Orders(log).saved(42)
```

### Request and trace IDs

Manual `log.request()` calls require a string `request_id` and accept an optional string `error_id`. The logger preserves custom field names, so use the same spelling for registration, lookup, removal and redaction rules.

Supply a trace ID as a context field. Use `child({ trace_id })` in Node or the browser. In Node, use `withContext({ trace_id }, run)` to start a scope or `setContextValue('trace_id', trace_id)` inside one. JSON events carry the ID in `context.trace_id`. The `trace()` method writes a message at trace severity.

```ts
import { log } from 'lantern-logger'

const storage = log.child({ service: 'Storage' })

log.withContext({ trace_id: 'tr_A' }, () => {
    storage.info('Upload started')
    log.info('Preparing preview')
})
```

For a Hono request, `honoLogger(log)` already runs downstream handlers with `request_id` in async context. Log directly through the shared root or any service child. The HTTP summary carries `request.request_id` and, for errors, `request.error_id`. Hono stores those IDs under `request_id` and `error_id` and keeps the HTTP headers `x-request-id` and `x-error-id`.

### Read the active context

Read context on the logger that will write the event. Each child sees its own fields and its parents' fields. In Node, the active `withContext` scope overrides matching child fields. Sibling loggers share the async scope and keep their own service names. Browser loggers read their child fields.

| Call | Result |
| --- | --- |
| `logger.getContext()` | A read-only snapshot of the current fields, or `{}` when empty. |
| `logger.getContextValue('trace_id')` | The field value, typed as `unknown`, or `undefined` if absent. |
| `logger.hasContext('trace_id')` | Whether that key exists, even when its value is `false`, `0`, `null` or explicitly `undefined`. |
| `logger.hasContext()` | Whether any field exists. A service name alone is enough. |

These calls read application fields before output redaction and formatting. Keep credentials out of context. The snapshot is frozen at the top level. Object values are copied using structured cloning, with the logger's sanitizer as a fallback for values that cannot be cloned.

### Update the active context

In Node, `honoLogger(appLogger)` opens a request scope before your controller runs. The controller can update it directly. For a background job or standalone script, open a scope once at the entry point with `appLogger.withContext({}, run)`.

| Call | Effect |
| --- | --- |
| `controller.setContext({ operation: 'upload_media' })` | Shallowly merges fields into the active scope. Unrelated fields such as `request_id` stay in place. |
| `controller.setContextValue('trace_id', id)` | Adds or replaces one field. Other loggers sharing the same root and scope see it immediately. |
| `controller.removeContextValue('trace_id')` | Removes the scoped field. Returns `true` if it existed and `false` otherwise. A child binding with the same name becomes visible again. |

**All three methods throw synchronously outside an active scope**, including removal of a missing field. A child logger or a registration alone does not open one. `hasContext()` checks for fields, so a permanent service name can make it return `true` even outside a scope. Browser loggers support reading child fields only.

Setters affect subsequent reads and logs in the same scope. Parallel work sharing that scope can overwrite the same key. Use a separate `withContext` for each concurrent operation, or when you need the previous value restored automatically. Removing an overwritten field deletes it from the current scope.

### Follow a media upload

Open [Context](http://127.0.0.1:4317/?scene=context) and toggle **Trace upload**. Watch the controller set fields, the service read the trace ID and the repository decide whether to measure the insert. The record is saved either way. The final snapshot shows that `request_id` survives cleanup.

This runnable Node example uses a map for the database. The request starts with only `request_id`. The controller owns `operation` and `trace_id`. The service and repository need only the upload data.

```js
import { randomUUID } from 'node:crypto'
import { createLogger } from 'lantern-logger'

const appLogger = createLogger({ format: 'json', timestamps: false })
const controller = appLogger.child({ service: 'MediaController' })
const service = appLogger.child({ service: 'MediaService' })
const repo = appLogger.child({ service: 'MediaRepo' })
const records = new Map()

async function uploadMedia(file, traced = true) {
    controller.setContext({ operation: 'upload_media' })

    try {
        if (traced) controller.setContextValue('trace_id', randomUUID())

        const { operation } = controller.getContext()
        controller.info(`Starting ${operation}`)
        const media = await storeMedia(file)
        controller.success('Upload complete')
        return media
    } finally {
        controller.removeContextValue('trace_id')
        controller.removeContextValue('operation')
    }
}

async function storeMedia(file) {
    const trace_id = service.getContextValue('trace_id')
    if (typeof trace_id === 'string') {
        service.debug('Reading upload', { size_bytes: file.size })
    }

    const bytes = await file.arrayBuffer()
    const media = await createMedia({ id: randomUUID(), size_bytes: bytes.byteLength })
    service.info('Preparing media response')
    return media
}

async function createMedia(input) {
    const save = () => records.set(input.id, input)
    if (repo.hasContext('trace_id')) {
        await repo.measure('Insert media', save)
    } else {
        save()
    }

    repo.success('Media saved', { media_id: input.id })
    return input
}

// In Obelisk, honoLogger(appLogger) supplies this outer request scope.
await appLogger.withContext({ request_id: 'req_91' }, async () => {
    const file = new File(['Sample upload'], 'example.txt')
    await uploadMedia(file) // Pass false as the second argument to skip tracing.

    controller.info('Request ready for response', {
        trace_active: controller.hasContext('trace_id'), // false
        request_active: controller.hasContext('request_id'), // true
    })
})
```

**When does the trace end?** Here, `finally` removes the upload fields on success or failure. For a request-wide trace, leave the fields in place and let the request scope end. The caller then sees its previous scope. Detached work started inside the scope can inherit it, so await the work that belongs to the upload.

A separate callback that only knows the media ID can use [child lookup](#look-up-a-child-by-id). Registering a child makes its fields available on that child and through lookup. Use `withContext` to share fields automatically across the async call chain.

### Look up a child by ID

Use `registerChild` when an independent callback knows an ID and needs the other fields. Each supplied field is a separate way to find the same child. Ordinary `child` and `withContext` calls never register anything.

```ts
import { createLogger } from 'lantern-logger'

const appLogger = createLogger({ format: 'json' })
const storage = appLogger.child({ service: 'Storage' })

// The timeout releases the IDs even if the callback never arrives.
const job = new AbortController()
const upload = appLogger.registerChild(
    { trace_id: 'tr_A', request_id: 'req_91', media_id: 42 },
    { ttlMs: 60_000, signal: job.signal },
)
upload.info('Upload queued')

// A later callback only receives the media ID.
function onStored(media_id: number) {
    const logger = storage.getChild('media_id', media_id)
    if (!logger) {
        storage.warn('Upload registration unavailable', { media_id })
        return
    }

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

The Storage event contains `service: "Storage"` alongside all three IDs. In a `LoggerService` subclass, use `this.logger.getChild('media_id', media_id)` the same way. Open [Registry](http://127.0.0.1:4317/?scene=registry) in the playground to see two uploads finish out of order.

- **Choose unique keys.** IDs can be nonblank strings or finite numbers. The number `42` and string `"42"` are distinct. If several uploads share a request, register each by its unique media ID and leave the shared request ID in `withContext`. Avoid using an untrusted request header as a unique key.
- **Keep the right context.** Each root has its own index. Only the supplied IDs are indexed. The calling service keeps its fields, and async fields are read at log time. Empty, invalid, duplicate or conflicting registrations throw before any key is added. If an ID is missing or any registered ID conflicts with the caller's fields or active context, lookup returns `undefined` and removal returns `false`.

### Automatic cleanup

Use `withRegisteredChild` when you can await the whole operation. It releases every registered ID on return, throw or rejection. Only the callback's own registration is removed if an ID gets reused. The callback receives the child logger. Other services can use `getChild` while the callback runs.

```ts
await appLogger.withRegisteredChild({ media_id: 42 }, async upload => {
    upload.info('Upload queued')
    await waitForStorage(42) // A separate callback can use storage.getChild('media_id', 42).
})
```

For independent callbacks, `registerChild` accepts two optional settings. You can combine them.

- **Timeout** — `ttlMs` is a whole number from 1 to 2,147,483,647 milliseconds. The timeout starts at registration. Lookups never extend it and the timer won't keep Node running.
- **Cancellation** — pass an `AbortSignal` as `signal`. In the example above, `job.abort()` releases the IDs immediately. An already aborted signal rejects registration before any IDs are stored.

Call `removeChild` on completion to release all IDs early. It returns `true` once and cancels the timer and abort listener. Without either option, an explicit registration stays in memory until removed. Cleanup only affects lookup. It leaves existing logger references usable and does not cancel the work itself.

Registrations belong to one logger root in one process. Across workers, replicas or restarts, carry the IDs in the job or request and recreate context at the destination.

## Printing and timing

![Banner, title, section, aligned fields, numbered list, box and divider](https://raw.githubusercontent.com/SakoHovaguimian/Lantern/main/docs/headings.png)

```ts
log.banner('LANTERN', 'Orders API  ·  Development')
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

[See all table layouts](https://raw.githubusercontent.com/SakoHovaguimian/Lantern/main/docs/tables.png) or open the [tables scene](http://127.0.0.1:4317/?scene=tables).

## Configuration

Pass [options](https://github.com/SakoHovaguimian/Lantern/blob/main/src/models/prettyLoggerOptions.ts) to `createLogger`. The core checks the terminal, `NO_COLOR` and `FORCE_COLOR` for styling. See the [environment reference](#environment-variables) for the full mapping from Lantern settings to options.

```ts
import { createLogger, defineTheme } from 'lantern-logger'

const theme = defineTheme({
    extends: 'lantern',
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
- `timestamps` defaults to UTC time in text and ISO timestamps in JSON. Set `clock` to a function returning a Date to reproduce output.
- [Value options](https://github.com/SakoHovaguimian/Lantern/blob/main/src/models/logValueOptions.ts) default to 6 nested levels, 30 array entries, 50 fields, 1,024 characters per string and 5 stack locations. The sanitizer bounds total work, masks common credentials and handles cycles, dates, bigint, maps, sets and binary buffers. A bare redaction key matches at any depth. Paths and wildcards are relative to each argument, including each HTTP payload.
- `values.excludeFrames` adds stack location filters. Opt into `values.codeFrame` in local development for a short excerpt from project JS or TS files under `src/`. Use source maps with `tsx` or Node's `--enable-source-maps`. Terminals with file-link support can open the reported file, line and column.
- Free text, path segments, stack frames and source code may contain sensitive data. Review fields before logging. The Hono adapter only uses validated JSON, query data and response objects supplied via `ContextLogResponseKey` when enabled. It never consumes request or response streams for logging.

## Environment variables

These variables are a suggested mapping for applications such as the Obelisk API. **Parse the settings at startup and pass the options to `createLogger`.** The package does not load `.env` or automatically apply `LOG_*`.

The tables show the recommended development values and the corresponding options. Omitting all options gives the same behavior except for `values.redact`. The example adds three rules to the built-in credential masking. For production, use `LOG_FORMAT=json` and `LOG_LEVEL=info`, with HTTP payloads and source excerpts off.

When mapping the variables, convert numbers and lowercase booleans to their native types. Split field lists on commas and trim the entries. Omit blank settings and omit display overrides set to `auto`. Keep `latency.unit` as a string, including `auto`.

<details>
<summary>Copy the recommended settings for development</summary>

```dotenv
LOG_FORMAT=compact
LOG_LEVEL=debug
LOG_NAME=
LOG_SAMPLE_RATE=1
LOG_COLLAPSE_REPEATS=false

LOG_THEME=lantern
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
| `LOG_SAMPLE_RATE` | `1` | `sampleRate` | Fraction of events below `warn` to keep, from `0` to `1`. Use `0.1` for about 10%. |
| `LOG_COLLAPSE_REPEATS` | `false` | `collapseRepeats` | Summarize consecutive duplicates on the next different event or flush. |

### Terminal appearance

For `LOG_COLORS`, `LOG_ICONS` and `LOG_ASCII`, choose `auto`, `true` or `false`.

| Variable | Recommended | Option | Behavior |
| --- | --- | --- | --- |
| `LOG_THEME` | `lantern` | `theme` | Choose `lantern`, `minimal`, `monochrome`, `light`, `highContrast` or `ascii`. |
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

## Logging failures

Node and browser loggers reject unknown top-level options, invalid levels and invalid formats at construction. Check configuration at startup, including options passed through object spreads.

In Node, a malformed HTTP record is skipped and reported. For example, omitting the required request ID produces this diagnostic on stderr.

```text
[lantern-logger] request() requires a string request_id
```

Set `onError` to receive the original error for invalid records, rendering failures and failed writes or transport flushes. Use a separate destination for these errors. When the callback is missing, throws or rejects, the logger writes a short diagnostic to stderr without the raw payload or exception text. Later events still run. Level filters and sampling apply before the record is built.

## Destinations and adapters

Warnings and higher severities go to stderr. Other events go to stdout. Supply `write(text, stream)` to redirect formatted output. Each [transport](https://github.com/SakoHovaguimian/Lantern/blob/main/src/models/logTransport.ts) receives a sanitized [event](https://github.com/SakoHovaguimian/Lantern/blob/main/src/models/logEvent.ts) separately.

```ts
import { createLogger } from 'lantern-logger'
import { fileTransport } from 'lantern-logger/file'
import { openTelemetryTransport } from 'lantern-logger/openTelemetry'

const logger = createLogger({
    format: 'json',
    transports: [
        fileTransport('./api.log', { maxBytes: 10485760, keep: 3 }),
        openTelemetryTransport(telemetryLogger),
    ],
    onError: error => console.error('Logging failed', error),
})

logger.info('Worker started')
await logger.flush()
```

The optional file destination writes newline-delimited JSON. Use a dedicated path with an existing parent directory and one writer. It owns the numbered backups, rotating to `.1`, `.2` and so on. OpenTelemetry accepts a configured logger with `emit`. The application owns provider setup, exporting and shutdown. Neither destination is enabled by default.

| Integration | Usage |
| --- | --- |
| [Hono](https://github.com/SakoHovaguimian/Lantern/blob/main/src/adapters/hono.ts) | `app.use('*', honoLogger(logger))`. Install `hono` and import `honoLogger` from `lantern-logger/hono`. |
| [Express and Fastify](https://github.com/SakoHovaguimian/Lantern/blob/main/src/adapters/http.ts) | `app.use(expressLogger(logger))` or `app.addHook('onRequest', fastifyLogger(logger))`. Import from `lantern-logger/http`. Completion uses the response status. Early disconnects use 499. |
| [Fetch, Bun and Next.js Node routes](https://github.com/SakoHovaguimian/Lantern/blob/main/src/adapters/http.ts) | Import from `lantern-logger/http` and wrap a handler using `withRequestLogger(logger, handler)`. The wrapper preserves the response and rethrows failures. |
| [Browser](https://github.com/SakoHovaguimian/Lantern/blob/main/src/adapters/browser.ts) | Import `browserLog` or `createBrowserLogger` from `lantern-logger/browser`. It uses native expandable objects, CSS badges, groups, tables and JSON. |
| [Pino](https://github.com/SakoHovaguimian/Lantern/blob/main/src/adapters/pino.ts) | `node server.js \| npx lantern-pino --pretty` or import `createPinoPrinter` from `lantern-logger/pino` and call `.print(line)`. The CLI also accepts plain lines. Piped error stacks never trigger local source reads. |

## Local development

Run `npm ci`, `npm run check` and `npm run build` in the repository. Start the built playground with `npm run dev:logs`. Use `npm pack --dry-run` to review the published files. The browser entry stays independent of the Node.js logger. Only the Hono adapter needs the optional Hono peer dependency.

## License

[MIT](https://github.com/SakoHovaguimian/Lantern/blob/main/LICENSE)
