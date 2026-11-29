import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import path from 'path'

export default defineConfig({
    plugins: [svelte()],
    test: {
        include: ['src/**/*.{test,spec}.{js,ts}'],
        environment: 'jsdom',
        setupFiles: ['./src/lib/tests/setup.js'],
        globals: true,
    },
    resolve: {
        conditions: ['browser'],
        alias: {
            $lib: path.resolve(__dirname, './src/lib'),
            '$app/paths': path.resolve(__dirname, './src/lib/tests/mocks/$app/paths.js'),
            $app: path.resolve(__dirname, './src'),
            '$app/environment': path.resolve(
                __dirname,
                './src/lib/tests/mocks/$app/environment.js'
            ),
        },
    },
})
