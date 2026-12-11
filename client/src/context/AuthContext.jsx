import { createContext, useContext, useEffect, useState } from 'react';
import api, { AUTH_TOKEN_KEY } from '../api/axios.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(AUTH_TOKEN_KEY)));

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
      .catch((error) => {
        // Chỉ xóa phiên bị máy chủ từ chối. Lỗi mạng có thể hết sau khi tải lại trang.
        if (!controller.signal.aborted && error.response?.status === 401
          && localStorage.getItem(AUTH_TOKEN_KEY) === token) {
          localStorage.removeItem(AUTH_TOKEN_KEY);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  async function startSession(path, fields) {
    const { data } = await api.post(path, fields);
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    setUser(data.user);
  }

  const login = (email, password) => startSession('/auth/login', { email, password });
  const register = (fullName, email, password) => startSession('/auth/register', {
    fullName,
    email,
    password,
  });
  const logout = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setUser(null);
  };

  const value = { user, loading, login, register, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook tiện dùng trong component: const { user, login } = useAuth();
export function useAuth() {
  return useContext(AuthContext);
}
