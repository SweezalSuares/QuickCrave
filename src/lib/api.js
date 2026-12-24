import { io } from 'socket.io-client';

const TOKEN_KEY = 'canteen_rush_jwt';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch(path, init = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(init.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

export function createCampusSocket(user) {
  const socket = io({
    transports: ['websocket', 'polling'],
  });
  socket.on('connect', () => {
    socket.emit('subscribe', {
      userId: user.id,
      role: user.role,
      vendorId: user.vendorId,
    });
  });
  return socket;
}
