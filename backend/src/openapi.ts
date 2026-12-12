/** OpenAPI contract for the foundation routes. Keep response envelopes aligned with middleware. */
export const openApiDocument = {
  openapi: '3.1.0',
  info: { title: 'Attendly API', version: '1.0.0', description: 'Attendly REST API, version 1.' },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': { get: { summary: 'Liveness check', responses: { '200': { description: 'API process is alive', content: { 'application/json': { schema: { $ref: '#/components/schemas/HealthEnvelope' } } } } } } },
    '/health/ready': { get: { summary: 'Readiness check', responses: {
      '200': { description: 'API and database are ready', content: { 'application/json': { schema: { $ref: '#/components/schemas/ReadyEnvelope' } } } },
      '503': { description: 'Database is unavailable', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } } },
    } } },
  },
  components: { schemas: {
    Meta: { type: 'object', required: ['requestId'], properties: { requestId: { type: 'string' } } },
    HealthEnvelope: { type: 'object', required: ['success', 'data', 'meta'], properties: { success: { const: true }, data: { type: 'object', properties: { status: { const: 'ok' } } }, meta: { $ref: '#/components/schemas/Meta' } } },
    ReadyEnvelope: { type: 'object', required: ['success', 'data', 'meta'], properties: { success: { const: true }, data: { type: 'object', properties: { status: { const: 'ready' }, checks: { type: 'object', properties: { database: { const: 'ok' } } } } }, meta: { $ref: '#/components/schemas/Meta' } } },
    ErrorEnvelope: { type: 'object', required: ['success', 'error', 'meta'], properties: { success: { const: false }, error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } }, meta: { $ref: '#/components/schemas/Meta' } } },
  } },
} as const;
