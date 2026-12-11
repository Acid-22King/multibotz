---
name: Arras single-port routing
description: Keep all Arras game modes accessible through one published port by selecting a configured server ID.
---

For this Arras project, keep every configured game mode accessible when publishing through a single port. Use the main Replit-facing host for local game sockets and route by configured server ID. Do not remove or hide modes or change map settings to work around publication. Keep non-local addresses direct.

**Why:** The user explicitly wants every configured mode preserved. Replit's preview is proxied, and a single-port deployment cannot expose the child game servers on separate public ports.

**How to apply:** Have the browser connect to the current host with a configured server ID, and let the main listener proxy only to that ID's trusted internal game port. Keep static assets and server-list requests on the main host, and preserve server travel by mapping the destination's configured address back to its ID.