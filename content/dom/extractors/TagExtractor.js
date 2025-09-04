/**
 * 标签提取器
 * 负责从页面中提取用户标签数据
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.TagExtractor = class TagExtractor {
  /**
   * 提取用户所有标签
   * @returns {string[]} 标签数组
   */
  static extractAllUserTags() {
    const allTags = new Set();

    // 新结构优先：侧边栏 ul.tags（包含置顶 .pinned_tags 与普通）
    try {
      const lists = document.querySelectorAll(window.FlomoDOM.SelectorManager.TAG_LIST_SELECTORS.newStructure);
      console.log('[Tags] 侧边栏列表数量:', lists.length);
      
      lists.forEach((ul, idx) => {
        const items = ul.querySelectorAll(window.FlomoDOM.SelectorManager.TAG_LIST_SELECTORS.tagItems);
        console.log(`[Tags] 第${idx + 1}个列表 li.tag 数量:`, items.length);
        
        items.forEach(li => {
          const name = this.extractTagNameFromElement(li);
          if (this.isValidTagName(name)) {
            allTags.add(name);
          }
        });
      });
    } catch (e) { 
      console.warn('[Tags] 新结构提取出错:', e); 
    }

    // 从标签侧边栏提取（旧结构）
    const tagListContainer = document.querySelector(window.FlomoDOM.SelectorManager.TAG_LIST_SELECTORS.oldStructure);
    if (tagListContainer) {
      const tagItems = tagListContainer.querySelectorAll('li[tag]');
      tagItems.forEach(tagItem => {
        const rawTagName = tagItem.getAttribute('tag');
        const tagName = window.FlomoDOM.TextCleaner.cleanTagText(rawTagName);
        if (this.isValidTagName(tagName)) {
          allTags.add(tagName);
        }
      });
    }

    // 补强：在侧边栏容器内再抓取锚点/标签元素，避免结构差异漏抓
    if (tagListContainer) {
      try {
        const extraElements = window.FlomoDOM.SelectorManager.findElements(tagListContainer, 'tag');
        extraElements.forEach(el => {
          const text = window.FlomoDOM.TextCleaner.cleanTagText(el.textContent || el.innerText || '');
          if (this.isValidTagName(text)) {
            allTags.add(text);
          }
        });
      } catch (e) { 
        console.warn('[Tags] 补强提取出错:', e); 
      }
    }

    // 从笔记中提取标签（作为补充）
    try {
      const notes = window.FlomoDOM.NotesCollector.getAllNotes();
      notes.forEach(note => {
        if (note.tags && Array.isArray(note.tags)) {
          note.tags.forEach(tag => {
            if (this.isValidTagName(tag)) {
              allTags.add(tag);
            }
          });
        }
      });
    } catch (e) {
      console.warn('[Tags] 从笔记提取标签出错:', e);
    }

    // 统计与返回
    const result = Array.from(allTags).sort();
    console.log('[Tags] 提取到的标签数量:', result.length, '示例:', result.slice(0, 20));
    return result;
  }

  /**
   * 提取标签及其使用次数
   * @returns {object[]} 带计数的标签数组
   */
  static extractAllUserTagsWithCount() {
    const tagData = new Map();

    try {
      // 1) 侧边栏固定结构列表（置顶与普通）
      const lists = document.querySelectorAll(window.FlomoDOM.SelectorManager.TAG_LIST_SELECTORS.newStructure);
      console.log('[Tags] 计数-侧边栏列表数量:', lists.length);

      lists.forEach((ul, idx) => {
        const items = ul.querySelectorAll(window.FlomoDOM.SelectorManager.TAG_LIST_SELECTORS.tagItems);
        console.log(`[Tags] 计数-第${idx + 1}个列表 li.tag 数量:`, items.length);
        
        items.forEach(li => {
          const name = this.extractTagNameFromElement(li);
          const count = this.extractTagCountFromElement(li);

          if (this.isValidTagName(name)) {
            // 如果同名已存在（置顶与普通重复），取较大值，避免重复累加
            const prev = tagData.get(name);
            const finalCount = prev ? Math.max(prev.count, count) : count;
            tagData.set(name, { 
              name, 
              count: finalCount, 
              id: li.getAttribute('tag_id') || null 
            });
          }
        });
      });

      // 2) 若没有抓到任何项，保守回退（不含计数）
      if (tagData.size === 0) {
        const anchors = document.querySelectorAll('a[href*="/tag/"]');
        console.log('[Tags] 计数-回退 anchors 数量:', anchors.length);
        anchors.forEach(a => {
          const text = window.FlomoDOM.TextCleaner.cleanTagText(a.textContent || a.innerText || '');
          if (this.isValidTagName(text)) {
            tagData.set(text, { name: text, count: 0, id: null });
          }
        });
      }
    } catch (e) {
      console.warn('[Tags] 提取侧边栏标签(计数)时出错:', e);
    }

    const arr = Array.from(tagData.values()).sort((a, b) => b.count - a.count);
    console.log('[Tags] 计数-提取到标签数量:', arr.length, 'Top5:', arr.slice(0, 5));
    return arr;
  }

  /**
   * 从标签元素中提取标签名称 - 支持层级标签
   * @param {Element} element - 标签元素
   * @returns {string} 标签名称
   */
  static extractTagNameFromElement(element) {
    if (!element) return '';

    // 🔧 优先从tag属性获取（这是Flomo层级标签的真实标识符）
    let name = element.getAttribute('tag');

    if (name) {
      // 如果获取到tag属性，这就是完整的标签路径（可能包含层级）
      // 例如：tag="句子/安慰" 应该保持为 "句子/安慰"
      const cleanedName = window.FlomoDOM.TextCleaner.cleanTagText(name);
      console.log('[TagExtractor] 从tag属性提取标签:', name, '→', cleanedName);
      return cleanedName;
    }

    // 如果没有tag属性，从内容获取（通常是显示名称）
    const span = element.querySelector('.tag-label span');
    if (span) {
      name = span.textContent || span.innerText || '';
    }

    // 如果还是没有，直接从元素文本获取
    if (!name) {
      name = element.textContent || element.innerText || '';
    }

    const cleanedName = window.FlomoDOM.TextCleaner.cleanTagText(name);
    console.log('[TagExtractor] 从文本内容提取标签:', name, '→', cleanedName);
    return cleanedName;
  }

  /**
   * 从标签元素中提取使用计数
   * @param {Element} element - 标签元素
   * @returns {number} 使用计数
   */
  static extractTagCountFromElement(element) {
    if (!element) return 0;

    const countEl = element.querySelector(window.FlomoDOM.SelectorManager.TAG_LIST_SELECTORS.countElement);
    if (!countEl) return 0;

    const countText = countEl.textContent || countEl.innerText || '';
    const match = countText.match(/\d+/);
    return match ? parseInt(match[0]) : 0;
  }

  /**
   * 验证标签名称是否有效 - 支持层级标签
   * @param {string} tagName - 标签名称
   * @returns {boolean} 是否有效
   */
  static isValidTagName(tagName) {
    if (!tagName || typeof tagName !== 'string') return false;

    const cleaned = tagName.trim();

    // 基础验证
    if (cleaned.length === 0 || cleaned.length > 200 || cleaned === '全部标签') {
      return false;
    }

    // 检查是否为UI元素
    if (window.FlomoDOM.TextCleaner.isUIElement(cleaned)) {
      return false;
    }

    // 🔧 层级标签特殊验证
    if (cleaned.includes('/')) {
      // 验证层级标签格式：父标签/子标签 或 父标签/子标签/孙标签
      const parts = cleaned.split('/');

      // 每个层级都不能为空
      if (parts.some(part => part.trim().length === 0)) {
        return false;
      }

      // 层级不能太深（最多3级）
      if (parts.length > 3) {
        return false;
      }

      console.log('[TagExtractor] 验证层级标签:', cleaned, '层级数:', parts.length);
    }

    return true;
  }

  /**
   * 从指定容器中提取标签
   * @param {Element} container - 容器元素
   * @returns {string[]} 标签数组
   */
  static extractTagsFromContainer(container) {
    if (!container) return [];

    const tags = new Set();
    const tagElements = window.FlomoDOM.SelectorManager.findElements(container, 'tag');
    
    tagElements.forEach(element => {
      const tagName = this.extractTagNameFromElement(element);
      if (this.isValidTagName(tagName)) {
        tags.add(tagName);
      }
    });

    return Array.from(tags);
  }

  /**
   * 获取标签统计信息
   * @returns {object} 统计信息
   */
  static getTagStatistics() {
    const allTags = this.extractAllUserTags();
    const tagsWithCount = this.extractAllUserTagsWithCount();
    
    const totalCount = tagsWithCount.reduce((sum, tag) => sum + tag.count, 0);
    const avgCount = tagsWithCount.length > 0 ? totalCount / tagsWithCount.length : 0;
    
    return {
      totalTags: allTags.length,
      totalUsage: totalCount,
      averageUsage: Math.round(avgCount * 100) / 100,
      mostUsedTags: tagsWithCount.slice(0, 10),
      leastUsedTags: tagsWithCount.slice(-10).reverse()
    };
  }

  /**
   * 搜索标签
   * @param {string} query - 搜索关键词
   * @param {boolean} includeCount - 是否包含计数信息
   * @returns {string[]|object[]} 匹配的标签
   */
  static searchTags(query, includeCount = false) {
    if (!query || typeof query !== 'string') {
      return includeCount ? this.extractAllUserTagsWithCount() : this.extractAllUserTags();
    }

    const searchTerm = query.toLowerCase().trim();
    
    if (includeCount) {
      return this.extractAllUserTagsWithCount()
        .filter(tag => tag.name.toLowerCase().includes(searchTerm));
    } else {
      return this.extractAllUserTags()
        .filter(tag => tag.toLowerCase().includes(searchTerm));
    }
  }
};

