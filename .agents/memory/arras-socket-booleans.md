---
name: Arras socket booleans
description: How the game's binary protocol represents boolean fields after decoding.
---

The custom Arras protocol decodes boolean fields as numeric `1` and `0`, not JavaScript `true` and `false`.

**Why:** strict boolean checks reject valid client packets and can silently disable new socket-driven controls.

**How to apply:** validate decoded flags as `0` or `1` in server handlers and convert them with `Boolean(...)` in client code.
