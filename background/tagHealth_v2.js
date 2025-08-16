/**
 * 标签健康度评估器 (MVP, clean)
 * - 无控制字符正则；O(n) 本地计算
 */

class TagHealth { // eslint-disable-line no-unused-vars
  static computeHealth(tags = [], options = {}) {
    const started = Date.now();
    const arr = Array.isArray(tags) ? tags.map(t => (t || '').toString()).filter(Boolean) : [];
    const metrics = this.computeBasicMetrics(arr);
    const issues = this.generateIssues(metrics, options);
    const score = this.computeScore(metrics, issues);
    return { score: Math.round(score), metrics, issues, computedAt: Date.now(), elapsedMs: Date.now() - started };
  }

  static computeBasicMetrics(tags) {
    const total = tags.length;
    const normalized = tags.map(t => this.normalizeTag(t));
    const unique = new Set(normalized).size;
    let sumLen = 0, sumLenSq = 0;
    let chinese = 0, english = 0, numbers = 0, symbols = 0;

    for (const t of tags) {
      const len = t.length; sumLen += len; sumLenSq += len * len;
      for (let i = 0; i < t.length; i++) {
        const code = t.charCodeAt(i); if (code <= 31) continue; // 控制字符忽略
        const ch = t[i];
        if (code <= 0x7F && /[a-zA-Z]/.test(ch)) english++;
        else if (/[\u4e00-\u9fff]/.test(ch)) chinese++;
        else if (/[0-9]/.test(ch)) numbers++;
        else if (/\s/.test(ch)) { /* 空白视为中性 */ }
        else symbols++;
      }
    }

    const avgLen = total ? (sumLen / total) : 0;
    const varLen = total ? Math.max(0, (sumLenSq / total) - avgLen * avgLen) : 0;
    const stdLen = Math.sqrt(varLen);

    const totalChars = chinese + english + numbers + symbols;
    const exactDupRatio = total ? (1 - (unique / total)) : 0;

    return {
      totalTags: total,
      uniqueTags: unique,
      exactDupRatio: +exactDupRatio.toFixed(4),
      avgLen: +avgLen.toFixed(2),
      stdLen: +stdLen.toFixed(2),
      symbolRatio: totalChars ? +(symbols / totalChars).toFixed(4) : 0,
    };
  }

  static computeScore(m, issues) {
    const targetAvgLen = { min: 2, max: 24 };
    const pDup = Math.min(1, m.exactDupRatio / 0.10);
    const pLen = (m.avgLen < targetAvgLen.min) ? Math.min(1, (targetAvgLen.min - m.avgLen) / targetAvgLen.min)
      : (m.avgLen > targetAvgLen.max) ? Math.min(1, (m.avgLen - targetAvgLen.max) / targetAvgLen.max) : 0;
    const pSym = Math.min(1, m.symbolRatio / 0.08);
    const penalty = (pDup * 0.45) + (pLen * 0.20) + (pSym * 0.20) + (this.issuePenalty(issues) * 0.15);
    const score = 100 * (1 - Math.min(1, penalty));
    return Math.max(0, Math.min(100, score));
  }

  static issuePenalty(issues) {
    if (!Array.isArray(issues) || !issues.length) return 0; let s = 0;
    for (const it of issues) { if (it.severity === 'high') s += 0.15; else if (it.severity === 'medium') s += 0.07; else s += 0.03; }
    return Math.min(1, s);
  }

  static generateIssues(m, _options) {
    const issues = [];
    if (m.exactDupRatio >= 0.05) issues.push({ id: 'dup_exact', title: '存在精确重复标签', detail: `约 ${(m.exactDupRatio * 100).toFixed(1)}% 标签为重复（仅大小写/空格差异）`, suggestion: '优先合并精确重复项（保留常用/简短形式）', severity: m.exactDupRatio >= 0.15 ? 'high' : 'medium' });
    if (m.avgLen < 2 || m.avgLen > 24) issues.push({ id: 'length_out_of_range', title: '标签平均长度偏离合理区间', detail: `当前平均长度 ${m.avgLen}，建议在 2-24 之间`, suggestion: m.avgLen > 24 ? '拆分过长标签或简化表达' : '使用更具语义的标签名', severity: 'medium' });
    if (m.symbolRatio > 0.08) issues.push({ id: 'symbol_high', title: '符号占比较高', detail: `符号占比 ${(m.symbolRatio*100).toFixed(1)}%`, suggestion: '减少非中英文与数字的符号，统一命名风格', severity: m.symbolRatio > 0.15 ? 'high' : 'medium' });
    if (m.stdLen > 12) issues.push({ id: 'length_variance_high', title: '长度分布离散较大', detail: `标准差 ${m.stdLen} 偏高`, suggestion: '统一命名规范，避免过短/过长极端标签', severity: 'low' });
    return issues;
  }

  static normalizeTag(tag) { return (tag || '').toLowerCase().trim().replace(/\s+/g, ' ').replace(/[^\w\u4e00-\u9fff\s]/g, ''); }
}

console.log('TagHealth 已加载 (clean)');

