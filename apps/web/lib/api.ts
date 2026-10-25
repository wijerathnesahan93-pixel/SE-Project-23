import { APIResponse } from '@lpf/shared';

function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || 'localhost';
    return `http://${host}:4000/api/v1`;
  }
  return 'http://localhost:4000/api/v1';
}

export async function fetchAPI<T>(endpoint: string, options: RequestInit = {}): Promise<APIResponse<T>> {
  const baseUrl = getApiBaseUrl();
  let url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  // Forward preview query param during development preview testing if authenticated token is not stored
  if (typeof window !== 'undefined' && window.location.search.includes('preview=true') && !url.includes('preview=true')) {
    url += (url.includes('?') ? '&' : '?') + 'preview=true';
  }
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  // Automatically attach Bearer token if present in browser storage
  if (typeof window !== 'undefined' && !headers['Authorization']) {
    const token = localStorage.getItem('lpf_auth_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      credentials: options.credentials || 'include',
    });
    const json: APIResponse<T> = await res.json();
    return json;
  } catch (error: any) {
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: error.message || 'Failed to connect to LPF IntelliLearn backend server.',
      },
    };
  }
}
