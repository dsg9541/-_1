// 敏感词库 - 包含常见的敏感词汇
const SENSITIVE_WORDS = [
  // 政治敏感词
  '法轮功', '六四', '天安门事件', '达赖', '台独', '藏独', '疆独', '港独',
  '反华', '民运', '异议人士', '维权', '游行', '示威', '暴动', '政变',
  
  // 色情低俗词汇
  '色情', '淫秽', '黄色', '裸体', '性交', '做爱', '强奸', '轮奸',
  '嫖娼', '卖淫', '援交', '包养', '一夜情', '约炮',
  
  // 暴力词汇
  '杀人', '谋杀', '自杀', '爆炸', '恐怖', '暴力', '血腥', '虐待',
  '枪支', '炸弹', '毒品', '海洛因', '冰毒', '大麻', '摇头丸',
  
  // 赌博词汇
  '赌博', '赌场', '赌钱', '博彩', '六合彩', '时时彩', '赛车',
  '百家乐', '21点', '轮盘', '老虎机', '赌球',
  
  // 广告词汇
  '代开发票', '办证', '刻章', '假证', '假币', '走私', '贩卖',
  '代孕', '供卵', '代考', '枪手', '论文代写',
  
  // 诈骗词汇
  '诈骗', '骗子', '传销', '非法集资', '庞氏骗局', '洗钱', '黑客',
  '盗号', '木马', '病毒', '钓鱼网站',
  
  // 其他敏感词
  '邪教', '迷信', '算命', '风水', '占卜', '巫术',
];

// 敏感词变体映射（处理常见的规避方式）
const VARIANT_MAP: Record<string, string[]> = {
  '法轮功': ['法*轮*功', 'fa轮功', 'flg', 'f l g'],
  '六四': ['6四', '六4', '6.4', '64事件'],
  '色情': ['色*情', 'se情', 's情'],
  '赌博': ['赌*博', 'du博', 'd博'],
};

/**
 * 检测文本中是否包含敏感词
 * @param text 要检测的文本
 * @returns 如果包含敏感词返回true，否则返回false
 */
export function containsSensitiveWords(text: string): boolean {
  if (!text) return false;
  
  const normalizedText = text.toLowerCase().replace(/\s+/g, '');
  
  // 检查基础敏感词
  for (const word of SENSITIVE_WORDS) {
    if (normalizedText.includes(word.toLowerCase())) {
      return true;
    }
  }
  
  // 检查敏感词变体
  for (const [original, variants] of Object.entries(VARIANT_MAP)) {
    for (const variant of variants) {
      const pattern = variant.replace(/\*/g, '.*');
      const regex = new RegExp(pattern, 'i');
      if (regex.test(normalizedText)) {
        return true;
      }
    }
  }
  
  return false;
}

/**
 * 查找文本中的敏感词
 * @param text 要检测的文本
 * @returns 返回找到的敏感词数组
 */
export function findSensitiveWords(text: string): string[] {
  if (!text) return [];
  
  const found: string[] = [];
  const normalizedText = text.toLowerCase().replace(/\s+/g, '');
  
  // 检查基础敏感词
  for (const word of SENSITIVE_WORDS) {
    if (normalizedText.includes(word.toLowerCase())) {
      found.push(word);
    }
  }
  
  // 检查敏感词变体
  for (const [original, variants] of Object.entries(VARIANT_MAP)) {
    for (const variant of variants) {
      const pattern = variant.replace(/\*/g, '.*');
      const regex = new RegExp(pattern, 'i');
      if (regex.test(normalizedText)) {
        found.push(original);
        break;
      }
    }
  }
  
  return [...new Set(found)]; // 去重
}

/**
 * 替换文本中的敏感词为星号
 * @param text 要处理的文本
 * @returns 替换后的文本
 */
export function maskSensitiveWords(text: string): string {
  if (!text) return text;
  
  let maskedText = text;
  
  // 替换基础敏感词
  for (const word of SENSITIVE_WORDS) {
    const regex = new RegExp(word, 'gi');
    maskedText = maskedText.replace(regex, '*'.repeat(word.length));
  }
  
  return maskedText;
}
