# 0015: Home summary made by the modules

2026-12-11. Closing phase.

- The home page shows one tile per module the person may see (a module adds its tile in `widgets`, with the permission that
  guards it). The shell never imports a module's internals and never needs a new endpoint: each tile reads an endpoint
  its module already has, so the permissions and organization filter are the module's own.
- A tile says its state in words as well as colour (Up to date / Behind, Healthy / Attention, past their term), and links to the
  module page that explains the figure.
- A tile that has nothing to show yet (no check run, no scan loaded) says so instead of showing 0.
- Not done: configurable tiles, per-person layout, history of the summary, a separate executive export.
