import fp from 'fastify-plugin';
import rateLimit from '@fastify/rate-limit';

export default fp(async (app) => {
  await app.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
    errorResponseBuilder: (request, reply) => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'Rate limit exceeded',
    }),
  });

  // Stricter limit on auth endpoints
  app.register(rateLimit, {
    max: 10,
    timeWindow: '15 minutes',
    keyGenerator: (req) => req.ip + req.url,
  });
});