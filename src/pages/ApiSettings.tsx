import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Settings as SettingsIcon, Plus, Trash2, Eye, EyeOff, Globe, User } from "lucide-react";
import { profileApi, apiConfigApi } from "@/db/api";
import type { ApiConfig } from "@/types/types";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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

export default function ApiSettingsPage() {
  const { user } = useAuth();
  const [globalApis, setGlobalApis] = useState<ApiConfig[]>([]);
  const [userApis, setUserApis] = useState<ApiConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showApiKeys, setShowApiKeys] = useState<{ [key: string]: boolean }>({});
  const [newApi, setNewApi] = useState({
    name: "",
    endpoint: "",
    api_key: "",
    description: "",
    is_active: true,
  });

  useEffect(() => {
    if (user?.id) loadAll();
  }, [user?.id]);

  const loadAll = async () => {
    if (!user?.id) return;
    setIsLoading(true);
    try {
      const [global, mine] = await Promise.all([
        apiConfigApi.getGlobalApis(),
        apiConfigApi.getUserApis(user.id),
      ]);
      setGlobalApis(global);
      setUserApis(mine);
    } catch (error) {
      console.error("加载API列表失败:", error);
      toast({ title: "加载失败", description: "无法加载API列表", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddApi = async () => {
    if (!newApi.name.trim() || !newApi.endpoint.trim()) {
      toast({ title: "请填写必填项", description: "API名称和端点地址为必填项", variant: "destructive" });
      return;
    }
    if (!user?.id) return;
    try {
      await apiConfigApi.createApi({ ...newApi, user_id: user.id });
      toast({ title: "添加成功", description: "API配置已添加" });
      setIsDialogOpen(false);
      setNewApi({ name: "", endpoint: "", api_key: "", description: "", is_active: true });
      await loadAll();
    } catch (error) {
      console.error("添加API失败:", error);
      toast({ title: "添加失败", description: "无法添加API配置", variant: "destructive" });
    }
  };

  const handleDeleteUserApi = async (id: string) => {
    try {
      await apiConfigApi.deleteApi(id);
      toast({ title: "删除成功" });
      await loadAll();
    } catch (error) {
      console.error("删除API失败:", error);
      toast({ title: "删除失败", description: "无法删除API配置", variant: "destructive" });
    }
  };

  const handleToggleUserApi = async (id: string, isActive: boolean) => {
    try {
      await apiConfigApi.updateApi(id, { is_active: !isActive });
      toast({ title: !isActive ? "已启用" : "已禁用" });
      await loadAll();
    } catch (error) {
      console.error("更新API状态失败:", error);
      toast({ title: "更新失败", variant: "destructive" });
    }
  };

  const toggleShowApiKey = (id: string) => {
    setShowApiKeys(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const maskApiKey = (key: string) => {
    if (!key) return '-';
    if (key.length <= 8) return '***';
    return key.substring(0, 4) + '***' + key.substring(key.length - 4);
  };

  const ApiCard = ({ api, editable }: { api: ApiConfig; editable: boolean }) => (
    <Card key={api.id}>
      <CardContent className="pt-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-base text-balance">{api.name}</h3>
              {editable && (
                <Switch
                  checked={api.is_active}
                  onCheckedChange={() => handleToggleUserApi(api.id, api.is_active)}
                />
              )}
              <Badge variant={api.is_active ? "default" : "secondary"} className="text-xs">
                {api.is_active ? "启用" : "禁用"}
              </Badge>
            </div>
            <div className="space-y-1 text-sm text-muted-foreground">
              <p className="break-all">
                <span className="font-medium text-foreground">端点：</span>
                <code className="bg-muted px-1.5 py-0.5 rounded text-xs">{api.endpoint}</code>
              </p>
              <p className="flex items-center gap-1 flex-wrap">
                <span className="font-medium text-foreground">密钥：</span>
                <code className="bg-muted px-1.5 py-0.5 rounded text-xs">
                  {showApiKeys[api.id] ? (api.api_key || '-') : maskApiKey(api.api_key || '')}
                </code>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => toggleShowApiKey(api.id)}>
                  {showApiKeys[api.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </Button>
              </p>
              {api.description && (
                <p><span className="font-medium text-foreground">描述：</span>{api.description}</p>
              )}
            </div>
          </div>
          {editable && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="icon" className="shrink-0">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
                <AlertDialogHeader>
                  <AlertDialogTitle>确认删除</AlertDialogTitle>
                  <AlertDialogDescription>确定要删除这个API配置吗？此操作无法撤销。</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>取消</AlertDialogCancel>
                  <AlertDialogAction onClick={() => handleDeleteUserApi(api.id)}>确定</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 flex items-center justify-center h-64">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold mb-1">API 设置</h1>
        <p className="text-sm text-muted-foreground">
          配置自己的私有 API，解题时将优先使用；未配置时自动使用系统默认 API。
        </p>
      </div>

      {/* 我的私有 API */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5" />
              <span>我的 API</span>
              <Badge variant="outline">{userApis.length}</Badge>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-1 h-4 w-4" />
                  添加
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
                <DialogHeader>
                  <DialogTitle>添加私有 API</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">API 名称 *</Label>
                    <Input id="name" placeholder="例如：我的解题API" value={newApi.name}
                      onChange={(e) => setNewApi({ ...newApi, name: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="endpoint">端点地址 *</Label>
                    <Input id="endpoint" placeholder="https://api.example.com/v1/chat" value={newApi.endpoint}
                      onChange={(e) => setNewApi({ ...newApi, endpoint: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="api_key">API 密钥</Label>
                    <Input id="api_key" type="password" placeholder="可选" value={newApi.api_key}
                      onChange={(e) => setNewApi({ ...newApi, api_key: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="description">描述</Label>
                    <Textarea id="description" placeholder="API功能描述" value={newApi.description}
                      onChange={(e) => setNewApi({ ...newApi, description: e.target.value })} />
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch id="is_active" checked={newApi.is_active}
                      onCheckedChange={(checked) => setNewApi({ ...newApi, is_active: checked })} />
                    <Label htmlFor="is_active">启用此 API</Label>
                  </div>
                  <Button onClick={handleAddApi} className="w-full">添加</Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardTitle>
          <CardDescription>
            {userApis.length > 0
              ? "以下 API 仅对你可见，解题时将优先使用启用的私有 API。"
              : "暂无私有 API，当前使用系统默认 API。点击右上角添加你自己的 API。"}
          </CardDescription>
        </CardHeader>
        {userApis.length > 0 && (
          <CardContent className="space-y-3">
            {userApis.map(api => <ApiCard key={api.id} api={api} editable={true} />)}
          </CardContent>
        )}
      </Card>

      {/* 系统默认 API（只读） */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            <span>系统默认 API</span>
            <Badge variant="outline">{globalApis.length}</Badge>
          </CardTitle>
          <CardDescription>由超级管理员统一配置，当你没有私有 API 时自动使用。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {globalApis.length === 0 ? (
            <p className="text-center py-6 text-sm text-muted-foreground">暂无默认 API 配置</p>
          ) : (
            globalApis.map(api => <ApiCard key={api.id} api={api} editable={false} />)
          )}
        </CardContent>
      </Card>
    </div>
  );
}
