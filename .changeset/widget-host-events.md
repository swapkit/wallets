---
"@swapkit/ui": minor
---

The web component now tells the host page what the widget is doing, so a landing page can react to it: `sk:wallet-connected`, `sk:wallet-disconnected`, `sk:quote` and `sk:tx-status` events are dispatched on the `<swapkit-widget>` element.
