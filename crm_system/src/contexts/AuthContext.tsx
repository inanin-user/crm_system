'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import AuthLoadingScreen from '@/app/components/AuthLoadingScreen';
import { withBasePath } from "@/lib/basePath";
import { DailySettlementRole } from '@/types/auth';
import { LocationCode } from '@/types/location';
import { getLoginRedirect } from '@/lib/redirect';
import { initTabAuth } from '@/lib/tabAuth';

interface User {
  id: string;
  username: string;
  role: DailySettlementRole;
  locations?: LocationCode[];
  lastLogin?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (userData: User) => void;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

 
const PROTECTED_ROUTES = [
  '/',
  '/attendance',
  '/account_management',
  '/admin',
  '/financial_management',
  '/qrcode',
  '/member_management',
  '/trainer_management',
  '/activity_management',
];

 

 
function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_ROUTES.some(route => {
    if (route === '/') {
      return pathname === '/';
    }
    return pathname.startsWith(route);
  });
}

 

 
function hasRouteAccess(pathname: string, userRole: string): boolean {
 
  if (userRole === 'admin') {
    return true;
  }

 
  if (userRole === 'trainer') {
    if (pathname === '/' || pathname.startsWith('/attendance')) {
      return true;
    }
 
    if (pathname.startsWith('/account_management')) {
      return false;
    }
    return true; // 其他页面暂时允许访问
  }

 
  if (userRole === 'user' || userRole === 'member' || userRole === 'regular-member' || userRole === 'premium-member') {
    return true; // 暂时允许访问所有页面
  }

  return false;
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

 
  const AUTO_LOGOUT_TIME = 30 * 60 * 1000;
  
 
  const SESSION_CHECK_INTERVAL = 60 * 1000;

  useEffect(() => {
    initTabAuth();
  }, []);

 
  const isSessionValid = useCallback((): boolean => {
    const sessionData = sessionStorage.getItem('auth_session');
    if (!sessionData) {
      return false;
    }
    
    try {
      const { timestamp, userId } = JSON.parse(sessionData);
      const now = Date.now();
      
 
      if (now - timestamp > AUTO_LOGOUT_TIME) {
        sessionStorage.removeItem('auth_session');
        return false;
      }
      
      return Boolean(userId);
    } catch {
      sessionStorage.removeItem('auth_session');
      return false;
    }
  }, [AUTO_LOGOUT_TIME]);

 
  const updateActivity = () => {
    const now = Date.now();
    
    const sessionData = sessionStorage.getItem('auth_session');
    if (sessionData) {
      try {
        const data = JSON.parse(sessionData);
        data.timestamp = now;
        sessionStorage.setItem('auth_session', JSON.stringify(data));
      } catch {
 
        sessionStorage.removeItem('auth_session');
      }
    }
  };

 
  const checkAuth = useCallback(async (forceCheck = false) => {
    try {
 
      if (!forceCheck && !isSessionValid()) {
 
        setUser(null);
        return;
      }

      const response = await fetch(withBasePath('/api/auth/me'), {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.user) {
          if (data.user.id && data.user.username && data.user.role) {
            setUser(data.user);
 
            sessionStorage.setItem('auth_session', JSON.stringify({
              userId: data.user.id,
              timestamp: Date.now()
            }));
 
            return;
          }
        }
      }

      setUser(null);
      sessionStorage.removeItem('auth_session');
      
    } catch (error) {
      setUser(null);
      sessionStorage.removeItem('auth_session');
    }
  }, [isSessionValid]);

 
  const login = (userData: User) => {
    setUser(userData);
    const now = Date.now();
    
 
    sessionStorage.setItem('auth_session', JSON.stringify({
      userId: userData.id,
      timestamp: now
    }));
    
 
  };

 
  const logout = useCallback(async (isAutoLogout = false) => {
    try {
      await fetch(withBasePath('/api/auth/logout'), { method: 'POST' });
    } catch {
 
    } finally {
      setUser(null);
      sessionStorage.removeItem('auth_session');
      
      if (isAutoLogout) {
 
        router.push('/login?message=session_expired');
      } else {
 
        router.push('/login');
      }
    }
  }, [router]);

 
  useEffect(() => {
    const initAuth = async () => {
      try {
 
        if (isSessionValid()) {
          await checkAuth();
        } else {
 
          setUser(null);
 
          const currentIsProtected = isProtectedRoute(pathname);
          if (currentIsProtected && pathname !== '/login') {
 
          }
        }
      } catch (error) {
        console.error('初始化認證檢查失敗:', error);
        setUser(null);
      } finally {
 
        setTimeout(() => setIsLoading(false), 100);
      }
    };
    
    initAuth();
  }, [checkAuth, isSessionValid, pathname]);

 
  useEffect(() => {
    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    const handleActivity = () => {
      if (user) {
        updateActivity();
      }
    };
    
 
    activityEvents.forEach(event => {
      document.addEventListener(event, handleActivity, true);
    });
    
 
    return () => {
      activityEvents.forEach(event => {
        document.removeEventListener(event, handleActivity, true);
      });
    };
  }, [user]);

 
  useEffect(() => {
    if (!user) return;
    
    const checkSessionExpiry = () => {
      if (user && !isSessionValid()) {
 
        logout(true);
      }
    };
    
 
    const interval = setInterval(checkSessionExpiry, SESSION_CHECK_INTERVAL);
    
    return () => clearInterval(interval);
  }, [user, isSessionValid, logout, SESSION_CHECK_INTERVAL]);

 
  useEffect(() => {
    if (isLoading) return; // 等待认证检查完成

    const isProtected = isProtectedRoute(pathname);

    if (isProtected && !user) {
      setIsRedirecting(true);
      router.replace(`/login?redirect=${encodeURIComponent(pathname + window.location.search)}`);
      return;
    } 
    
    if (pathname === '/login' && user) {
      setIsRedirecting(true);
      router.replace(getLoginRedirect());
      return;
    } 
    
    if (user && isProtected && !hasRouteAccess(pathname, user.role)) {
 
      console.warn(`用户 ${user.username} (${user.role}) 尝试访问无权限页面: ${pathname}`);
      setIsRedirecting(true);
      router.replace('/unauthorized');
      return;
    }

 
    setIsRedirecting(false);
  }, [user, pathname, isLoading, router]);

  const contextValue: AuthContextType = {
    user,
    isLoading,
    login,
    logout,
    checkAuth,
  };

 
  if (isLoading) {
    return (
      <AuthContext.Provider value={contextValue}>
        <AuthLoadingScreen message="正在驗證身份..." />
      </AuthContext.Provider>
    );
  }

 
  if (isRedirecting) {
    return (
      <AuthContext.Provider value={contextValue}>
        <AuthLoadingScreen message="正在重定向..." />
      </AuthContext.Provider>
    );
  }

 
  const isProtected = isProtectedRoute(pathname);
  if (isProtected && !user && pathname !== '/login') {
    return (
      <AuthContext.Provider value={contextValue}>
        <AuthLoadingScreen message="正在重定向到登錄頁面..." />
      </AuthContext.Provider>
    );
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

 
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
} 