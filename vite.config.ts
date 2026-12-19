import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";

function offlineApp(): Plugin {
  return {
    name: "aljja-offline-app",
    apply: "build",
    generateBundle(_options, bundle) {
      const publicFiles = [
        "icon.svg", "icon-192.png", "icon-512.png", "manifest.webmanifest",
        "data/catalog.json", "data/fuel.json", "data/roads.json", "data/places.json", "data/map-overview-index.json", "data/geocoding.json", "data/map-tiles.json",
        ...readdirSync(resolve("public/data/map-overview")).filter(file => file.endsWith(".json")).sort().map(file => "data/map-overview/" + file),
        ...readdirSync(resolve("public/photos")).filter(file => file.endsWith(".webp")).sort().map(file => "photos/" + file),
        ...readdirSync(resolve("public/generated-packaging")).filter(file => file.endsWith(".webp")).sort().map(file => "generated-packaging/" + file),
      ];
      const built = Object.keys(bundle).filter(name => /\.(js|css|woff2?)$/.test(name));
      const core = ["./", "index.html", "icon.svg", "icon-192.png", "icon-512.png", "manifest.webmanifest",
        "data/catalog.json", "data/fuel.json", "data/geocoding.json", "data/map-tiles.json", ...built.filter(name => /\.(js|css)$/.test(name))];
      const offline = [...new Set([...publicFiles, ...built])].filter(name => !core.includes(name));
      const hash = createHash("sha256");
      for (const file of publicFiles) hash.update(readFileSync(resolve("public", file)));
      for (const file of built) hash.update(file);
      const version = hash.digest("hex").slice(0, 12);
      const source = [
        "const VERSION = " + JSON.stringify(version) + ";",
        "const PREFIX = 'aljja-' + self.registration.scope + '-';",
        "const CACHE = PREFIX + VERSION;",
        "const CORE = " + JSON.stringify(core) + ";",
        "const OFFLINE = " + JSON.stringify(offline) + ";",
        "self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(file => new URL(file, self.registration.scope).href))).then(() => self.skipWaiting())); });",
        "self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });",
        "self.addEventListener('message', event => {",
        "  if (event.data?.type !== 'SAVE_OFFLINE' || !event.ports[0]) return;",
        "  const port = event.ports[0];",
        "  event.waitUntil((async () => {",
        "    const cache = await caches.open(CACHE); let done = 0, failed = 0;",
        "    for (let i = 0; i < OFFLINE.length; i += 4) {",
        "      await Promise.all(OFFLINE.slice(i, i + 4).map(async file => {",
        "        try { const url = new URL(file, self.registration.scope).href; const response = await fetch(url, { cache: 'reload' });",
        "          if (!response.ok) throw new Error(); await cache.put(url, response); } catch { failed++; } finally { done++; }",
        "      }));",
        "      port.postMessage({ type: 'PROGRESS', done, total: OFFLINE.length, failed });",
        "    }",
        "    port.postMessage({ type: 'COMPLETE', done, total: OFFLINE.length, failed });",
        "  })().catch(() => port.postMessage({ type: 'FAILED' })));",
        "});",
        "self.addEventListener('fetch', event => {",
        "  const request = event.request, url = new URL(request.url);",
        "  if (request.method !== 'GET' || request.cache === 'no-store' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;",
        "  if (request.mode === 'navigate') { event.respondWith(fetch(request).catch(() => caches.match(new URL('index.html', self.registration.scope).href))); return; }",
        "  event.respondWith(caches.open(CACHE).then(async cache => {",
        "    if (url.pathname.includes('/assets/')) { const hit = await cache.match(request); if (hit) return hit; }",
        "    try { const response = await fetch(request); if (response.ok) await cache.put(request, response.clone()); return response; }",
        "    catch { return (await cache.match(request)) || Response.error(); }",
        "  }));",
        "});",
      ].join("\n");
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

const partnerPort = Number(process.env.ALJJA_PARTNER_PORT);
export default defineConfig({
  base: "./",
  plugins: [react(), offlineApp()],
  ...(Number.isInteger(partnerPort) && partnerPort > 0 && partnerPort <= 65535 ? {
    server: { proxy: { "/partner-feed": { target: `http://127.0.0.1:${partnerPort}`,
      rewrite: path => path.replace(/^\/partner-feed/, "/api/partner") } } },
  } : {}),
  test: { include: ["src/**/*.test.ts"] },
});
