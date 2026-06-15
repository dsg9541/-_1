import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Users, Settings, Plus, Trash2 } from "lucide-react";
import { profileApi, apiConfigApi } from "@/db/api";
import type { Profile, ApiConfig, UserRole } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function Admin() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [apis, setApis] = useState<ApiConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newApi, setNewApi] = useState({
    name: "",
    endpoint: "",
    api_key: "",
    description: "",
    is_active: true
  });

  useEffect(() => {
    if (user?.id) {
      checkPermission();
    }
  }, [user]);

  const checkPermission = async () => {
    if (!user?.id) return;

    try {
      const profile = await profileApi.getProfile(user.id);
      setCurrentUserProfile(profile);

      if (!profile || (profile.role !== 'admin' && profile.role !== 'master')) {
        toast({
          title: "权限不足",
          description: "只有管理员可以访问此页面",
          variant: "destructive"
        });
        navigate("/");
        return;
      }

      loadData();
    } catch (error) {
      console.error("检查权限失败:", error);
      navigate("/");
    }
  };

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [usersData, apisData] = await Promise.all([
        profileApi.getAllProfiles(),
        apiConfigApi.getAllApis()
      ]);
      setUsers(usersData);
      setApis(apisData);
    } catch (error) {
      console.error("加载数据失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载管理数据",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateUserRole = async (userId: string, role: UserRole) => {
    // 只有 master 可以操作 admin 角色（升为 admin 或从 admin 降级）
    const targetProfile = users.find(p => p.id === userId);
    if (currentUserProfile?.role !== 'master' && (role === 'admin' || targetProfile?.role === 'admin')) {
      toast({
        title: "权限不足",
        description: "只有超级管理员可以管理管理员角色",
        variant: "destructive"
      });
      return;
    }

    try {
      await profileApi.updateUserRole(userId, role);
      toast({
        title: "更新成功"
      });
      loadData();
    } catch (error) {
      toast({
        title: "更新失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleCreateApi = async () => {
    if (!newApi.name.trim() || !newApi.endpoint.trim()) {
      toast({
        title: "请填写完整信息",
        description: "API名称和端点不能为空",
        variant: "destructive"
      });
      return;
    }

    try {
      await apiConfigApi.createGlobalApi(newApi);
      toast({ title: "添加成功" });
      setNewApi({ name: "", endpoint: "", api_key: "", description: "", is_active: true });
      setIsDialogOpen(false);
      loadData();
    } catch (error) {
      toast({ title: "添加失败", description: "请稍后重试", variant: "destructive" });
    }
  };

  const handleToggleApiStatus = async (apiId: string, isActive: boolean) => {
    try {
      await apiConfigApi.toggleGlobalApiActive(apiId, !isActive);
      toast({ title: isActive ? "已禁用" : "已启用" });
      loadData();
    } catch (error) {
      toast({ title: "操作失败", description: "请稍后重试", variant: "destructive" });
    }
  };

  const handleDeleteApi = async (apiId: string) => {
    try {
      await apiConfigApi.deleteGlobalApi(apiId);
      toast({ title: "删除成功" });
      loadData();
    } catch (error) {
      toast({ title: "删除失败", description: "请稍后重试", variant: "destructive" });
    }
  };

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case 'master':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
      case 'admin':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200';
    }
  };

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case 'master':
        return 'Master';
      case 'admin':
        return '管理员';
      default:
        return '普通用户';
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <p className="text-center text-muted-foreground">加载中...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">后台管理</h1>
        <p className="text-muted-foreground">管理用户和系统配置</p>
      </div>

      <Tabs defaultValue="users" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="users" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            用户管理
          </TabsTrigger>
          <TabsTrigger value="apis" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            API管理
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>用户列表 ({users.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {users.map((userProfile) => (
                  <div
                    key={userProfile.id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="font-medium">
                          {userProfile.nickname || (userProfile.email ? userProfile.email.replace(/@miaoda\.com$/, '') : '未设置ID')}
                        </span>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRoleBadgeColor(userProfile.role)}`}>
                          {getRoleLabel(userProfile.role)}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        <p>账号: {userProfile.email ? userProfile.email.replace(/@miaoda\.com$/, '') : '未设置'}</p>
                        <p>注册时间: {format(new Date(userProfile.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</p>
                      </div>
                    </div>
                    {userProfile.id !== user?.id && userProfile.role !== 'master' && (
                      <Select
                        value={userProfile.role}
                        onValueChange={(value) => handleUpdateUserRole(userProfile.id, value as UserRole)}
                      >
                        <SelectTrigger className="w-[150px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">普通用户</SelectItem>
                          {currentUserProfile?.role === 'master' && (
                            <SelectItem value="admin">管理员</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="apis" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>API配置 ({apis.length})</CardTitle>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="mr-2 h-4 w-4" />
                      添加API
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>添加新API</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Input
                          placeholder="API名称"
                          value={newApi.name}
                          onChange={(e) => setNewApi({ ...newApi, name: e.target.value })}
                        />
                      </div>
                      <div>
                        <Input
                          placeholder="API端点"
                          value={newApi.endpoint}
                          onChange={(e) => setNewApi({ ...newApi, endpoint: e.target.value })}
                        />
                      </div>
                      <div>
                        <Input
                          placeholder="API密钥（可选）"
                          value={newApi.api_key}
                          onChange={(e) => setNewApi({ ...newApi, api_key: e.target.value })}
                        />
                      </div>
                      <div>
                        <Textarea
                          placeholder="描述（可选）"
                          value={newApi.description}
                          onChange={(e) => setNewApi({ ...newApi, description: e.target.value })}
                        />
                      </div>
                      <Button onClick={handleCreateApi} className="w-full">
                        添加
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {apis.map((api) => (
                  <div
                    key={api.id}
                    className="flex items-start justify-between p-4 border rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="font-medium">{api.name}</span>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          api.is_active
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                        }`}>
                          {api.is_active ? '启用' : '禁用'}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground space-y-1">
                        <p>端点: {api.endpoint}</p>
                        {api.description && <p>描述: {api.description}</p>}
                        <p>创建时间: {format(new Date(api.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant={api.is_active ? "outline" : "default"}
                        size="sm"
                        onClick={() => handleToggleApiStatus(api.id, api.is_active)}
                      >
                        {api.is_active ? '禁用' : '启用'}
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>确认删除</AlertDialogTitle>
                            <AlertDialogDescription>
                              确定要删除这个API配置吗？此操作无法撤销。
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>取消</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDeleteApi(api.id)}>确定</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
