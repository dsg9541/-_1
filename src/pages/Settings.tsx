import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/hooks/use-toast";
import { 
  User, 
  Shield, 
  Bell, 
  Database, 
  LogOut, 
  Info,
  ChevronRight,
  Lock,
  Eye,
  EyeOff,
  MessageSquare,
  Star,
  BookX,
  Users,
  Trash2,
  UserX,
  Settings as SettingsIcon
} from "lucide-react";
import { profileApi, settingsApi } from "@/db/api";
import type { Profile, PrivacySettings, NotificationSettings } from "@/types/types";

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>({
    following_list_private: false,
    favorites_private: false,
    wrong_questions_private: false,
    accept_stranger_messages: true
  });
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    notify_reply: true,
    notify_like: true,
    notify_follow: true,
    notify_system: true
  });
  const [enableMultiSolutions, setEnableMultiSolutions] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user?.id) return;

    try {
      setIsLoading(true);
      const [profileData, privacyData, notificationData] = await Promise.all([
        profileApi.getProfile(user.id),
        settingsApi.getPrivacySettings(user.id),
        settingsApi.getNotificationSettings(user.id)
      ]);

      setProfile(profileData);
      setPrivacySettings(privacyData);
      setNotificationSettings(notificationData);
      setEnableMultiSolutions(profileData?.enable_multi_solutions ?? true);
    } catch (error) {
      console.error("加载设置失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载设置信息",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrivacyChange = async (key: keyof PrivacySettings, value: boolean) => {
    if (!user?.id) return;

    try {
      setIsSaving(true);
      const newSettings = { ...privacySettings, [key]: value };
      setPrivacySettings(newSettings);
      
      await settingsApi.updatePrivacySettings(user.id, { [key]: value });
      
      toast({
        title: "保存成功",
        description: "隐私设置已更新"
      });
    } catch (error) {
      console.error("更新隐私设置失败:", error);
      setPrivacySettings(privacySettings);
      toast({
        title: "保存失败",
        description: "无法更新隐私设置",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleNotificationChange = async (key: keyof NotificationSettings, value: boolean) => {
    if (!user?.id) return;

    try {
      setIsSaving(true);
      const newSettings = { ...notificationSettings, [key]: value };
      setNotificationSettings(newSettings);
      
      await settingsApi.updateNotificationSettings(user.id, { [key]: value });
      
      toast({
        title: "保存成功",
        description: "通知设置已更新"
      });
    } catch (error) {
      console.error("更新通知设置失败:", error);
      setNotificationSettings(notificationSettings);
      toast({
        title: "保存失败",
        description: "无法更新通知设置",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMultiSolutionsChange = async (value: boolean) => {
    if (!user?.id) return;

    try {
      setIsSaving(true);
      setEnableMultiSolutions(value);
      
      await profileApi.updateProfile(user.id, {
        enable_multi_solutions: value
      });

      toast({
        title: "设置已更新",
        description: value ? "已开启多思路功能" : "已关闭多思路功能"
      });
    } catch (error) {
      console.error("更新多思路设置失败:", error);
      setEnableMultiSolutions(!value);
      toast({
        title: "更新失败",
        description: "无法更新多思路设置",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      toast({
        title: "已退出登录"
      });
      navigate('/login');
    } catch (error) {
      console.error("退出登录失败:", error);
      toast({
        title: "退出失败",
        variant: "destructive"
      });
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">设置</h1>
        <p className="text-muted-foreground">管理您的账户设置和偏好</p>
      </div>

      <div className="space-y-6">
        {/* 账户与资料设置 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              账户与资料设置
            </CardTitle>
            <CardDescription>管理您的个人资料和账号安全</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div 
              className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent cursor-pointer transition-colors"
              onClick={() => navigate('/profile/edit')}
            >
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">编辑个人资料</p>
                  <p className="text-sm text-muted-foreground">修改头像、昵称和个人签名</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </div>

            <div 
              className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent cursor-pointer transition-colors"
              onClick={() => {
                toast({
                  title: "功能提示",
                  description: "密码修改功能即将上线"
                });
              }}
            >
              <div className="flex items-center gap-3">
                <Lock className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">账号安全</p>
                  <p className="text-sm text-muted-foreground">修改密码、绑定手机/邮箱</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        {/* 隐私设置 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              隐私设置
            </CardTitle>
            <CardDescription>管理您的数据对外可见性</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div>
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  个人主页权限
                </h4>
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="flex items-center gap-3">
                    {privacySettings.following_list_private ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                    <div>
                      <Label htmlFor="following-privacy" className="cursor-pointer">
                        关注列表可见性
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {privacySettings.following_list_private ? '仅自己可见' : '公开'}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="following-privacy"
                    checked={privacySettings.following_list_private}
                    onCheckedChange={(checked) => handlePrivacyChange('following_list_private', checked)}
                    disabled={isSaving}
                  />
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Database className="h-4 w-4" />
                  内容可见性
                </h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <Star className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <Label htmlFor="favorites-privacy" className="cursor-pointer">
                          收藏夹可见性
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          {privacySettings.favorites_private ? '仅自己可见' : '公开'}
                        </p>
                      </div>
                    </div>
                    <Switch
                      id="favorites-privacy"
                      checked={privacySettings.favorites_private}
                      onCheckedChange={(checked) => handlePrivacyChange('favorites_private', checked)}
                      disabled={isSaving}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <BookX className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <Label htmlFor="wrong-questions-privacy" className="cursor-pointer">
                          错题本可见性
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          {privacySettings.wrong_questions_private ? '仅自己可见' : '公开'}
                        </p>
                      </div>
                    </div>
                    <Switch
                      id="wrong-questions-privacy"
                      checked={privacySettings.wrong_questions_private}
                      onCheckedChange={(checked) => handlePrivacyChange('wrong_questions_private', checked)}
                      disabled={isSaving}
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  私信权限
                </h4>
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="flex items-center gap-3">
                    <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <Label htmlFor="stranger-messages" className="cursor-pointer">
                        接受非好友私信
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {privacySettings.accept_stranger_messages ? '接受' : '拒绝'}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="stranger-messages"
                    checked={privacySettings.accept_stranger_messages}
                    onCheckedChange={(checked) => handlePrivacyChange('accept_stranger_messages', checked)}
                    disabled={isSaving}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 消息与通知设置 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              消息与通知设置
            </CardTitle>
            <CardDescription>控制您接收的站内通知类型</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                <div>
                  <Label htmlFor="notify-reply" className="cursor-pointer">
                    回复/评论通知
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    接收帖子和评论的回复通知
                  </p>
                </div>
              </div>
              <Switch
                id="notify-reply"
                checked={notificationSettings.notify_reply}
                onCheckedChange={(checked) => handleNotificationChange('notify_reply', checked)}
                disabled={isSaving}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Star className="h-4 w-4 text-muted-foreground" />
                <div>
                  <Label htmlFor="notify-like" className="cursor-pointer">
                    点赞/点踩通知
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    接收内容被点赞或点踩的通知
                  </p>
                </div>
              </div>
              <Switch
                id="notify-like"
                checked={notificationSettings.notify_like}
                onCheckedChange={(checked) => handleNotificationChange('notify_like', checked)}
                disabled={isSaving}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div>
                  <Label htmlFor="notify-follow" className="cursor-pointer">
                    新粉丝/好友通知
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    接收新关注者和好友申请通知
                  </p>
                </div>
              </div>
              <Switch
                id="notify-follow"
                checked={notificationSettings.notify_follow}
                onCheckedChange={(checked) => handleNotificationChange('notify_follow', checked)}
                disabled={isSaving}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Bell className="h-4 w-4 text-muted-foreground" />
                <div>
                  <Label htmlFor="notify-system" className="cursor-pointer">
                    系统通知
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    接收公告、帖子删除等系统消息
                  </p>
                </div>
              </div>
              <Switch
                id="notify-system"
                checked={notificationSettings.notify_system}
                onCheckedChange={(checked) => handleNotificationChange('notify_system', checked)}
                disabled={isSaving}
              />
            </div>
          </CardContent>
        </Card>

        {/* 功能设置 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SettingsIcon className="h-5 w-5" />
              功能设置
            </CardTitle>
            <CardDescription>自定义您的使用体验</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <div className="h-4 w-4 text-muted-foreground flex items-center justify-center">
                  💡
                </div>
                <div>
                  <Label htmlFor="enable-multi-solutions" className="cursor-pointer">
                    多思路功能
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    开启后，解题时可以生成多个不同的解题思路
                  </p>
                </div>
              </div>
              <Switch
                id="enable-multi-solutions"
                checked={enableMultiSolutions}
                onCheckedChange={handleMultiSolutionsChange}
                disabled={isSaving}
              />
            </div>
          </CardContent>
        </Card>

        {/* 社区管理与数据 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              社区管理与数据
            </CardTitle>
            <CardDescription>管理您的数据和黑名单</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div 
              className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent cursor-pointer transition-colors"
              onClick={() => navigate('/trash')}
            >
              <div className="flex items-center gap-3">
                <Trash2 className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">垃圾箱</p>
                  <p className="text-sm text-muted-foreground">查看和恢复已删除的题目和帖子</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </div>

            <div 
              className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent cursor-pointer transition-colors"
              onClick={() => navigate('/blacklist')}
            >
              <div className="flex items-center gap-3">
                <UserX className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">黑名单管理</p>
                  <p className="text-sm text-muted-foreground">管理已屏蔽的用户</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        {/* 退出登录与应用信息 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-5 w-5" />
              应用信息
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div>
                <p className="font-medium">版本信息</p>
                <p className="text-sm text-muted-foreground">慧解 v1.0.0</p>
              </div>
            </div>

            <Separator />

            <Button 
              variant="destructive" 
              className="w-full"
              onClick={handleLogout}
            >
              <LogOut className="mr-2 h-4 w-4" />
              退出登录
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
