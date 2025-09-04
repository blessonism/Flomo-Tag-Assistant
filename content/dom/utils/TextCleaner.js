/**
 * 文本清理工具
 * 负责识别UI元素文本和清理标签文本
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.TextCleaner = class TextCleaner {
  /**
   * 检查是否为UI元素文本
   * @param {string} text - 要检查的文本
   * @returns {boolean} 是否为UI元素文本
   */
  static isUIElement(text) {
    if (!text || typeof text !== 'string') {
      return false;
    }

    const uiPatterns = [
      /^(取消置顶|编辑标签|图标|仅移除标签|删除标签|删除笔记|和笔记)/,
      /\d+(取消置顶|编辑标签|图标|仅移除标签|删除标签|删除笔记|和笔记)/,
      /(👥|💬|📃|✨|🙋‍♂️|🧠|💼|📷)\d+/,
      /^(确定|取消|保存|删除|编辑|添加)$/,
      /^(全部|所有|选择|清空)$/
    ];

    return uiPatterns.some(pattern => pattern.test(text));
  }

  /**
   * 清理标签文本，移除多余的数字和字符 - 支持层级标签
   * @param {string} tagText - 原始标签文本
   * @returns {string} 清理后的标签文本
   */
  static cleanTagText(tagText) {
    if (!tagText || typeof tagText !== 'string') {
      return '';
    }

    // 🔧 对于层级标签，需要特殊处理
    if (tagText.includes('/')) {
      // 分别清理每个层级，然后重新组合
      const parts = tagText.split('/');
      const cleanedParts = parts.map(part => {
        return part
          .trim()
          .replace(/^#+/, '')        // 移除开头的#号
          .replace(/^(👥|💬|📃|✨|🙋‍♂️|🧠|💼|📷)+\s*/, '') // 移除前置emoji
          .replace(/\(\d+\)$/, '')   // 移除末尾的 (数字)
          .replace(/\s+\d+$/, '')    // 移除末尾的 空格+数字
          .replace(/^\d+\s+/, '')    // 移除开头的 数字+空格
          .replace(/(取消置顶|编辑标签|图标|仅移除标签|删除标签|删除笔记|和笔记).*$/, '') // 移除UI操作文本
          .replace(/\s{2,}/g, ' ')   // 将多个空格替换为单个空格
          .trim();
      }).filter(part => part.length > 0); // 过滤空的层级

      return cleanedParts.join('/');
    }

    // 对于普通标签，使用原有的清理逻辑
    return tagText
      .trim()                    // 移除首尾空格
      .replace(/^#+/, '')        // 移除开头的#号
      // 移除常见的前置emoji装饰（flomo侧边栏图标等，不属于标签名）
      .replace(/^(👥|💬|📃|✨|🙋‍♂️|🧠|💼|📷)+\s*/, '')
      .replace(/\(\d+\)$/, '')   // 移除末尾的 (数字)
      .replace(/\s+\d+$/, '')    // 移除末尾的 空格+数字
      .replace(/^\d+\s+/, '')    // 移除开头的 数字+空格
      .replace(/\d+$/, '')       // 移除纯数字后缀
      .replace(/\d+[^a-zA-Z\u4e00-\u9fa5]*$/, '')  // 移除末尾的数字和特殊符号组合
      .replace(/(取消置顶|编辑标签|图标|仅移除标签|删除标签|删除笔记|和笔记).*$/, '') // 移除UI操作文本
      .replace(/\d+(👥|💬|📃|✨|🙋‍♂️|🧠|💼|📷)/, '$1') // 移除emoji前的数字
      .replace(/\s{2,}/g, ' ')   // 将多个空格替换为单个空格
      .trim();                   // 再次清理首尾空格
  }

  /**
   * 🔧 提取标签的核心语义（移除emoji前缀）
   * @param {string} tagText - 标签文本
   * @returns {string} 核心语义文本
   */
  static extractTagCore(tagText) {
    if (!tagText || typeof tagText !== 'string') {
      return '';
    }

    // 移除emoji前缀，保留核心语义
    return tagText
      .trim()
      .replace(/^#+/, '')        // 移除#号
      // 移除开头的emoji（但保留核心内容）
      .replace(/^[\u{1F300}-\u{1F9FF}]+/u, '')
      .replace(/^[\u{2600}-\u{26FF}]+/u, '')
      .replace(/^[\u{2700}-\u{27BF}]+/u, '')
      .trim();
  }

  /**
   * 🔧 检查两个标签是否为emoji变体（语义相同）
   * @param {string} tag1 - 标签1
   * @param {string} tag2 - 标签2
   * @returns {boolean} 是否为emoji变体
   */
  static areEmojiVariants(tag1, tag2) {
    if (!tag1 || !tag2) return false;

    const core1 = this.extractTagCore(tag1);
    const core2 = this.extractTagCore(tag2);

    // 如果核心语义相同，则认为是emoji变体
    return core1.length > 0 && core1 === core2;
  }

  /**
   * 🔧 获取标签的规范化形式（用于去重）
   * @param {string} tagText - 标签文本
   * @returns {string} 规范化标签
   */
  static normalizeTagForDeduplication(tagText) {
    const core = this.extractTagCore(tagText);
    return core.toLowerCase().trim();
  }

  /**
   * 批量清理标签文本
   * @param {string[]} tags - 标签数组
   * @returns {string[]} 清理后的标签数组
   */
  static cleanTags(tags) {
    if (!Array.isArray(tags)) {
      return [];
    }

    return tags
      .map(tag => this.cleanTagText(tag))
      .filter(tag => tag.length > 0)
      .filter(tag => !this.isUIElement(tag));
  }

  /**
   * 验证标签文本是否有效
   * @param {string} tagText - 标签文本
   * @returns {boolean} 是否为有效标签
   */
  static isValidTag(tagText) {
    if (!tagText || typeof tagText !== 'string') {
      return false;
    }

    const cleaned = this.cleanTagText(tagText);
    return cleaned.length > 0 && !this.isUIElement(cleaned);
  }
};
