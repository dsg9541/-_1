/**
 * 将LaTeX公式转换为人类可读的文字描述
 */
export function latexToText(text: string): string {
  if (!text) return text;

  let result = text;

  // 移除LaTeX块级公式标记
  result = result.replace(/\$\$(.*?)\$\$/g, (_, formula) => {
    return convertLatexFormula(formula);
  });

  // 移除LaTeX行内公式标记
  result = result.replace(/\$(.*?)\$/g, (_, formula) => {
    return convertLatexFormula(formula);
  });

  // 移除LaTeX环境标记
  result = result.replace(/\\begin\{.*?\}(.*?)\\end\{.*?\}/gs, '$1');

  return result;
}

/**
 * 转换LaTeX公式为文字描述
 */
function convertLatexFormula(formula: string): string {
  let result = formula;

  // 分数
  result = result.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1/$2)');
  
  // 上标
  result = result.replace(/\^(\{[^}]+\}|\w)/g, (_, exp) => {
    const cleanExp = exp.replace(/[{}]/g, '');
    return `^${cleanExp}`;
  });
  
  // 下标
  result = result.replace(/_(\{[^}]+\}|\w)/g, (_, sub) => {
    const cleanSub = sub.replace(/[{}]/g, '');
    return `_${cleanSub}`;
  });

  // 根号
  result = result.replace(/\\sqrt\{([^}]+)\}/g, '√($1)');
  result = result.replace(/\\sqrt\[([^\]]+)\]\{([^}]+)\}/g, '$1√($2)');

  // 求和
  result = result.replace(/\\sum/g, 'Σ');
  
  // 积分
  result = result.replace(/\\int/g, '∫');
  
  // 极限
  result = result.replace(/\\lim/g, 'lim');
  
  // 希腊字母
  const greekLetters: { [key: string]: string } = {
    'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'delta': 'δ',
    'epsilon': 'ε', 'zeta': 'ζ', 'eta': 'η', 'theta': 'θ',
    'iota': 'ι', 'kappa': 'κ', 'lambda': 'λ', 'mu': 'μ',
    'nu': 'ν', 'xi': 'ξ', 'pi': 'π', 'rho': 'ρ',
    'sigma': 'σ', 'tau': 'τ', 'upsilon': 'υ', 'phi': 'φ',
    'chi': 'χ', 'psi': 'ψ', 'omega': 'ω',
    'Alpha': 'Α', 'Beta': 'Β', 'Gamma': 'Γ', 'Delta': 'Δ',
    'Epsilon': 'Ε', 'Zeta': 'Ζ', 'Eta': 'Η', 'Theta': 'Θ',
    'Iota': 'Ι', 'Kappa': 'Κ', 'Lambda': 'Λ', 'Mu': 'Μ',
    'Nu': 'Ν', 'Xi': 'Ξ', 'Pi': 'Π', 'Rho': 'Ρ',
    'Sigma': 'Σ', 'Tau': 'Τ', 'Upsilon': 'Υ', 'Phi': 'Φ',
    'Chi': 'Χ', 'Psi': 'Ψ', 'Omega': 'Ω'
  };

  Object.entries(greekLetters).forEach(([latex, symbol]) => {
    result = result.replace(new RegExp(`\\\\${latex}\\b`, 'g'), symbol);
  });

  // 数学运算符
  result = result.replace(/\\times/g, '×');
  result = result.replace(/\\div/g, '÷');
  result = result.replace(/\\pm/g, '±');
  result = result.replace(/\\mp/g, '∓');
  result = result.replace(/\\cdot/g, '·');
  result = result.replace(/\\leq/g, '≤');
  result = result.replace(/\\geq/g, '≥');
  result = result.replace(/\\neq/g, '≠');
  result = result.replace(/\\approx/g, '≈');
  result = result.replace(/\\equiv/g, '≡');
  result = result.replace(/\\infty/g, '∞');
  result = result.replace(/\\partial/g, '∂');
  result = result.replace(/\\nabla/g, '∇');
  result = result.replace(/\\in/g, '∈');
  result = result.replace(/\\notin/g, '∉');
  result = result.replace(/\\subset/g, '⊂');
  result = result.replace(/\\supset/g, '⊃');
  result = result.replace(/\\cup/g, '∪');
  result = result.replace(/\\cap/g, '∩');
  result = result.replace(/\\emptyset/g, '∅');
  result = result.replace(/\\forall/g, '∀');
  result = result.replace(/\\exists/g, '∃');
  result = result.replace(/\\neg/g, '¬');
  result = result.replace(/\\land/g, '∧');
  result = result.replace(/\\lor/g, '∨');
  result = result.replace(/\\rightarrow/g, '→');
  result = result.replace(/\\leftarrow/g, '←');
  result = result.replace(/\\Rightarrow/g, '⇒');
  result = result.replace(/\\Leftarrow/g, '⇐');
  result = result.replace(/\\leftrightarrow/g, '↔');
  result = result.replace(/\\Leftrightarrow/g, '⇔');

  // 移除其他LaTeX命令
  result = result.replace(/\\[a-zA-Z]+/g, '');
  
  // 移除多余的花括号
  result = result.replace(/[{}]/g, '');
  
  // 清理多余空格
  result = result.replace(/\s+/g, ' ').trim();

  return result;
}
