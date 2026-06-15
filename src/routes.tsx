import Home from './pages/Home';
import Forum from './pages/Forum';
import ForumDetail from './pages/ForumDetail';
import ForumSearchResults from './pages/ForumSearchResults';
import Learning from './pages/Learning';
import MessagesInbox from './pages/MessagesInbox';
import MessageChat from './pages/MessageChat';
import Mailbox from './pages/Mailbox';
import UserManagement from './pages/UserManagement';
import DatabaseManagement from './pages/DatabaseManagement';
import Settings from './pages/Settings';
import ApiSettings from './pages/ApiSettings';
import EditProfile from './pages/EditProfile';
import Trash from './pages/Trash';
import Blacklist from './pages/Blacklist';
import ProfilePage from './pages/Profile';
import UserProfile from './pages/UserProfile';
import UserSearch from './pages/UserSearch';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import NotFound from './pages/NotFound';
import type { ReactNode } from 'react';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
}

const routes: RouteConfig[] = [
  {
    name: '首页',
    path: '/',
    element: <Home />,
    visible: true
  },
  {
    name: '论坛',
    path: '/forum',
    element: <Forum />,
    visible: true
  },
  {
    name: '论坛搜索',
    path: '/forum/search-results',
    element: <ForumSearchResults />,
    visible: false
  },
  {
    name: '论坛详情',
    path: '/forum/:id',
    element: <ForumDetail />,
    visible: false
  },
  {
    name: '学习记录',
    path: '/learning',
    element: <Learning />,
    visible: true
  },
  {
    name: '消息中心',
    path: '/mailbox',
    element: <Mailbox />,
    visible: true
  },
  {
    name: '私信列表',
    path: '/messages/inbox',
    element: <MessagesInbox />,
    visible: false
  },
  {
    name: '私信聊天',
    path: '/messages/:conversationId',
    element: <MessageChat />,
    visible: false
  },
  {
    name: '用户管理',
    path: '/admin',
    element: <UserManagement />,
    visible: true
  },
  {
    name: '数据库管理',
    path: '/database',
    element: <DatabaseManagement />,
    visible: true
  },
  {
    name: '系统设置',
    path: '/settings',
    element: <Settings />,
    visible: false
  },
  {
    name: 'API设置',
    path: '/api-settings',
    element: <ApiSettings />,
    visible: false
  },
  {
    name: '编辑个人资料',
    path: '/profile/edit',
    element: <EditProfile />,
    visible: false
  },
  {
    name: '垃圾箱',
    path: '/trash',
    element: <Trash />,
    visible: false
  },
  {
    name: '黑名单管理',
    path: '/blacklist',
    element: <Blacklist />,
    visible: false
  },
  {
    name: '我',
    path: '/profile',
    element: <ProfilePage />,
    visible: true
  },
  {
    name: '用户主页',
    path: '/user/:userId',
    element: <UserProfile />,
    visible: false
  },
  {
    name: '用户搜索',
    path: '/users/search',
    element: <UserSearch />,
    visible: false
  },
  {
    name: '登录',
    path: '/login',
    element: <Login />,
    visible: false
  },
  {
    name: '引导设置',
    path: '/onboarding',
    element: <Onboarding />,
    visible: false
  },
  {
    name: '404',
    path: '*',
    element: <NotFound />,
    visible: false
  }
];

export default routes;