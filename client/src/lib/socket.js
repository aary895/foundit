import { io } from 'socket.io-client';
import { API_ORIGIN, getStoredToken } from './api';

let socketInstance = null;

export function getSocket() {
  const token = getStoredToken();
  const url = API_ORIGIN || '/';
  if (!socketInstance) {
    socketInstance = io(url, {
      path: '/socket.io',
      autoConnect: true,
      auth: { token },
    });
  } else {
    socketInstance.auth = { token };
    if (!socketInstance.connected) socketInstance.connect();
  }
  return socketInstance;
}

export function reconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  return getSocket();
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
