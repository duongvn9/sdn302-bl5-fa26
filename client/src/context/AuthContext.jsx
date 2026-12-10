// Context giữ trạng thái đăng nhập (user hiện tại, token) cho toàn app.
// Khung — chưa implement logic thật.
import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, fullName, email, role }

  // TODO: login(email, password) -> gọi API, lưu token, set user.
  const login = async () => {
    throw new Error('login: chưa implement');
  };

  // TODO: logout() -> xóa token, set user = null.
  const logout = () => {
    setUser(null);
  };

  const value = { user, setUser, login, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook tiện dùng trong component: const { user, login } = useAuth();
export function useAuth() {
  return useContext(AuthContext);
}
