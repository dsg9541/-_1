import { useState, useEffect, useRef } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Camera, Loader2 } from "lucide-react";
import { profileApi } from "@/db/api";
import type { Profile } from "@/types/types";
import { supabase } from "@/db/supabase";

export default function EditProfile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [profile, setProfile] = useState<Profile | null>(null);
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user?.id) return;

    try {
      setIsLoading(true);
      const data = await profileApi.getProfile(user.id);
      if (data) {
        setProfile(data);
        setNickname(data.nickname || "");
        setBio(data.bio || "");
        setAvatarUrl(data.avatar_url || "");
      }
    } catch (error) {
      console.error("加载个人资料失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载个人资料",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    // 检查文件大小（限制为1MB）
    if (file.size > 1024 * 1024) {
      toast({
        title: "文件过大",
        description: "头像文件大小不能超过1MB",
        variant: "destructive"
      });
      return;
    }

    // 检查文件类型
    if (!file.type.startsWith('image/')) {
      toast({
        title: "文件类型错误",
        description: "请上传图片文件",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsUploadingAvatar(true);

      // 生成唯一文件名
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}_${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      // 上传到Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('app-6x826ywhcwe9_avatars')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) throw uploadError;

      // 获取公开URL
      const { data: { publicUrl } } = supabase.storage
        .from('app-6x826ywhcwe9_avatars')
        .getPublicUrl(filePath);

      // 更新数据库
      await profileApi.updateProfile(user.id, { avatar_url: publicUrl });

      setAvatarUrl(publicUrl);
      toast({
        title: "上传成功",
        description: "头像已更新"
      });
    } catch (error) {
      console.error("上传头像失败:", error);
      toast({
        title: "上传失败",
        description: "无法上传头像",
        variant: "destructive"
      });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    if (!user?.id) return;

    if (!nickname.trim()) {
      toast({
        title: "昵称不能为空",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsSaving(true);
      await profileApi.updateProfile(user.id, {
        nickname: nickname.trim(),
        bio: bio.trim()
      });

      toast({
        title: "保存成功",
        description: "个人资料已更新"
      });

      navigate(-1);
    } catch (error) {
      console.error("保存个人资料失败:", error);
      toast({
        title: "保存失败",
        description: "无法保存个人资料",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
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
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回
        </Button>
        <h1 className="text-3xl font-bold mb-2">编辑个人资料</h1>
        <p className="text-muted-foreground">修改您的头像、昵称和个人签名</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>个人信息</CardTitle>
          <CardDescription>这些信息将在您的个人主页上显示</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* 头像 */}
          <div className="space-y-2">
            <Label>头像</Label>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={avatarUrl} alt={nickname} />
                  <AvatarFallback>{nickname?.[0] || 'U'}</AvatarFallback>
                </Avatar>
                {isUploadingAvatar && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Button
                  variant="outline"
                  onClick={handleAvatarClick}
                  disabled={isUploadingAvatar}
                >
                  <Camera className="mr-2 h-4 w-4" />
                  {isUploadingAvatar ? '上传中...' : '更换头像'}
                </Button>
                <p className="text-xs text-muted-foreground">
                  支持JPG、PNG格式，文件大小不超过1MB
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>
          </div>

          {/* 昵称 */}
          <div className="space-y-2">
            <Label htmlFor="nickname">昵称 *</Label>
            <Input
              id="nickname"
              placeholder="请输入昵称"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={20}
            />
            <p className="text-xs text-muted-foreground">
              {nickname.length}/20 字符
            </p>
          </div>

          {/* 个人签名 */}
          <div className="space-y-2">
            <Label htmlFor="bio">个人签名</Label>
            <Textarea
              id="bio"
              placeholder="介绍一下自己吧..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={200}
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              {bio.length}/200 字符
            </p>
          </div>

          {/* 保存按钮 */}
          <div className="flex gap-3 pt-4">
            <Button
              onClick={handleSave}
              disabled={isSaving || !nickname.trim()}
              className="flex-1"
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  保存中...
                </>
              ) : (
                '保存'
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate(-1)}
              disabled={isSaving}
            >
              取消
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
