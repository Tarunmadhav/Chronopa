import type { FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import jwt from 'jsonwebtoken';

interface WSClient { userId: string; ws: WebSocket; deviceId: string; }
const clients = new Map<string, WSClient[]>(); // userId => [WSClient]

export const wsServer = {
  register(app: FastifyInstance) {
    app.register(websocket);
    app.get('/realtime', { websocket: true }, (connection, req) => {
      const token = new URL(req.url!, `http://${req.hostname}`).searchParams.get('token');
      if (!token) return connection.socket.close(1008, 'No token');
      let userId: string;
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET!) as any;
        if (payload.scope !== 'full') throw new Error('Insufficient scope');
        userId = payload.sub;
      } catch { return connection.socket.close(1008, 'Invalid token'); }

      const deviceId = req.headers['x-device-id'] as string || 'unknown';
      const client: WSClient = { userId, ws: connection.socket as any, deviceId };
      if (!clients.has(userId)) clients.set(userId, []);
      clients.get(userId)!.push(client);

      connection.socket.on('close', () => {
        const userClients = clients.get(userId) || [];
        clients.set(userId, userClients.filter(c => c !== client));
      });

      connection.socket.on('message', (data: any) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.type === 'ping') connection.socket.send(JSON.stringify({ type: 'pong' }));
        } catch {}
      });

      connection.socket.send(JSON.stringify({ type: 'connected', userId, timestamp: new Date().toISOString() }));
    });
  },

  broadcastToUser(userId: string, payload: object) {
    const userClients = clients.get(userId) || [];
    const msg = JSON.stringify(payload);
    userClients.forEach(client => {
      if (client.ws.readyState === 1) client.ws.send(msg);
    });
  },

  broadcastAll(payload: object) {
    const msg = JSON.stringify(payload);
    clients.forEach(userClients => userClients.forEach(c => { if (c.ws.readyState === 1) c.ws.send(msg); }));
  }
};