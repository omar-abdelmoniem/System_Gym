import axios from 'axios';

// Lightweight global in-flight request counter for top loading bar
let activeRequests = 0;
const listeners = new Set<(loading: boolean) => void>();

function notifyLoading() {
  const isBusy = activeRequests > 0;
  listeners.forEach((cb) => cb(isBusy));
}

export function subscribeNetworkLoading(cb: (loading: boolean) => void): () => void {
  listeners.add(cb);
  cb(activeRequests > 0);
  return () => {
    listeners.delete(cb);
  };
}

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
});

api.interceptors.request.use(
  (config) => {
    activeRequests += 1;
    notifyLoading();

    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    activeRequests = Math.max(0, activeRequests - 1);
    notifyLoading();
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    activeRequests = Math.max(0, activeRequests - 1);
    notifyLoading();
    return response;
  },
  (error) => {
    activeRequests = Math.max(0, activeRequests - 1);
    notifyLoading();

    if (
      typeof window !== 'undefined' &&
      error.response?.status === 401 &&
      !error.config?.url?.includes('/auth/login')
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('cashier');
      document.cookie = 'token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax;';
      const pathname = window.location.pathname;
      if (pathname !== '/login' && !pathname.startsWith('/member/qr/')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
