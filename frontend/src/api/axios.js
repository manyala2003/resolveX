import axios from 'axios';

const BASE_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:8000/api'
  : 'https://your-ngrok-url.ngrok-free.dev/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000, // 60 second timeout for AI calls
});

api.interceptors.request.use((config) => {
  const publicEndpoints = [
    '/auth/register/', '/auth/login/',
    '/auth/verify-email/', '/auth/resend-code/',
  ];
  const isPublic = publicEndpoints.some(ep => config.url.includes(ep));
  if (!isPublic) {
    const token = localStorage.getItem('access_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;