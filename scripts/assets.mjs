import { chmod, copyFile } from 'node:fs/promises'

for (const asset of ['index.html', 'app.js', 'style.css', 'lantern.png']) {
    await copyFile(`src/cli/${asset}`, `dist/cli/${asset}`)
}

for (const entry of ['index', 'pino', 'benchmark']) {
    await chmod(`dist/cli/${entry}.js`, 0o755)
}
