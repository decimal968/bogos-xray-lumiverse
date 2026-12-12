# Bogos X-Ray for Lumiverse

Lumiverse (Spindle) port of **BogosXray** by BintedBogos, itself a fork of Silly X-Ray by EmotionalCat420.
Original: https://gitgud.io/BintedBogos/BogosXray

The scene, simulation, renderers, poses, spice, guide and every panel are the original code, unchanged.
Only the SillyTavern glue was replaced (`src/lumiverse.js`, a few edits in `src/index.js`, plus `src/backend.js`).

## Install
Install it the same way as your other Spindle extensions (folder or zip containing `spindle.json` and `dist/`).
Grant the two permissions it asks for:
- `generation`: to send the action report through the message box
- `interceptor`: to inject the report into the prompt invisibly (the "Invisible injection" mode and Live mode)

Then open any chat and use **Bogos X-Ray** in the message bar's action menu (a floating 🛸 button appears if your Lumiverse build has no such menu).

## What changed vs SillyTavern
| SillyTavern | Lumiverse |
|---|---|
| Wand menu entry | Input-bar action |
| `/send` + Generate | `composer.setText` + `composer.send()`; your unsent draft is put back afterwards |
| Append to `#send_textarea` | Appends to the composer text |
| `setExtensionPrompt` | Backend interceptor (`src/backend.js`) inserts a system message `depth` messages from the end |
| `MESSAGE_RECEIVED` (speech bubbles in Live mode) | `GENERATION_ENDED` payload text |
| `extension_settings` | Browser localStorage (per device, not synced between phone and PC) |
| `{{user}}` / `{{char}}` | Resolved from two name boxes in **Settings**; the character name is auto-filled if Lumiverse exposes it, else macros are left for Lumiverse |
| "Send actions as System narrator" | Removed (no equivalent) |
| Per-character setup auto-switch on chat change | Not wired (no chat-change event used) |

## Rebuild
`bun run build` (needs bun). Output goes to `dist/`.

## Licence
`LICENSE.txt` is the original licence and must stay with this folder. It allows noncommercial use and modification
but **excludes janitorai.com and commercial AI chatbot platforms**. Run it only on your own self-hosted Lumiverse,
not inside an embedded JanitorAI page. jQuery 3.6.1 (MIT) is bundled.
