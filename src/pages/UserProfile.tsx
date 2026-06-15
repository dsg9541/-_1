import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from 'miaoda-auth-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { profileApi, socialStatsApi, followApi, friendshipApi, privateMessageApi } from '@/db/socialApi';
import { forumApi } from '@/db/api';
import { supabase } from '@/db/supabase';
import type { Profile, ForumPostWithProfile, SocialStats } from '@/types/types';
import { Heart, Users, UserPlus, MessageCircle, Camera, Edit, Mail, ArrowLeft, Upload, Share2 } from 'lucide-react';
import AvatarViewDialog from '@/components/AvatarViewDialog';
import { InfiniteScrollList } from '@/components/common/InfiniteScrollList';

export default function UserProfile() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const coverFileInputRef = useRef<HTMLInputElement>(null);
  
  const [profile, setProfile] = useState<Profile | null>(null);
  const [socialStats, setSocialStats] = useState<SocialStats | null>(null);
  const [posts, setPosts] = useState<ForumPostWithProfile[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [wrongQuestions, setWrongQuestions] = useState<any[]>([]);
  const [userStats, setUserStats] = useState<{ total_likes: number; follower_count: number; following_count: number; post_count: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [bio, setBio] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverDialogOpen, setCoverDialogOpen] = useState(false);
  const [followingList, setFollowingList] = useState<Profile[]>([]);
  const [followersList, setFollowersList] = useState<Profile[]>([]);
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const [loadingFollowers, setLoadingFollowers] = useState(false);
  const [avatarViewOpen, setAvatarViewOpen] = useState(false);
  const [followListDialogOpen, setFollowListDialogOpen] = useState(false);
  const [followListType, setFollowListType] = useState<'following' | 'followers'>('following');

  const isOwnProfile = user?.id === userId;

  useEffect(() => {
    // 进入页面时滚动到顶部
    window.scrollTo(0, 0);
    
    if (userId) {
      loadProfile();
      loadPosts();
    }
  }, [userId]);

  const loadProfile = async () => {
    if (!userId) return;
    
    try {
      setLoading(true);
      const profileData = await profileApi.getProfile(userId);
      setProfile(profileData);
      setBio(profileData?.bio || '');
      setCoverImage(profileData?.cover_image || '');

      // 加载用户统计数据
      try {
        const stats = await profileApi.getUserStats(userId);
        setUserStats(stats);
      } catch (error) {
        console.error('加载用户统计数据失败:', error);
      }

      if (user?.id && user.id !== userId) {
        const stats = await socialStatsApi.getSocialStats(user.id, userId);
        setSocialStats(stats);
      }
    } catch (error) {
      console.error('加载用户资料失败:', error);
      toast({
        title: '加载失败',
        description: '无法加载用户资料',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const loadPosts = async () => {
    if (!userId) return;
    
    try {
      const postsData = await forumApi.getUserPosts(userId);
      setPosts(postsData);
    } catch (error) {
      console.error('加载帖子失败:', error);
    }
  };

  const handleFollow = async () => {
    if (!userId) return;
    
    try {
      if (socialStats?.is_following) {
        await followApi.unfollowUser(userId);
        toast({ title: '已取消关注' });
      } else {
        await followApi.followUser(userId);
        toast({ title: '关注成功' });
        // 关注成功后自动加载关注列表
        await loadFollowingList();
      }
      await loadProfile();
    } catch (error) {
      console.error('关注操作失败:', error);
      toast({
        title: '操作失败',
        description: '无法完成关注操作',
        variant: 'destructive'
      });
    }
  };

  const handleFriendRequest = async () => {
    if (!userId) return;
    
    try {
      if (socialStats?.is_friend) {
        await friendshipApi.removeFriend(userId);
        toast({ title: '已删除好友' });
      } else if (socialStats?.friendship_status === 'pending') {
        toast({ title: '好友请求已发送，等待对方确认' });
      } else {
        await friendshipApi.sendFriendRequest(userId);
        toast({ title: '好友请求已发送' });
      }
      await loadProfile();
    } catch (error) {
      console.error('好友操作失败:', error);
      toast({
        title: '操作失败',
        description: '无法完成好友操作',
        variant: 'destructive'
      });
    }
  };

  const handleUpdateBio = async () => {
    if (!user?.id) return;
    
    try {
      await profileApi.updateProfile(user.id, { bio });
      toast({ title: '个人简介已更新' });
      setIsEditingBio(false);
      await loadProfile();
    } catch (error) {
      console.error('更新简介失败:', error);
      toast({
        title: '更新失败',
        description: '无法更新个人简介',
        variant: 'destructive'
      });
    }
  };

  const handleShareProfile = () => {
    const profileUrl = `${window.location.origin}/user/${userId}`;
    
    if (navigator.share) {
      navigator.share({
        title: `${profile?.nickname || '用户'}的主页`,
        text: `查看${profile?.nickname || '用户'}的主页`,
        url: profileUrl
      }).catch(() => {
        // 如果分享失败，复制链接
        copyToClipboard(profileUrl);
      });
    } else {
      // 不支持Web Share API，直接复制链接
      copyToClipboard(profileUrl);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({
        title: '链接已复制',
        description: '主页链接已复制到剪贴板'
      });
    }).catch(() => {
      toast({
        title: '复制失败',
        description: '无法复制链接',
        variant: 'destructive'
      });
    });
  };

  const handleSendMessage = async () => {
    if (!user?.id || !userId) return;
    
    try {
      // 检查是否可以发送私信
      const canSend = await privateMessageApi.canSendMessage(userId);
      if (!canSend) {
        toast({
          title: '无法发送私信',
          description: '您需要与对方互相关注才能发送私信',
          variant: 'destructive'
        });
        return;
      }
      
      // 直接跳转到私信页面
      navigate(`/messages/${userId}`);
    } catch (error: any) {
      console.error('打开私信失败:', error);
      toast({
        title: '操作失败',
        description: error.message || '无法打开私信',
        variant: 'destructive'
      });
    }
  };

  const loadFollowingList = async () => {
    if (!userId) return;
    
    try {
      setLoadingFollowing(true);
      const data = await followApi.getFollowing(userId);
      setFollowingList(data);
    } catch (error) {
      console.error('加载关注列表失败:', error);
      toast({
        title: '加载失败',
        description: '无法加载关注列表',
        variant: 'destructive'
      });
    } finally {
      setLoadingFollowing(false);
    }
  };

  const loadFollowersList = async () => {
    if (!userId) return;
    
    try {
      setLoadingFollowers(true);
      const data = await followApi.getFollowers(userId);
      setFollowersList(data);
    } catch (error) {
      console.error('加载粉丝列表失败:', error);
      toast({
        title: '加载失败',
        description: '无法加载粉丝列表',
        variant: 'destructive'
      });
    } finally {
      setLoadingFollowers(false);
    }
  };

  const handleOpenFollowList = async (type: 'following' | 'followers') => {
    setFollowListType(type);
    setFollowListDialogOpen(true);
    
    if (type === 'following') {
      await loadFollowingList();
    } else {
      await loadFollowersList();
    }
  };

  const handleUpdateCover = async (imageUrl: string) => {
    if (!user?.id) return;
    
    try {
      await profileApi.updateProfile(user.id, { cover_image: imageUrl });
      toast({ title: '封面已更新' });
      setCoverDialogOpen(false);
      await loadProfile();
    } catch (error) {
      console.error('更新封面失败:', error);
      toast({
        title: '更新失败',
        description: '无法更新封面图',
        variant: 'destructive'
      });
    }
  };

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      toast({
        title: '文件类型错误',
        description: '请选择图片文件',
        variant: 'destructive'
      });
      return;
    }

    try {
      setUploadingCover(true);
      
      // 生成唯一文件名
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}_cover_${Date.now()}.${fileExt}`;
      const filePath = `covers/${fileName}`;

      // 上传到Supabase Storage
      const { data, error } = await supabase.storage
        .from(import.meta.env.VITE_APP_ID + '_user_images')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      // 获取公开URL
      const { data: { publicUrl } } = supabase.storage
        .from(import.meta.env.VITE_APP_ID + '_user_images')
        .getPublicUrl(filePath);

      // 更新封面图URL
      await handleUpdateCover(publicUrl);
      setCoverImage(publicUrl);
      
      toast({ title: '封面上传成功' });
    } catch (error: any) {
      console.error('上传封面失败:', error);
      toast({
        title: '上传失败',
        description: error.message || '无法上传封面图',
        variant: 'destructive'
      });
    } finally {
      setUploadingCover(false);
      if (coverFileInputRef.current) {
        coverFileInputRef.current.value = '';
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-xl text-muted-foreground mb-4">用户不存在</p>
          <Button onClick={() => navigate(-1)}>返回</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* 固定在左上角的半透明返回按钮 - 在Header下方 */}
      <Button
        size="sm"
        variant="ghost"
        className="fixed top-20 left-4 z-50 bg-black/30 hover:bg-black/50 text-white backdrop-blur-sm"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        返回
      </Button>

      {/* 封面图 */}
      <div className="relative h-64 bg-gradient-to-r from-blue-500 to-purple-600">
        <img
          src={profile.cover_image || 'https://miaoda-site-img.cdn.bcebos.com/images/6532240b-9178-4a9d-b65b-daa6e388ce8b.jpg'}
          alt="封面"
          className="w-full h-full object-cover"
        />

        {isOwnProfile && (
          <Dialog open={coverDialogOpen} onOpenChange={setCoverDialogOpen}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                variant="secondary"
                className="absolute bottom-4 right-4"
              >
                <Camera className="w-4 h-4 mr-2" />
                更换封面
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>更换封面图</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">上传图片</label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => coverFileInputRef.current?.click()}
                      disabled={uploadingCover}
                      className="flex-1"
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {uploadingCover ? '上传中...' : '选择图片'}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    支持JPG、PNG格式，大小不超过1MB
                  </p>
                  <input
                    ref={coverFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCoverFileChange}
                    className="hidden"
                  />
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">
                      或输入图片URL
                    </span>
                  </div>
                </div>

                <Textarea
                  placeholder="请输入封面图URL"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  rows={3}
                />
                <DialogFooter>
                  <Button 
                    onClick={() => handleUpdateCover(coverImage)}
                    disabled={!coverImage.trim() || uploadingCover}
                  >
                    确定
                  </Button>
                </DialogFooter>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="max-w-6xl mx-auto px-4 -mt-20">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 左侧信息卡片 */}
          <div className="lg:col-span-1">
            <Card className="shadow-lg">
              <CardContent className="pt-6">
                {/* 头像 */}
                <div className="flex justify-center mb-4">
                  <Avatar 
                    className="w-32 h-32 border-4 border-background shadow-xl cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                    onClick={() => profile?.avatar_url && setAvatarViewOpen(true)}
                  >
                    <AvatarImage src={profile.avatar_url || undefined} />
                    <AvatarFallback className="text-3xl">
                      {profile.nickname?.[0] || '用'}
                    </AvatarFallback>
                  </Avatar>
                </div>
                {profile?.avatar_url && (
                  <p className="text-center text-xs text-muted-foreground mb-4">点击查看头像</p>
                )}

                {/* 昵称和角色 */}
                <div className="text-center mb-4">
                  <h1 className="text-2xl font-bold mb-2">{profile.nickname || '未设置昵称'}</h1>
                  <Badge variant={profile.role === 'master' ? 'default' : profile.role === 'admin' ? 'secondary' : 'outline'}>
                    {profile.role === 'master' ? 'Master' : profile.role === 'admin' ? '管理员' : '普通用户'}
                  </Badge>
                </div>

                {/* 社交数据统计 */}
                <div className="grid grid-cols-3 gap-4 mb-6 text-center">
                  <div>
                    <div className="flex items-center justify-center mb-1">
                      <Heart className="w-4 h-4 mr-1 text-red-500" />
                      <span className="text-2xl font-bold">{profile.total_likes}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">获赞</p>
                  </div>
                  <div 
                    className="cursor-pointer hover:bg-accent rounded-lg p-2 transition-colors"
                    onClick={() => handleOpenFollowList('followers')}
                  >
                    <div className="flex items-center justify-center mb-1">
                      <Users className="w-4 h-4 mr-1 text-blue-500" />
                      <span className="text-2xl font-bold">{profile.followers_count}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">粉丝</p>
                  </div>
                  <div 
                    className="cursor-pointer hover:bg-accent rounded-lg p-2 transition-colors"
                    onClick={() => handleOpenFollowList('following')}
                  >
                    <div className="flex items-center justify-center mb-1">
                      <UserPlus className="w-4 h-4 mr-1 text-green-500" />
                      <span className="text-2xl font-bold">{profile.following_count}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">关注</p>
                  </div>
                </div>

                {/* 个人简介 */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">个人简介</h3>
                    {isOwnProfile && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setIsEditingBio(!isEditingBio)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  {isEditingBio ? (
                    <div className="space-y-2">
                      <Textarea
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="介绍一下自己吧..."
                        rows={4}
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleUpdateBio}>保存</Button>
                        <Button size="sm" variant="outline" onClick={() => setIsEditingBio(false)}>取消</Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {profile.bio || '这个人很懒，什么都没有留下...'}
                    </p>
                  )}
                </div>

                {/* 社交互动按钮 */}
                {!isOwnProfile && user && (
                  <div className="space-y-2">
                    <Button
                      className="w-full"
                      variant={socialStats?.is_following ? 'outline' : 'default'}
                      onClick={handleFollow}
                    >
                      <UserPlus className="w-4 h-4 mr-2" />
                      {socialStats?.is_following && socialStats?.is_followed_by 
                        ? '互相关注' 
                        : socialStats?.is_following 
                        ? '已关注' 
                        : '关注'}
                    </Button>
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={handleSendMessage}
                    >
                      <MessageCircle className="w-4 h-4 mr-2" />
                      私信
                    </Button>
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={handleShareProfile}
                    >
                      <Share2 className="w-4 h-4 mr-2" />
                      分享主页
                    </Button>
                  </div>
                )}

                {isOwnProfile && (
                  <div className="space-y-2">
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => navigate('/profile')}
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      编辑资料
                    </Button>
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={handleShareProfile}
                    >
                      <Share2 className="w-4 h-4 mr-2" />
                      分享主页
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 右侧内容区域 */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="posts" className="w-full">
              <TabsList className="w-full grid grid-cols-3 lg:grid-cols-6">
                <TabsTrigger value="posts">帖子</TabsTrigger>
                <TabsTrigger value="favorites">收藏夹</TabsTrigger>
                <TabsTrigger value="wrong">错题本</TabsTrigger>
                <TabsTrigger value="achievements">成就</TabsTrigger>
                <TabsTrigger value="following">关注</TabsTrigger>
                <TabsTrigger value="about">关于</TabsTrigger>
              </TabsList>

              <TabsContent value="posts" className="space-y-4">
                {posts.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-muted-foreground">还没有发布任何帖子</p>
                    </CardContent>
                  </Card>
                ) : (
                  posts.map((post) => (
                    <Card
                      key={post.id}
                      className="cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => navigate(`/forum/${post.id}`)}
                    >
                      <CardContent className="pt-6">
                        <h3 className="text-lg font-semibold mb-2">{post.title}</h3>
                        <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                          {post.content}
                        </p>
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <span>{new Date(post.created_at).toLocaleDateString()}</span>
                          <span>{post.view_count} 次浏览</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </TabsContent>

              {/* 收藏夹 Tab */}
              <TabsContent value="favorites" className="space-y-4">
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground">收藏夹功能开发中...</p>
                    <p className="text-sm text-muted-foreground mt-2">将展示用户收藏的题目和帖子</p>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* 错题本 Tab */}
              <TabsContent value="wrong" className="space-y-4">
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground">错题本功能开发中...</p>
                    <p className="text-sm text-muted-foreground mt-2">将展示用户收藏的错题</p>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* 成就 Tab */}
              <TabsContent value="achievements" className="space-y-4">
                <Card>
                  <CardContent className="py-12 text-center">
                    <div className="space-y-4">
                      <div className="text-6xl">🏆</div>
                      <p className="text-muted-foreground">成就系统开发中...</p>
                      <p className="text-sm text-muted-foreground">将展示用户获得的成就勋章</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* 关注列表 Tab */}
              <TabsContent value="following" className="space-y-4">
                {profile?.following_list_private && !isOwnProfile ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-muted-foreground">🔒 该用户的关注列表已设为私密</p>
                    </CardContent>
                  </Card>
                ) : (
                  <Tabs defaultValue="following" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="following" onClick={loadFollowingList}>
                        关注 ({profile?.following_count || 0})
                      </TabsTrigger>
                      <TabsTrigger value="followers" onClick={loadFollowersList}>
                        粉丝 ({profile?.followers_count || 0})
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="following" className="space-y-4 mt-4">
                      {loadingFollowing ? (
                        <Card>
                          <CardContent className="py-12 text-center">
                            <p className="text-muted-foreground">加载中...</p>
                          </CardContent>
                        </Card>
                      ) : followingList.length === 0 ? (
                        <Card>
                          <CardContent className="py-12 text-center">
                            <p className="text-muted-foreground">还没有关注任何人</p>
                          </CardContent>
                        </Card>
                      ) : (
                        <InfiniteScrollList
                          items={followingList}
                          initialCount={10}
                          loadMoreCount={10}
                          className="grid grid-cols-1 md:grid-cols-2 gap-4"
                          endMessage="已加载全部关注"
                          renderItem={(followedUser) => (
                            <Card
                              key={followedUser.id}
                              className="cursor-pointer hover:shadow-md transition-shadow"
                              onClick={() => navigate(`/user/${followedUser.id}`)}
                            >
                              <CardContent className="pt-6">
                                <div className="flex items-center gap-4">
                                  <Avatar className="w-16 h-16">
                                    <AvatarImage src={followedUser.avatar_url || undefined} />
                                    <AvatarFallback>
                                      {followedUser.nickname?.[0] || '用'}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-semibold truncate">
                                      {followedUser.nickname || '未设置昵称'}
                                    </h4>
                                    <p className="text-sm text-muted-foreground line-clamp-2">
                                      {followedUser.bio || '这个人很懒，什么都没写'}
                                    </p>
                                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                      <span>❤️ {followedUser.total_likes || 0}</span>
                                      <span>👥 {followedUser.followers_count || 0} 粉丝</span>
                                    </div>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          )}
                        />
                      )}
                    </TabsContent>

                    <TabsContent value="followers" className="space-y-4 mt-4">
                      {loadingFollowers ? (
                        <Card>
                          <CardContent className="py-12 text-center">
                            <p className="text-muted-foreground">加载中...</p>
                          </CardContent>
                        </Card>
                      ) : followersList.length === 0 ? (
                        <Card>
                          <CardContent className="py-12 text-center">
                            <p className="text-muted-foreground">还没有粉丝</p>
                          </CardContent>
                        </Card>
                      ) : (
                        <InfiniteScrollList
                          items={followersList}
                          initialCount={10}
                          loadMoreCount={10}
                          className="grid grid-cols-1 md:grid-cols-2 gap-4"
                          endMessage="已加载全部粉丝"
                          renderItem={(follower) => (
                            <Card
                              key={follower.id}
                              className="cursor-pointer hover:shadow-md transition-shadow"
                              onClick={() => navigate(`/user/${follower.id}`)}
                            >
                              <CardContent className="pt-6">
                                <div className="flex items-center gap-4">
                                  <Avatar className="w-16 h-16">
                                    <AvatarImage src={follower.avatar_url || undefined} />
                                    <AvatarFallback>
                                      {follower.nickname?.[0] || '用'}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-semibold truncate">
                                      {follower.nickname || '未设置昵称'}
                                    </h4>
                                    <p className="text-sm text-muted-foreground line-clamp-2">
                                      {follower.bio || '这个人很懒，什么都没写'}
                                    </p>
                                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                      <span>❤️ {follower.total_likes || 0}</span>
                                      <span>👥 {follower.followers_count || 0} 粉丝</span>
                                    </div>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          )}
                        />
                      )}
                    </TabsContent>
                  </Tabs>
                )}
              </TabsContent>

              <TabsContent value="about">
                <Card>
                  <CardContent className="pt-6 space-y-4">
                    <div>
                      <h3 className="font-semibold mb-2">联系方式</h3>
                      <div className="space-y-2 text-sm">
                        {profile.email && (
                          <div className="flex items-center">
                            <Mail className="w-4 h-4 mr-2 text-muted-foreground" />
                            <span>{profile.email}</span>
                          </div>
                        )}
                        {profile.phone && (
                          <div className="flex items-center">
                            <span className="mr-2 text-muted-foreground">📱</span>
                            <span>{profile.phone}</span>
                          </div>
                        )}
                        {profile.email && (
                          <div className="flex items-center">
                            <span className="mr-2 text-muted-foreground">👤</span>
                            <span>{profile.email.replace(/@miaoda\.com$/, '')}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div>
                      <h3 className="font-semibold mb-2">加入时间</h3>
                      <p className="text-sm text-muted-foreground">
                        {new Date(profile.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* 头像查看对话框 */}
      {profile?.avatar_url && (
        <AvatarViewDialog
          open={avatarViewOpen}
          onOpenChange={setAvatarViewOpen}
          avatarUrl={profile.avatar_url}
          userName={profile.nickname || '用户'}
        />
      )}

      {/* 关注列表对话框 */}
      <Dialog open={followListDialogOpen} onOpenChange={setFollowListDialogOpen}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {followListType === 'following' ? '关注列表' : '粉丝列表'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {followListType === 'following' ? (
              loadingFollowing ? (
                <div className="text-center py-8 text-muted-foreground">加载中...</div>
              ) : followingList.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">暂无关注</div>
              ) : (
                followingList.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-3 hover:bg-accent rounded-lg cursor-pointer transition-colors"
                    onClick={() => {
                      setFollowListDialogOpen(false);
                      navigate(`/profile/${user.id}`);
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="w-12 h-12">
                        <AvatarImage src={user.avatar_url || undefined} />
                        <AvatarFallback>{user.nickname?.[0] || '用'}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{user.nickname || '未命名用户'}</p>
                        {user.bio && (
                          <p className="text-sm text-muted-foreground line-clamp-1">{user.bio}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )
            ) : (
              loadingFollowers ? (
                <div className="text-center py-8 text-muted-foreground">加载中...</div>
              ) : followersList.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">暂无粉丝</div>
              ) : (
                followersList.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-3 hover:bg-accent rounded-lg cursor-pointer transition-colors"
                    onClick={() => {
                      setFollowListDialogOpen(false);
                      navigate(`/profile/${user.id}`);
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="w-12 h-12">
                        <AvatarImage src={user.avatar_url || undefined} />
                        <AvatarFallback>{user.nickname?.[0] || '用'}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{user.nickname || '未命名用户'}</p>
                        {user.bio && (
                          <p className="text-sm text-muted-foreground line-clamp-1">{user.bio}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
