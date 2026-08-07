import { defineConfig } from 'orval'

export default defineConfig({
  datahort: {
    input: {
      target: 'http://127.0.0.1:8000/openapi.json',
    },
    output: {
      mode: 'tags-split',
      clean: true,
      client: 'vue-query',
      httpClient: 'fetch',
      target: 'src/generated/api/datahort.ts',
      schemas: 'src/generated/api/models',
      override: {
        mutator: {
          path: './src/helpers/orvalFetch.ts',
          name: 'orvalFetch',
        },
        fetch: {
          includeHttpResponseReturnType: false,
        },
      },
    },
  },
})
