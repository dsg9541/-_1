/*
  # 鍒囨崲鍒扮敤鎴峰悕+瀵嗙爜鐧诲綍妯″紡
  
  - 瑙﹀彂鍣ㄦ敼涓?AFTER INSERT锛堢珛鍗冲垱寤?profile锛屼笉鍐嶇瓑寰?phone confirmed_at锛?  - 榛樿瑙掕壊鏀逛负 admin
  - 淇濈暀 phone 瀛楁渚涘巻鍙叉暟鎹吋瀹?*/

-- 1. 鍒犻櫎鏃х殑 UPDATE 瑙﹀彂鍣?DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. 閲嶅啓瑙﹀彂鍣ㄥ嚱鏁帮細AFTER INSERT锛屼笉鍐嶆鏌?confirmed_at
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  INSERT INTO profiles (id, phone, email, role)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
  );
  RETURN NEW;
END;
$$;

-- 3. 缁戝畾鏂拌Е鍙戝櫒锛圓FTER INSERT锛?CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();
-- 鍚庣画娉ㄥ唽鐢ㄦ埛榛樿瑙掕壊鏀逛负 user
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  INSERT INTO profiles (id, phone, email, role)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'user'::user_role END
  );
  RETURN NEW;
END;
$$;
-- 1. 缁?api_configs 鍔?user_id 瀛楁锛圢ULL = 鍏ㄥ眬榛樿锛?ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. 涓哄揩閫熸寜鐢ㄦ埛鏌ヨ寤虹储寮?CREATE INDEX IF NOT EXISTS idx_api_configs_user_id ON api_configs(user_id);

-- 3. 鍚敤 RLS
ALTER TABLE api_configs ENABLE ROW LEVEL SECURITY;

-- 4. 鍒犻櫎鏃х瓥鐣ワ紙濡傚瓨鍦級
DROP POLICY IF EXISTS "api_configs_select" ON api_configs;
DROP POLICY IF EXISTS "api_configs_insert" ON api_configs;
DROP POLICY IF EXISTS "api_configs_update" ON api_configs;
DROP POLICY IF EXISTS "api_configs_delete" ON api_configs;

-- 5. 鎵€鏈夊凡鐧诲綍鐢ㄦ埛鍙锛氳嚜宸辩殑绉佹湁 API + 鍏ㄥ眬榛樿 API
CREATE POLICY "api_configs_select" ON api_configs
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      user_id = auth.uid() OR user_id IS NULL
    )
  );

-- 6. 鎵€鏈夊凡鐧诲綍鐢ㄦ埛鍙彃鍏ヨ嚜宸辩殑绉佹湁 API锛坲ser_id 蹇呴』绛変簬鑷繁锛?CREATE POLICY "api_configs_insert" ON api_configs
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

-- 7. 鐢ㄦ埛鍙兘鏇存柊/鍒犻櫎鑷繁鐨?API锛涘叏灞€榛樿 API 閫氳繃 SECURITY DEFINER 鍑芥暟鐢?master 淇敼
CREATE POLICY "api_configs_update" ON api_configs
  FOR UPDATE USING (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

CREATE POLICY "api_configs_delete" ON api_configs
  FOR DELETE USING (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

-- 8. master 绠＄悊鍏ㄥ眬榛樿 API 鐨?SECURITY DEFINER 鍑芥暟
CREATE OR REPLACE FUNCTION upsert_global_api_config(
  p_id uuid,
  p_name text,
  p_endpoint text,
  p_api_key text,
  p_is_active boolean,
  p_description text
)
RETURNS api_configs
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
  v_result api_configs;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO api_configs(name, endpoint, api_key, is_active, description, user_id)
    VALUES(p_name, p_endpoint, p_api_key, p_is_active, p_description, NULL)
    RETURNING * INTO v_result;
  ELSE
    UPDATE api_configs SET
      name = p_name,
      endpoint = p_endpoint,
      api_key = p_api_key,
      is_active = p_is_active,
      description = p_description
    WHERE id = p_id AND user_id IS NULL
    RETURNING * INTO v_result;
  END IF;

  RETURN v_result;
END;
$$;

-- 9. master 鍒犻櫎鍏ㄥ眬榛樿 API 鐨?SECURITY DEFINER 鍑芥暟
CREATE OR REPLACE FUNCTION delete_global_api_config(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  DELETE FROM api_configs WHERE id = p_id AND user_id IS NULL;
END;
$$;

-- 10. master 鍒囨崲鍏ㄥ眬榛樿 API 婵€娲荤姸鎬?CREATE OR REPLACE FUNCTION toggle_global_api_active(p_id uuid, p_is_active boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  UPDATE api_configs SET is_active = p_is_active WHERE id = p_id AND user_id IS NULL;
END;
$$;
/*
# 鍒濆鍖栨収瑙ｆ暟鎹簱

## 1. 鏂板缓琛?
### profiles - 鐢ㄦ埛淇℃伅琛?- `id` (uuid, primary key) - 鐢ㄦ埛ID锛屽叧鑱攁uth.users
- `phone` (text, unique) - 鎵嬫満鍙?- `email` (text) - 閭
- `custom_id` (text, unique) - 鐢ㄦ埛鑷畾涔塈D
- `role` (user_role, default: 'user') - 鐢ㄦ埛瑙掕壊锛歶ser/admin/master
- `avatar_url` (text) - 澶村儚URL
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿

### forum_posts - 璁哄潧甯栧瓙琛?- `id` (uuid, primary key) - 甯栧瓙ID
- `user_id` (uuid, foreign key) - 鍙戝笘鐢ㄦ埛ID
- `title` (text, not null) - 甯栧瓙鏍囬
- `content` (text, not null) - 甯栧瓙鍐呭
- `view_count` (integer, default: 0) - 娴忚娆℃暟
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿
- `updated_at` (timestamptz, default: now()) - 鏇存柊鏃堕棿

### forum_comments - 璁哄潧璇勮琛?- `id` (uuid, primary key) - 璇勮ID
- `post_id` (uuid, foreign key) - 甯栧瓙ID
- `user_id` (uuid, foreign key) - 璇勮鐢ㄦ埛ID
- `content` (text, not null) - 璇勮鍐呭
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿

### questions - 棰樼洰璁板綍琛?- `id` (uuid, primary key) - 棰樼洰ID
- `user_id` (uuid, foreign key) - 鐢ㄦ埛ID
- `question_text` (text) - 棰樼洰鏂囨湰
- `question_image` (text) - 棰樼洰鍥剧墖URL
- `answer` (text) - 绛旀
- `api_used` (text) - 浣跨敤鐨凙PI
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿

### favorites - 鏀惰棌澶硅〃
- `id` (uuid, primary key) - 鏀惰棌ID
- `user_id` (uuid, foreign key) - 鐢ㄦ埛ID
- `question_id` (uuid, foreign key) - 棰樼洰ID
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿

### wrong_questions - 閿欓鏈〃
- `id` (uuid, primary key) - 閿欓ID
- `user_id` (uuid, foreign key) - 鐢ㄦ埛ID
- `question_id` (uuid, foreign key) - 棰樼洰ID
- `note` (text) - 绗旇
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿

### api_configs - API閰嶇疆琛?- `id` (uuid, primary key) - 閰嶇疆ID
- `name` (text, not null) - API鍚嶇О
- `endpoint` (text, not null) - API绔偣
- `api_key` (text) - API瀵嗛挜
- `is_active` (boolean, default: true) - 鏄惁鍚敤
- `description` (text) - 鎻忚堪
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿

## 2. 瀹夊叏绛栫暐

### profiles琛?- 鍏紑璇诲彇鎵€鏈夌敤鎴峰熀鏈俊鎭?- 鐢ㄦ埛鍙互鏇存柊鑷繁鐨勮祫鏂?- 绠＄悊鍛樺彲浠ヤ慨鏀圭敤鎴疯鑹?
### forum_posts琛?- 鎵€鏈変汉鍙互鏌ョ湅甯栧瓙
- 鐧诲綍鐢ㄦ埛鍙互鍒涘缓甯栧瓙
- 鐢ㄦ埛鍙互缂栬緫鍜屽垹闄よ嚜宸辩殑甯栧瓙
- 绠＄悊鍛樺彲浠ュ垹闄や换浣曞笘瀛?
### forum_comments琛?- 鎵€鏈変汉鍙互鏌ョ湅璇勮
- 鐧诲綍鐢ㄦ埛鍙互鍒涘缓璇勮
- 鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勮瘎璁?- 绠＄悊鍛樺彲浠ュ垹闄や换浣曡瘎璁?
### questions琛?- 鐢ㄦ埛鍙兘鏌ョ湅鍜岀鐞嗚嚜宸辩殑棰樼洰璁板綍

### favorites琛?- 鐢ㄦ埛鍙兘鏌ョ湅鍜岀鐞嗚嚜宸辩殑鏀惰棌

### wrong_questions琛?- 鐢ㄦ埛鍙兘鏌ョ湅鍜岀鐞嗚嚜宸辩殑閿欓

### api_configs琛?- 鎵€鏈変汉鍙互鏌ョ湅鍚敤鐨凙PI閰嶇疆
- 鍙湁绠＄悊鍛樺彲浠ョ鐞咥PI閰嶇疆

## 3. 瑙﹀彂鍣?
- 鍒涘缓瑙﹀彂鍣紝浣跨涓€涓敞鍐岀殑鐢ㄦ埛鑷姩鎴愪负master瑙掕壊
*/

-- 鍒涘缓鐢ㄦ埛瑙掕壊鏋氫妇绫诲瀷
CREATE TYPE user_role AS ENUM ('user', 'admin', 'master');

-- 鍒涘缓profiles琛?CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone text UNIQUE,
  email text,
  custom_id text UNIQUE,
  role user_role DEFAULT 'user'::user_role NOT NULL,
  avatar_url text,
  created_at timestamptz DEFAULT now()
);

-- 鍒涘缓forum_posts琛?CREATE TABLE IF NOT EXISTS forum_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  view_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 鍒涘缓forum_comments琛?CREATE TABLE IF NOT EXISTS forum_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES forum_posts(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- 鍒涘缓questions琛?CREATE TABLE IF NOT EXISTS questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  question_text text,
  question_image text,
  answer text,
  api_used text,
  created_at timestamptz DEFAULT now()
);

-- 鍒涘缓favorites琛?CREATE TABLE IF NOT EXISTS favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  question_id uuid REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, question_id)
);

-- 鍒涘缓wrong_questions琛?CREATE TABLE IF NOT EXISTS wrong_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  question_id uuid REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  note text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, question_id)
);

-- 鍒涘缓api_configs琛?CREATE TABLE IF NOT EXISTS api_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  endpoint text NOT NULL,
  api_key text,
  is_active boolean DEFAULT true,
  description text,
  created_at timestamptz DEFAULT now()
);

-- 鍚敤RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE wrong_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_configs ENABLE ROW LEVEL SECURITY;

-- 鍒涘缓杈呭姪鍑芥暟锛氭鏌ユ槸鍚︿负绠＄悊鍛樻垨master
CREATE OR REPLACE FUNCTION is_admin_or_master(uid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = uid AND p.role IN ('admin', 'master')
  );
$$;

-- profiles琛ㄧ瓥鐣?CREATE POLICY "鎵€鏈変汉鍙互鏌ョ湅鐢ㄦ埛鍩烘湰淇℃伅" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "鐢ㄦ埛鍙互鏇存柊鑷繁鐨勮祫鏂? ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "绠＄悊鍛樺彲浠ユ洿鏂扮敤鎴疯鑹? ON profiles
  FOR UPDATE USING (is_admin_or_master(auth.uid()));

-- forum_posts琛ㄧ瓥鐣?CREATE POLICY "鎵€鏈変汉鍙互鏌ョ湅甯栧瓙" ON forum_posts
  FOR SELECT USING (true);

CREATE POLICY "鐧诲綍鐢ㄦ埛鍙互鍒涘缓甯栧瓙" ON forum_posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鏇存柊鑷繁鐨勫笘瀛? ON forum_posts
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勫笘瀛? ON forum_posts
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "绠＄悊鍛樺彲浠ュ垹闄や换浣曞笘瀛? ON forum_posts
  FOR DELETE USING (is_admin_or_master(auth.uid()));

-- forum_comments琛ㄧ瓥鐣?CREATE POLICY "鎵€鏈変汉鍙互鏌ョ湅璇勮" ON forum_comments
  FOR SELECT USING (true);

CREATE POLICY "鐧诲綍鐢ㄦ埛鍙互鍒涘缓璇勮" ON forum_comments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勮瘎璁? ON forum_comments
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "绠＄悊鍛樺彲浠ュ垹闄や换浣曡瘎璁? ON forum_comments
  FOR DELETE USING (is_admin_or_master(auth.uid()));

-- questions琛ㄧ瓥鐣?CREATE POLICY "鐢ㄦ埛鍙互鏌ョ湅鑷繁鐨勯鐩? ON questions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒涘缓棰樼洰" ON questions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鏇存柊鑷繁鐨勯鐩? ON questions
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勯鐩? ON questions
  FOR DELETE USING (auth.uid() = user_id);

-- favorites琛ㄧ瓥鐣?CREATE POLICY "鐢ㄦ埛鍙互鏌ョ湅鑷繁鐨勬敹钘? ON favorites
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互娣诲姞鏀惰棌" ON favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勬敹钘? ON favorites
  FOR DELETE USING (auth.uid() = user_id);

-- wrong_questions琛ㄧ瓥鐣?CREATE POLICY "鐢ㄦ埛鍙互鏌ョ湅鑷繁鐨勯敊棰? ON wrong_questions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互娣诲姞閿欓" ON wrong_questions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鏇存柊鑷繁鐨勯敊棰? ON wrong_questions
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勯敊棰? ON wrong_questions
  FOR DELETE USING (auth.uid() = user_id);

-- api_configs琛ㄧ瓥鐣?CREATE POLICY "鎵€鏈変汉鍙互鏌ョ湅鍚敤鐨凙PI" ON api_configs
  FOR SELECT USING (is_active = true);

CREATE POLICY "绠＄悊鍛樺彲浠ョ鐞咥PI閰嶇疆" ON api_configs
  FOR ALL USING (is_admin_or_master(auth.uid()));

-- 鍒涘缓瑙﹀彂鍣ㄥ嚱鏁帮細绗竴涓敤鎴锋垚涓簃aster
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  IF OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL THEN
    SELECT COUNT(*) INTO user_count FROM profiles;
    INSERT INTO profiles (id, phone, email, role)
    VALUES (
      NEW.id,
      NEW.phone,
      NEW.email,
      CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
    );
  END IF;
  RETURN NEW;
END;
$$;

