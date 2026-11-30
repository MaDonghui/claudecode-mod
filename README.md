# claudecode-mode

Mods for Claude Code.

## desktop/context-bar

A row above the prompt in the Claude Code desktop app:

- **Worktree name** on the left. Click it to copy the session's path; the label briefly fades to "✓ Path copied".
- **Context usage** on the right, like the app's own Context panel: `N% used`, `tokens / window`, and the segmented bar.
- **Cache warmth** in the bar's colour: full colour while at least a third of the prompt-cache TTL is left (20 of 60 minutes), fading to grey after that, all grey once the cache has expired.
- **Compact** button: runs `/compact` (only between turns).

### Install

At the prompt of a terminal session:

```
/plugin install context-bar --marketplace MaDonghui/claudecode-mode
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```bash
claude plugin install context-bar --marketplace MaDonghui/claudecode-mode
```

This repository is private: installing needs access to it on GitHub, and GitHub set up on your computer.
