import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider, RequireAuth } from 'miaoda-auth-react';
import { supabase } from '@/db/supabase';
import { Toaster } from '@/components/ui/toaster';
import Header from '@/components/common/Header';
import { HomeStateProvider } from '@/contexts/HomeStateContext';
import { useEffect } from 'react';
import routes from './routes';
import Home from '@/pages/Home';

// 引导检查组件（已取消强制引导：注册后直接进入首页）
const OnboardingCheck = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>;
};

const AppContent = () => {
  const location = useLocation();
  const isHomePage = location.pathname === '/';
  const isOnboardingPage = location.pathname === '/onboarding';

  // 路由切换时重置滚动位置
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <OnboardingCheck>
      <div className="flex flex-col min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
        {!isOnboardingPage && <Header />}
        <main className="flex-grow overflow-hidden">
          {/* 首页始终渲染，通过display控制显示/隐藏 */}
          <div className="h-full overflow-y-auto" style={{ display: isHomePage ? 'block' : 'none' }}>
            <Home />
          </div>
          
          {/* 其他页面正常渲染 */}
          {!isHomePage && (
            <div className="h-full overflow-y-auto">
              <Routes>
                {routes.map((route, index) => (
                  route.path !== '/' && (
                    <Route
                      key={index}
                      path={route.path}
                      element={route.element}
                    />
                  )
                ))}
              </Routes>
            </div>
          )}
        </main>
      </div>
    </OnboardingCheck>
  );
};

const App = () => {
  return (
    <Router>
      <AuthProvider client={supabase}>
        <HomeStateProvider>
          <Toaster />
          <RequireAuth whiteList={["/login", "/onboarding", "/404"]}>
            <AppContent />
          </RequireAuth>
        </HomeStateProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
