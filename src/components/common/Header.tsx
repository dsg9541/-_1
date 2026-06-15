import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, User, Bell } from 'lucide-react';
import { useAuth } from 'miaoda-auth-react';
import { profileApi, notificationApi } from '@/db/api';
import { Badge } from '@/components/ui/badge';
import type { Profile, NotificationStats } from '@/types/types';
import routes from '../../routes';

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [notificationStats, setNotificationStats] = useState<NotificationStats | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (user?.id) {
      loadUserProfile();
      loadNotificationStats();
      
      // 每30秒刷新一次未读数
      const interval = setInterval(() => {
        loadNotificationStats();
      }, 30000);
      
      return () => clearInterval(interval);
    }
  }, [user]);

  useEffect(() => {
    // 监听头像更新事件
    const handleAvatarUpdate = () => {
      if (user?.id) {
        loadUserProfile();
      }
    };
    
    // 监听通知已读事件
    const handleNotificationRead = () => {
      if (user?.id) {
        loadNotificationStats();
      }
    };
    
    window.addEventListener('avatarUpdated', handleAvatarUpdate);
    window.addEventListener('notificationRead', handleNotificationRead);
    
    return () => {
      window.removeEventListener('avatarUpdated', handleAvatarUpdate);
      window.removeEventListener('notificationRead', handleNotificationRead);
    };
  }, [user]);

  const loadUserProfile = async () => {
    if (!user?.id) return;
    try {
      const profile = await profileApi.getProfile(user.id);
      setUserProfile(profile);
    } catch (error) {
      console.error("加载用户信息失败:", error);
    }
  };

  const loadNotificationStats = async () => {
    if (!user?.id) return;
    try {
      const stats = await notificationApi.getNotificationStats();
      setNotificationStats(stats);
    } catch (error) {
      console.error("加载通知统计失败:", error);
    }
  };

  const getVisibleNavigation = () => {
    const allRoutes = routes.filter(route => route.visible === true);
    
    // 过滤掉需要权限的路由
    return allRoutes.filter(route => {
      // 用户管理和数据库管理需要管理员或master权限
      if (route.path === '/admin' || route.path === '/database') {
        return userProfile && (userProfile.role === 'admin' || userProfile.role === 'master');
      }
      return true;
    });
  };

  const navigation = getVisibleNavigation();

  const handleNavClick = (e: React.MouseEvent, path: string) => {
    if (location.pathname === path) {
      e.preventDefault();
      // 触发页面重置事件
      window.dispatchEvent(new CustomEvent('resetPage', { detail: { path } }));
    }
  };

  return (
    <header className="bg-white dark:bg-gray-900 shadow-md sticky top-0 z-50">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex-shrink-0 flex items-center">
              <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                慧解
              </span>
            </Link>
          </div>

          <div className="hidden md:flex items-center space-x-4">
            {navigation.map((item) => {
              // 特殊处理"我"按钮，显示头像
              if (item.path === '/profile' && userProfile?.avatar_url) {
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={(e) => handleNavClick(e, item.path)}
                    className={`flex items-center justify-center w-10 h-10 rounded-full overflow-hidden border-2 transition-all ${
                      location.pathname === item.path
                        ? 'border-blue-600'
                        : 'border-gray-300 hover:border-blue-600'
                    }`}
                  >
                    <img 
                      src={userProfile.avatar_url} 
                      alt="用户头像" 
                      className="w-full h-full object-cover"
                    />
                  </Link>
                );
              }
              
              // 特殊处理消息中心，显示未读数
              if (item.path === '/mailbox') {
                const totalUnread = notificationStats?.total || 0;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={(e) => handleNavClick(e, item.path)}
                    className={`px-3 py-2 text-sm font-medium rounded-md transition-colors relative ${
                      location.pathname === item.path
                        ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/20'
                        : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    {item.name}
                    {totalUnread > 0 && (
                      <Badge 
                        variant="destructive" 
                        className="absolute -top-1 -right-1 h-5 min-w-5 flex items-center justify-center p-0 text-xs"
                      >
                        {totalUnread > 99 ? '99+' : totalUnread}
                      </Badge>
                    )}
                  </Link>
                );
              }
              
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={(e) => handleNavClick(e, item.path)}
                  className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    location.pathname === item.path
                      ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/20'
                      : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>

          <div className="md:hidden flex items-center">
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {isMenuOpen && (
          <div className="md:hidden pb-4">
            <div className="flex flex-col space-y-2">
              {navigation.map((item) => {
                // 特殊处理"我"按钮，显示头像
                if (item.path === '/profile' && userProfile?.avatar_url) {
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={(e) => {
                        handleNavClick(e, item.path);
                        setIsMenuOpen(false);
                      }}
                      className={`flex items-center space-x-2 px-3 py-2 text-sm font-medium rounded-md ${
                        location.pathname === item.path
                          ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/20'
                          : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                      }`}
                    >
                      <img 
                        src={userProfile.avatar_url} 
                        alt="用户头像" 
                        className="w-6 h-6 rounded-full object-cover"
                      />
                      <span>{item.name}</span>
                    </Link>
                  );
                }
                
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={(e) => {
                      handleNavClick(e, item.path);
                      setIsMenuOpen(false);
                    }}
                    className={`px-3 py-2 text-sm font-medium rounded-md ${
                      location.pathname === item.path
                        ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/20'
                        : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
};

export default Header;