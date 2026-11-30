# claudecode-mod

Mods for Claude Code.

| Mod | Surface | What it does |
| --- | --- | --- |
| [context-bar](#context-bar) | Desktop | Branch, context usage tinted by prompt-cache warmth, and a Compact button, above the prompt |

## context-bar

A row above the prompt in the Claude Code desktop app.

![context-bar](desktop/context-bar/assets/row.png)

- **Branch** on the left as `⎇ branch`: the git branch the session is on. Outside a repository it shows the folder's name instead.

  ![Outside a repository](desktop/context-bar/assets/row-folder.png)
- **Context usage** on the right, drawn like the app's own Context panel: `N% used`, `tokens / window`, and the segmented bar (messages, MCP tools, system tools, the rest, the auto-compact buffer).
- **`N% used`** is a button: click it to run `/context` for the full breakdown.
- **Compact** runs `/compact`. It works between turns; mid-turn it says to wait.

### Copy the branch

Click it to copy the branch name (outside a repository, the folder's full path). The label fades to a confirmation and back; no toast.

![Branch copied](desktop/context-bar/assets/row-copied.png)

### Cache warmth

The bar's colour shows how warm the prompt cache is. It keeps full colour while at least a third of the cache's lifetime is left (20 of 60 minutes), then fades toward grey, and is all grey once the cache has expired: the next message pays to write it again. A 5-minute cache follows the same curve, scaled.

![Cache warmth](desktop/context-bar/assets/warmth.png)

### Compacting

![Compacting](desktop/context-bar/assets/row-compacting.png)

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
