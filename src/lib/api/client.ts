import axios from 'axios';
import Cookies from 'js-cookie';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_BASE_URL && typeof window !== 'undefined') {
  console.error('NEXT_PUBLIC_API_URL is not set: API requests will go to the frontend origin.');
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL ?? '',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  withCredentials: true,
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = Cookies.get('token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },

  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor: on 401, try once to refresh the access token and retry
let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = (): Promise<string | null> => {
  if (!refreshPromise) {
    const refreshToken = Cookies.get('refreshToken');
    refreshPromise = refreshToken
      ? axios
          .post(`${API_BASE_URL ?? ''}/auth/refresh`, { refreshToken })
          .then((res) => {
            const token: string = res.data.data.token;
            Cookies.set('token', token, {
              expires: 7,
              sameSite: 'strict',
              secure: typeof window !== 'undefined' && window.location.protocol === 'https:',
            });
            return token;
          })
          .catch(() => null)
          .finally(() => {
            refreshPromise = null;
          })
      : Promise.resolve(null);
  }
  return refreshPromise;
};

const forceLogout = () => {
  Cookies.remove('token');
  Cookies.remove('refreshToken');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:unauthorized'));
  }
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.startsWith('/auth/');

    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      const newToken = await refreshAccessToken();
      if (newToken) {
        original.headers['Authorization'] = `Bearer ${newToken}`;
        return apiClient(original);
      }
      forceLogout();
    } else if (error.response?.status === 401 && !isAuthCall) {
      forceLogout();
    }

    return Promise.reject(error);
  }
);
