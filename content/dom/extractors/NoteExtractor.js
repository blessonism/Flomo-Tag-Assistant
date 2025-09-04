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

    // 🔧 修复标签识别逻辑 - 处理连续标签的情况
    this.extractTagsFromText(content).forEach(tag => {
      if (tag && tag.length > 0) {
        tags.add(tag);
      }
    });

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
   * 🔧 从文本中智能提取标签（emoji感知版）
   * @param {string} text - 文本内容
   * @returns {string[]} 标签数组
   */
  static extractTagsFromText(text) {
    if (!text || typeof text !== 'string') return [];

    const tags = new Set(); // 使用Set避免重复

    // 🔧 修复：包含emoji的标签匹配模式
    // 匹配 #标签 格式，支持emoji前缀
    const emojiAwarePattern = /#([\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}])*[\u4e00-\u9fa5\w\-_]+/gu;
    const emojiMatches = text.match(emojiAwarePattern);

    if (emojiMatches) {
      emojiMatches.forEach(match => {
        const tagText = match.replace('#', '').trim();
        if (tagText.length > 0) {
          // 🔧 应用emoji感知的去重逻辑
          const normalizedTag = this.normalizeTagForDeduplication(tagText);

          // 检查是否已存在语义相同的标签
          let shouldAdd = true;
          for (const existingTag of tags) {
            if (this.areTagsEquivalent(tagText, existingTag)) {
              shouldAdd = false;
              // 如果新标签更简洁（不带emoji），替换现有标签
              if (this.isSimpler(tagText, existingTag)) {
                tags.delete(existingTag);
                tags.add(tagText);
              }
              break;
            }
          }

          if (shouldAdd) {
            tags.add(tagText);
          }
        }
      });
    }

    // 2. 标准分隔标签（支持层级标签的斜杠分隔符）
    const standardMatches = text.match(/#[\u4e00-\u9fa5\w\-_\/]+(?=\s|$|[^\u4e00-\u9fa5\w\-_\/])/g);
    if (standardMatches) {
      standardMatches.forEach(match => {
        const tagText = match.replace('#', '').trim();
        if (tagText.length > 0) {
          // 检查是否已存在语义相同的标签
          let shouldAdd = true;
          for (const existingTag of tags) {
            if (this.areTagsEquivalent(tagText, existingTag)) {
              shouldAdd = false;
              // 如果新标签更简洁，替换现有标签
              if (this.isSimpler(tagText, existingTag)) {
                tags.delete(existingTag);
                tags.add(tagText);
              }
              break;
            }
          }

          if (shouldAdd) {
            tags.add(tagText);
          }
        }
      });
    }

    // 3. 处理连续标签的特殊情况（支持层级标签）
    const continuousTagPattern = /#([\u4e00-\u9fa5\w\-_\/]+(?:[👥💬📃✨🙋‍♂️🧠💼📷]|[\d]+)*)+/g;
    const continuousMatches = text.match(continuousTagPattern);

    if (continuousMatches) {
      continuousMatches.forEach(match => {
        const fullText = match.replace('#', '');

        // 使用多种分隔符来分割连续标签
        const separatedTags = this.splitContinuousTags(fullText);
        separatedTags.forEach(tag => {
          if (tag && tag.length > 0) {
            // 检查是否已存在语义相同的标签
            let shouldAdd = true;
            for (const existingTag of tags) {
              if (this.areTagsEquivalent(tag, existingTag)) {
                shouldAdd = false;
                if (this.isSimpler(tag, existingTag)) {
                  tags.delete(existingTag);
                  tags.add(tag);
                }
                break;
              }
            }

            if (shouldAdd) {
              tags.add(tag);
            }
          }
        });
      });
    }

    return Array.from(tags);
  }

  /**
   * 🔧 检查两个标签是否等价（emoji变体和层级标签）
   */
  static areTagsEquivalent(tag1, tag2) {
    if (tag1 === tag2) return true;

    // 🔧 层级标签特殊处理
    const isHierarchical1 = tag1.includes('/');
    const isHierarchical2 = tag2.includes('/');

    if (isHierarchical1 !== isHierarchical2) {
      // 层级标签和非层级标签不等价
      // 例如：'句子' 和 '句子/安慰' 是不同的标签
      return false;
    }

    // 使用TextCleaner的emoji变体检测
    if (window.FlomoDOM?.TextCleaner?.areEmojiVariants) {
      return window.FlomoDOM.TextCleaner.areEmojiVariants(tag1, tag2);
    }

    // 回退逻辑：移除emoji后比较
    const clean1 = tag1.replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '').trim();
    const clean2 = tag2.replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '').trim();

    return clean1.toLowerCase() === clean2.toLowerCase();
  }

  /**
   * 🔧 判断标签是否更简洁（优先选择不带emoji的版本）
   */
  static isSimpler(tag1, tag2) {
    const hasEmoji1 = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(tag1);
    const hasEmoji2 = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(tag2);

    // 不带emoji的更简洁
    if (!hasEmoji1 && hasEmoji2) return true;
    if (hasEmoji1 && !hasEmoji2) return false;

    // 都带或都不带emoji，选择更短的
    return tag1.length < tag2.length;
  }

  /**
   * 🔧 标签规范化（用于去重）
   */
  static normalizeTagForDeduplication(tagText) {
    if (window.FlomoDOM?.TextCleaner?.normalizeTagForDeduplication) {
      return window.FlomoDOM.TextCleaner.normalizeTagForDeduplication(tagText);
    }

    // 回退逻辑
    return tagText.replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '').toLowerCase().trim();
  }

  /**
   * 🔧 分割连续标签（增强版）- 添加缓存避免重复处理
   * @param {string} text - 连续标签文本
   * @returns {string[]} 分割后的标签数组
   */
  static splitContinuousTags(text) {
    if (!text) return [];

    // 添加缓存避免重复处理相同的标签
    if (!this._tagSplitCache) {
      this._tagSplitCache = new Map();
    }

    if (this._tagSplitCache.has(text)) {
      return this._tagSplitCache.get(text);
    }

    // 只在开发模式或首次处理时输出日志
    if (!this._loggedTags) {
      this._loggedTags = new Set();
    }

    if (!this._loggedTags.has(text)) {
      console.log('[TagExtractor] 分割连续标签:', text);
      this._loggedTags.add(text);
    }

    let currentText = text;

    // 🔧 首先检查是否为层级标签（包含斜杠）
    if (currentText.includes('/')) {
      // 这是一个层级标签，不应该被拆分
      // 只需要清理和验证，保持完整的层级路径
      const cleanedTag = currentText.trim();
      if (cleanedTag.length > 0) {
        // 只在首次处理时输出日志
        if (!this._loggedTags.has(text)) {
          console.log('[TagExtractor] 检测到层级标签，保持完整:', cleanedTag);
        }

        // 缓存结果
        const result = [cleanedTag];
        this._tagSplitCache.set(text, result);
        return result;
      }
      return [];
    }

    // 对于非层级标签，继续原有的分割逻辑
    // 第一步：按emoji分割（flomo常用的分隔符）
    currentText = currentText.replace(/([👥💬📃✨🙋‍♂️🧠💼📷🔥⭐️❤️💡🎯📝💭🌟])/g, '|$1|');

    // 第二步：按数字分割（数字通常是分隔符）
    currentText = currentText.replace(/(\d+)/g, '|$1|');

    // 第三步：按中英文切换分割
    currentText = currentText.replace(/([\u4e00-\u9fa5]+)([a-zA-Z]+)/g, '$1|$2');
    currentText = currentText.replace(/([a-zA-Z]+)([\u4e00-\u9fa5]+)/g, '$1|$2');

    // 第四步：按大小写切换分割（如：loveDown -> love|Down）
    currentText = currentText.replace(/([a-z])([A-Z])/g, '$1|$2');

    // 分割并清理
    const parts = currentText.split('|').filter(part => part.trim().length > 0);

    // 只在首次处理时输出日志
    if (!this._loggedTags.has(text)) {
      console.log('[TagExtractor] 分割后的部分:', parts);
    }

    const tags = [];
    parts.forEach(part => {
      const cleaned = part.trim();

      // 跳过分隔符：纯数字、emoji、过短的部分
      if (cleaned.length >= 2 &&
          !/^\d+$/.test(cleaned) &&
          !/^[👥💬📃✨🙋‍♂️🧠💼📷🔥⭐️❤️💡🎯📝💭🌟]+$/.test(cleaned)) {

        // 进一步处理可能的复合词
        const subTags = this.splitCompoundWords(cleaned);
        tags.push(...subTags);
      }
    });

    // 只在首次处理时输出日志
    if (!this._loggedTags.has(text)) {
      console.log('[TagExtractor] 最终标签:', tags);
    }

    // 缓存结果
    this._tagSplitCache.set(text, tags);

    // 限制缓存大小，避免内存泄漏
    if (this._tagSplitCache.size > 1000) {
      const firstKey = this._tagSplitCache.keys().next().value;
      this._tagSplitCache.delete(firstKey);
    }

    return tags;
  }

  /**
   * 清理标签分割缓存（用于内存管理）
   */
  static clearTagSplitCache() {
    if (this._tagSplitCache) {
      this._tagSplitCache.clear();
    }
    if (this._loggedTags) {
      this._loggedTags.clear();
    }
    console.log('[TagExtractor] 缓存已清理');
  }

  /**
   * 强制清理所有标签相关缓存
   */
  static async clearAllTagCaches() {
    console.log('[NoteExtractor] 开始清理所有标签缓存...');

    try {
      // 1. 清理内存缓存
      this.clearTagSplitCache();

      // 2. 清理TagExtractor的缓存（如果有）
      if (window.FlomoDOM?.TagExtractor?.clearCache) {
        window.FlomoDOM.TagExtractor.clearCache();
      }

      // 3. 清理Chrome扩展存储中的标签缓存
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        try {
          await chrome.runtime.sendMessage({
            type: 'CLEAR_TAG_CACHE'
          });
          console.log('[NoteExtractor] Chrome扩展标签缓存清理请求已发送');
        } catch (error) {
          console.warn('[NoteExtractor] Chrome扩展缓存清理失败:', error);
        }
      }

      // 4. 清理localStorage中的标签相关缓存
      const tagCacheKeys = [
        'flomo_minimal_tags',
        'modern_tag_library',
        'flomo_tag_library_local',
        'flomo-batch-history'
      ];

      tagCacheKeys.forEach(key => {
        try {
          localStorage.removeItem(key);
          console.log(`[NoteExtractor] 已清理localStorage: ${key}`);
        } catch (error) {
          console.warn(`[NoteExtractor] 清理localStorage失败: ${key}`, error);
        }
      });

      console.log('[NoteExtractor] 所有标签缓存清理完成');
      return true;

    } catch (error) {
      console.error('[NoteExtractor] 清理标签缓存失败:', error);
      return false;
    }
  }

  /**
   * 🔧 分割复合词
   * @param {string} word - 单词
   * @returns {string[]} 分割后的词组
   */
  static splitCompoundWords(word) {
    if (!word || word.length < 2) return [];

    // 对于纯中文或纯英文，直接返回
    if (/^[\u4e00-\u9fa5]+$/.test(word) || /^[a-zA-Z]+$/.test(word)) {
      return [word];
    }

    // 对于中英文混合，进一步分割
    const parts = [];
    let currentPart = '';
    let lastType = null; // 'chinese' | 'english'

    for (let i = 0; i < word.length; i++) {
      const char = word[i];
      const isChinese = /[\u4e00-\u9fa5]/.test(char);
      const isEnglish = /[a-zA-Z]/.test(char);

      if (isChinese) {
        if (lastType === 'english' && currentPart.length > 0) {
          parts.push(currentPart);
          currentPart = '';
        }
        currentPart += char;
        lastType = 'chinese';
      } else if (isEnglish) {
        if (lastType === 'chinese' && currentPart.length > 0) {
          parts.push(currentPart);
          currentPart = '';
        }
        currentPart += char;
        lastType = 'english';
      }
      // 忽略其他字符（数字、符号等）
    }

    if (currentPart.length > 0) {
      parts.push(currentPart);
    }

    return parts.filter(part => part.length >= 2);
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
