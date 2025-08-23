/**
 * 笔记提取器
 * 负责从DOM元素中提取单条笔记的完整信息
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.NoteExtractor = class NoteExtractor {
  /**
   * 提取单条笔记内容
   * @param {Element} noteElement - 笔记元素
   * @returns {object|null} 笔记数据对象
   */
  static extract(noteElement) {
    try {
      if (!noteElement) return null;

      // 提取文本内容，排除标签
      const textContent = this.extractContent(noteElement);

      // 提取笔记中的标签
      const tags = this.extractTags(noteElement);

      // 提取创建时间
      const createdAt = this.extractTimestamp(noteElement);

      // 生成唯一ID
      const id = window.FlomoDOM.HashUtils.generateNoteId(noteElement);

      return {
        id,
        content: textContent.trim(),
        tags,
        createdAt,
        element: noteElement,
        wordCount: textContent.trim().split(/\s+/).filter(word => word.length > 0).length
      };
    } catch (error) {
      console.error('提取笔记内容失败:', error);
      return null;
    }
  }

  /**
   * 提取笔记文本内容
   * @param {Element} noteElement - 笔记元素
   * @returns {string} 文本内容
   */
  static extractContent(noteElement) {
    if (!noteElement) return '';

    // 查找内容元素
    const contentElement = window.FlomoDOM.SelectorManager.findElement(noteElement, 'content');
    
    // 如果没找到专门的内容元素，使用整个笔记元素
    const targetElement = contentElement || noteElement;

    // 提取文本内容，排除标签和不需要的元素
    return this.extractTextWithoutTags(targetElement);
  }

  /**
   * 提取文本内容，排除标签部分
   * @param {Element} element - 目标元素
   * @returns {string} 纯文本内容
   */
  static extractTextWithoutTags(element) {
    if (!element) return '';

    const clone = element.cloneNode(true);

    // 移除标签元素
    const tagElements = window.FlomoDOM.SelectorManager.findElements(clone, 'tag');
    tagElements.forEach(tag => tag.remove());

    // 移除其他不需要的元素
    const unwantedElements = window.FlomoDOM.SelectorManager.findElements(clone, 'unwanted');
    unwantedElements.forEach(el => el.remove());

    return clone.textContent || clone.innerText || '';
  }

  /**
   * 从笔记中提取标签
   * @param {Element} noteElement - 笔记元素
   * @returns {string[]} 标签数组
   */
  static extractTags(noteElement) {
    if (!noteElement) return [];

    const tags = new Set();

    // 从笔记内容中使用正则表达式提取#标签
    const contentElement = window.FlomoDOM.SelectorManager.findElement(noteElement, 'content') || noteElement;
    const content = contentElement.textContent || contentElement.innerText || '';

    // 匹配 #标签 格式
    const tagMatches = content.match(/#[\u4e00-\u9fa5\w\-_]+/g);
    if (tagMatches) {
      tagMatches.forEach(match => {
        const tagText = match.replace('#', '').trim();
        if (tagText.length > 0) {
          tags.add(tagText);
        }
      });
    }

    // 也尝试从其他标签元素提取
    const tagElements = window.FlomoDOM.SelectorManager.findElements(noteElement, 'tag');
    tagElements.forEach(tagEl => {
      let tagText = tagEl.textContent || tagEl.innerText;

      // 清理标签文本
      tagText = window.FlomoDOM.TextCleaner.cleanTagText(tagText);

      if (tagText && tagText.length > 0) {
        tags.add(tagText);
      }
    });

    return Array.from(tags);
  }

  /**
   * 提取笔记时间戳
   * @param {Element} noteElement - 笔记元素
   * @returns {Date|null} 时间戳
   */
  static extractTimestamp(noteElement) {
    if (!noteElement) return null;

    const timestampElement = window.FlomoDOM.SelectorManager.findElement(noteElement, 'timestamp');
    if (!timestampElement) return null;

    const datetime = timestampElement.getAttribute('datetime') ||
                    timestampElement.getAttribute('data-time') ||
                    timestampElement.textContent;

    if (datetime) {
      const date = new Date(datetime);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }

    return null;
  }

  /**
   * 生成笔记唯一ID
   * @param {Element} noteElement - 笔记元素
   * @returns {string} 唯一ID
   */
  static generateId(noteElement) {
    return window.FlomoDOM.HashUtils.generateNoteId(noteElement);
  }

  /**
   * 验证笔记元素是否有效
   * @param {Element} noteElement - 笔记元素
   * @returns {boolean} 是否有效
   */
  static isValidNote(noteElement) {
    if (!noteElement) return false;

    // 检查是否匹配笔记选择器
    if (!window.FlomoDOM.SelectorManager.matches(noteElement, 'note')) {
      return false;
    }

    // 检查是否有内容
    const content = this.extractContent(noteElement);
    return content.trim().length > 0;
  }

  /**
   * 批量提取笔记
   * @param {Element[]} noteElements - 笔记元素数组
   * @returns {object[]} 笔记数据数组
   */
  static extractMultiple(noteElements) {
    if (!Array.isArray(noteElements)) return [];

    return noteElements
      .map(element => this.extract(element))
      .filter(note => note !== null);
  }

  /**
   * 提取笔记摘要
   * @param {Element} noteElement - 笔记元素
   * @param {number} maxLength - 最大长度
   * @returns {string} 摘要文本
   */
  static extractSummary(noteElement, maxLength = 100) {
    const content = this.extractContent(noteElement);
    if (content.length <= maxLength) {
      return content;
    }

    return content.substring(0, maxLength).trim() + '...';
  }

  /**
   * 提取笔记元数据
   * @param {Element} noteElement - 笔记元素
   * @returns {object} 元数据对象
   */
  static extractMetadata(noteElement) {
    if (!noteElement) return {};

    return {
      id: this.generateId(noteElement),
      hasContent: this.extractContent(noteElement).trim().length > 0,
      tagCount: this.extractTags(noteElement).length,
      wordCount: this.extractContent(noteElement).trim().split(/\s+/).filter(word => word.length > 0).length,
      timestamp: this.extractTimestamp(noteElement),
      elementInfo: {
        tagName: noteElement.tagName,
        className: noteElement.className,
        id: noteElement.id
      }
    };
  }
};
