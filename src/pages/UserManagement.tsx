import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { Users, Shield, User, Search } from "lucide-react";
import { profileApi } from "@/db/api";
import type { Profile, UserRole } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// 数据缓存
let cachedUsers: Profile[] | null = null;
let cachedProfile: Profile | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 30000; // 30秒缓存

export default function UserManagement() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(cachedProfile);
  const [users, setUsers] = useState<Profile[]>(cachedUsers || []);
  const [filteredUsers, setFilteredUsers] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(!cachedUsers);
  const [filterType, setFilterType] = useState<'all' | 'user' | 'admin'>('all');
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (user?.id) {
      checkPermission();
    }
  }, [user]);

  useEffect(() => {
    filterUsers();
  }, [users, filterType, searchQuery]);

  const checkPermission = async () => {
    if (!user?.id) return;

    try {
      // 检查缓存
      const now = Date.now();
      if (cachedProfile && cachedUsers && (now - cacheTimestamp) < CACHE_DURATION) {
        setCurrentUserProfile(cachedProfile);
        setUsers(cachedUsers);
        setIsLoading(false);
        
        // 验证权限
        if (cachedProfile.role !== 'admin' && cachedProfile.role !== 'master') {
          toast({
            title: "权限不足",
            description: "只有管理员可以访问此页面",
            variant: "destructive"
          });
          navigate('/');
        }
        return;
      }

      const profile = await profileApi.getProfile(user.id);
      setCurrentUserProfile(profile);
      cachedProfile = profile;

      if (!profile || (profile.role !== 'admin' && profile.role !== 'master')) {
        toast({
          title: "权限不足",
          description: "只有管理员可以访问此页面",
          variant: "destructive"
        });
        navigate('/');
        return;
      }

      await loadUsers();
      cacheTimestamp = now;
    } catch (error) {
      console.error("检查权限失败:", error);
      navigate('/');
    } finally {
      setIsLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const data = await profileApi.getAllProfiles();
      setUsers(data);
      cachedUsers = data;
    } catch (error) {
      console.error("加载用户列表失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载用户列表",
        variant: "destructive"
      });
    }
  };

  const filterUsers = () => {
    let filtered = users;
    
    // 按角色筛选
    if (filterType === 'user') {
      filtered = filtered.filter(u => u.role === 'user');
    } else if (filterType === 'admin') {
      filtered = filtered.filter(u => u.role === 'admin' || u.role === 'master');
    }
    
    // 按搜索关键词筛选
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(u => 
        u.id.toLowerCase().includes(query) ||
        u.nickname?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query)
      );
    }
    
    setFilteredUsers(filtered);
  };

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    if (!currentUserProfile) return;

    if (currentUserProfile.role !== 'master') {
      toast({
        title: "权限不足",
        description: "只有Master可以修改用户角色",
        variant: "destructive"
      });
      return;
    }

    if (userId === user?.id) {
      toast({
        title: "操作失败",
        description: "不能修改自己的角色",
        variant: "destructive"
      });
      return;
    }

    // 防止将其他用户设置为Master
    if (newRole === 'master') {
      toast({
        title: "操作失败",
        description: "系统只能存在一位Master，不能将其他用户设置为Master",
        variant: "destructive"
      });
      return;
    }

    // 防止将Master降级
    const targetUser = users.find(u => u.id === userId);
    if (targetUser?.role === 'master') {
      toast({
        title: "操作失败",
        description: "不能修改Master的角色",
        variant: "destructive"
      });
      return;
    }

    try {
      await profileApi.updateProfile(userId, { role: newRole });
      toast({
        title: "更新成功",
        description: "用户角色已更新"
      });
      await loadUsers();
    } catch (error) {
      console.error("更新角色失败:", error);
      toast({
        title: "更新失败",
        description: "无法更新用户角色",
        variant: "destructive"
      });
    }
  };

  const getRoleBadge = (role: UserRole) => {
    const badges = {
      master: { label: 'Master', className: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' },
      admin: { label: '管理员', className: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' },
      user: { label: '普通用户', className: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200' }
    };
    const badge = badges[role];
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${badge.className}`}>
        {badge.label}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <Skeleton className="h-9 w-32 mb-2" />
          <Skeleton className="h-5 w-64" />
        </div>
        <div className="mb-6 flex items-center gap-4">
          <Skeleton className="h-10 w-48" />
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-32 mb-2" />
                <Skeleton className="h-4 w-48" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-9 w-full mt-4" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">用户管理</h1>
        <p className="text-muted-foreground">管理系统用户和权限</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              <span>用户列表</span>
              <span className="text-sm font-normal text-muted-foreground">
                (共 {filteredUsers.length} 人)
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant={filterType === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterType('all')}
              >
                全部用户
              </Button>
              <Button
                variant={filterType === 'user' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterType('user')}
              >
                <User className="h-4 w-4 mr-1" />
                普通用户
              </Button>
              <Button
                variant={filterType === 'admin' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterType('admin')}
              >
                <Shield className="h-4 w-4 mr-1" />
                管理员/Master
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="搜索用户ID或昵称..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div className="space-y-4">
            {filteredUsers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery ? '未找到匹配的用户' : '暂无用户数据'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4">头像</th>
                      <th className="text-left py-3 px-4">用户ID</th>
                      <th className="text-left py-3 px-4">昵称</th>
                      <th className="text-left py-3 px-4">账号</th>
                      <th className="text-left py-3 px-4">邮箱</th>
                      <th className="text-left py-3 px-4">角色</th>
                      <th className="text-left py-3 px-4">注册时间</th>
                      {currentUserProfile?.role === 'master' && (
                        <th className="text-left py-3 px-4">操作</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((profile) => (
                      <tr key={profile.id} className="border-b hover:bg-muted/50">
                        <td className="py-3 px-4">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={profile.avatar_url || undefined} />
                            <AvatarFallback>
                              <User className="h-5 w-5" />
                            </AvatarFallback>
                          </Avatar>
                        </td>
                        <td className="py-3 px-4 text-sm font-mono">
                          {profile.id.substring(0, 8)}...
                        </td>
                        <td className="py-3 px-4">
                          {profile.nickname || '-'}
                        </td>
                        <td className="py-3 px-4">
                          {profile.email ? profile.email.replace(/@miaoda\.com$/, '') : '-'}
                        </td>
                        <td className="py-3 px-4">
                          {profile.email || '-'}
                        </td>
                        <td className="py-3 px-4">
                          {getRoleBadge(profile.role)}
                        </td>
                        <td className="py-3 px-4 text-sm text-muted-foreground">
                          {profile.created_at
                            ? format(new Date(profile.created_at), 'PPP', { locale: zhCN })
                            : '-'}
                        </td>
                        {currentUserProfile?.role === 'master' && (
                          <td className="py-3 px-4">
                            {profile.id !== user?.id && profile.role !== 'master' && (
                              <Select
                                value={profile.role}
                                onValueChange={(value) => handleRoleChange(profile.id, value as UserRole)}
                              >
                                <SelectTrigger className="w-[120px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="user">普通用户</SelectItem>
                                  <SelectItem value="admin">管理员</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                            {profile.role === 'master' && (
                              <span className="text-sm text-muted-foreground">不可修改</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
