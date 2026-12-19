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
        "data/catalog.json", "data/fuel.json", "data/roads.json", "data/places.json", "data/map-overview.json",
        ...readdirSync(resolve("public/photos")).filter(file => file.endsWith(".webp")).sort().map(file => "photos/" + file),
        ...readdirSync(resolve("public/generated-packaging")).filter(file => file.endsWith(".webp")).sort().map(file => "generated-packaging/" + file),
      ];
      const built = Object.keys(bundle).filter(name => /\.(js|css)$/.test(name));
      const hash = createHash("sha256");
      for (const file of publicFiles) hash.update(readFileSync(resolve("public", file)));
      for (const file of built) hash.update(file);
      const version = hash.digest("hex").slice(0, 12);
      const source = [
        "const VERSION = " + JSON.stringify(version) + ";",
        "const PREFIX = 'aljja-' + self.registration.scope + '-';",
        "const CACHE = PREFIX + VERSION;",
        "const FILES = " + JSON.stringify(["./", "index.html", ...publicFiles, ...built]) + ";",
        "self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file => new URL(file, self.registration.scope).href))).then(() => self.skipWaiting())); });",
        "self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });",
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
