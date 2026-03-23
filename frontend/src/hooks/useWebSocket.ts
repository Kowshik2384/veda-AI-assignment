'use client';

import { useRef, useCallback } from 'react';
import { useAssessmentStore } from '@/store/useAssessmentStore';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:5000/ws';

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 3;

  const connect = useCallback(() => {
    const store = useAssessmentStore.getState();

    if (reconnectAttempts.current >= maxReconnectAttempts) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    // Clean up any existing connection
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      try { wsRef.current.close(); } catch {}
      wsRef.current = null;
    }

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        store.setWsConnected(true);
        reconnectAttempts.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          const s = useAssessmentStore.getState();
          switch (message.type) {
            case 'generation:started':
            case 'generation:progress':
              s.setGenerationProgress({
                status: message.data.status,
                progress: message.data.progress,
                message: message.data.message,
              });
              break;
            case 'generation:completed':
              s.setGenerationProgress({
                status: 'completed',
                progress: 100,
                message: message.data.message,
              });
              if (s.currentAssignment) {
                s.setCurrentAssignment({
                  ...s.currentAssignment,
                  status: 'completed',
                  generatedPaper: message.data.paperId,
                });
              }
              break;
            case 'generation:failed':
              s.setGenerationProgress({
                status: 'failed',
                progress: 0,
                message: message.data.message,
              });
              break;
          }
        } catch {}
      };

      ws.onclose = () => {
        useAssessmentStore.getState().setWsConnected(false);
        wsRef.current = null;
        reconnectAttempts.current += 1;
        if (reconnectAttempts.current < maxReconnectAttempts) {
          const delay = 3000 * Math.pow(2, reconnectAttempts.current - 1);
          reconnectRef.current = setTimeout(connect, delay);
        }
      };

      // Suppress the error event entirely — onclose handles reconnection
      ws.onerror = () => {};

    } catch {
      // WebSocket construction failed
    }
  }, []);

  const subscribe = useCallback((assignmentId: string) => {
    // Connect lazily when subscribing
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      reconnectAttempts.current = 0;
      connect();
      // Wait for connection then send subscribe
      const waitForOpen = setInterval(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          clearInterval(waitForOpen);
          wsRef.current.send(JSON.stringify({ type: 'subscribe', assignmentId }));
        }
      }, 200);
      // Give up after 10 seconds
      setTimeout(() => clearInterval(waitForOpen), 10000);
    } else {
      wsRef.current.send(JSON.stringify({ type: 'subscribe', assignmentId }));
    }
  }, [connect]);

  const disconnect = useCallback(() => {
    if (reconnectRef.current) clearTimeout(reconnectRef.current);
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      try { wsRef.current.close(); } catch {}
      wsRef.current = null;
    }
  }, []);

  return { subscribe, disconnect, connect };
}
