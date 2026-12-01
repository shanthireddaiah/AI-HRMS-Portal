// API Client Utility
const getDefaultApiBase = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname || 'localhost';
    if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.') || host.startsWith('172.')) {
      return `http://${host}:8000/api`;
    }
    if (window.location.origin && !window.location.port) {
      return `${window.location.origin}/api`;
    }
  }
  return 'http://localhost:8000/api';
};

const API_BASE = getDefaultApiBase().replace(/\/$/, '');

export function getAuthToken() {
  return localStorage.getItem('innowell_jwt_token') || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('innowell_jwt_token', token);
  } else {
    localStorage.removeItem('innowell_jwt_token');
  }
}

function buildTargetUrl(endpoint) {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (API_BASE.startsWith('http')) {
    return API_BASE.endsWith('/api') ? `${API_BASE}${cleanEndpoint}` : `${API_BASE}/api${cleanEndpoint}`;
  }
  return `/api${cleanEndpoint}`;
}

export async function apiFetch(endpoint, options = {}) {
  const token = getAuthToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response;
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const targetUrl = buildTargetUrl(cleanEndpoint);

  try {
    response = await fetch(targetUrl, { ...options, headers });
  } catch (err) {
    try {
      response = await fetch(`http://127.0.0.1:8000/api${cleanEndpoint}`, { ...options, headers });
    } catch (fallbackErr) {
      try {
        response = await fetch(`/api${cleanEndpoint}`, { ...options, headers });
      } catch (proxyErr) {
        throw new Error(`Backend server unreachable at ${targetUrl}. Please ensure the backend is running on port 8000.`);
      }
    }
  }

  if (response.status === 401) {
    setAuthToken('');
    if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
      window.location.href = '/login';
    }
  }

  let data = {};
  const text = await response.text();
  try {
    data = JSON.parse(text);
  } catch (e) {
    if (response.status >= 500) {
      data = { detail: `Server Error (${response.status}): Backend service is unavailable.` };
    } else {
      data = { detail: text || `HTTP ${response.status} Error: ${response.statusText}` };
    }
  }

  if (!response.ok) {
    throw new Error(data.detail || `An API error occurred (${response.status})`);
  }
  return data;
}

export async function apiDownloadBlob(endpoint, filename) {
  const token = getAuthToken();
  const targetUrl = buildTargetUrl(endpoint);
  const res = await fetch(targetUrl, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
