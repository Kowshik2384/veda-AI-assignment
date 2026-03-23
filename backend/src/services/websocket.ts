import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import { v4 as uuidv4 } from 'uuid';

interface WSClient {
  id: string;
  ws: WebSocket;
  assignmentId?: string;
}

class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, WSClient> = new Map();

  initialize(server: Server): void {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket) => {
      const clientId = uuidv4();
      const client: WSClient = { id: clientId, ws };
      this.clients.set(clientId, client);

      console.log(`🔌 WebSocket client connected: ${clientId}`);

      ws.on('message', (data: Buffer) => {
        try {
          const message = JSON.parse(data.toString());
          if (message.type === 'subscribe' && message.assignmentId) {
            client.assignmentId = message.assignmentId;
            console.log(`📡 Client ${clientId} subscribed to assignment: ${message.assignmentId}`);
          }
        } catch (err) {
          console.error('Failed to parse WebSocket message:', err);
        }
      });

      ws.on('close', () => {
        this.clients.delete(clientId);
        console.log(`🔌 WebSocket client disconnected: ${clientId}`);
      });

      ws.on('error', (err) => {
        console.error(`WebSocket error for client ${clientId}:`, err.message);
        this.clients.delete(clientId);
      });

      // Send connection confirmation
      ws.send(JSON.stringify({ type: 'connected', clientId }));
    });

    console.log('✅ WebSocket server initialized');
  }

  notifyAssignment(assignmentId: string, event: string, data: any): void {
    const message = JSON.stringify({
      type: event,
      assignmentId,
      data,
      timestamp: new Date().toISOString()
    });

    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        if (!client.assignmentId || client.assignmentId === assignmentId) {
          client.ws.send(message);
        }
      }
    });
  }

  broadcast(event: string, data: any): void {
    const message = JSON.stringify({
      type: event,
      data,
      timestamp: new Date().toISOString()
    });

    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    });
  }

  getConnectedCount(): number {
    return this.clients.size;
  }
}

export const wsManager = new WebSocketManager();
export default wsManager;
