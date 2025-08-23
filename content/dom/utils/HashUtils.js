/**
 * 哈希工具类
 * 负责生成笔记ID和内容哈希
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.HashUtils = class HashUtils {
  /**
   * 生成简单哈希
   * @param {string} str - 要哈希的字符串
   * @returns {string} 哈希值（36进制）
   */
  static generateHash(str) {
    if (!str || typeof str !== 'string') {
      return '0';
    }

    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * 生成笔记唯一ID
   * @param {Element} noteElement - 笔记元素
   * @returns {string} 笔记唯一ID
   */
  static generateNoteId(noteElement) {
    if (!noteElement) {
      return this.generateHash(Date.now().toString());
    }

    // 优先使用元素的ID或data属性
    const elementId = noteElement.id ||
                     noteElement.getAttribute('data-id') ||
                     noteElement.getAttribute('data-memo-id') ||
                     noteElement.getAttribute('data-slug');

    if (elementId) {
      return elementId;
    }

    // 使用位置和内容生成哈希
    const content = noteElement.textContent || '';
    const position = noteElement.parentNode ? 
      Array.from(noteElement.parentNode.children).indexOf(noteElement) : 0;

    return this.generateHash(`${content.substring(0, 100)}_${position}`);
  }

  /**
   * 生成内容哈希（用于去重）
   * @param {string} content - 内容文本
   * @returns {string} 内容哈希
   */
  static generateContentHash(content) {
    if (!content || typeof content !== 'string') {
      return '0';
    }

    // 标准化内容：去除多余空格、换行等
    const normalized = content
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();

    return this.generateHash(normalized);
  }

  /**
   * 生成元素特征哈希（基于元素属性和位置）
   * @param {Element} element - DOM元素
   * @returns {string} 元素特征哈希
   */
  static generateElementHash(element) {
    if (!element) {
      return '0';
    }

    const features = [
      element.tagName || '',
      element.className || '',
      element.id || '',
      element.getAttribute('data-testid') || '',
      element.getAttribute('data-slug') || '',
      (element.textContent || '').substring(0, 50)
    ].join('|');

    return this.generateHash(features);
  }
};