// 初始化验证和错误边界
(function() {
  try {
    // 验证TagExtractor是否正确挂载
    if (!window.FlomoDOM.TagExtractor) {
      console.error('[TagExtractor] 挂载失败: window.FlomoDOM.TagExtractor 不存在');
      return;
    }

    // 验证关键方法是否存在
    const requiredMethods = ['extractAllUserTags', 'extractAllUserTagsWithCount'];
    const missingMethods = requiredMethods.filter(method => 
      typeof window.FlomoDOM.TagExtractor[method] !== 'function'
    );

    if (missingMethods.length > 0) {
      console.error('[TagExtractor] 关键方法缺失:', missingMethods);
      return;
    }

    // 验证依赖是否存在
    const dependencies = [
      { name: 'SelectorManager', path: 'window.FlomoDOM.SelectorManager' },
      { name: 'TextCleaner', path: 'window.FlomoDOM.TextCleaner' }
    ];

    let dependencyIssues = [];
    dependencies.forEach(dep => {
      const parts = dep.path.split('.');
      let obj = window;
      for (const part of parts) {
        if (!obj[part]) {
          dependencyIssues.push(dep.name);
          break;
        }
        obj = obj[part];
      }
    });

    if (dependencyIssues.length > 0) {
      console.warn('[TagExtractor] 依赖警告，以下组件未加载:', dependencyIssues);
      console.warn('[TagExtractor] 可能影响功能，但将尝试使用回退方案');
    }

    console.log('[TagExtractor] 初始化验证通过 ✅');

    // 创建验证函数供外部调用
    window.FlomoDOM.TagExtractor.validateInitialization = function() {
      return {
        isLoaded: !!window.FlomoDOM.TagExtractor,
        methodsAvailable: requiredMethods.every(method => 
          typeof window.FlomoDOM.TagExtractor[method] === 'function'
        ),
        dependencies: dependencies.map(dep => ({
          name: dep.name,
          available: dep.path.split('.').reduce((obj, part) => obj && obj[part], window) !== undefined
        }))
      };
    };

  } catch (error) {
    console.error('[TagExtractor] 初始化验证失败:', error);
    
    // 创建紧急回退版本
    if (!window.FlomoDOM.TagExtractor || !window.FlomoDOM.TagExtractor.extractAllUserTags) {
      console.warn('[TagExtractor] 创建紧急回退版本...');
      
      window.FlomoDOM.TagExtractor = window.FlomoDOM.TagExtractor || {};
      
      // 简化的标签提取逻辑作为回退
      window.FlomoDOM.TagExtractor.extractAllUserTags = function() {
        try {
          const allTags = new Set();
          
          // 使用多种选择器尝试提取标签
          const selectors = [
            'ul.tags li.tag',
            'li[tag]', 
            'a[href*="/tag/"]',
            '.tag-label',
            '.tag'
          ];
          
          selectors.forEach(selector => {
            try {
              const elements = document.querySelectorAll(selector);
              elements.forEach(el => {
                let tagName = el.getAttribute('tag') || el.textContent || '';
                tagName = tagName.trim().replace(/\d+$/, '').replace(/[()[\]]/g, '');
                if (tagName && tagName.length > 0 && tagName !== '全部标签') {
                  allTags.add(tagName);
                }
              });
            } catch (selectorError) {
              console.warn('[TagExtractor-Fallback] 选择器错误:', selector, selectorError);
            }
          });
          
          const result = Array.from(allTags).sort();
          console.log('[TagExtractor-Fallback] 提取标签:', result.length, '个');
          return result;
          
        } catch (fallbackError) {
          console.error('[TagExtractor-Fallback] 回退版本也失败:', fallbackError);
          return [];
        }
      };
      
      console.log('[TagExtractor] 紧急回退版本已创建');
    }
  }
})();
