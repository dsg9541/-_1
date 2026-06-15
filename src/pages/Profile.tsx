import { useState, useEffect, useRef } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { User, LogOut, Settings, Camera } from "lucide-react";
import { profileApi } from "@/db/api";
import type { Profile } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import AvatarCropper from "@/components/AvatarCropper";
import AvatarViewDialog from "@/components/AvatarViewDialog";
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

// 数据缓存
let cachedProfile: Profile | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 30000; // 30秒缓存

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(cachedProfile);
  const [nickname, setCustomId] = useState(cachedProfile?.nickname || "");
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(!cachedProfile);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string>("");
  const [avatarViewOpen, setAvatarViewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user?.id) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user?.id) return;

    try {
      // 检查缓存
      const now = Date.now();
      if (cachedProfile && (now - cacheTimestamp) < CACHE_DURATION) {
        setProfile(cachedProfile);
        setCustomId(cachedProfile?.nickname || "");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const data = await profileApi.getProfile(user.id);
      setProfile(data);
      setCustomId(data?.nickname || "");
      
      // 更新缓存
      cachedProfile = data;
      cacheTimestamp = now;
    } catch (error) {
      console.error("加载个人信息失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载个人信息",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateCustomId = async () => {
    if (!user?.id) return;

    if (!nickname.trim()) {
      toast({
        title: "请输入昵称",
        variant: "destructive"
      });
      return;
    }

    if (nickname.length < 2 || nickname.length > 20) {
      toast({
        title: "昵称长度不符合要求",
        description: "昵称长度应在2-20个字符之间",
        variant: "destructive"
      });
      return;
    }

    try {
      await profileApi.updateProfile(user.id, { nickname: nickname });
      toast({
        title: "更新成功"
      });
      setIsEditing(false);
      loadProfile();
    } catch (error: any) {
      if (error.message?.includes('duplicate') || error.message?.includes('unique')) {
        toast({
          title: "昵称已被使用",
          description: "请尝试其他昵称",
          variant: "destructive"
        });
      } else {
        toast({
          title: "更新失败",
          description: "请稍后重试",
          variant: "destructive"
        });
      }
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      toast({
        title: "文件类型错误",
        description: "请选择图片文件",
        variant: "destructive"
      });
      return;
    }

    // 读取文件并显示裁剪器
    const reader = new FileReader();
    reader.onload = () => {
      setImageToCrop(reader.result as string);
      setCropperOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCropComplete = async (croppedImage: Blob) => {
    if (!user?.id) return;

    try {
      setIsUploadingAvatar(true);
      
      // 将Blob转换为File
      const file = new File([croppedImage], 'avatar.jpg', { type: 'image/jpeg' });
      
      // 上传头像
      const avatarUrl = await profileApi.uploadAvatar(user.id, file);
      
      // 更新数据库
      await profileApi.updateAvatar(user.id, avatarUrl);
      
      // 清除缓存
      cachedProfile = null;
      cacheTimestamp = 0;
      
      // 刷新个人信息
      await loadProfile();
      
      // 触发Header刷新
      window.dispatchEvent(new CustomEvent('avatarUpdated'));
      
      toast({
        title: "头像更新成功"
      });
    } catch (error) {
      console.error("上传头像失败:", error);
      toast({
        title: "上传失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    } finally {
      setIsUploadingAvatar(false);
      // 清空input，允许重复选择同一文件
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'master':
        return 'Master';
      case 'admin':
        return '管理员';
      default:
        return '普通用户';
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'master':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
      case 'admin':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200';
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="mb-8">
          <Skeleton className="h-9 w-16 mb-2" />
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Skeleton className="h-4 w-16 mb-2" />
                <Skeleton className="h-10 w-full" />
              </div>
              <div>
                <Skeleton className="h-4 w-16 mb-2" />
                <Skeleton className="h-10 w-full" />
              </div>
              <div>
                <Skeleton className="h-4 w-16 mb-2" />
                <Skeleton className="h-10 w-full" />
              </div>
              <div>
                <Skeleton className="h-4 w-16 mb-2" />
                <Skeleton className="h-10 w-full" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-24" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">我</h1>
        <p className="text-muted-foreground">管理你的个人信息</p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            基本信息
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 头像编辑 */}
          <div className="flex flex-col items-center py-4 border-b">
            <div 
              className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity"
              onClick={() => user?.id && navigate(`/user/${user.id}`)}
            >
              {profile?.avatar_url ? (
                <img 
                  src={profile.avatar_url} 
                  alt="用户头像" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-12 w-12 text-gray-400" />
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              点击查看个人主页
            </p>
            
            {/* 编辑头像按钮 */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleAvatarClick}
              disabled={isUploadingAvatar}
              className="mt-2"
            >
              <Camera className="h-4 w-4 mr-2" />
              {isUploadingAvatar ? "上传中..." : "编辑头像"}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>

          <div className="flex items-center justify-between py-3 border-b">
            <span className="text-muted-foreground">用户角色</span>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRoleBadgeColor(profile?.role || 'user')}`}>
              {getRoleLabel(profile?.role || 'user')}
            </span>
          </div>

          <div className="flex items-center justify-between py-3 border-b">
            <span className="text-muted-foreground">账号</span>
            <span>{profile?.email ? profile.email.replace(/@miaoda\.com$/, '') : '未设置'}</span>
          </div>

          <div className="flex items-center justify-between py-3 border-b">
            <span className="text-muted-foreground">注册时间</span>
            <span>
              {profile?.created_at
                ? format(new Date(profile.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })
                : '未知'}
            </span>
          </div>

          <div className="py-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-muted-foreground">昵称</span>
              {!isEditing && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                >
                  {profile?.nickname ? '修改' : '设置'}
                </Button>
              )}
            </div>
            {isEditing ? (
              <div className="space-y-2">
                <Input
                  placeholder="请输入昵称（3-20个字符，仅支持字母、数字和下划线）"
                  value={nickname}
                  onChange={(e) => setCustomId(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button onClick={handleUpdateCustomId} className="flex-1">
                    保存
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setCustomId(profile?.nickname || "");
                    }}
                    className="flex-1"
                  >
                    取消
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm">
                {profile?.nickname || '未设置'}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>账号操作</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            variant="outline"
            onClick={() => navigate('/settings')}
            className="w-full"
          >
            <Settings className="mr-2 h-4 w-4" />
            设置
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/api-settings')}
            className="w-full"
          >
            <Settings className="mr-2 h-4 w-4" />
            API设置
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                className="w-full"
              >
                <LogOut className="mr-2 h-4 w-4" />
                退出登录
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>确认退出</AlertDialogTitle>
                <AlertDialogDescription>
                  确定要退出登录吗？
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction onClick={handleLogout}>确定</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      {/* 头像裁剪器 */}
      <AvatarCropper
        image={imageToCrop}
        open={cropperOpen}
        onClose={() => setCropperOpen(false)}
        onCropComplete={handleCropComplete}
      />

      {/* 头像查看对话框 */}
      {profile?.avatar_url && (
        <AvatarViewDialog
          open={avatarViewOpen}
          onOpenChange={setAvatarViewOpen}
          avatarUrl={profile.avatar_url}
          userName={profile.nickname || "用户"}
        />
      )}
    </div>
  );
}
