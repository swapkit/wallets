---
"@swapkit/ui": patch
---

A token coming from a widget link or a host prop only shows as selected once the API confirms it exists; until then that side stays empty. A malformed token no longer breaks the widget, and a failed lookup no longer hides a real token.