-- 缁戝畾瑙﹀彂鍣?DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- 鎻掑叆榛樿API閰嶇疆
INSERT INTO api_configs (name, endpoint, description, is_active) VALUES
  ('鏂囧績涓€瑷€澶氭ā鎬?, '/api/miaoda/runtime/apicenter/source/proxy/erniemultimodalchat', '鏀寔鏂囨湰鍜屽浘鍍忚緭鍏ョ殑澶氭ā鎬佸ぇ妯″瀷锛岄€傚悎瑙ｇ瓟鍚勭被棰樼洰', true),
  ('閫氱敤鏂囧瓧璇嗗埆', '/api/miaoda/runtime/apicenter/source/proxy/6KmAKxK9aE29irAwt32QRk', '楂樼簿搴CR璇嗗埆锛屽彲璇嗗埆鍥剧墖涓殑鏂囧瓧鍐呭', true),
  ('鍥惧儚鍐呭鐞嗚В', '/api/miaoda/runtime/apicenter/source/proxy/imageunderstanding', '娣卞害鐞嗚В鍥惧儚鍐呭锛岄€傚悎鍒嗘瀽澶嶆潅鍥捐〃鍜屽満鏅?, true);
/*
# 娣诲姞棰樼洰鎻忚堪瀛楁

## 鍙樻洿璇存槑
涓簈uestions琛ㄦ坊鍔燿escription瀛楁锛岀敤浜庡瓨鍌ˋI鐢熸垚鐨勭畝鐭鐩弿杩帮紙10瀛椾互鍐咃級

## 琛ㄧ粨鏋勫彉鏇?- questions琛?  - 鏂板瀛楁锛歞escription (text) - AI鐢熸垚鐨勭畝鐭鐩弿杩?
## 璇存槑
姝ゅ瓧娈靛皢鍦ㄤ繚瀛橀鐩椂鐢盇I鑷姩鐢熸垚锛岀敤浜庡湪瀛︿範璁板綍鐣岄潰蹇€熼瑙堥鐩唴瀹?*/

-- 娣诲姞description瀛楁鍒皅uestions琛?ALTER TABLE questions ADD COLUMN IF NOT EXISTS description text;
/*
# 娣诲姞鑷畾涔夋敹钘忓す鍔熻兘

## 1. 鏂板缓琛?
### favorite_folders - 鏀惰棌澶硅〃
- `id` (uuid, primary key, default: gen_random_uuid()) - 鏀惰棌澶笽D
- `user_id` (uuid, foreign key, not null) - 鐢ㄦ埛ID
- `name` (text, not null) - 鏀惰棌澶瑰悕绉?- `is_default` (boolean, default: false) - 鏄惁涓洪粯璁ゆ敹钘忓す
- `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿
- `updated_at` (timestamptz, default: now()) - 鏇存柊鏃堕棿

## 2. 淇敼favorites琛?- 娣诲姞 `folder_id` (uuid, foreign key) - 鏀惰棌澶笽D锛屽叧鑱攆avorite_folders琛?
## 3. 瀹夊叏绛栫暐
- 鐢ㄦ埛鍙兘鏌ョ湅鍜岀鐞嗚嚜宸辩殑鏀惰棌澶?- 姣忎釜鐢ㄦ埛蹇呴』鏈変竴涓粯璁ゆ敹钘忓す

## 4. 瑙﹀彂鍣?- 鍒涘缓鐢ㄦ埛鏃惰嚜鍔ㄥ垱寤洪粯璁ゆ敹钘忓す
*/

-- 鍒涘缓鏀惰棌澶硅〃
CREATE TABLE IF NOT EXISTS favorite_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 涓篺avorites琛ㄦ坊鍔爁older_id瀛楁
ALTER TABLE favorites ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES favorite_folders(id) ON DELETE SET NULL;

-- 鍒涘缓绱㈠紩
CREATE INDEX IF NOT EXISTS idx_favorite_folders_user_id ON favorite_folders(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_folder_id ON favorites(folder_id);

-- 鍚敤RLS
ALTER TABLE favorite_folders ENABLE ROW LEVEL SECURITY;

-- 鏀惰棌澶瑰畨鍏ㄧ瓥鐣ワ細鐢ㄦ埛鍙兘鏌ョ湅鍜岀鐞嗚嚜宸辩殑鏀惰棌澶?CREATE POLICY "鐢ㄦ埛鍙互鏌ョ湅鑷繁鐨勬敹钘忓す" ON favorite_folders
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒涘缓鑷繁鐨勬敹钘忓す" ON favorite_folders
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鏇存柊鑷繁鐨勬敹钘忓す" ON favorite_folders
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勬敹钘忓す" ON favorite_folders
  FOR DELETE USING (auth.uid() = user_id AND is_default = false);

-- 鍒涘缓瑙﹀彂鍣ㄥ嚱鏁帮細涓烘柊鐢ㄦ埛鑷姩鍒涘缓榛樿鏀惰棌澶?CREATE OR REPLACE FUNCTION create_default_favorite_folder()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO favorite_folders (user_id, name, is_default)
  VALUES (NEW.id, '榛樿鏀惰棌澶?, true);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓瑙﹀彂鍣?DROP TRIGGER IF EXISTS on_profile_created_create_folder ON profiles;
CREATE TRIGGER on_profile_created_create_folder
  AFTER INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION create_default_favorite_folder();

-- 涓虹幇鏈夌敤鎴峰垱寤洪粯璁ゆ敹钘忓す
INSERT INTO favorite_folders (user_id, name, is_default)
SELECT id, '榛樿鏀惰棌澶?, true
FROM profiles
WHERE NOT EXISTS (
  SELECT 1 FROM favorite_folders WHERE favorite_folders.user_id = profiles.id AND is_default = true
);

-- 鏇存柊鐜版湁鏀惰棌璁板綍锛屽叧鑱斿埌榛樿鏀惰棌澶?UPDATE favorites f
SET folder_id = (
  SELECT id FROM favorite_folders
  WHERE user_id = f.user_id AND is_default = true
  LIMIT 1
)
WHERE folder_id IS NULL;
/*
# 淇favorites琛ㄧ殑鍞竴绾︽潫

## 闂
褰撳墠favorites琛ㄦ湁UNIQUE(user_id, question_id)绾︽潫锛岃繖浼氶樆姝㈠悓涓€涓鐩娣诲姞鍒板涓敹钘忓す銆?
## 瑙ｅ喅鏂规
1. 鍒犻櫎鏃х殑UNIQUE(user_id, question_id)绾︽潫
2. 娣诲姞鏂扮殑UNIQUE(user_id, question_id, folder_id)绾︽潫

## 褰卞搷
- 鍏佽鍚屼竴涓鐩瓨鍦ㄤ簬澶氫釜鏀惰棌澶逛腑
- 浣嗗悓涓€涓鐩湪鍚屼竴涓敹钘忓す涓彧鑳藉嚭鐜颁竴娆?*/

-- 鍒犻櫎鏃х殑鍞竴绾︽潫
ALTER TABLE favorites DROP CONSTRAINT IF EXISTS favorites_user_id_question_id_key;

-- 娣诲姞鏂扮殑鍞竴绾︽潫
ALTER TABLE favorites ADD CONSTRAINT favorites_user_id_question_id_folder_id_key 
  UNIQUE(user_id, question_id, folder_id);
/*
# 娣诲姞棰樼洰鍏冩暟鎹瓧娈?
1. 淇敼琛ㄧ粨鏋?- `questions` 琛ㄦ坊鍔犱互涓嬪瓧娈碉細
  - `grade` (text) - 骞寸骇锛堝锛氬皬瀛︺€佸垵涓€侀珮涓€佸ぇ瀛︾瓑锛?  - `question_type` (text) - 棰樼洰绫诲瀷锛堝锛氶€夋嫨棰樸€佸～绌洪銆佽В绛旈绛夛級
  - `difficulty_stars` (integer) - 闅惧害鏄熺骇锛?-5鏄燂級

2. 璇存槑
- 杩欎簺瀛楁閮芥槸鍙€夌殑锛岀敤浜庢洿濂藉湴鍒嗙被鍜岀瓫閫夐鐩?- difficulty_stars 浣跨敤1-5鐨勬暣鏁拌〃绀洪毦搴︾瓑绾?*/

-- 娣诲姞骞寸骇瀛楁
ALTER TABLE questions ADD COLUMN IF NOT EXISTS grade text;

-- 娣诲姞棰樼洰绫诲瀷瀛楁
ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_type text;

-- 娣诲姞闅惧害鏄熺骇瀛楁锛?-5鏄燂級
ALTER TABLE questions ADD COLUMN IF NOT EXISTS difficulty_stars integer CHECK (difficulty_stars >= 1 AND difficulty_stars <= 5);

-- 娣诲姞绱㈠紩浠ユ彁楂樻煡璇㈡€ц兘
CREATE INDEX IF NOT EXISTS idx_questions_grade ON questions(grade);
CREATE INDEX IF NOT EXISTS idx_questions_question_type ON questions(question_type);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_stars ON questions(difficulty_stars);
/*
# 娣诲姞閿欓澶瑰姛鑳?
## 璇存槑
涓洪敊棰樻湰娣诲姞鏂囦欢澶瑰垎绫诲姛鑳斤紝鍏佽鐢ㄦ埛鍒涘缓澶氫釜閿欓澶规潵缁勭粐閿欓銆?
## 鏂板琛?1. `wrong_question_folders` - 閿欓澶硅〃
   - `id` (uuid, 涓婚敭)
   - `user_id` (uuid, 澶栭敭鍏宠仈profiles)
   - `name` (text, 閿欓澶瑰悕绉?
   - `is_default` (boolean, 鏄惁涓洪粯璁ら敊棰樺す)
   - `created_at` (timestamptz, 鍒涘缓鏃堕棿)
   - `updated_at` (timestamptz, 鏇存柊鏃堕棿)

## 琛ㄧ粨鏋勪慨鏀?1. `wrong_questions` 琛?   - 娣诲姞 `folder_id` 瀛楁 (uuid, 澶栭敭鍏宠仈wrong_question_folders)
   - 淇敼鍞竴绾︽潫锛屽厑璁稿悓涓€棰樼洰瀛樺湪浜庡涓敊棰樺す

## 瀹夊叏绛栫暐
- 鍚敤RLS
- 鐢ㄦ埛鍙兘璁块棶鑷繁鐨勯敊棰樺す
- 鐢ㄦ埛鍙兘璁块棶鑷繁鐨勯敊棰樿褰?
## 绱㈠紩
- 涓篺older_id鍒涘缓绱㈠紩浠ユ彁楂樻煡璇㈡€ц兘
*/

-- 鍒涘缓閿欓澶硅〃
CREATE TABLE IF NOT EXISTS wrong_question_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- 涓簑rong_questions琛ㄦ坊鍔爁older_id瀛楁
ALTER TABLE wrong_questions ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES wrong_question_folders(id) ON DELETE CASCADE;

-- 鍒犻櫎鏃х殑鍞竴绾︽潫锛堝鏋滃瓨鍦級
ALTER TABLE wrong_questions DROP CONSTRAINT IF EXISTS wrong_questions_user_id_question_id_key;

-- 鍒涘缓鏂扮殑鍞竴绾︽潫锛氬悓涓€鐢ㄦ埛鐨勫悓涓€棰樼洰鍙互鍦ㄤ笉鍚岄敊棰樺す涓?CREATE UNIQUE INDEX IF NOT EXISTS wrong_questions_user_question_folder_unique 
  ON wrong_questions(user_id, question_id, COALESCE(folder_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- 涓篺older_id鍒涘缓绱㈠紩
CREATE INDEX IF NOT EXISTS idx_wrong_questions_folder_id ON wrong_questions(folder_id);
CREATE INDEX IF NOT EXISTS idx_wrong_question_folders_user_id ON wrong_question_folders(user_id);

-- 鍚敤RLS
ALTER TABLE wrong_question_folders ENABLE ROW LEVEL SECURITY;

-- 閿欓澶硅闂瓥鐣?CREATE POLICY "鐢ㄦ埛鍙互鏌ョ湅鑷繁鐨勯敊棰樺す" ON wrong_question_folders
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒涘缓鑷繁鐨勯敊棰樺す" ON wrong_question_folders
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鏇存柊鑷繁鐨勯敊棰樺す" ON wrong_question_folders
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勯敊棰樺す" ON wrong_question_folders
  FOR DELETE USING (auth.uid() = user_id);

-- 涓烘瘡涓幇鏈夌敤鎴峰垱寤洪粯璁ら敊棰樺す
INSERT INTO wrong_question_folders (user_id, name, is_default)
SELECT id, '榛樿閿欓澶?, true
FROM profiles
WHERE NOT EXISTS (
  SELECT 1 FROM wrong_question_folders 
  WHERE wrong_question_folders.user_id = profiles.id 
  AND wrong_question_folders.is_default = true
);

-- 灏嗙幇鏈夌殑閿欓璁板綍鍏宠仈鍒伴粯璁ら敊棰樺す
UPDATE wrong_questions wq
SET folder_id = (
  SELECT id FROM wrong_question_folders wqf
  WHERE wqf.user_id = wq.user_id AND wqf.is_default = true
  LIMIT 1
)
WHERE folder_id IS NULL;
/*
# 涓洪鐩〃娣诲姞鍒嗗眰鏍囩瀛楁

## 璇存槑
涓簈uestions琛ㄦ坊鍔犲垎灞傛爣绛惧瓧娈碉紝鐢ㄤ簬瀹炵幇鐭ヨ瘑绫诲瀷鐨勫垎灞傜瓫閫夊姛鑳姐€?
## 鏂板瀛楁
- `grade_tag` (text): 骞寸骇鏍囩锛屽"鍏勾绾т笂"銆?鍏勾绾т笅"銆?楂樹竴涓?銆?楂樹竴涓?銆?澶т竴涓?銆?澶т竴涓?
- `knowledge_type_tag` (text): 棰樼洰鐭ヨ瘑绫诲瀷鏍囩锛屽"浠ｆ暟"銆?鍑犱綍"銆?鍑芥暟"
- `question_type_tag` (text): 棰樼洰绫诲瀷鏍囩锛屽"閫夋嫨棰?銆?濉┖棰?銆?瑙ｇ瓟棰?銆?璇佹槑棰?
- `difficulty_tag` (text): 棰樼洰闅惧害鏍囩锛屽"绠€鍗?銆?涓瓑"銆?鍥伴毦"

## 鏍囩灞傜骇
1. 椤剁骇鏍囩锛氬勾绾э紙鎸変汉鏁欍€佸悓娴庣瓑鏁欐潗浣撶郴锛屽垎涓婁笅瀛︽湡锛?2. 浜岀骇鏍囩锛氶鐩煡璇嗙被鍨?3. 涓夌骇鏍囩锛氶鐩被鍨?4. 鍥涚骇鏍囩锛氶鐩毦搴?
## 娉ㄦ剰浜嬮」
- 杩欎簺瀛楁閮芥槸鍙€夌殑锛屽厑璁镐负NULL
- 鏍囩鍊煎簲璇ユ爣鍑嗗寲锛屼究浜庣瓫閫夊拰缁熻
*/

-- 娣诲姞鍒嗗眰鏍囩瀛楁
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS grade_tag text,
ADD COLUMN IF NOT EXISTS knowledge_type_tag text,
ADD COLUMN IF NOT EXISTS question_type_tag text,
ADD COLUMN IF NOT EXISTS difficulty_tag text;

-- 鍒涘缓绱㈠紩浠ユ彁楂樻煡璇㈡€ц兘
CREATE INDEX IF NOT EXISTS idx_questions_grade_tag ON questions(grade_tag);
CREATE INDEX IF NOT EXISTS idx_questions_knowledge_type_tag ON questions(knowledge_type_tag);
CREATE INDEX IF NOT EXISTS idx_questions_question_type_tag ON questions(question_type_tag);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_tag ON questions(difficulty_tag);
/*
# 鏇存柊棰樼洰鏍囩涓烘暟缁勭粨鏋?
## 璇存槑
灏嗛鐩殑鏍囩瀛楁浠庡崟涓枃鏈敼涓烘枃鏈暟缁勶紝鏀寔姣忕骇鏍囩鏈?鍒板涓€笺€?鍚屾椂灏嗛毦搴︽爣绛炬敼涓烘槦绾ч毦搴︼紙1-5鏄燂級銆?
## 淇敼鍐呭
1. 鍒犻櫎鏃х殑鍗曚釜鏍囩瀛楁
2. 娣诲姞鏂扮殑鏁扮粍鏍囩瀛楁锛?   - `grade_tags` (text[]): 骞寸骇鏍囩鏁扮粍锛屽["鍏勾绾т笂", "鍏勾绾т笅"]
   - `knowledge_type_tags` (text[]): 鐭ヨ瘑绫诲瀷鏍囩鏁扮粍锛屽["浠ｆ暟", "鍑芥暟"]
   - `question_type_tags` (text[]): 棰樼洰绫诲瀷鏍囩鏁扮粍锛屽["閫夋嫨棰?, "濉┖棰?]
   - `difficulty_stars` (integer[]): 闅惧害鏄熺骇鏁扮粍锛屽[3, 4] 琛ㄧず3鏄熷拰4鏄熼毦搴?
## 鏍囩灞傜骇
1. 涓€绾ф爣绛撅細骞寸骇锛堟寜浜烘暀銆佸悓娴庣瓑鏁欐潗浣撶郴锛屽彲鍒嗕笂涓嬪鏈燂級
2. 浜岀骇鏍囩锛氱煡璇嗙被鍨?3. 涓夌骇鏍囩锛氶鐩被鍨?4. 鍥涚骇鏍囩锛氶毦搴︼紙鏄熺骇锛?-5鏄燂級

## 娉ㄦ剰浜嬮」
- 鎵€鏈夊瓧娈甸兘鏄彲閫夌殑锛屽厑璁镐负NULL鎴栫┖鏁扮粍
- 浣跨敤鏁扮粍绫诲瀷鏀寔澶氭爣绛?*/

-- 鍒犻櫎鏃х殑鍗曚釜鏍囩瀛楁鍜岀储寮?DROP INDEX IF EXISTS idx_questions_grade_tag;
DROP INDEX IF EXISTS idx_questions_knowledge_type_tag;
DROP INDEX IF EXISTS idx_questions_question_type_tag;
DROP INDEX IF EXISTS idx_questions_difficulty_tag;

ALTER TABLE questions 
DROP COLUMN IF EXISTS grade_tag,
DROP COLUMN IF EXISTS knowledge_type_tag,
DROP COLUMN IF EXISTS question_type_tag,
DROP COLUMN IF EXISTS difficulty_tag;

-- 娣诲姞鏂扮殑鏁扮粍鏍囩瀛楁
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS grade_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS knowledge_type_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS question_type_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS difficulty_stars integer[] DEFAULT '{}';

-- 鍒涘缓GIN绱㈠紩浠ユ彁楂樻暟缁勬煡璇㈡€ц兘锛堜粎瀵箃ext[]绫诲瀷锛?CREATE INDEX IF NOT EXISTS idx_questions_grade_tags ON questions USING GIN(grade_tags);
CREATE INDEX IF NOT EXISTS idx_questions_knowledge_type_tags ON questions USING GIN(knowledge_type_tags);
CREATE INDEX IF NOT EXISTS idx_questions_question_type_tags ON questions USING GIN(question_type_tags);

-- 瀵筰nteger鏁扮粍浣跨敤btree绱㈠紩
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_stars ON questions(difficulty_stars);
/*
# 娣诲姞闅惧害鏄熺骇鏁扮粍瀛楁

## 璇存槑
娣诲姞涓€涓柊鐨勬暟缁勫瓧娈电敤浜庡瓨鍌ㄥ涓毦搴︽槦绾ф爣绛俱€?淇濈暀鍘熸湁鐨刣ifficulty_stars瀛楁锛堝崟涓暣鏁帮級鐢ㄤ簬鍚戝悗鍏煎銆?
## 淇敼鍐呭
- 娣诲姞 `difficulty_star_tags` (integer[]): 闅惧害鏄熺骇鏍囩鏁扮粍

## 娉ㄦ剰浜嬮」
- 鏂板瓧娈靛悕涓篸ifficulty_star_tags锛堜笉甯锛夛紝閬垮厤涓庡師瀛楁鍐茬獊
- 鍏佽涓篘ULL鎴栫┖鏁扮粍
*/

-- 娣诲姞闅惧害鏄熺骇鏍囩鏁扮粍瀛楁
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS difficulty_star_tags integer[] DEFAULT '{}';

-- 鍒涘缓绱㈠紩
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_star_tags ON questions(difficulty_star_tags);
/*
# 娣诲姞绀轰緥棰樼洰鏁版嵁

## 璇存槑
娣诲姞涓€浜涘甫鏈夋爣绛剧殑绀轰緥棰樼洰锛岀敤浜庢祴璇曟爣绛剧瓫閫夊姛鑳姐€?
## 鏁版嵁鍐呭
- 鍒涘缓涓€涓祴璇曠敤鎴凤紙濡傛灉涓嶅瓨鍦級
- 娣诲姞澶氫釜涓嶅悓骞寸骇銆佺煡璇嗙被鍨嬨€侀鐩被鍨嬪拰闅惧害鐨勯鐩?- 姣忎釜棰樼洰閮藉寘鍚畬鏁寸殑鏍囩鏁扮粍

## 娉ㄦ剰浜嬮」
- 鏍囩鏁扮粍鍖呭惈澶氫釜鍊硷紝鐢ㄤ簬娴嬭瘯澶氭爣绛剧瓫閫?*/

-- 鍒涘缓娴嬭瘯鐢ㄦ埛锛堝鏋滀笉瀛樺湪锛?INSERT INTO profiles (id, phone, email, role)
VALUES ('00000000-0000-0000-0000-000000000001', NULL, 'test@example.com', 'user')
ON CONFLICT (id) DO NOTHING;

-- 鎻掑叆绀轰緥棰樼洰
INSERT INTO questions (
  user_id,
  question_text,
  answer,
  api_used,
  description,
  knowledge_types,
  grade_level,
  grade,
  question_type,
  difficulty_stars,
  grade_tags,
  knowledge_type_tags,
  question_type_tags,
  difficulty_star_tags
) VALUES
-- 鍏勾绾ф暟瀛﹂鐩?(
  '00000000-0000-0000-0000-000000000001',
  '瑙ｆ柟绋嬶細2x + 5 = 13',
  '瑙ｏ細2x = 13 - 5
2x = 8
x = 4',
  'test_api',
  '鍏勾绾ф暟瀛︽柟绋嬮',
  ARRAY['浠ｆ暟', '鏂圭▼'],
  '鍒濅腑',
  '鍏勾绾т笂',
  '瑙ｇ瓟棰?,
  2,
  ARRAY['鍏勾绾т笂'],
  ARRAY['浠ｆ暟', '鏂圭▼'],
  ARRAY['瑙ｇ瓟棰?],
  ARRAY[2]
),
-- 涔濆勾绾ф暟瀛﹂鐩?(
  '00000000-0000-0000-0000-000000000001',
  '璁＄畻锛?x+2)(x-3)',
  '瑙ｏ細鍘熷紡 = x虏 - 3x + 2x - 6 = x虏 - x - 6',
  'test_api',
  '涔濆勾绾ф暟瀛﹀洜寮忓垎瑙?,
  ARRAY['浠ｆ暟', '澶氶」寮?],
  '鍒濅腑',
  '涔濆勾绾т笂',
  '璁＄畻棰?,
  3,
  ARRAY['涔濆勾绾т笂'],
  ARRAY['浠ｆ暟', '澶氶」寮?],
  ARRAY['璁＄畻棰?],
  ARRAY[3]
),
-- 鍏勾绾у嚑浣曢鐩?(
  '00000000-0000-0000-0000-000000000001',
  '宸茬煡涓夎褰BC涓紝鈭燗=60掳锛屸垹B=80掳锛屾眰鈭燙鐨勫害鏁?,
  '瑙ｏ細鈭燙 = 180掳 - 鈭燗 - 鈭燘 = 180掳 - 60掳 - 80掳 = 40掳',
  'test_api',
  '鍏勾绾у嚑浣曚笁瑙掑舰鍐呰鍜?,
  ARRAY['鍑犱綍', '涓夎褰?],
  '鍒濅腑',
  '鍏勾绾т笅',
  '瑙ｇ瓟棰?,
  2,
  ARRAY['鍏勾绾т笅'],
  ARRAY['鍑犱綍', '涓夎褰?],
  ARRAY['瑙ｇ瓟棰?],
  ARRAY[2]
),
-- 楂樹竴鏁板棰樼洰
(
  '00000000-0000-0000-0000-000000000001',
  '姹傚嚱鏁癴(x)=2x+1鐨勫畾涔夊煙',
  '瑙ｏ細鍑芥暟f(x)=2x+1鏄竴娆″嚱鏁帮紝瀹氫箟鍩熶负R锛堝叏浣撳疄鏁帮級',
  'test_api',
  '楂樹竴鏁板鍑芥暟瀹氫箟鍩?,
  ARRAY['鍑芥暟', '闆嗗悎'],
  '楂樹腑',
  '楂樹竴涓?,
  '瑙ｇ瓟棰?,
  3,
  ARRAY['楂樹竴涓?],
  ARRAY['鍑芥暟', '闆嗗悎'],
  ARRAY['瑙ｇ瓟棰?],
  ARRAY[3]
),
-- 涓冨勾绾ф暟瀛﹂鐩?(
  '00000000-0000-0000-0000-000000000001',
  '璁＄畻锛?-3) + 5',
  '瑙ｏ細(-3) + 5 = 2',
  'test_api',
  '涓冨勾绾ф湁鐞嗘暟鍔犳硶',
  ARRAY['鏈夌悊鏁?, '杩愮畻'],
  '鍒濅腑',
  '涓冨勾绾т笂',
  '璁＄畻棰?,
  1,
  ARRAY['涓冨勾绾т笂'],
  ARRAY['鏈夌悊鏁?, '杩愮畻'],
  ARRAY['璁＄畻棰?],
  ARRAY[1]
),
-- 鍏勾绾ч€夋嫨棰?(
  '00000000-0000-0000-0000-000000000001',
  '涓嬪垪鍝釜鏁版槸鏃犵悊鏁帮紵A. 0.5  B. 鈭?  C. 1/3  D. -2',
  '绛旀锛欱
瑙ｆ瀽锛氣垰2鏄棤鐞嗘暟锛屽叾浠栭兘鏄湁鐞嗘暟',
  'test_api',
  '鍏勾绾ф暟瀛︽棤鐞嗘暟閫夋嫨棰?,
  ARRAY['鏁颁笌寮?, '鏃犵悊鏁?],
  '鍒濅腑',
  '鍏勾绾т笂',
  '閫夋嫨棰?,
  2,
  ARRAY['鍏勾绾т笂'],
  ARRAY['鏁颁笌寮?, '鏃犵悊鏁?],
  ARRAY['閫夋嫨棰?],
  ARRAY[2]
),
-- 涔濆勾绾ч毦棰?(
  '00000000-0000-0000-0000-000000000001',
  '宸茬煡鎶涚墿绾縴=ax虏+bx+c缁忚繃鐐?0,3)锛?1,0)锛?3,0)锛屾眰a銆乥銆乧鐨勫€?,
  '瑙ｏ細灏嗕笁涓偣浠ｅ叆鏂圭▼寰楀埌鏂圭▼缁?..
鏈€缁堝緱锛歛=-1, b=4, c=3',
  'test_api',
  '涔濆勾绾т簩娆″嚱鏁扮患鍚堥',
  ARRAY['鍑芥暟', '浜屾鍑芥暟'],
  '鍒濅腑',
  '涔濆勾绾т笅',
  '瑙ｇ瓟棰?,
  4,
  ARRAY['涔濆勾绾т笅'],
  ARRAY['鍑芥暟', '浜屾鍑芥暟'],
  ARRAY['瑙ｇ瓟棰?],
  ARRAY[4]
),
-- 楂樹簩鏁板棰樼洰
(
  '00000000-0000-0000-0000-000000000001',
  '姹俿in30掳鐨勫€?,
  '瑙ｏ細sin30掳 = 1/2',
  'test_api',
  '楂樹簩涓夎鍑芥暟鍩虹',
  ARRAY['涓夎鍑芥暟'],
  '楂樹腑',
  '楂樹簩涓?,
  '濉┖棰?,
  2,
  ARRAY['楂樹簩涓?],
  ARRAY['涓夎鍑芥暟'],
  ARRAY['濉┖棰?],
  ARRAY[2]
);
/*
# 娣诲姞鐢ㄦ埛澶村儚鍜孉PI閰嶇疆鍔熻兘

## 1. 鏂板瀛楁
- `profiles` 琛?  - `avatar_url` (text, nullable) - 鐢ㄦ埛澶村儚URL锛堝鏋滃凡瀛樺湪鍒欒烦杩囷級

## 2. 鏂板琛?- `api_config`
  - `id` (uuid, primary key) - 閰嶇疆ID
  - `api_name` (text, not null, unique) - API鍚嶇О
  - `is_enabled` (boolean, default: true) - 鏄惁鍚敤璁板綍
  - `created_at` (timestamptz, default: now()) - 鍒涘缓鏃堕棿
  - `updated_at` (timestamptz, default: now()) - 鏇存柊鏃堕棿

## 3. 瀛樺偍妗?- 鍒涘缓 `app-6x826ywhcwe9_avatars` 瀛樺偍妗剁敤浜庡瓨鍌ㄧ敤鎴峰ご鍍?- 璁剧疆鍏紑璁块棶鏉冮檺
- 闄愬埗鏂囦欢澶у皬涓?MB

## 4. 杈呭姪鍑芥暟
- `is_master(uid uuid)` - 妫€鏌ョ敤鎴锋槸鍚︿负Master

## 5. 瀹夊叏绛栫暐
- 鐢ㄦ埛鍙互涓婁紶鍜屾洿鏂拌嚜宸辩殑澶村儚
- 鐢ㄦ埛鍙互鏌ョ湅鎵€鏈夊ご鍍忥紙鍏紑璁块棶锛?- 鍙湁Master鍙互绠＄悊API閰嶇疆
- 鎵€鏈夎璇佺敤鎴峰彲浠ユ煡鐪婣PI閰嶇疆

## 6. 璇存槑
- 澶村儚瀛樺偍鍦⊿upabase Storage涓?- API閰嶇疆鐢ㄤ簬鎺у埗鍝簺API鐨勬暟鎹細琚褰曞埌棰樼洰鏁版嵁搴?- Master鍙互鍦ㄦ暟鎹簱绠＄悊椤甸潰鎺у埗API璁板綍寮€鍏?*/

-- 娣诲姞澶村儚瀛楁鍒皃rofiles琛紙濡傛灉涓嶅瓨鍦級
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'avatar_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN avatar_url text;
  END IF;
END $$;

-- 鍒涘缓is_master杈呭姪鍑芥暟
CREATE OR REPLACE FUNCTION is_master(uid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = uid AND p.role = 'master'
  );
$$;

-- 鍒涘缓API閰嶇疆琛?CREATE TABLE IF NOT EXISTS api_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_name text NOT NULL UNIQUE,
  is_enabled boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 涓篈PI閰嶇疆琛ㄥ惎鐢≧LS
ALTER TABLE api_config ENABLE ROW LEVEL SECURITY;

-- Master鍙互瀹屽叏绠＄悊API閰嶇疆
CREATE POLICY "Master can manage api_config" ON api_config
  FOR ALL TO authenticated USING (is_master(auth.uid()));

-- 鎵€鏈夎璇佺敤鎴峰彲浠ユ煡鐪婣PI閰嶇疆
CREATE POLICY "Authenticated users can view api_config" ON api_config
  FOR SELECT TO authenticated USING (true);

-- 鍒涘缓瀛樺偍妗?INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-6x826ywhcwe9_avatars',
  'app-6x826ywhcwe9_avatars',
  true,
  1048576,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 瀛樺偍妗剁瓥鐣ワ細鐢ㄦ埛鍙互涓婁紶鑷繁鐨勫ご鍍?CREATE POLICY "Users can upload own avatar" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'app-6x826ywhcwe9_avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- 瀛樺偍妗剁瓥鐣ワ細鐢ㄦ埛鍙互鏇存柊鑷繁鐨勫ご鍍?CREATE POLICY "Users can update own avatar" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'app-6x826ywhcwe9_avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- 瀛樺偍妗剁瓥鐣ワ細鐢ㄦ埛鍙互鍒犻櫎鑷繁鐨勫ご鍍?CREATE POLICY "Users can delete own avatar" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'app-6x826ywhcwe9_avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- 瀛樺偍妗剁瓥鐣ワ細鎵€鏈変汉鍙互鏌ョ湅澶村儚锛堝叕寮€璁块棶锛?CREATE POLICY "Anyone can view avatars" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'app-6x826ywhcwe9_avatars');
/*
# 涓洪鐩〃娣诲姞鐭ヨ瘑淇℃伅瀛楁

## 璇存槑
涓簈uestions琛ㄦ坊鍔犵煡璇嗙浉鍏冲瓧娈碉紝鐢ㄤ簬瀛樺偍棰樼洰鐨勭煡璇嗙偣绫诲瀷銆佸勾绾ч樁娈靛拰鏁欐潗浣嶇疆淇℃伅銆?
## 鏂板瀛楁
- `knowledge_types` (text[]): 鐭ヨ瘑鍐呭绫诲瀷鏁扮粍锛屽["浠ｆ暟", "鏂圭▼", "涓€鍏冧簩娆℃柟绋?]
- `grade_level` (text): 骞寸骇/闃舵锛屽"鍒濅腑浜屽勾绾?銆?楂樹腑涓€骞寸骇"
- `textbook_location` (text): 鏁欐潗浣嶇疆锛屽"浜烘暀鐗堟暟瀛︿節骞寸骇涓婂唽绗?1绔?

## 娉ㄦ剰浜嬮」
- 杩欎簺瀛楁閮芥槸鍙€夌殑锛屽厑璁镐负NULL
- knowledge_types浣跨敤鏁扮粍绫诲瀷锛屾敮鎸佸涓煡璇嗙偣鏍囩
*/

-- 娣诲姞鐭ヨ瘑淇℃伅瀛楁
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS knowledge_types text[],
ADD COLUMN IF NOT EXISTS grade_level text,
ADD COLUMN IF NOT EXISTS textbook_location text;
/*
# 鍒涘缓鍏ㄥ眬棰樼洰鏁版嵁搴?
## 1. 鍔熻兘璇存槑
鍒涘缓涓€涓瓨鍌ㄦ墍鏈夌敤鎴疯闂繃鐨勯鐩殑鍏ㄥ眬鏁版嵁搴擄紝鐢ㄤ簬鏁版嵁绠＄悊鍜屽垎鏋愩€?
## 2. 琛ㄧ粨鏋?
### global_questions 琛?- `id` (uuid, 涓婚敭): 棰樼洰鍞竴鏍囪瘑
- `question_text` (text): 棰樼洰鏂囨湰鍐呭
- `question_image` (text): 鍘嬬缉鍚庣殑棰樼洰鍥剧墖URL
- `answer` (text): 棰樼洰绛旀
- `description` (text): 瑙ｉ杩囩▼
- `knowledge_types` (text[]): 鐭ヨ瘑绫诲瀷鏍囩鏁扮粍
- `grade` (text): 骞寸骇淇℃伅
- `question_type` (text): 棰樼洰绫诲瀷锛堥€夋嫨棰樸€佸～绌洪绛夛級
- `difficulty_stars` (integer): 闅惧害鏄熺骇(1-5)
- `user_id` (uuid): 鎻愰棶鐢ㄦ埛ID
- `original_question_id` (uuid): 鍘熷棰樼洰ID锛堝叧鑱攓uestions琛級
- `created_at` (timestamptz): 鍒涘缓鏃堕棿

## 3. 鏉冮檺璁捐
- Master: 瀹屽叏璁块棶鏉冮檺锛堟煡鐪嬨€佷笅杞姐€佺鐞嗐€佸垹闄わ級
- 绠＄悊鍛? 鍙鏉冮檺锛堜粎鏌ョ湅锛屼笉鑳戒笅杞芥垨淇敼锛?- 鏅€氱敤鎴? 鏃犳潈闄?
## 4. RLS绛栫暐
- Master鍙互鎵ц鎵€鏈夋搷浣滐紙SELECT, INSERT, UPDATE, DELETE锛?- 绠＄悊鍛樺彧鑳絊ELECT鏌ョ湅鏁版嵁
- 鏅€氱敤鎴锋棤娉曡闂琛?*/

-- 鍒涘缓鍏ㄥ眬棰樼洰琛?CREATE TABLE IF NOT EXISTS global_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_text text,
  question_image text,
  answer text,
  description text,
  knowledge_types text[],
  grade text,
  question_type text,
  difficulty_stars integer CHECK (difficulty_stars >= 0 AND difficulty_stars <= 5),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  original_question_id uuid,
  created_at timestamptz DEFAULT now()
);

-- 鍒涘缓绱㈠紩浠ユ彁楂樻煡璇㈡€ц兘
CREATE INDEX IF NOT EXISTS idx_global_questions_user_id ON global_questions(user_id);
CREATE INDEX IF NOT EXISTS idx_global_questions_created_at ON global_questions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_global_questions_knowledge_types ON global_questions USING GIN(knowledge_types);
CREATE INDEX IF NOT EXISTS idx_global_questions_grade ON global_questions(grade);

-- 鍚敤RLS
ALTER TABLE global_questions ENABLE ROW LEVEL SECURITY;

-- Master鍙互鎵ц鎵€鏈夋搷浣?CREATE POLICY "Master has full access to global questions" ON global_questions
  FOR ALL TO authenticated USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'master'::user_role
    )
  );

-- 绠＄悊鍛樺彧鑳芥煡鐪?CREATE POLICY "Admins can view global questions" ON global_questions
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'::user_role
    )
  );
/*
# 澧炲己璁哄潧甯栧瓙鍔熻兘

## 璇存槑
涓鸿鍧涘笘瀛愯〃娣诲姞鍥剧墖涓婁紶鍜岄鐩紩鐢ㄥ姛鑳斤紝鏀寔鐢ㄦ埛鍙戝竷鍖呭惈鍥剧墖鍜屽紩鐢ㄩ鐩殑甯栧瓙銆?
## 1. 鏂板瀛楁
- `forum_posts`
  - `images` (text[], 鍙€? - 甯栧瓙鍥剧墖URL鏁扮粍
  - `referenced_question_id` (uuid, 鍙€? - 寮曠敤鐨勯鐩甀D锛堟潵鑷猶uestions琛級
  - `tags` (text[], 鍙€? - 甯栧瓙鏍囩鏁扮粍

## 2. 瀹夊叏绛栫暐
- 鎵€鏈夌敤鎴峰彲浠ユ煡鐪嬪笘瀛愶紙SELECT锛?- 宸茬櫥褰曠敤鎴峰彲浠ュ垱寤哄笘瀛愶紙INSERT锛?- 鐢ㄦ埛鍙兘鏇存柊鍜屽垹闄よ嚜宸辩殑甯栧瓙锛圲PDATE, DELETE锛?- 绠＄悊鍛樺拰Master鍙互鍒犻櫎浠讳綍甯栧瓙

## 3. 绱㈠紩浼樺寲
- 涓簍itle鍜宑ontent瀛楁鍒涘缓鍏ㄦ枃鎼滅储绱㈠紩
- 涓簍ags瀛楁鍒涘缓GIN绱㈠紩浠ユ敮鎸佹暟缁勬悳绱?*/

-- 娣诲姞鏂板瓧娈靛埌forum_posts琛?ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS images text[],
ADD COLUMN IF NOT EXISTS referenced_question_id uuid REFERENCES questions(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS tags text[];

-- 鍒涘缓鍏ㄦ枃鎼滅储绱㈠紩
CREATE INDEX IF NOT EXISTS forum_posts_title_search_idx ON forum_posts USING gin(to_tsvector('simple', title));
CREATE INDEX IF NOT EXISTS forum_posts_content_search_idx ON forum_posts USING gin(to_tsvector('simple', content));

-- 鍒涘缓鏍囩绱㈠紩
CREATE INDEX IF NOT EXISTS forum_posts_tags_idx ON forum_posts USING gin(tags);

-- 鍒涘缓寮曠敤棰樼洰绱㈠紩
CREATE INDEX IF NOT EXISTS forum_posts_referenced_question_idx ON forum_posts(referenced_question_id);

-- 鍚敤RLS
ALTER TABLE forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_comments ENABLE ROW LEVEL SECURITY;

-- 鍒犻櫎鏃х瓥鐣ワ紙濡傛灉瀛樺湪锛?DROP POLICY IF EXISTS "Anyone can view posts" ON forum_posts;
DROP POLICY IF EXISTS "Authenticated users can create posts" ON forum_posts;
DROP POLICY IF EXISTS "Users can update own posts" ON forum_posts;
DROP POLICY IF EXISTS "Users can delete own posts" ON forum_posts;
DROP POLICY IF EXISTS "Admins can delete any post" ON forum_posts;

DROP POLICY IF EXISTS "Anyone can view comments" ON forum_comments;
DROP POLICY IF EXISTS "Authenticated users can create comments" ON forum_comments;
DROP POLICY IF EXISTS "Users can update own comments" ON forum_comments;
DROP POLICY IF EXISTS "Users can delete own comments" ON forum_comments;
DROP POLICY IF EXISTS "Admins can delete any comment" ON forum_comments;

-- 甯栧瓙绛栫暐
CREATE POLICY "Anyone can view posts" ON forum_posts
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create posts" ON forum_posts
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own posts" ON forum_posts
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own posts" ON forum_posts
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete any post" ON forum_posts
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'master')
    )
  );

-- 璇勮绛栫暐
CREATE POLICY "Anyone can view comments" ON forum_comments
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create comments" ON forum_comments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own comments" ON forum_comments
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own comments" ON forum_comments
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete any comment" ON forum_comments
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'master')
    )
  );
/*
# 娣诲姞绛旀鍜岃В棰樿繃绋嬪瓧娈靛埌甯栧瓙琛?
## 鍙樻洿璇存槑
涓篺orum_posts琛ㄦ坊鍔燼nswer鍜宻olution瀛楁锛岀敤浜庡瓨鍌ㄩ鐩殑绛旀鍜岃В棰樿繃绋嬨€?
## 鏂板瀛楁
- `answer` (text) - 棰樼洰绛旀
- `solution` (text) - 瑙ｉ杩囩▼

## 娉ㄦ剰浜嬮」
- 杩欎簺瀛楁閮芥槸鍙€夌殑
- 鐢ㄤ簬鍒嗕韩棰樼洰鏃舵彁渚涙洿璇︾粏鐨勪俊鎭?*/

-- 娣诲姞绛旀瀛楁
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS answer text;

-- 娣诲姞瑙ｉ杩囩▼瀛楁
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS solution text;
/*
# 娣诲姞绔欏唴淇°€佺偣璧炵偣韪┿€佷妇鎶ュ姛鑳?
## 璇存槑
涓烘収瑙ｅ钩鍙版坊鍔犵珯鍐呬俊绠便€佸绾ц瘎璁恒€佺偣璧炵偣韪╁拰涓炬姤鍔熻兘銆?
## 1. 鏂板琛?
### messages (绔欏唴淇?
- `id` (uuid, primary key)
- `sender_id` (uuid, 鍙戦€佽€匢D锛屽彲涓簄ull琛ㄧず绯荤粺娑堟伅)
- `receiver_id` (uuid, 鎺ユ敹鑰匢D)
- `title` (text, 娑堟伅鏍囬)
- `content` (text, 娑堟伅鍐呭)
- `type` (text, 娑堟伅绫诲瀷: 'system', 'user', 'report')
- `is_read` (boolean, 鏄惁宸茶锛岄粯璁alse)
- `related_post_id` (uuid, 鐩稿叧甯栧瓙ID锛屽彲閫?
- `related_comment_id` (uuid, 鐩稿叧璇勮ID锛屽彲閫?
- `created_at` (timestamptz)

### post_reactions (甯栧瓙鐐硅禐鐐硅俯)
- `id` (uuid, primary key)
- `post_id` (uuid, 甯栧瓙ID)
- `user_id` (uuid, 鐢ㄦ埛ID)
- `reaction_type` (text, 'like' 鎴?'dislike')
- `created_at` (timestamptz)
- UNIQUE(post_id, user_id) - 姣忎釜鐢ㄦ埛瀵规瘡涓笘瀛愬彧鑳芥湁涓€涓弽搴?
### comment_reactions (璇勮鐐硅禐鐐硅俯)
- `id` (uuid, primary key)
- `comment_id` (uuid, 璇勮ID)
- `user_id` (uuid, 鐢ㄦ埛ID)
- `reaction_type` (text, 'like' 鎴?'dislike')
- `created_at` (timestamptz)
- UNIQUE(comment_id, user_id) - 姣忎釜鐢ㄦ埛瀵规瘡涓瘎璁哄彧鑳芥湁涓€涓弽搴?
## 2. 淇敼forum_comments琛?- 娣诲姞 `parent_comment_id` (uuid, 鍙€? - 鐖惰瘎璁篒D锛岀敤浜庝簩绾ц瘎璁?- 娣诲姞 `images` (text[], 鍙€? - 璇勮鍥剧墖锛堜粎涓€绾ц瘎璁哄彲鐢級

## 3. 瀹夊叏绛栫暐
- messages: 鐢ㄦ埛鍙兘鏌ョ湅鑷繁鏀跺埌鐨勬秷鎭紝绠＄悊鍛樺拰master鍙互鏌ョ湅鎵€鏈夋秷鎭?- reactions: 鐢ㄦ埛鍙互娣诲姞/鍒犻櫎鑷繁鐨勫弽搴旓紝鎵€鏈変汉鍙互鏌ョ湅
- 涓炬姤娑堟伅鑷姩鍙戦€佺粰鎵€鏈夌鐞嗗憳鍜宮aster

## 4. 绱㈠紩浼樺寲
- 涓烘秷鎭〃鍒涘缓鎺ユ敹鑰呭拰宸茶鐘舵€佺储寮?- 涓哄弽搴旇〃鍒涘缓鐢ㄦ埛鍜屽唴瀹圭储寮?*/

-- 鍒涘缓绔欏唴淇¤〃
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  type text NOT NULL DEFAULT 'user' CHECK (type IN ('system', 'user', 'report')),
  is_read boolean DEFAULT false,
  related_post_id uuid REFERENCES forum_posts(id) ON DELETE SET NULL,
  related_comment_id uuid REFERENCES forum_comments(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- 鍒涘缓甯栧瓙鐐硅禐鐐硅俯琛?CREATE TABLE IF NOT EXISTS post_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES forum_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reaction_type text NOT NULL CHECK (reaction_type IN ('like', 'dislike')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- 鍒涘缓璇勮鐐硅禐鐐硅俯琛?CREATE TABLE IF NOT EXISTS comment_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES forum_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reaction_type text NOT NULL CHECK (reaction_type IN ('like', 'dislike')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(comment_id, user_id)
);

-- 淇敼forum_comments琛紝娣诲姞澶氱骇璇勮鍜屽浘鐗囨敮鎸?ALTER TABLE forum_comments 
ADD COLUMN IF NOT EXISTS parent_comment_id uuid REFERENCES forum_comments(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS images text[];

-- 鍒涘缓绱㈠紩
CREATE INDEX IF NOT EXISTS messages_receiver_idx ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS messages_is_read_idx ON messages(is_read);
CREATE INDEX IF NOT EXISTS messages_type_idx ON messages(type);
CREATE INDEX IF NOT EXISTS messages_created_at_idx ON messages(created_at DESC);

CREATE INDEX IF NOT EXISTS post_reactions_post_idx ON post_reactions(post_id);
CREATE INDEX IF NOT EXISTS post_reactions_user_idx ON post_reactions(user_id);

CREATE INDEX IF NOT EXISTS comment_reactions_comment_idx ON comment_reactions(comment_id);
CREATE INDEX IF NOT EXISTS comment_reactions_user_idx ON comment_reactions(user_id);

CREATE INDEX IF NOT EXISTS forum_comments_parent_idx ON forum_comments(parent_comment_id);

-- 鍚敤RLS
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_reactions ENABLE ROW LEVEL SECURITY;

-- 绔欏唴淇＄瓥鐣?CREATE POLICY "Users can view their own messages" ON messages
  FOR SELECT USING (auth.uid() = receiver_id OR auth.uid() = sender_id);

CREATE POLICY "Admins can view all messages" ON messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'master')
    )
  );

CREATE POLICY "Users can send messages" ON messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id OR sender_id IS NULL);

CREATE POLICY "Users can update their received messages" ON messages
  FOR UPDATE USING (auth.uid() = receiver_id);

CREATE POLICY "Users can delete their received messages" ON messages
  FOR DELETE USING (auth.uid() = receiver_id);

-- 甯栧瓙鐐硅禐鐐硅俯绛栫暐
CREATE POLICY "Anyone can view post reactions" ON post_reactions
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can add reactions" ON post_reactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reactions" ON post_reactions
  FOR DELETE USING (auth.uid() = user_id);

-- 璇勮鐐硅禐鐐硅俯绛栫暐
CREATE POLICY "Anyone can view comment reactions" ON comment_reactions
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can add reactions" ON comment_reactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reactions" ON comment_reactions
  FOR DELETE USING (auth.uid() = user_id);

-- 鍒涘缓鍑芥暟锛氬彂閫佷妇鎶ユ秷鎭粰鎵€鏈夌鐞嗗憳鍜宮aster
CREATE OR REPLACE FUNCTION send_report_to_admins(
  p_title text,
  p_content text,
  p_sender_id uuid,
  p_related_post_id uuid DEFAULT NULL,
  p_related_comment_id uuid DEFAULT NULL
) RETURNS void AS $$
DECLARE
  admin_record RECORD;
BEGIN
  FOR admin_record IN 
    SELECT id FROM profiles WHERE role IN ('admin', 'master')
  LOOP
    INSERT INTO messages (sender_id, receiver_id, title, content, type, related_post_id, related_comment_id)
    VALUES (p_sender_id, admin_record.id, p_title, p_content, 'report', p_related_post_id, p_related_comment_id);
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
/*
# 娣诲姞甯栧瓙ID鍜岃鐪嬮噺杩借釜鍔熻兘

## 璇存槑
涓鸿鍧涘笘瀛愭坊鍔犺嚜澧濱D鍜岃鐪嬮噺杩借釜鍔熻兘锛岀‘淇濆笘瀛怚D鍞竴涓旇繛缁紝鍒犻櫎甯栧瓙鏃禝D涓嶉噸澶嶄娇鐢ㄣ€?鍚屾椂娣诲姞瑙傜湅閲忔帶鍒讹紝鍚屼竴鐢ㄦ埛姣忓ぉ鍙兘涓哄悓涓€甯栧瓙澧炲姞涓€娆¤鐪嬮噺銆?
## 1. 鏂板瀛楁鍜屽簭鍒?- `forum_posts`
  - `post_id` (integer, 鍞竴) - 甯栧瓙鑷ID锛屼粠1寮€濮?  - `view_count` (integer, 榛樿0) - 甯栧瓙瑙傜湅閲?  
- post_views琛ㄥ凡瀛樺湪锛屼娇鐢╲iew_date瀛楁

## 2. 搴忓垪璇存槑
- 鍒涘缓搴忓垪 `forum_posts_post_id_seq` 鐢ㄤ簬鐢熸垚鑷ID
- 鍒犻櫎甯栧瓙鏃跺簭鍒椾笉鍥為€€锛岀‘淇滻D涓嶉噸澶嶄娇鐢?
## 3. 瀹夊叏绛栫暐
- post_views琛細鎵€鏈夌敤鎴峰彲浠ユ彃鍏ュ拰鏌ヨ鑷繁鐨勮鐪嬭褰?*/

-- 鍒涘缓搴忓垪
CREATE SEQUENCE IF NOT EXISTS forum_posts_post_id_seq START WITH 1;

-- 娣诲姞post_id瀛楁
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS post_id integer,
ADD COLUMN IF NOT EXISTS view_count integer DEFAULT 0;

-- 涓虹幇鏈夎褰曡缃畃ost_id
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM forum_posts WHERE post_id IS NULL LIMIT 1) THEN
    UPDATE forum_posts SET post_id = nextval('forum_posts_post_id_seq') WHERE post_id IS NULL;
  END IF;
END $$;

-- 娣诲姞鍞竴绾︽潫
ALTER TABLE forum_posts ADD CONSTRAINT forum_posts_post_id_unique UNIQUE (post_id);

-- 鍒涘缓post_id绱㈠紩
CREATE INDEX IF NOT EXISTS forum_posts_post_id_idx ON forum_posts(post_id);

-- 鍒涘缓鍞竴绾︽潫锛堝鏋滀笉瀛樺湪锛?DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'post_views_unique_daily_view'
  ) THEN
    CREATE UNIQUE INDEX post_views_unique_daily_view ON post_views(post_id, user_id, view_date);
  END IF;
END $$;

-- 鍒涘缓鍑芥暟锛氳褰曡鐪嬪苟鏇存柊瑙傜湅閲?CREATE OR REPLACE FUNCTION record_post_view(p_post_id uuid, p_user_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- 灏濊瘯鎻掑叆瑙傜湅璁板綍锛堝鏋滀粖澶╁凡缁忚鐪嬭繃锛屼細鍥犱负鍞竴绾︽潫鑰屽け璐ワ級
  INSERT INTO post_views (post_id, user_id, view_date)
  VALUES (p_post_id, p_user_id, CURRENT_DATE)
  ON CONFLICT (post_id, user_id, view_date) DO NOTHING;
  
  -- 濡傛灉鎻掑叆鎴愬姛锛堝嵆浠婂ぉ绗竴娆¤鐪嬶級锛屾洿鏂拌鐪嬮噺
  IF FOUND THEN
    UPDATE forum_posts 
    SET view_count = view_count + 1 
    WHERE id = p_post_id;
  END IF;
END;
$$;

-- 鍒涘缓鍑芥暟锛氳幏鍙栧笘瀛愯鐪嬮噺
CREATE OR REPLACE FUNCTION get_post_view_count(p_post_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count integer;
BEGIN
  SELECT view_count INTO v_count
  FROM forum_posts
  WHERE id = p_post_id;
  
  RETURN COALESCE(v_count, 0);
END;
$$;
/*
# 娣诲姞绀句氦鍔熻兘鍜屼釜浜轰富椤靛姛鑳?
## 璇存槑
涓烘収瑙ｅ钩鍙版坊鍔犲畬鏁寸殑绀句氦鍔熻兘锛屽寘鎷叧娉ㄣ€佸ソ鍙嬨€佺淇＄郴缁燂紝浠ュ強涓汉涓婚〉鍔熻兘銆?
## 1. 淇敼profiles琛?娣诲姞涓汉涓婚〉鐩稿叧瀛楁锛?- `cover_image` (text) - 灏侀潰鍥綰RL
- `bio` (text) - 涓汉绛惧悕/绠€浠?- `total_likes` (integer) - 鎬昏幏璧炴暟
- `followers_count` (integer) - 绮変笣鏁?- `following_count` (integer) - 鍏虫敞鏁?
## 2. 鏂板琛?
### follows (鍏虫敞鍏崇郴)
- `id` (uuid, primary key)
- `follower_id` (uuid) - 鍏虫敞鑰匢D
- `following_id` (uuid) - 琚叧娉ㄨ€匢D
- `created_at` (timestamptz)
- UNIQUE(follower_id, following_id) - 闃叉閲嶅鍏虫敞

### friendships (濂藉弸鍏崇郴)
- `id` (uuid, primary key)
- `user_id` (uuid) - 鐢ㄦ埛ID
- `friend_id` (uuid) - 濂藉弸ID
- `status` (text) - 鐘舵€? 'pending', 'accepted', 'rejected'
- `requester_id` (uuid) - 鍙戣捣璇锋眰鐨勭敤鎴稩D
- `created_at` (timestamptz)
- `updated_at` (timestamptz)
- UNIQUE(user_id, friend_id) - 闃叉閲嶅濂藉弸鍏崇郴

### private_messages (绉佷俊)
- `id` (uuid, primary key)
- `sender_id` (uuid) - 鍙戦€佽€匢D
- `receiver_id` (uuid) - 鎺ユ敹鑰匢D
- `content` (text) - 绉佷俊鍐呭
- `is_read` (boolean) - 鏄惁宸茶
- `created_at` (timestamptz)

### notifications (閫氱煡)
- `id` (uuid, primary key)
- `user_id` (uuid) - 鎺ユ敹閫氱煡鐨勭敤鎴稩D
- `type` (text) - 閫氱煡绫诲瀷: 'mention', 'like', 'follow', 'friend_request'
- `content` (text) - 閫氱煡鍐呭
- `related_user_id` (uuid) - 鐩稿叧鐢ㄦ埛ID锛堝鐐硅禐鑰呫€佸叧娉ㄨ€咃級
- `related_post_id` (uuid) - 鐩稿叧甯栧瓙ID
- `related_comment_id` (uuid) - 鐩稿叧璇勮ID
- `is_read` (boolean) - 鏄惁宸茶
- `created_at` (timestamptz)

### message_restrictions (绉佷俊闄愬埗)
- `id` (uuid, primary key)
- `sender_id` (uuid) - 鍙戦€佽€匢D
- `receiver_id` (uuid) - 鎺ユ敹鑰匢D
- `message_count` (integer) - 宸插彂閫佹秷鎭暟
- `last_message_at` (timestamptz) - 鏈€鍚庝竴娆″彂閫佹椂闂?- UNIQUE(sender_id, receiver_id)

## 3. 瀹夊叏绛栫暐
- 鎵€鏈夎〃鍚敤RLS
- 鐢ㄦ埛鍙互鏌ョ湅鑷繁鐨勬暟鎹?- 鍏虫敞鍜屽ソ鍙嬪叧绯诲弻鏂瑰彲瑙?- 绉佷俊鍙湁鍙戦€佽€呭拰鎺ユ敹鑰呭彲瑙?- 閫氱煡鍙湁鎺ユ敹鑰呭彲瑙?
## 4. 绱㈠紩浼樺寲
- 涓烘墍鏈夊閿垱寤虹储寮?- 涓烘煡璇㈤绻佺殑瀛楁鍒涘缓绱㈠紩
*/

-- 淇敼profiles琛紝娣诲姞涓汉涓婚〉鐩稿叧瀛楁
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS cover_image text,
ADD COLUMN IF NOT EXISTS bio text,
ADD COLUMN IF NOT EXISTS total_likes integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS followers_count integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS following_count integer DEFAULT 0;

-- 鍒涘缓鍏虫敞鍏崇郴琛?CREATE TABLE IF NOT EXISTS follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(follower_id, following_id),
  CHECK (follower_id != following_id)
);

-- 鍒涘缓濂藉弸鍏崇郴琛?CREATE TABLE IF NOT EXISTS friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  friend_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  requester_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, friend_id),
  CHECK (user_id != friend_id)
);

-- 鍒涘缓绉佷俊琛?CREATE TABLE IF NOT EXISTS private_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  CHECK (sender_id != receiver_id)
);

-- 鍒涘缓閫氱煡琛?CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('mention', 'like', 'follow', 'friend_request')),
  content text NOT NULL,
  related_user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  related_post_id uuid REFERENCES forum_posts(id) ON DELETE CASCADE,
  related_comment_id uuid REFERENCES forum_comments(id) ON DELETE CASCADE,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- 鍒涘缓绉佷俊闄愬埗琛?CREATE TABLE IF NOT EXISTS message_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  message_count integer DEFAULT 0,
  last_message_at timestamptz DEFAULT now(),
  UNIQUE(sender_id, receiver_id)
);

-- 鍒涘缓绱㈠紩
CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows(follower_id);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows(following_id);

CREATE INDEX IF NOT EXISTS friendships_user_idx ON friendships(user_id);
CREATE INDEX IF NOT EXISTS friendships_friend_idx ON friendships(friend_id);
CREATE INDEX IF NOT EXISTS friendships_status_idx ON friendships(status);

CREATE INDEX IF NOT EXISTS private_messages_sender_idx ON private_messages(sender_id);
CREATE INDEX IF NOT EXISTS private_messages_receiver_idx ON private_messages(receiver_id);
CREATE INDEX IF NOT EXISTS private_messages_created_at_idx ON private_messages(created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id);
CREATE INDEX IF NOT EXISTS notifications_type_idx ON notifications(type);
CREATE INDEX IF NOT EXISTS notifications_is_read_idx ON notifications(is_read);
CREATE INDEX IF NOT EXISTS notifications_created_at_idx ON notifications(created_at DESC);

CREATE INDEX IF NOT EXISTS message_restrictions_sender_receiver_idx ON message_restrictions(sender_id, receiver_id);

-- 鍚敤RLS
ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_restrictions ENABLE ROW LEVEL SECURITY;

-- 鍏虫敞鍏崇郴绛栫暐
CREATE POLICY "Anyone can view follows" ON follows
  FOR SELECT USING (true);

CREATE POLICY "Users can follow others" ON follows
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow" ON follows
  FOR DELETE USING (auth.uid() = follower_id);

-- 濂藉弸鍏崇郴绛栫暐
CREATE POLICY "Users can view their friendships" ON friendships
  FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can send friend requests" ON friendships
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Users can update their friendships" ON friendships
  FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can delete their friendships" ON friendships
  FOR DELETE USING (auth.uid() = user_id OR auth.uid() = friend_id);

-- 绉佷俊绛栫暐
CREATE POLICY "Users can view their messages" ON private_messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send messages" ON private_messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update their received messages" ON private_messages
  FOR UPDATE USING (auth.uid() = receiver_id);

-- 閫氱煡绛栫暐
CREATE POLICY "Users can view their notifications" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can create notifications" ON notifications
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Users can update their notifications" ON notifications
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their notifications" ON notifications
  FOR DELETE USING (auth.uid() = user_id);

-- 绉佷俊闄愬埗绛栫暐
CREATE POLICY "Users can view their restrictions" ON message_restrictions
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "System can manage restrictions" ON message_restrictions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 鍒涘缓鍑芥暟锛氬叧娉ㄧ敤鎴?CREATE OR REPLACE FUNCTION follow_user(p_following_id uuid)
RETURNS void AS $$
BEGIN
  -- 鎻掑叆鍏虫敞鍏崇郴
  INSERT INTO follows (follower_id, following_id)
  VALUES (auth.uid(), p_following_id)
  ON CONFLICT (follower_id, following_id) DO NOTHING;
  
  -- 鏇存柊鍏虫敞鏁板拰绮変笣鏁?  UPDATE profiles SET following_count = following_count + 1 WHERE id = auth.uid();
  UPDATE profiles SET followers_count = followers_count + 1 WHERE id = p_following_id;
  
  -- 鍒涘缓娑ㄧ矇閫氱煡
  INSERT INTO notifications (user_id, type, content, related_user_id)
  VALUES (p_following_id, 'follow', '鍏虫敞浜嗕綘', auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氬彇娑堝叧娉?CREATE OR REPLACE FUNCTION unfollow_user(p_following_id uuid)
RETURNS void AS $$
BEGIN
  -- 鍒犻櫎鍏虫敞鍏崇郴
  DELETE FROM follows 
  WHERE follower_id = auth.uid() AND following_id = p_following_id;
  
  -- 鏇存柊鍏虫敞鏁板拰绮変笣鏁?  UPDATE profiles SET following_count = GREATEST(following_count - 1, 0) WHERE id = auth.uid();
  UPDATE profiles SET followers_count = GREATEST(followers_count - 1, 0) WHERE id = p_following_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氬彂閫佸ソ鍙嬭姹?CREATE OR REPLACE FUNCTION send_friend_request(p_friend_id uuid)
RETURNS void AS $$
BEGIN
  -- 鎻掑叆濂藉弸鍏崇郴锛堝弻鍚戯級
  INSERT INTO friendships (user_id, friend_id, requester_id, status)
  VALUES (auth.uid(), p_friend_id, auth.uid(), 'pending')
  ON CONFLICT (user_id, friend_id) DO NOTHING;
  
  INSERT INTO friendships (user_id, friend_id, requester_id, status)
  VALUES (p_friend_id, auth.uid(), auth.uid(), 'pending')
  ON CONFLICT (user_id, friend_id) DO NOTHING;
  
  -- 鍒涘缓濂藉弸璇锋眰閫氱煡
  INSERT INTO notifications (user_id, type, content, related_user_id)
  VALUES (p_friend_id, 'friend_request', '鍚戜綘鍙戦€佷簡濂藉弸璇锋眰', auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氭帴鍙楀ソ鍙嬭姹?CREATE OR REPLACE FUNCTION accept_friend_request(p_friend_id uuid)
RETURNS void AS $$
BEGIN
  -- 鏇存柊濂藉弸鍏崇郴鐘舵€?  UPDATE friendships 
  SET status = 'accepted', updated_at = now()
  WHERE (user_id = auth.uid() AND friend_id = p_friend_id)
     OR (user_id = p_friend_id AND friend_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氭嫆缁濆ソ鍙嬭姹?CREATE OR REPLACE FUNCTION reject_friend_request(p_friend_id uuid)
RETURNS void AS $$
BEGIN
  -- 鍒犻櫎濂藉弸鍏崇郴
  DELETE FROM friendships 
  WHERE (user_id = auth.uid() AND friend_id = p_friend_id)
     OR (user_id = p_friend_id AND friend_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氭鏌ユ槸鍚﹀彲浠ュ彂閫佺淇?CREATE OR REPLACE FUNCTION can_send_private_message(p_receiver_id uuid)
RETURNS boolean AS $$
DECLARE
  is_friend boolean;
  restriction_count integer;
  has_reply boolean;
BEGIN
  -- 妫€鏌ユ槸鍚︽槸濂藉弸
  SELECT EXISTS (
    SELECT 1 FROM friendships 
    WHERE status = 'accepted'
      AND ((user_id = auth.uid() AND friend_id = p_receiver_id)
       OR (user_id = p_receiver_id AND friend_id = auth.uid()))
  ) INTO is_friend;
  
  -- 濡傛灉鏄ソ鍙嬶紝鍙互鍙戦€?  IF is_friend THEN
    RETURN true;
  END IF;
  
  -- 妫€鏌ュ鏂规槸鍚﹀洖澶嶈繃
  SELECT EXISTS (
    SELECT 1 FROM private_messages 
    WHERE sender_id = p_receiver_id AND receiver_id = auth.uid()
  ) INTO has_reply;
  
  -- 濡傛灉瀵规柟鍥炲杩囷紝鍙互缁х画鍙戦€?  IF has_reply THEN
    RETURN true;
  END IF;
  
  -- 妫€鏌ュ凡鍙戦€佹秷鎭暟
  SELECT COALESCE(message_count, 0) INTO restriction_count
  FROM message_restrictions
  WHERE sender_id = auth.uid() AND receiver_id = p_receiver_id;
  
  -- 闈炲ソ鍙嬫湭鍥炴渶澶氬彂閫佷竴娆?  RETURN restriction_count < 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氬彂閫佺淇?CREATE OR REPLACE FUNCTION send_private_message(p_receiver_id uuid, p_content text)
RETURNS uuid AS $$
DECLARE
  new_message_id uuid;
BEGIN
  -- 妫€鏌ユ槸鍚﹀彲浠ュ彂閫?  IF NOT can_send_private_message(p_receiver_id) THEN
    RAISE EXCEPTION '闈炲ソ鍙嬫湭鍥炲鍓嶅彧鑳藉彂閫佷竴娆＄淇?;
  END IF;
  
  -- 鎻掑叆绉佷俊
  INSERT INTO private_messages (sender_id, receiver_id, content)
  VALUES (auth.uid(), p_receiver_id, p_content)
  RETURNING id INTO new_message_id;
  
  -- 鏇存柊鎴栨彃鍏ラ檺鍒惰褰?  INSERT INTO message_restrictions (sender_id, receiver_id, message_count, last_message_at)
  VALUES (auth.uid(), p_receiver_id, 1, now())
  ON CONFLICT (sender_id, receiver_id) 
  DO UPDATE SET 
    message_count = message_restrictions.message_count + 1,
    last_message_at = now();
  
  RETURN new_message_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氭洿鏂扮敤鎴锋€昏幏璧炴暟
CREATE OR REPLACE FUNCTION update_user_total_likes()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.reaction_type = 'like' THEN
    -- 澧炲姞鐐硅禐鏁?    IF TG_TABLE_NAME = 'post_reactions' THEN
      UPDATE profiles p
      SET total_likes = total_likes + 1
      FROM forum_posts fp
      WHERE fp.id = NEW.post_id AND p.id = fp.user_id;
      
      -- 鍒涘缓鐐硅禐閫氱煡
      INSERT INTO notifications (user_id, type, content, related_user_id, related_post_id)
      SELECT fp.user_id, 'like', '璧炰簡浣犵殑甯栧瓙', NEW.user_id, NEW.post_id
      FROM forum_posts fp
      WHERE fp.id = NEW.post_id AND fp.user_id != NEW.user_id;
    ELSIF TG_TABLE_NAME = 'comment_reactions' THEN
      UPDATE profiles p
      SET total_likes = total_likes + 1
      FROM forum_comments fc
      WHERE fc.id = NEW.comment_id AND p.id = fc.user_id;
      
      -- 鍒涘缓鐐硅禐閫氱煡
      INSERT INTO notifications (user_id, type, content, related_user_id, related_comment_id)
      SELECT fc.user_id, 'like', '璧炰簡浣犵殑璇勮', NEW.user_id, NEW.comment_id
      FROM forum_comments fc
      WHERE fc.id = NEW.comment_id AND fc.user_id != NEW.user_id;
    END IF;
  ELSIF TG_OP = 'DELETE' AND OLD.reaction_type = 'like' THEN
    -- 鍑忓皯鐐硅禐鏁?    IF TG_TABLE_NAME = 'post_reactions' THEN
      UPDATE profiles p
      SET total_likes = GREATEST(total_likes - 1, 0)
      FROM forum_posts fp
      WHERE fp.id = OLD.post_id AND p.id = fp.user_id;
    ELSIF TG_TABLE_NAME = 'comment_reactions' THEN
      UPDATE profiles p
      SET total_likes = GREATEST(total_likes - 1, 0)
      FROM forum_comments fc
      WHERE fc.id = OLD.comment_id AND p.id = fc.user_id;
    END IF;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓瑙﹀彂鍣細甯栧瓙鐐硅禐鏃舵洿鏂版€昏幏璧炴暟
CREATE TRIGGER update_total_likes_on_post_reaction
AFTER INSERT OR DELETE ON post_reactions
FOR EACH ROW
EXECUTE FUNCTION update_user_total_likes();

-- 鍒涘缓瑙﹀彂鍣細璇勮鐐硅禐鏃舵洿鏂版€昏幏璧炴暟
CREATE TRIGGER update_total_likes_on_comment_reaction
AFTER INSERT OR DELETE ON comment_reactions
FOR EACH ROW
EXECUTE FUNCTION update_user_total_likes();
/*
# 澧炲己绉佷俊鍜岄€氱煡绯荤粺

## 璇存槑
澧炲己绉佷俊鍔熻兘锛屾坊鍔犱細璇濈鐞嗐€佸浘鐗囨敮鎸併€佽〃鎯呮敮鎸侊紝骞跺畬鍠勯€氱煡绯荤粺銆?
## 1. 鏂板琛?
### conversations (绉佷俊浼氳瘽)
- `id` (uuid, primary key)
- `participant1_id` (uuid) - 鍙備笌鑰?
- `participant2_id` (uuid) - 鍙備笌鑰?
- `last_message_at` (timestamptz) - 鏈€鍚庢秷鎭椂闂?- `last_message_content` (text) - 鏈€鍚庢秷鎭唴瀹规憳瑕?- `is_pinned_by_participant1` (boolean) - 鍙備笌鑰?鏄惁缃《
- `is_pinned_by_participant2` (boolean) - 鍙備笌鑰?鏄惁缃《
- `is_deleted_by_participant1` (boolean) - 鍙備笌鑰?鏄惁鍒犻櫎
- `is_deleted_by_participant2` (boolean) - 鍙備笌鑰?鏄惁鍒犻櫎
- `is_activated` (boolean) - 浼氳瘽鏄惁宸叉縺娲伙紙瀵规柟鏄惁鍥炲杩囷級
- `created_at` (timestamptz)
- `updated_at` (timestamptz)
- UNIQUE(participant1_id, participant2_id) - 闃叉閲嶅浼氳瘽

## 2. 淇敼private_messages琛?娣诲姞瀛楁锛?- `conversation_id` (uuid) - 鎵€灞炰細璇滻D
- `image_url` (text) - 鍥剧墖URL锛堝彲閫夛級
- `emoji` (text) - 琛ㄦ儏锛堝彲閫夛級

## 3. 淇敼notifications琛?鎵╁睍type瀛楁鏀寔鏇村绫诲瀷锛?- 'reply' - 鍥炲/璇勮
- 'like' - 鐐硅禐
- 'dislike' - 鐐硅俯
- 'mention' - @鎴?- 'follow' - 鏂扮矇涓?- 'friend_request' - 濂藉弸鐢宠
- 'system' - 绯荤粺閫氱煡
- 'private_message' - 绉佷俊鎻愰啋
- 'report_result' - 涓炬姤缁撴灉

娣诲姞瀛楁锛?- `title` (text) - 閫氱煡鏍囬
- `action_url` (text) - 璺宠浆閾炬帴

## 4. 瀹夊叏绛栫暐
- conversations: 鍙備笌鑰呭弻鏂瑰彲瑙?- 澧炲己private_messages鐨勭瓥鐣?- 瀹屽杽notifications鐨勭瓥鐣?
## 5. 绱㈠紩浼樺寲
- 涓篶onversations鍒涘缓绱㈠紩
- 浼樺寲鏌ヨ鎬ц兘
*/

-- 鍒涘缓浼氳瘽琛?CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant1_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  participant2_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  last_message_at timestamptz DEFAULT now(),
  last_message_content text,
  is_pinned_by_participant1 boolean DEFAULT false,
  is_pinned_by_participant2 boolean DEFAULT false,
  is_deleted_by_participant1 boolean DEFAULT false,
  is_deleted_by_participant2 boolean DEFAULT false,
  is_activated boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CHECK (participant1_id < participant2_id)
);

-- 涓篶onversations鍒涘缓鍞竴绱㈠紩
CREATE UNIQUE INDEX IF NOT EXISTS conversations_participants_idx 
ON conversations(LEAST(participant1_id, participant2_id), GREATEST(participant1_id, participant2_id));

-- 淇敼private_messages琛?ALTER TABLE private_messages 
ADD COLUMN IF NOT EXISTS conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS image_url text,
ADD COLUMN IF NOT EXISTS emoji text;

-- 淇敼notifications琛ㄧ殑type绾︽潫
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications 
ADD CONSTRAINT notifications_type_check 
CHECK (type IN ('reply', 'like', 'dislike', 'mention', 'follow', 'friend_request', 'system', 'private_message', 'report_result'));

-- 涓簄otifications娣诲姞鏂板瓧娈?ALTER TABLE notifications 
ADD COLUMN IF NOT EXISTS title text,
ADD COLUMN IF NOT EXISTS action_url text;

-- 鍒涘缓绱㈠紩
CREATE INDEX IF NOT EXISTS conversations_participant1_idx ON conversations(participant1_id);
CREATE INDEX IF NOT EXISTS conversations_participant2_idx ON conversations(participant2_id);
CREATE INDEX IF NOT EXISTS conversations_last_message_at_idx ON conversations(last_message_at DESC);

CREATE INDEX IF NOT EXISTS private_messages_conversation_idx ON private_messages(conversation_id);

-- 鍚敤RLS
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

-- 浼氳瘽绛栫暐
CREATE POLICY "Users can view their conversations" ON conversations
  FOR SELECT USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

CREATE POLICY "Users can create conversations" ON conversations
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

CREATE POLICY "Users can update their conversations" ON conversations
  FOR UPDATE USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

CREATE POLICY "Users can delete their conversations" ON conversations
  FOR DELETE USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- 鍒涘缓鎴栨洿鏂板嚱鏁帮細鑾峰彇鎴栧垱寤轰細璇?CREATE OR REPLACE FUNCTION get_or_create_conversation(p_other_user_id uuid)
RETURNS uuid AS $$
DECLARE
  v_conversation_id uuid;
  v_participant1_id uuid;
  v_participant2_id uuid;
BEGIN
  -- 纭繚participant1_id < participant2_id
  IF auth.uid() < p_other_user_id THEN
    v_participant1_id := auth.uid();
    v_participant2_id := p_other_user_id;
  ELSE
    v_participant1_id := p_other_user_id;
    v_participant2_id := auth.uid();
  END IF;
  
  -- 鏌ユ壘鐜版湁浼氳瘽
  SELECT id INTO v_conversation_id
  FROM conversations
  WHERE participant1_id = v_participant1_id 
    AND participant2_id = v_participant2_id;
  
  -- 濡傛灉涓嶅瓨鍦紝鍒涘缓鏂颁細璇?  IF v_conversation_id IS NULL THEN
    INSERT INTO conversations (participant1_id, participant2_id)
    VALUES (v_participant1_id, v_participant2_id)
    RETURNING id INTO v_conversation_id;
  END IF;
  
  RETURN v_conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鏇存柊鍙戦€佺淇″嚱鏁?CREATE OR REPLACE FUNCTION send_private_message(
  p_receiver_id uuid, 
  p_content text,
  p_image_url text DEFAULT NULL,
  p_emoji text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  new_message_id uuid;
  v_conversation_id uuid;
  is_friend boolean;
  is_following boolean;
  restriction_count integer;
  has_reply boolean;
BEGIN
  -- 鑾峰彇鎴栧垱寤轰細璇?  v_conversation_id := get_or_create_conversation(p_receiver_id);
  
  -- 妫€鏌ユ槸鍚︽槸濂藉弸
  SELECT EXISTS (
    SELECT 1 FROM friendships 
    WHERE status = 'accepted'
      AND ((user_id = auth.uid() AND friend_id = p_receiver_id)
       OR (user_id = p_receiver_id AND friend_id = auth.uid()))
  ) INTO is_friend;
  
  -- 妫€鏌ユ槸鍚﹀凡鍏虫敞
  SELECT EXISTS (
    SELECT 1 FROM follows 
    WHERE follower_id = auth.uid() AND following_id = p_receiver_id
  ) INTO is_following;
  
  -- 濡傛灉鏄ソ鍙嬫垨宸插叧娉紝鍙互鏃犻檺鍙戦€?  IF is_friend OR is_following THEN
    -- 鎻掑叆绉佷俊
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 鏇存柊浼氳瘽
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 鍒涘缓绉佷俊閫氱煡
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '鏂扮淇?, LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN new_message_id;
  END IF;
  
  -- 妫€鏌ュ鏂规槸鍚﹀洖澶嶈繃
  SELECT EXISTS (
    SELECT 1 FROM private_messages 
    WHERE conversation_id = v_conversation_id 
      AND sender_id = p_receiver_id 
      AND receiver_id = auth.uid()
  ) INTO has_reply;
  
  -- 濡傛灉瀵规柟鍥炲杩囷紝浼氳瘽宸叉縺娲伙紝鍙互缁х画鍙戦€?  IF has_reply THEN
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 鏇存柊浼氳瘽
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 鍒涘缓绉佷俊閫氱煡
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '鏂扮淇?, LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN new_message_id;
  END IF;
  
  -- 妫€鏌ュ凡鍙戦€佹秷鎭暟
  SELECT COUNT(*) INTO restriction_count
  FROM private_messages
  WHERE conversation_id = v_conversation_id 
    AND sender_id = auth.uid() 
    AND receiver_id = p_receiver_id;
  
  -- 闈炲ソ鍙嬫湭鍥炴渶澶氬彂閫佷竴娆?  IF restriction_count >= 1 THEN
    RAISE EXCEPTION '闈炲ソ鍙?鏈叧娉ㄧ敤鎴锋湭鍥炲鍓嶅彧鑳藉彂閫佷竴娆＄淇?;
  END IF;
  
  -- 鎻掑叆绉佷俊
  INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
  VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
  RETURNING id INTO new_message_id;
  
  -- 鏇存柊浼氳瘽
  UPDATE conversations
  SET last_message_at = now(),
      last_message_content = LEFT(p_content, 100),
      updated_at = now()
  WHERE id = v_conversation_id;
  
  -- 鍒涘缓绉佷俊閫氱煡
  INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
  VALUES (p_receiver_id, 'private_message', '鏂扮淇?, LEFT(p_content, 50), auth.uid(), '/messages/inbox');
  
  RETURN new_message_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氱疆椤?鍙栨秷缃《浼氳瘽
CREATE OR REPLACE FUNCTION toggle_conversation_pin(p_conversation_id uuid)
RETURNS void AS $$
DECLARE
  v_participant1_id uuid;
  v_participant2_id uuid;
  v_current_pin_status boolean;
BEGIN
  SELECT participant1_id, participant2_id INTO v_participant1_id, v_participant2_id
  FROM conversations
  WHERE id = p_conversation_id;
  
  IF auth.uid() = v_participant1_id THEN
    SELECT is_pinned_by_participant1 INTO v_current_pin_status
    FROM conversations
    WHERE id = p_conversation_id;
    
    UPDATE conversations
    SET is_pinned_by_participant1 = NOT v_current_pin_status,
        updated_at = now()
    WHERE id = p_conversation_id;
  ELSIF auth.uid() = v_participant2_id THEN
    SELECT is_pinned_by_participant2 INTO v_current_pin_status
    FROM conversations
    WHERE id = p_conversation_id;
    
    UPDATE conversations
    SET is_pinned_by_participant2 = NOT v_current_pin_status,
        updated_at = now()
    WHERE id = p_conversation_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氬垹闄や細璇濓紙杞垹闄わ級
CREATE OR REPLACE FUNCTION delete_conversation(p_conversation_id uuid)
RETURNS void AS $$
DECLARE
  v_participant1_id uuid;
  v_participant2_id uuid;
BEGIN
  SELECT participant1_id, participant2_id INTO v_participant1_id, v_participant2_id
  FROM conversations
  WHERE id = p_conversation_id;
  
  IF auth.uid() = v_participant1_id THEN
    UPDATE conversations
    SET is_deleted_by_participant1 = true,
        updated_at = now()
    WHERE id = p_conversation_id;
  ELSIF auth.uid() = v_participant2_id THEN
    UPDATE conversations
    SET is_deleted_by_participant2 = true,
        updated_at = now()
    WHERE id = p_conversation_id;
  END IF;
  
  -- 濡傛灉鍙屾柟閮藉垹闄や簡锛岀墿鐞嗗垹闄や細璇?  DELETE FROM conversations
  WHERE id = p_conversation_id
    AND is_deleted_by_participant1 = true
    AND is_deleted_by_participant2 = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氳幏鍙栨湭璇荤淇℃暟
CREATE OR REPLACE FUNCTION get_unread_message_count()
RETURNS integer AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*) INTO unread_count
  FROM private_messages
  WHERE receiver_id = auth.uid() AND is_read = false;
  
  RETURN unread_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓鍑芥暟锛氳幏鍙栨湭璇婚€氱煡鏁帮紙鎸夌被鍨嬶級
CREATE OR REPLACE FUNCTION get_unread_notification_count_by_type(p_type text)
RETURNS integer AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*) INTO unread_count
  FROM notifications
  WHERE user_id = auth.uid() AND type = p_type AND is_read = false;
  
  RETURN unread_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓瑙﹀彂鍣細璇勮鏃跺垱寤洪€氱煡
CREATE OR REPLACE FUNCTION create_comment_notification()
RETURNS trigger AS $$
DECLARE
  v_post_user_id uuid;
  v_parent_comment_user_id uuid;
BEGIN
  -- 濡傛灉鏄竴绾ц瘎璁猴紝閫氱煡甯栧瓙浣滆€?  IF NEW.parent_comment_id IS NULL THEN
    SELECT user_id INTO v_post_user_id
    FROM forum_posts
    WHERE id = NEW.post_id;
    
    IF v_post_user_id != NEW.user_id THEN
      INSERT INTO notifications (user_id, type, title, content, related_user_id, related_post_id, related_comment_id, action_url)
      VALUES (
        v_post_user_id, 
        'reply', 
        '鏂拌瘎璁?, 
        '璇勮浜嗕綘鐨勫笘瀛?, 
        NEW.user_id, 
        NEW.post_id, 
        NEW.id,
        '/forum/' || NEW.post_id
      );
    END IF;
  ELSE
    -- 濡傛灉鏄簩绾ц瘎璁猴紝閫氱煡鐖惰瘎璁轰綔鑰?    SELECT user_id INTO v_parent_comment_user_id
    FROM forum_comments
    WHERE id = NEW.parent_comment_id;
    
    IF v_parent_comment_user_id != NEW.user_id THEN
      INSERT INTO notifications (user_id, type, title, content, related_user_id, related_post_id, related_comment_id, action_url)
      VALUES (
        v_parent_comment_user_id, 
        'reply', 
        '鏂板洖澶?, 
        '鍥炲浜嗕綘鐨勮瘎璁?, 
        NEW.user_id, 
        NEW.post_id, 
        NEW.id,
        '/forum/' || NEW.post_id
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 鍒涘缓瑙﹀彂鍣?DROP TRIGGER IF EXISTS comment_notification_trigger ON forum_comments;
CREATE TRIGGER comment_notification_trigger
AFTER INSERT ON forum_comments
FOR EACH ROW
EXECUTE FUNCTION create_comment_notification();
/*
# 淇forum_posts琛ㄧ殑content瀛楁

1. 淇敼
- 灏唂orum_posts琛ㄧ殑content瀛楁鏀逛负鍙┖
*/

ALTER TABLE forum_posts ALTER COLUMN content DROP NOT NULL;
/*
# 淇send_private_message鍑芥暟杩斿洖鍊?
## 璇存槑
淇敼send_private_message鍑芥暟锛屼娇鍏惰繑鍥瀋onversation_id鑰屼笉鏄痬essage_id锛?浠ヤ究鍓嶇鍙互鐩存帴璺宠浆鍒颁細璇濋〉闈€?
## 淇敼鍐呭
- 淇敼杩斿洖鍊肩被鍨嬭鏄?- 鍦ㄦ墍鏈塕ETURN璇彞涓繑鍥瀡_conversation_id
*/

-- 鍒犻櫎鏃у嚱鏁?DROP FUNCTION IF EXISTS send_private_message(uuid, text, text, text);
DROP FUNCTION IF EXISTS send_private_message(uuid, text);

-- 閲嶆柊鍒涘缓鍑芥暟锛岃繑鍥瀋onversation_id
CREATE OR REPLACE FUNCTION send_private_message(
  p_receiver_id uuid, 
  p_content text,
  p_image_url text DEFAULT NULL,
  p_emoji text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  new_message_id uuid;
  v_conversation_id uuid;
  is_friend boolean;
  is_following boolean;
  restriction_count integer;
  has_reply boolean;
BEGIN
  -- 鑾峰彇鎴栧垱寤轰細璇?  v_conversation_id := get_or_create_conversation(p_receiver_id);
  
  -- 妫€鏌ユ槸鍚︽槸濂藉弸
  SELECT EXISTS (
    SELECT 1 FROM friendships 
    WHERE status = 'accepted'
      AND ((user_id = auth.uid() AND friend_id = p_receiver_id)
       OR (user_id = p_receiver_id AND friend_id = auth.uid()))
  ) INTO is_friend;
  
  -- 妫€鏌ユ槸鍚﹀凡鍏虫敞
  SELECT EXISTS (
    SELECT 1 FROM follows 
    WHERE follower_id = auth.uid() AND following_id = p_receiver_id
  ) INTO is_following;
  
  -- 濡傛灉鏄ソ鍙嬫垨宸插叧娉紝鍙互鏃犻檺鍙戦€?  IF is_friend OR is_following THEN
    -- 鎻掑叆绉佷俊
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 鏇存柊浼氳瘽
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 鍒涘缓绉佷俊閫氱煡
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '鏂扮淇?, LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN v_conversation_id;
  END IF;
  
  -- 妫€鏌ュ鏂规槸鍚﹀洖澶嶈繃
  SELECT EXISTS (
    SELECT 1 FROM private_messages 
    WHERE conversation_id = v_conversation_id 
      AND sender_id = p_receiver_id 
      AND receiver_id = auth.uid()
  ) INTO has_reply;
  
  -- 濡傛灉瀵规柟鍥炲杩囷紝浼氳瘽宸叉縺娲伙紝鍙互缁х画鍙戦€?  IF has_reply THEN
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 鏇存柊浼氳瘽
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 鍒涘缓绉佷俊閫氱煡
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '鏂扮淇?, LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN v_conversation_id;
  END IF;
  
  -- 妫€鏌ュ凡鍙戦€佹秷鎭暟
  SELECT COUNT(*) INTO restriction_count
  FROM private_messages
  WHERE conversation_id = v_conversation_id 
    AND sender_id = auth.uid() 
    AND receiver_id = p_receiver_id;
  
  -- 闈炲ソ鍙嬫湭鍥炴渶澶氬彂閫佷竴娆?  IF restriction_count >= 1 THEN
    RAISE EXCEPTION '闈炲ソ鍙?鏈叧娉ㄧ敤鎴锋湭鍥炲鍓嶅彧鑳藉彂閫佷竴娆＄淇?;
  END IF;
  
  -- 鎻掑叆绉佷俊
  INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
  VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
  RETURNING id INTO new_message_id;
  
  -- 鏇存柊浼氳瘽
  UPDATE conversations
  SET last_message_at = now(),
      last_message_content = LEFT(p_content, 100),
      updated_at = now()
  WHERE id = v_conversation_id;
  
  -- 鍒涘缓绉佷俊閫氱煡
  INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
  VALUES (p_receiver_id, 'private_message', '鏂扮淇?, LEFT(p_content, 50), auth.uid(), '/messages/inbox');
  
  RETURN v_conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
/*
# 澧炲己璁哄潧鍜屼釜浜轰富椤靛姛鑳?
## 1. 鏂板瀛楁
- profiles琛細
  - cover_image (text): 涓汉涓婚〉灏侀潰鍥?  - bio (text): 涓汉绛惧悕/绠€浠?  - following_list_private (boolean): 鍏虫敞鍒楄〃鏄惁绉佸瘑

## 2. 鏂板鍑芥暟
- get_post_stats: 鑾峰彇甯栧瓙鐨勭偣璧炴暟鍜岃瘎璁烘暟
- get_user_stats: 鑾峰彇鐢ㄦ埛鐨勭粺璁℃暟鎹紙琚偣璧炴暟銆佺矇涓濇暟銆佸叧娉ㄦ暟锛?- get_user_posts: 鑾峰彇鐢ㄦ埛鍙戝竷鐨勫笘瀛愬垪琛?- search_user_posts: 鎼滅储鐢ㄦ埛鍙戝竷鐨勫笘瀛?
## 3. 绱㈠紩浼樺寲
- 涓篺orum_posts琛ㄦ坊鍔犳帓搴忕浉鍏崇储寮?*/

-- 1. 鎵╁睍profiles琛?ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS cover_image text,
ADD COLUMN IF NOT EXISTS bio text,
ADD COLUMN IF NOT EXISTS following_list_private boolean DEFAULT false;

-- 2. 鍒涘缓鑾峰彇甯栧瓙缁熻鏁版嵁鐨勫嚱鏁?CREATE OR REPLACE FUNCTION get_post_stats(post_uuid uuid)
RETURNS TABLE (
  like_count bigint,
  dislike_count bigint,
  comment_count bigint
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE((SELECT COUNT(*) FROM post_reactions WHERE post_id = post_uuid AND reaction_type = 'like'), 0) as like_count,
    COALESCE((SELECT COUNT(*) FROM post_reactions WHERE post_id = post_uuid AND reaction_type = 'dislike'), 0) as dislike_count,
    COALESCE((SELECT COUNT(*) FROM forum_comments WHERE post_id = post_uuid), 0) as comment_count;
END;
$$;

-- 3. 鍒涘缓鑾峰彇鐢ㄦ埛缁熻鏁版嵁鐨勫嚱鏁?CREATE OR REPLACE FUNCTION get_user_stats(user_uuid uuid)
RETURNS TABLE (
  total_likes bigint,
  follower_count bigint,
  following_count bigint,
  post_count bigint
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    -- 鐢ㄦ埛鎵€鏈夊笘瀛愬拰璇勮鑾峰緱鐨勭偣璧炴€绘暟
    COALESCE((
      SELECT COUNT(*) FROM post_reactions pr
      JOIN forum_posts fp ON pr.post_id = fp.id
      WHERE fp.user_id = user_uuid AND pr.reaction_type = 'like'
    ), 0) + COALESCE((
      SELECT COUNT(*) FROM comment_reactions cr
      JOIN forum_comments fc ON cr.comment_id = fc.id
      WHERE fc.user_id = user_uuid AND cr.reaction_type = 'like'
    ), 0) as total_likes,
    -- 绮変笣鏁帮紙鍏虫敞璇ョ敤鎴风殑浜烘暟锛?    COALESCE((SELECT COUNT(*) FROM follows WHERE following_id = user_uuid), 0) as follower_count,
    -- 鍏虫敞鏁帮紙璇ョ敤鎴峰叧娉ㄧ殑浜烘暟锛?    COALESCE((SELECT COUNT(*) FROM follows WHERE follower_id = user_uuid), 0) as following_count,
    -- 鍙戝笘鏁?    COALESCE((SELECT COUNT(*) FROM forum_posts WHERE user_id = user_uuid), 0) as post_count;
END;
$$;

-- 4. 鍒涘缓鑾峰彇鐢ㄦ埛甯栧瓙鍒楄〃鐨勫嚱鏁?CREATE OR REPLACE FUNCTION get_user_posts(
  user_uuid uuid,
  search_query text DEFAULT NULL,
  limit_count int DEFAULT 20,
  offset_count int DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  title text,
  content text,
  answer text,
  solution text,
  images text[],
  tags text[],
  post_id integer,
  view_count integer,
  created_at timestamptz,
  updated_at timestamptz,
  like_count bigint,
  comment_count bigint
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    fp.id,
    fp.user_id,
    fp.title,
    fp.content,
    fp.answer,
    fp.solution,
    fp.images,
    fp.tags,
    fp.post_id,
    fp.view_count,
    fp.created_at,
    fp.updated_at,
    COALESCE((SELECT COUNT(*) FROM post_reactions WHERE post_id = fp.id AND reaction_type = 'like'), 0)::bigint as like_count,
    COALESCE((SELECT COUNT(*) FROM forum_comments WHERE post_id = fp.id), 0)::bigint as comment_count
  FROM forum_posts fp
  WHERE fp.user_id = user_uuid
    AND (search_query IS NULL OR 
         fp.title ILIKE '%' || search_query || '%' OR 
         fp.content ILIKE '%' || search_query || '%')
  ORDER BY fp.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;

-- 5. 鍒涘缓绱㈠紩浠ヤ紭鍖栨煡璇㈡€ц兘
CREATE INDEX IF NOT EXISTS forum_posts_created_at_idx ON forum_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS forum_posts_user_id_idx ON forum_posts(user_id);
CREATE INDEX IF NOT EXISTS post_reactions_type_idx ON post_reactions(reaction_type);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows(following_id);
CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows(follower_id);

-- 6. 娣诲姞RLS绛栫暐
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 鍏佽鎵€鏈変汉鏌ョ湅涓汉璧勬枡
CREATE POLICY "Anyone can view profiles" ON profiles
  FOR SELECT USING (true);

-- 鐢ㄦ埛鍙互鏇存柊鑷繁鐨勮祫鏂?CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- 娉ㄩ噴锛氫互涓嬬瓥鐣ュ彲鑳藉凡瀛樺湪锛屽鏋滄姤閿欏彲浠ュ拷鐣?-- CREATE POLICY "Users can view own profile" ON profiles
--   FOR SELECT USING (auth.uid() = id);
/*
# 淇缂哄け鐨?conversation_id

## 璇存槑
涓烘棫鐨勭淇℃秷鎭ˉ鍏?conversation_id 瀛楁锛岀‘淇濇墍鏈夋秷鎭兘鍏宠仈鍒板搴旂殑浼氳瘽銆?
## 鎿嶄綔姝ラ
1. 閬嶅巻鎵€鏈?conversation_id 涓?NULL 鐨勬秷鎭?2. 鏍规嵁 sender_id 鍜?receiver_id 鏌ユ壘鎴栧垱寤哄搴旂殑浼氳瘽
3. 鏇存柊娑堟伅鐨?conversation_id

## 娉ㄦ剰浜嬮」
- 姝よ縼绉绘槸骞傜瓑鐨勶紝鍙互瀹夊叏鍦板娆℃墽琛?- 浣跨敤 LEAST/GREATEST 纭繚 participant1_id < participant2_id
*/

-- 涓烘墍鏈夌己澶?conversation_id 鐨勬秷鎭ˉ鍏呬細璇滻D
DO $$
DECLARE
  msg_record RECORD;
  v_conversation_id uuid;
  v_participant1_id uuid;
  v_participant2_id uuid;
BEGIN
  -- 閬嶅巻鎵€鏈?conversation_id 涓?NULL 鐨勬秷鎭?  FOR msg_record IN 
    SELECT id, sender_id, receiver_id 
    FROM private_messages 
    WHERE conversation_id IS NULL
  LOOP
    -- 纭繚 participant1_id < participant2_id
    IF msg_record.sender_id < msg_record.receiver_id THEN
      v_participant1_id := msg_record.sender_id;
      v_participant2_id := msg_record.receiver_id;
    ELSE
      v_participant1_id := msg_record.receiver_id;
      v_participant2_id := msg_record.sender_id;
    END IF;
    
    -- 鏌ユ壘鎴栧垱寤轰細璇?    SELECT id INTO v_conversation_id
    FROM conversations
    WHERE participant1_id = v_participant1_id 
      AND participant2_id = v_participant2_id;
    
    -- 濡傛灉浼氳瘽涓嶅瓨鍦紝鍒涘缓鏂颁細璇?    IF v_conversation_id IS NULL THEN
      INSERT INTO conversations (
        participant1_id, 
        participant2_id,
        last_message_at,
        is_activated,
        created_at,
        updated_at
      )
      VALUES (
        v_participant1_id, 
        v_participant2_id,
        now(),
        true,
        now(),
        now()
      )
      RETURNING id INTO v_conversation_id;
      
      RAISE NOTICE '鍒涘缓鏂颁細璇? % (鍙備笌鑰? %, %)', v_conversation_id, v_participant1_id, v_participant2_id;
    END IF;
    
    -- 鏇存柊娑堟伅鐨?conversation_id
    UPDATE private_messages
    SET conversation_id = v_conversation_id
    WHERE id = msg_record.id;
    
    RAISE NOTICE '鏇存柊娑堟伅 % 鐨?conversation_id 涓?%', msg_record.id, v_conversation_id;
  END LOOP;
  
  RAISE NOTICE '瀹屾垚锛氭墍鏈夋秷鎭殑 conversation_id 宸叉洿鏂?;
END $$;

-- 鏇存柊浼氳瘽鐨勬渶鍚庢秷鎭椂闂村拰鍐呭
UPDATE conversations c
SET 
  last_message_at = (
    SELECT MAX(created_at)
    FROM private_messages
    WHERE conversation_id = c.id
  ),
  last_message_content = (
    SELECT LEFT(content, 100)
    FROM private_messages
    WHERE conversation_id = c.id
    ORDER BY created_at DESC
    LIMIT 1
  ),
  updated_at = now()
WHERE EXISTS (
  SELECT 1 FROM private_messages WHERE conversation_id = c.id
);
/*
# 娣诲姞闅愮璁剧疆鍜岄€氱煡璁剧疆

## 1. 鏂板瀛楁鍒皃rofiles琛?- favorites_private (boolean): 鏀惰棌澶规槸鍚︾瀵嗭紝榛樿false锛堝叕寮€锛?- wrong_questions_private (boolean): 閿欓鏈槸鍚︾瀵嗭紝榛樿false锛堝叕寮€锛?- accept_stranger_messages (boolean): 鏄惁鎺ュ彈闈炲ソ鍙嬬淇★紝榛樿true锛堟帴鍙楋級
- notify_reply (boolean): 鏄惁鎺ユ敹鍥炲/璇勮閫氱煡锛岄粯璁rue
- notify_like (boolean): 鏄惁鎺ユ敹鐐硅禐/鐐硅俯閫氱煡锛岄粯璁rue
- notify_follow (boolean): 鏄惁鎺ユ敹鏂扮矇涓?濂藉弸閫氱煡锛岄粯璁rue
- notify_system (boolean): 鏄惁鎺ユ敹绯荤粺閫氱煡锛岄粯璁rue

## 2. 鏂板榛戝悕鍗曡〃
- blacklist琛細鐢ㄤ簬绠＄悊鐢ㄦ埛灞忚斀鐨勫叾浠栫敤鎴?
## 3. 鏂板鍨冨溇绠辩浉鍏冲瓧娈?- questions琛ㄦ坊鍔爄s_deleted瀛楁
- forum_posts琛ㄦ坊鍔爄s_deleted瀛楁
*/

-- 1. 鎵╁睍profiles琛紝娣诲姞闅愮璁剧疆鍜岄€氱煡璁剧疆
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS favorites_private boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS wrong_questions_private boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS accept_stranger_messages boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_reply boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_like boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_follow boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_system boolean DEFAULT true;

-- 2. 鍒涘缓榛戝悕鍗曡〃
CREATE TABLE IF NOT EXISTS blacklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  blocked_user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, blocked_user_id)
);

-- 3. 涓簈uestions琛ㄦ坊鍔爄s_deleted瀛楁
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS is_deleted boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 4. 涓篺orum_posts琛ㄦ坊鍔爄s_deleted瀛楁
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS is_deleted boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 5. 鍒涘缓绱㈠紩
CREATE INDEX IF NOT EXISTS blacklist_user_id_idx ON blacklist(user_id);
CREATE INDEX IF NOT EXISTS blacklist_blocked_user_id_idx ON blacklist(blocked_user_id);
CREATE INDEX IF NOT EXISTS questions_is_deleted_idx ON questions(is_deleted);
CREATE INDEX IF NOT EXISTS forum_posts_is_deleted_idx ON forum_posts(is_deleted);

-- 6. 娣诲姞RLS绛栫暐
ALTER TABLE blacklist ENABLE ROW LEVEL SECURITY;

-- 鐢ㄦ埛鍙互鏌ョ湅鑷繁鐨勯粦鍚嶅崟
CREATE POLICY "Users can view own blacklist" ON blacklist
  FOR SELECT USING (auth.uid() = user_id);

-- 鐢ㄦ埛鍙互娣诲姞鍒拌嚜宸辩殑榛戝悕鍗?CREATE POLICY "Users can add to own blacklist" ON blacklist
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 鐢ㄦ埛鍙互浠庤嚜宸辩殑榛戝悕鍗曚腑鍒犻櫎
CREATE POLICY "Users can remove from own blacklist" ON blacklist
  FOR DELETE USING (auth.uid() = user_id);

-- 7. 鍒涘缓鑾峰彇榛戝悕鍗曞垪琛ㄧ殑鍑芥暟
CREATE OR REPLACE FUNCTION get_blacklist(user_uuid uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  blocked_user_id uuid,
  reason text,
  created_at timestamptz,
  blocked_user_nickname text,
  blocked_user_avatar_url text
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    b.id,
    b.user_id,
    b.blocked_user_id,
    b.reason,
    b.created_at,
    p.nickname,
    p.avatar_url
  FROM blacklist b
  JOIN profiles p ON b.blocked_user_id = p.id
  WHERE b.user_id = user_uuid
  ORDER BY b.created_at DESC;
END;
$$;

-- 8. 鍒涘缓妫€鏌ユ槸鍚﹁鎷夐粦鐨勫嚱鏁?CREATE OR REPLACE FUNCTION is_blocked(checker_id uuid, target_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM blacklist 
    WHERE user_id = target_id AND blocked_user_id = checker_id
  );
END;
$$;

-- 9. 鏇存柊鐜版湁鏌ヨ锛岃繃婊ゅ凡鍒犻櫎鐨勫唴瀹?-- 娉ㄦ剰锛氳繖涓嶄細褰卞搷鐜版湁鐨勬煡璇紝鍙槸涓轰簡纭繚鏂版煡璇㈣兘姝ｇ‘杩囨护宸插垹闄ゅ唴瀹?
/*
# 鍒涘缓澶村儚瀛樺偍妗?
## 1. 鍒涘缓瀛樺偍妗?- 鍒涘缓鍚嶄负 app-6x826ywhcwe9_avatars 鐨勫瓨鍌ㄦ《
- 璁剧疆涓哄叕寮€璁块棶
- 鏂囦欢澶у皬闄愬埗涓?MB

## 2. 瀛樺偍绛栫暐
- 鍏佽鎵€鏈夎璇佺敤鎴蜂笂浼犲ご鍍?- 鍏佽鎵€鏈変汉鏌ョ湅澶村儚
*/

-- 1. 鍒涘缓瀛樺偍妗?INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-6x826ywhcwe9_avatars',
  'app-6x826ywhcwe9_avatars',
  true,
  1048576,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 2. 鍒犻櫎鍙兘瀛樺湪鐨勬棫绛栫暐
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own avatars" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view avatars" ON storage.objects;

-- 3. 鍏佽鎵€鏈夎璇佺敤鎴蜂笂浼犲ご鍍?CREATE POLICY "Authenticated users can upload avatars"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'app-6x826ywhcwe9_avatars');

-- 4. 鍏佽鎵€鏈夎璇佺敤鎴锋洿鏂拌嚜宸辩殑澶村儚
CREATE POLICY "Users can update own avatars"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'app-6x826ywhcwe9_avatars');

-- 5. 鍏佽鎵€鏈夎璇佺敤鎴峰垹闄よ嚜宸辩殑澶村儚
CREATE POLICY "Users can delete own avatars"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'app-6x826ywhcwe9_avatars');

-- 6. 鍏佽鎵€鏈変汉鏌ョ湅澶村儚锛堝洜涓篵ucket鏄痯ublic鐨勶紝杩欎釜绛栫暐涓昏鏄负浜嗘槑纭潈闄愶級
CREATE POLICY "Anyone can view avatars"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'app-6x826ywhcwe9_avatars');
/*
# 寮哄埗鍗曚竴Master鏉冮檺绾︽潫

## 1. 鍔熻兘璇存槑
鏈縼绉绘枃浠跺疄鐜扮郴缁熶腑鍙兘瀛樺湪涓€浣峂aster鐨勭害鏉燂紝纭繚鏉冮檺绠＄悊鐨勫敮涓€鎬у拰瀹夊叏鎬с€?
## 2. 瀹炵幇鍐呭

### 2.1 鍒涘缓鍞竴绱㈠紩
- 鍦╬rofiles琛ㄤ笂鍒涘缓閮ㄥ垎鍞竴绱㈠紩
- 浠呭role='master'鐨勮褰曠敓鏁?- 纭繚鏁版嵁搴撳眰闈㈠彧鑳藉瓨鍦ㄤ竴涓狹aster

### 2.2 鍒涘缓瑙﹀彂鍣ㄥ嚱鏁?- 鍒涘缓妫€鏌ュ嚱鏁皃revent_master_role_change
- 闃叉灏嗙幇鏈塎aster闄嶇骇
- 闃叉鍒涘缓澶氫釜Master
- 鍏佽Master鑷繁淇敼鍏朵粬瀛楁锛堜絾涓嶈兘淇敼role锛?
### 2.3 鍒涘缓瑙﹀彂鍣?- 鍦↖NSERT鍜孶PDATE鎿嶄綔鍓嶈Е鍙?- 鑷姩妫€鏌aster瑙掕壊鐨勫敮涓€鎬?- 闃绘杩濆弽瑙勫垯鐨勬搷浣?
## 3. 瀹夊叏瑙勫垯
- 绯荤粺涓彧鑳藉瓨鍦ㄤ竴浣峂aster
- 涓嶈兘灏哅aster闄嶇骇涓哄叾浠栬鑹?- 涓嶈兘灏嗗叾浠栫敤鎴峰崌绾т负Master锛堝鏋滃凡瀛樺湪Master锛?- Master鍙互淇敼鑷繁鐨勫叾浠栦俊鎭紝浣嗕笉鑳戒慨鏀箁ole瀛楁

## 4. 娉ㄦ剰浜嬮」
- 姝ょ害鏉熷湪鏁版嵁搴撳眰闈㈠己鍒舵墽琛?- 鍗充娇缁曡繃鍓嶇楠岃瘉锛屾暟鎹簱涔熶細鎷掔粷杩濊鎿嶄綔
- 纭繚鏁版嵁涓€鑷存€у拰鏉冮檺瀹夊叏鎬?*/

-- 鍒涘缓閮ㄥ垎鍞竴绱㈠紩锛岀‘淇濆彧鑳芥湁涓€涓狹aster
-- 閮ㄥ垎绱㈠紩鍙role='master'鐨勮褰曠敓鏁?CREATE UNIQUE INDEX IF NOT EXISTS profiles_single_master_idx 
ON profiles (role) 
WHERE role = 'master';

-- 鍒涘缓瑙﹀彂鍣ㄥ嚱鏁帮紝闃叉Master瑙掕壊琚慨鏀规垨鍒涘缓澶氫釜Master
CREATE OR REPLACE FUNCTION prevent_master_role_change()
RETURNS TRIGGER AS $$
DECLARE
  existing_master_count INTEGER;
  old_role user_role;
BEGIN
  -- 瀵逛簬UPDATE鎿嶄綔锛屾鏌ユ槸鍚﹁瘯鍥句慨鏀筂aster鐨勮鑹?  IF TG_OP = 'UPDATE' THEN
    -- 鑾峰彇鏃х殑瑙掕壊
    old_role := OLD.role;
    
    -- 濡傛灉鍘熸潵鏄疢aster锛屼笉鍏佽淇敼瑙掕壊
    IF old_role = 'master' AND NEW.role != 'master' THEN
      RAISE EXCEPTION '涓嶈兘灏哅aster闄嶇骇涓哄叾浠栬鑹?;
    END IF;
    
    -- 濡傛灉璇曞浘灏嗗叾浠栬鑹叉敼涓篗aster锛屾鏌ユ槸鍚﹀凡瀛樺湪Master
    IF old_role != 'master' AND NEW.role = 'master' THEN
      SELECT COUNT(*) INTO existing_master_count
      FROM profiles
      WHERE role = 'master' AND id != NEW.id;
      
      IF existing_master_count > 0 THEN
        RAISE EXCEPTION '绯荤粺鍙兘瀛樺湪涓€浣峂aster锛屼笉鑳藉皢鍏朵粬鐢ㄦ埛璁剧疆涓篗aster';
      END IF;
    END IF;
  END IF;
  
  -- 瀵逛簬INSERT鎿嶄綔锛屾鏌ユ槸鍚﹁瘯鍥惧垱寤烘柊鐨凪aster
  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'master' THEN
      SELECT COUNT(*) INTO existing_master_count
      FROM profiles
      WHERE role = 'master';
      
      IF existing_master_count > 0 THEN
        RAISE EXCEPTION '绯荤粺鍙兘瀛樺湪涓€浣峂aster锛屼笉鑳藉垱寤烘柊鐨凪aster璐︽埛';
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 鍒涘缓瑙﹀彂鍣?DROP TRIGGER IF EXISTS enforce_single_master ON profiles;
CREATE TRIGGER enforce_single_master
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION prevent_master_role_change();

-- 娣诲姞娉ㄩ噴
COMMENT ON INDEX profiles_single_master_idx IS '纭繚绯荤粺涓彧鑳藉瓨鍦ㄤ竴涓狹aster瑙掕壊';
COMMENT ON FUNCTION prevent_master_role_change() IS '闃叉Master瑙掕壊琚慨鏀规垨鍒涘缓澶氫釜Master';
/*
# 娣诲姞鏄电О瀛楁鍒皃rofiles琛?
## 1. 鏂板瀛楁
- `nickname` (text, nullable): 鐢ㄦ埛鏄电О锛屾敮鎸佷腑鏂囥€佽嫳鏂囥€佹暟瀛椼€佺壒娈婂瓧绗?
## 2. 璇存槑
- 鏂扮敤鎴锋敞鍐屾椂鏄电О涓虹┖锛岄渶瑕佸湪寮曞娴佺▼涓缃?- 鐢ㄦ埛鍙互璺宠繃鏄电О璁剧疆锛岀郴缁熶細鑷姩鐢熸垚榛樿鏄电О
- 鏄电О鍙互鍦ㄤ釜浜轰腑蹇冮殢鏃朵慨鏀?
*/

-- 娣诲姞鏄电О瀛楁
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nickname text;

-- 涓虹幇鏈夌敤鎴风敓鎴愰粯璁ゆ樀绉帮紙濡傛灉鏄电О涓虹┖锛?UPDATE profiles 
SET nickname = '鐢ㄦ埛' || substring(id::text from 1 for 8)
WHERE nickname IS NULL;
/*
# 娣诲姞澶氭€濊矾鏀寔

1. 淇敼琛ㄧ粨鏋?- 鍦?`questions` 琛ㄤ腑娣诲姞 `solutions` 瀛楁锛坖sonb绫诲瀷锛?- 鐢ㄤ簬瀛樺偍澶氫釜瑙ｉ鎬濊矾锛屾瘡涓€濊矾鍖呭惈answer鍜宲rocess

2. 瀛楁璇存槑
- `solutions`: jsonb鏁扮粍锛屾牸寮忎负 [{"answer": "绛旀", "process": "瑙ｉ杩囩▼"}]
- 鍏佽涓簄ull锛岃〃绀烘病鏈夊鎬濊矾鎴栧彧鏈夊崟涓€瑙ｇ瓟

3. 娉ㄦ剰浜嬮」
- 涓嶅奖鍝嶇幇鏈夋暟鎹?- 鍚戝悗鍏煎锛岀幇鏈夐鐩殑solutions瀛楁涓簄ull
*/

ALTER TABLE questions
ADD COLUMN IF NOT EXISTS solutions jsonb DEFAULT NULL;
/*
# 娣诲姞澶氭€濊矾鍔熻兘璁剧疆

1. 淇敼琛?- `profiles`
  - 娣诲姞 `enable_multi_solutions` (boolean, default: true) - 鏄惁鍚敤澶氭€濊矾鍔熻兘

2. 璇存槑
- 鐢ㄦ埛鍙互鍦ㄨ缃腑閫夋嫨鏄惁浣跨敤澶氭€濊矾鍔熻兘
- 榛樿寮€鍚负true
- 濡傛灉璁剧疆涓篺alse锛屽垯瑙ｉ鐣岄潰涓嶆樉绀烘€濊矾鍒囨崲鎸夐挳
*/

-- 娣诲姞澶氭€濊矾鍔熻兘寮€鍏冲瓧娈?ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS enable_multi_solutions boolean DEFAULT true NOT NULL;

-- 涓虹幇鏈夌敤鎴疯缃粯璁ゅ€?UPDATE profiles SET enable_multi_solutions = true WHERE enable_multi_solutions IS NULL;
/*
# 淇敼榛樿鐢ㄦ埛瑙掕壊涓虹鐞嗗憳

1. 淇敼鍐呭
   - 灏?profiles 琛ㄧ殑 role 瀛楁榛樿鍊间粠 'user' 鏀逛负 'admin'
   - 杩欐牱鏂版敞鍐岀殑鐢ㄦ埛榛樿灏辨槸绠＄悊鍛樿韩浠?
2. 娉ㄦ剰浜嬮」
   - 姝や慨鏀瑰彧褰卞搷鏂版敞鍐岀殑鐢ㄦ埛
   - 宸插瓨鍦ㄧ殑鐢ㄦ埛瑙掕壊涓嶄細鏀瑰彉
*/

-- 淇敼 profiles 琛ㄧ殑 role 瀛楁榛樿鍊?ALTER TABLE profiles 
ALTER COLUMN role SET DEFAULT 'admin'::user_role;
/*
# 淇 handle_new_user 瑙﹀彂鍣ㄥ嚱鏁扮殑榛樿瑙掕壊

1. 闂
   - 瑙﹀彂鍣ㄥ嚱鏁?handle_new_user 涓‖缂栫爜浜?'user' 瑙掕壊
   - 瀵艰嚧鏂版敞鍐岀敤鎴峰缁堟槸鏅€氱敤鎴凤紝鑰屼笉鏄鐞嗗憳

2. 淇敼鍐呭
   - 灏嗚Е鍙戝櫒鍑芥暟涓殑榛樿瑙掕壊浠?'user' 鏀逛负 'admin'
   - 绗竴涓敤鎴蜂緷鐒舵槸 'master'
   - 鍚庣画鐢ㄦ埛閮芥槸 'admin'

3. 娉ㄦ剰浜嬮」
   - 姝や慨鏀瑰彧褰卞搷鏂版敞鍐岀殑鐢ㄦ埛
   - 宸插瓨鍦ㄧ殑鐢ㄦ埛瑙掕壊涓嶄細鏀瑰彉
*/

-- 淇敼 handle_new_user 瑙﹀彂鍣ㄥ嚱鏁?CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  IF OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL THEN
    SELECT COUNT(*) INTO user_count FROM profiles;
    INSERT INTO profiles (id, phone, email, role)
    VALUES (
      NEW.id,
      NEW.phone,
      NEW.email,
      CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
    );
  END IF;
  RETURN NEW;
END;
$$;
