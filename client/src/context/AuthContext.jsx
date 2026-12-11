import { createContext, useContext, useEffect, useState } from 'react';
import api, { AUTH_TOKEN_KEY } from '../api/axios.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(AUTH_TOKEN_KEY)));

  useEffect(() => {
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      // Một phản hồi chậm của phiên cũ không được xóa phiên vừa đăng nhập.
      if (error.response?.status === 401 && error.config?.url !== '/auth/login'
        && token && error.config?.headers?.get('Authorization') === `Bearer ${token}`) {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        setUser(null);
      }
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    api.get('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted && localStorage.getItem(AUTH_TOKEN_KEY) === token) {
          setUser(data.user);
        }
      })
      .catch(() => {
        // Lỗi mạng giữ lại token để thử lại khi tải trang.
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  async function login(username, password) {
    const { data } = await api.post('/auth/login', { username, password });
    saveSession(data);
  }

  async function changePassword(password) {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    const { data } = await api.patch('/auth/password', { password });
    if (token === localStorage.getItem(AUTH_TOKEN_KEY)) saveSession(data);
  }

  function saveSession({ token, user }) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    setUser(user);
  }

  const logout = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setUser(null);
  };

  const value = { user, loading, login, changePassword, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook tiện dùng trong component: const { user, login } = useAuth();
export function useAuth() {
  return useContext(AuthContext);
}
