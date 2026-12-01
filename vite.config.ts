import { resolve } from 'node:path';
import type { HtmlTagDescriptor } from 'vite';
import { defineConfig, type Plugin } from 'vitest/config';
import { renderNetlifyHeaders, securityHeaders } from './config/security-headers';

const netlifyHeaders = (): Plugin => ({
  name: 'netlify-headers',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: '_headers', source: renderNetlifyHeaders() });
  },
});

const CRITICAL_FONT = /(?:inter|space-grotesk|fira-code|syne)-latin-wght-normal-[\w-]+\.woff2$/;

/** Preloads the latin variable fonts used above the fold so the hero does not shift when they swap in. */
const preloadCriticalFonts = (): Plugin => ({
  name: 'preload-critical-fonts',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, { bundle }): HtmlTagDescriptor[] =>
      Object.keys(bundle ?? {})
        .filter((file) => CRITICAL_FONT.test(file))
        .sort()
        .map((file) => ({
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: `/${file}`,
            as: 'font',
            type: 'font/woff2',
            crossorigin: '',
          },
          injectTo: 'head',
        })),
  },
});

export default defineConfig({
  plugins: [netlifyHeaders(), preloadCriticalFonts()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    // three.js is code-split and loaded on idle, so its size does not block first paint.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
  preview: {
    headers: securityHeaders,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'config/**/*.ts'],
      exclude: [
        'src/main.ts',
        'src/not-found.ts',
        'src/webgl/**',
        'src/ui/motion-effects.ts',
        'src/**/*.d.ts',
      ],
      reporter: ['text', 'html', 'lcov'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});
