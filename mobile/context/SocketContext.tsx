// context/SocketContext.tsx
// One authenticated socket.io connection for the whole app, opened while
// the user is logged in and closed on logout.
import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { BASE_URL } from '../api/config';
import { useAuth } from './AuthContext';
import { refreshSession } from '../lib/session';

type SocketContextType = {
  socket: Socket | null;
  connected: boolean;
};

const SocketContext = createContext<SocketContextType>({ socket: null, connected: false });

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) return;
    let disposed = false;

    const s = io(BASE_URL, {
      auth: { token },
      // Long-polling is flaky in React Native; go straight to websockets.
      transports: ['websocket'],
      reconnectionDelayMax: 5000,
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', err => {
      setConnected(false);
      if (/expired|invalid|no token/i.test(err.message)) {
        // Stop retrying with the dead token; a successful refresh changes
        // `token`, which tears this socket down and opens a new one.
        s.disconnect();
        refreshSession().catch(() => {
          // Offline — try again shortly with whatever token we have.
          setTimeout(() => {
            if (!disposed) s.connect();
          }, 5000);
        });
        return;
      }
      console.warn('Socket connection failed:', err.message);
    });

    setSocket(s);
    return () => {
      disposed = true;
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [token]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>{children}</SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
