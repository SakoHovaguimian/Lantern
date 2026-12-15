const form = document.querySelector('#settings')
const screen = document.querySelector('#screen')
const status = document.querySelector('#status')
const code = document.querySelector('#code')
const copyConfig = document.querySelector('#copyConfig')
const copyOutput = document.querySelector('#copyOutput')
const comparison = document.querySelector('#comparison')
const traced = document.querySelector('#traced')
const matchStatus = document.querySelector('#match')
const live = comparison.querySelector('[value="live"]')
const palette = document.querySelector('#palette')
const badge = document.querySelector('#badge')
const examples = document.querySelectorAll('[data-scene]')
const initial = new URLSearchParams(location.search)
traced.checked = initial.get('traced') !== 'false'
const checkboxes = form.querySelectorAll('[type=checkbox]')
const available = Math.floor((screen.clientWidth - 42) / 8)
form.elements.width.defaultValue = String(Math.max(24, Math.min(80, available)))

let scene = 'everyday'
let pending
let update
let copyText

function appendText(parent, text) {

    // Draw tree joints on one grid even when bold and regular glyphs use different fonts.
    let cursor = 0

    for (const match of text.matchAll(/^(╭─|╰─|│ |──)(?= )/gm)) {

        appendGlyphs(parent, text.slice(cursor, match.index))
        const joint = document.createElement('span')
        const shape = { '╭─': 'start', '╰─': 'end', '│ ': 'stem', '──': 'line' }
        joint.className = 'joint ' + shape[match[0]]
        joint.textContent = match[0]
        parent.append(joint)
        cursor = match.index + 2

    }

    appendGlyphs(parent, text.slice(cursor))

}

// The browser's fallback font may allocate less than two terminal cells for a wide glyph.
function appendGlyphs(parent, text) {

    const wide = /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}\p{Emoji_Presentation}\ufe0f\u20e3]/u

    if (!wide.test(text)) {

        parent.append(text)
        return

    }

    const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })
    let cursor = 0

    for (const { segment, index } of graphemes.segment(text)) {

        if (!wide.test(segment)) {
            continue
        }

        const glyph = document.createElement('span')
        glyph.className = 'wide'
        glyph.textContent = segment
        parent.append(text.slice(cursor, index), glyph)
        cursor = index + segment.length

    }

    parent.append(text.slice(cursor))

}

