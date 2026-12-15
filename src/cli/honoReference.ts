// Hono Template 6b53fd4 with the Compare scene's snake_case sample data and fixed clock.
// Keep this fixture independent of the live formatter so changing its layout is visible.
const table = `\x1b[1;38;2;200;165;255;48;2;49;33;71m ◇ TABLE   \x1b[0m  \x1b[38;2;156;174;198m16:15:48.990\x1b[0m
┌─────────┬──────────┬────────┐
│ (index) │ order_id │ status │
├─────────┼──────────┼────────┤
│ 0       │ \x1b[33m42\x1b[39m       │ \x1b[32m'new'\x1b[39m  │
│ 1       │ \x1b[33m43\x1b[39m       │ \x1b[32m'sent'\x1b[39m │
└─────────┴──────────┴────────┘

`

export const pretty = `\x1b[1;38;2;137;202;255m╭─ i INFO     \x1b[0m\x1b[1;38;2;239;243;253mOrder saved\x1b[0m  \x1b[38;2;156;174;198m16:15:48.986\x1b[0m
\x1b[38;2;137;202;255m╰─ \x1b[0m\x1b[38;2;156;174;198mdata       \x1b[0m{ order_id: 42, item_count: 3 }

\x1b[1;38;2;255;203;107m╭─ ! WARNING  \x1b[0m\x1b[1;38;2;239;243;253mRetrying\x1b[0m  \x1b[38;2;156;174;198m16:15:48.987\x1b[0m
\x1b[38;2;255;203;107m╰─ \x1b[0m\x1b[38;2;156;174;198mdata       \x1b[0m{ attempt: 2, max_attempts: 3 }

\x1b[1;38;2;91;230;175m╭─ ✓ SUCCESS  \x1b[0m\x1b[1;38;2;137;202;255mPOST  \x1b[0m \x1b[1;38;2;239;243;253m/api/orders           \x1b[0m  \x1b[38;2;156;174;198m16:15:48.988\x1b[0m
\x1b[38;2;91;230;175m│  \x1b[0m\x1b[38;2;156;174;198mstatus     \x1b[0m\x1b[1;38;2;91;230;175m201 Created\x1b[0m
\x1b[38;2;91;230;175m│  \x1b[0m\x1b[38;2;156;174;198mlatency    \x1b[0m\x1b[38;2;255;203;107m███▋\x1b[0m\x1b[38;2;50;65;87m──────\x1b[0m  \x1b[1;38;2;255;203;107m730.5 ms\x1b[0m
\x1b[38;2;91;230;175m╰─ \x1b[0m\x1b[38;2;156;174;198mrequest    \x1b[0m\x1b[1;38;2;239;243;253mreq_92\x1b[0m

\x1b[1;38;2;255;128;140m╭─ ✕ ERROR    \x1b[0m\x1b[1;38;2;137;202;255mGET   \x1b[0m \x1b[1;38;2;239;243;253m/api/payments         \x1b[0m  \x1b[38;2;156;174;198m16:15:48.989\x1b[0m
\x1b[38;2;255;128;140m│  \x1b[0m\x1b[38;2;156;174;198mstatus     \x1b[0m\x1b[1;38;2;255;128;140m503 Service Unavailable\x1b[0m
\x1b[38;2;255;128;140m│  \x1b[0m\x1b[38;2;156;174;198mlatency    \x1b[0m\x1b[38;2;255;128;140m█████████▎\x1b[0m  \x1b[1;38;2;255;128;140m1,860 ms\x1b[0m
\x1b[38;2;255;128;140m│  \x1b[0m\x1b[38;2;156;174;198mrequest    \x1b[0m\x1b[1;38;2;239;243;253mreq_93\x1b[0m
\x1b[38;2;255;128;140m╰─ \x1b[0m\x1b[38;2;156;174;198merror      \x1b[0m\x1b[1;38;2;255;128;140merr_7\x1b[0m

${table}`

export const compact = `\x1b[1;38;2;137;202;255;48;2;20;48;74m i INFO    \x1b[0m  Order saved  \x1b[38;2;156;174;198m16:15:48.986\x1b[0m

\x1b[1;38;2;255;203;107;48;2;65;47;20m ! WARNING \x1b[0m  Retrying  \x1b[38;2;156;174;198m16:15:48.987\x1b[0m

\x1b[1;38;2;91;230;175;48;2;17;56;47m ✓ 201 \x1b[0m  \x1b[1;38;2;137;202;255mPOST  \x1b[0m \x1b[1;38;2;239;243;253m/api/orders           \x1b[0m  \x1b[38;2;255;203;107m███▋\x1b[0m\x1b[38;2;50;65;87m──────\x1b[0m  \x1b[1;38;2;255;203;107m730.5 ms\x1b[0m  \x1b[38;2;156;174;198m16:15:48.988\x1b[0m

\x1b[1;38;2;255;128;140;48;2;71;31;45m ✕ 503 \x1b[0m  \x1b[1;38;2;137;202;255mGET   \x1b[0m \x1b[1;38;2;239;243;253m/api/payments         \x1b[0m  \x1b[38;2;255;128;140m█████████▎\x1b[0m  \x1b[1;38;2;255;128;140m1,860 ms\x1b[0m  \x1b[38;2;156;174;198m16:15:48.989\x1b[0m
\x1b[38;2;156;174;198m   └─ \x1b[0m\x1b[38;2;255;128;140mService Unavailable\x1b[0m\x1b[38;2;156;174;198m  ·  \x1b[0m\x1b[38;2;156;174;198mreq_93\x1b[0m\x1b[38;2;156;174;198m  ·  \x1b[0m\x1b[1;38;2;255;128;140merr_7\x1b[0m

${table}`
