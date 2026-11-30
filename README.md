# claudecode-mod

Mods for Claude Code.

| Mod | Surface | What it does |
| --- | --- | --- |
| [context-bar](#context-bar) | Desktop | Branch, context usage tinted by prompt-cache warmth, and a Compact button, above the prompt |

## context-bar

A row above the prompt in the Claude Code desktop app.

![context-bar](desktop/context-bar/assets/row.png?v=2)

- **Branch** on the left, as `⎇ branch`: the git branch the session is on.
- **Context usage** on the right, drawn like the app's own Context panel: `N% used`, `tokens / window`, and the segmented bar.
- **Compact** runs `/compact`. It works between turns; mid-turn it says to wait.

### Branch

Hover it for the app's own button highlight; click it to copy the branch name. The label fades to a confirmation and back, with no toast.

![Hover](desktop/context-bar/assets/row-hover.png?v=2)

![Branch copied](desktop/context-bar/assets/row-copied.png?v=2)

Outside a git repository it shows the folder's name, and a click copies the folder's full path.

![Outside a repository](desktop/context-bar/assets/row-folder.png?v=2)

### The bar

Each segment is a share of the context window, in the order and colours of the app's Context panel.

![Legend](desktop/context-bar/assets/legend.png?v=2)

### Cache warmth

The bar's colour shows how warm the prompt cache is. It keeps full colour while at least a third of the cache's lifetime is left (20 of 60 minutes), then fades toward grey, and is all grey once the cache has expired: the next message pays to write it again. A 5-minute cache follows the same curve, scaled.

![Cache warmth](desktop/context-bar/assets/warmth.png?v=2)

### Compacting

While `/compact` runs, the button dims and stops reacting to the pointer; it keeps its size.

![Compacting](desktop/context-bar/assets/row-compacting.png?v=2)

The images are renders of the mod's layout and colours, not screenshots.

### Install

At the prompt of a Claude Code terminal session:

```
/plugin install context-bar --marketplace MaDonghui/claudecode-mod
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```bash
claude plugin install context-bar --marketplace MaDonghui/claudecode-mod
```