// The logger emits RGB SGR runs. Keep their contents as text, including HTML-like input.
function terminalText(output) {

    // Node's console.table uses the terminal's standard colors.
    const textRuns = output
        .replaceAll('\x1b[32m', '\x1b[38;2;109;204;116m')
        .replaceAll('\x1b[33m', '\x1b[38;2;223;189;78m')
        .replaceAll('\x1b[90m', '\x1b[38;2;156;174;198m')
        .replaceAll('\x1b[1m', '\x1b[1;38;2;239;243;253m')
        .replaceAll('\x1b[22m', '\x1b[0m')
        .replaceAll('\x1b[39m', '\x1b[0m')

    const pre = document.createElement('pre')
    const colors = /\x1b\[(1;)?38;2;(\d+;\d+;\d+)(?:;48;2;(\d+;\d+;\d+))?m([^\x1b]*)\x1b\[0m/g
    let cursor = 0

    for (const match of textRuns.matchAll(colors)) {

        const [sequence, bold, foreground, background, text] = match
        const span = document.createElement('span')
        span.style.color = `rgb(${foreground.replaceAll(';', ',')})`
        appendText(span, text)

        if (bold) {
            span.style.fontWeight = 'bold'
        }

        if (/^█*[▏▎▍▌▋▊▉█]$/u.test(text)) {

            // Keep fractional blocks on the same cell grid as the adjacent track.
            const eighths = '▏▎▍▌▋▊▉█'.indexOf(text.at(-1)) + 1
            span.className = 'meter'
            span.style.width = text.length + 'ch'
            span.style.setProperty('--remainder', (8 - eighths) / 8 + 'ch')

        }

        if (cursor === match.index && /^─+$/u.test(text) && pre.lastElementChild?.classList.contains('meter')) {
            span.className = 'meter-track'
            span.style.width = text.length + 'ch'
        }

        if (background) {
            span.className = 'badge-run'
            span.style.backgroundColor = `rgb(${background.replaceAll(';', ',')})`
        }

        appendText(pre, textRuns.slice(cursor, match.index))
        pre.append(span)
        cursor = match.index + sequence.length

    }

    appendText(pre, textRuns.slice(cursor))
    return pre

}

function parameters() {

    const params = new URLSearchParams(new FormData(form))
    params.set('scene', scene)

    if ((scene === 'context' || scene === 'all') && !traced.checked) {
        params.set('traced', 'false')
    }

    for (const checkbox of checkboxes) {
        params.set(checkbox.name, String(checkbox.checked))
    }

    for (const [key, value] of [...params]) {

        if (!value) {
            params.delete(key)
        }

    }

    return params

}

function showNotice(message) {

    comparison.hidden = true
    const notice = document.createElement('p')
    notice.className = 'notice'
    notice.textContent = message
    screen.replaceChildren(notice)

}

function showThemeDefaults(defaults) {

    for (const input of palette.querySelectorAll('input[name]')) {

        const [key, field] = input.name.split('.')
        const preset = defaults.levels[key]

        if (field === 'label' || field === 'icon') {

            input.placeholder = field === 'label' ? preset.title : preset.icon
            continue

        }

        const rgb = preset ? preset[field || 'color'] : defaults[key]
        const hex = rgb.split(';').map(channel => Number(channel).toString(16).padStart(2, '0'))
        input.placeholder = rgb ? '#' + hex.join('') : 'None'
        const picker = input.closest('.color').querySelector('[type=color]')
        picker.defaultValue = rgb ? input.placeholder : '#0b1017'
        picker.value = input.value || picker.defaultValue

    }

}

function showComparison() {

    const [reference, preview] = screen.children
    reference.hidden = live.checked
    preview.hidden = !live.checked
    screen.classList.toggle('light', live.checked && form.elements.theme.value === 'light')
    const visible = live.checked ? preview : reference
    copyText = visible.textContent
    copyOutput.disabled = visible.classList.contains('notice')

}

comparison.addEventListener('change', showComparison)

function render({ sections, options, palette: defaults }) {

    const display = document.createDocumentFragment()
    let hasOutput = false
    const records = []

    if (scene === 'context') {
        const { context, trace_id, measure, removed, operationRemoved, after } = sections[0].reads
        const snapshot = fields => JSON.stringify(fields, null, 2).replace(/\n\s*/g, ' ')
        document.querySelector('#traceWrite').textContent = context.trace_id
            ? `setContextValue('trace_id', '${context.trace_id}')`
            : ''
        document.querySelector('#snapshot').textContent = snapshot(context)
        document.querySelector('#traceValue').textContent = JSON.stringify(trace_id) ?? 'undefined'
        document.querySelector('#tracePresent').textContent = String(measure)
        document.querySelector('#traceRemoved').textContent = String(removed)
        document.querySelector('#operationRemoved').textContent = String(operationRemoved)
        document.querySelector('#remainingContext').textContent = snapshot(after)
    }

    for (const { name, output } of sections) {

        if (!output.trim() && scene !== 'compare') {
            continue
        }

        if (sections.length > 1 && scene !== 'compare') {

            const label = document.createElement('h2')
            label.textContent = name[0].toUpperCase() + name.slice(1)
            display.append(label)

        }

        records.push(output)
        hasOutput = true
        const terminal = terminalText(output || 'No matching logs.')
        terminal.classList.toggle('notice', !output)
        display.append(terminal)

    }

    showThemeDefaults(defaults)
    screen.classList.toggle('light', form.elements.theme.value === 'light')
    screen.replaceChildren(display)

    if (!hasOutput) {
        showNotice('No matching logs. Lower the minimum level or increase the sample percentage.')
    }

    code.textContent = `import { createLogger } from 'obelisk-logger'\n\nconst log = createLogger(${JSON.stringify(options, null, 4)})`
    document.querySelector('#layout').hidden = !options.layout
    document.querySelector('#compactHint').hidden = options.format !== 'compact' || options.layout !== 'hono'
    const layout = options.layout === 'hono' ? 'Hono Template' : 'Dense'
    status.textContent = `${options.width} columns · ${options.format}` + (options.layout ? ' · ' + layout : '')
    copyConfig.disabled = false
    comparison.hidden = scene !== 'compare'

    if (scene === 'compare') {
        const identical = sections[0].output === sections[1].output
        matchStatus.textContent = identical ? '✓ Exact match' : 'Output differs'
        matchStatus.classList.toggle('identical', identical)
        live.checked = true
        showComparison()
    } else {
        copyText = options.format === 'json' ? records.join('') : screen.innerText
        copyOutput.disabled = !hasOutput || !copyText
    }

}

async function refresh() {

    const params = parameters()
    const request = new AbortController()
    pending = request
    history.replaceState(null, '', `?${params}`)

    try {

        const response = await fetch(`/preview?${params}`, { signal: request.signal })

        if (!response.ok) {
            throw new Error(await response.text())
        }

        render(await response.json())

    } catch (error) {

        if (!request.signal.aborted) {

            showNotice(error.message)
            status.textContent = 'Preview unavailable'
            code.textContent = ''

        }

    }

}

function schedule() {

    clearTimeout(update)
    pending?.abort()
    copyConfig.disabled = true
    copyOutput.disabled = true

    if (!form.checkValidity()) {

        status.textContent = 'Check the highlighted setting'
        return

    }

    update = setTimeout(refresh, 50)

}

function selectScene(name) {

    scene = name
    document.querySelector('#contextHint').hidden = name !== 'context'
    document.querySelector('#registryHint').hidden = name !== 'registry'
    screen.scrollTo(0, 0)

    for (const button of examples) {
        button.setAttribute('aria-pressed', String(button.dataset.scene === name))
    }

    schedule()

}

function themeDefaults() {

    form.elements.ascii.checked = form.elements.theme.value === 'ascii'
    form.elements.icons.checked = form.elements.theme.value !== 'minimal'

}

async function copy(button, text) {

    const label = button === copyConfig ? 'Copy config' : 'Copy output'

    try {

        await navigator.clipboard.writeText(text)
        button.textContent = 'Copied'

    } catch {
        button.textContent = 'Copy failed'
    }

    setTimeout(() => {
        button.textContent = label
    }, 1300)

}

function showBadge() {

    for (const group of palette.querySelectorAll('fieldset')) {
        group.hidden = group.name !== badge.value
    }

}

const template = palette.querySelector('template')

for (const { value } of badge.options) {

    const group = template.content.firstElementChild.cloneNode(true)
    group.name = value

    for (const input of group.querySelectorAll('input')) {
        input.name = value + input.name
    }

    template.before(group)

}

badge.addEventListener('input', showBadge)
showBadge()

for (const button of examples) {

    const name = button.dataset.scene
    button.addEventListener('click', () => selectScene(name))

    if (initial.get('scene') === name) {
        scene = name
    }

}

for (const control of form.querySelectorAll('input[name], select[name]')) {

    const value = initial.get(control.name)

    if (value === null) {
        continue
    }

    if (control.type === 'radio') {
        control.checked = value === control.value
    } else if (control.tagName === 'SELECT') {

        if (Array.from(control.options).some(option => option.value === value)) {
            control.value = value
        }

    } else if (control.type !== 'checkbox') {
        control.value = control.maxLength > 0 ? value.slice(0, control.maxLength) : value
    }

}

function addColorPicker(input) {

    const picker = document.createElement('input')
    picker.type = 'color'
    picker.setAttribute('aria-label', `Pick ${input.name} color`)
    const row = document.createElement('div')
    input.parentElement.before(row)
    row.className = 'color'
    row.append(input.parentElement, picker)

    const sync = () => {
        picker.value = input.validity.valid && input.value ? input.value : picker.defaultValue
    }

    input.addEventListener('input', sync)

    picker.addEventListener('input', () => {
        input.value = picker.value
    })

}

for (const input of palette.querySelectorAll('[pattern]')) {
    addColorPicker(input)
}

themeDefaults()

for (const checkbox of checkboxes) {

    if (initial.has(checkbox.name)) {
        checkbox.checked = initial.get(checkbox.name) === 'true'
    }

}

form.elements.theme.addEventListener('input', themeDefaults)
traced.addEventListener('input', schedule)
form.addEventListener('input', schedule)
form.addEventListener('submit', event => event.preventDefault())

form.addEventListener('reset', () => {

    queueMicrotask(() => {

        traced.checked = true
        showBadge()
        selectScene('everyday')

    })

})

copyConfig.addEventListener('click', () => copy(copyConfig, code.textContent))
copyOutput.addEventListener('click', () => copy(copyOutput, copyText))
selectScene(scene)
