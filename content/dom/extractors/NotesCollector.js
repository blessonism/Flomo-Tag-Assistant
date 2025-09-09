/**
 * 笔记集合管理器
 * 负责收集、去重和管理页面中的笔记集合
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.NotesCollector = class NotesCollector {
  /**
   * 获取页面中的所有笔记
   * @returns {object[]} 笔记数据数组
   */
  static getAllNotes() {
    const allNotes = [];

    // 使用SelectorManager查找所有笔记元素
    const noteElements = window.FlomoDOM.SelectorManager.findGlobalElements('note');
    
    noteElements.forEach(element => {
      const noteData = window.FlomoDOM.NoteExtractor.extract(element);
      if (noteData && noteData.content.length > 0) {
        allNotes.push(noteData);
      }
    });

    // 去重（根据内容相似度）
    return this.deduplicateNotes(allNotes);
  }

  /**
   * 获取选中的笔记
   * @returns {object[]} 选中的笔记数据数组
   */
  static getSelectedNotes() {
    const selectedNotes = [];
    const seen = new Set();

    // 查找带有选中状态的元素
    const selectedElements = window.FlomoDOM.SelectorManager.findGlobalElements('selected');

    selectedElements.forEach(element => {
      // 对于已经是笔记容器的元素，直接使用
      let noteElement = element;

      // 如果不是笔记容器，向上查找
      if (!window.FlomoDOM.SelectorManager.matches(element, 'note')) {
        noteElement = this.findNoteContainer(element);
      }

      if (noteElement && !seen.has(noteElement)) {
        seen.add(noteElement);
        const noteData = window.FlomoDOM.NoteExtractor.extract(noteElement);
        if (noteData) {
          selectedNotes.push(noteData);
        }
      }
    });

    // 如果没有找到选中的笔记，尝试使用SelectionController的数据
    if (selectedNotes.length === 0 && window.FlomoUI?.SelectionController?.selectedNotes) {
      const controllerNotes = Array.from(window.FlomoUI.SelectionController.selectedNotes.values());
      selectedNotes.push(...controllerNotes);
    }

    return selectedNotes;
  }

  /**
   * 去重笔记（移除重复内容）
   * @param {object[]} notes - 笔记数组
   * @returns {object[]} 去重后的笔记数组
   */
  static deduplicateNotes(notes) {
    if (!Array.isArray(notes)) return [];

    const uniqueNotes = [];
    const seenContent = new Set();

    notes.forEach(note => {
      if (!note || !note.content) return;
      
      const contentHash = window.FlomoDOM.HashUtils.generateContentHash(note.content);
      if (!seenContent.has(contentHash)) {
        seenContent.add(contentHash);
        uniqueNotes.push(note);
      }
    });

    return uniqueNotes;
  }

  /**
   * 向上查找笔记容器
   * @param {Element} element - 起始元素
   * @returns {Element|null} 笔记容器元素
   */
  static findNoteContainer(element) {
    if (!element) return null;

    let current = element;

    while (current && current !== document.body) {
      if (window.FlomoDOM.SelectorManager.matches(current, 'note')) {
        return current;
      }
      current = current.parentElement;
    }

    return null;
  }

  /**
   * 按条件筛选笔记
   * @param {object} filters - 筛选条件
   * @returns {object[]} 筛选后的笔记数组
   */
  static filterNotes(filters = {}) {
    const allNotes = this.getAllNotes();
    
    return allNotes.filter(note => {
      // 按内容长度筛选
      if (filters.minLength && note.content.length < filters.minLength) {
        return false;
      }
      if (filters.maxLength && note.content.length > filters.maxLength) {
        return false;
      }

      // 按标签筛选
      if (filters.tags && Array.isArray(filters.tags)) {
        const hasRequiredTags = filters.tags.every(tag => 
          note.tags.includes(tag)
        );
        if (!hasRequiredTags) return false;
      }

      // 按关键词筛选
      if (filters.keyword) {
        const keyword = filters.keyword.toLowerCase();
        if (!note.content.toLowerCase().includes(keyword)) {
          return false;
        }
      }

      // 按时间筛选
      if (filters.dateFrom && note.createdAt) {
        if (note.createdAt < filters.dateFrom) return false;
      }
      if (filters.dateTo && note.createdAt) {
        if (note.createdAt > filters.dateTo) return false;
      }

      return true;
    });
  }

  /**
   * 按标签分组笔记
   * @param {object[]} notes - 笔记数组（可选，默认获取所有笔记）
   * @returns {object} 按标签分组的笔记对象
   */
  static groupNotesByTags(notes = null) {
    const targetNotes = notes || this.getAllNotes();
    const groups = {};

    targetNotes.forEach(note => {
      if (!note.tags || note.tags.length === 0) {
        // 无标签笔记
        if (!groups['无标签']) {
          groups['无标签'] = [];
        }
        groups['无标签'].push(note);
      } else {
        // 有标签笔记
        note.tags.forEach(tag => {
          if (!groups[tag]) {
            groups[tag] = [];
          }
          groups[tag].push(note);
        });
      }
    });

    return groups;
  }

  /**
   * 获取笔记统计信息
   * @param {object[]} notes - 笔记数组（可选，默认获取所有笔记）
   * @returns {object} 统计信息
   */
  static getNotesStatistics(notes = null) {
    const targetNotes = notes || this.getAllNotes();
    
    const totalNotes = targetNotes.length;
    const totalWords = targetNotes.reduce((sum, note) => sum + note.wordCount, 0);
    const avgWords = totalNotes > 0 ? Math.round(totalWords / totalNotes) : 0;
    
    const allTags = new Set();
    targetNotes.forEach(note => {
      if (note.tags) {
        note.tags.forEach(tag => allTags.add(tag));
      }
    });

    const notesWithTags = targetNotes.filter(note => note.tags && note.tags.length > 0).length;
    const notesWithoutTags = totalNotes - notesWithTags;

    return {
      totalNotes,
      totalWords,
      averageWords: avgWords,
      uniqueTags: allTags.size,
      notesWithTags,
      notesWithoutTags,
      taggedPercentage: totalNotes > 0 ? Math.round((notesWithTags / totalNotes) * 100) : 0
    };
  }

  /**
   * 搜索笔记
   * @param {string} query - 搜索关键词
   * @param {object} options - 搜索选项
   * @returns {object[]} 匹配的笔记数组
   */
  static searchNotes(query, options = {}) {
    if (!query || typeof query !== 'string') {
      return this.getAllNotes();
    }

    const searchTerm = query.toLowerCase().trim();
    const allNotes = this.getAllNotes();
    
    return allNotes.filter(note => {
      // 在内容中搜索
      if (options.searchContent !== false) {
        if (note.content.toLowerCase().includes(searchTerm)) {
          return true;
        }
      }

      // 在标签中搜索
      if (options.searchTags !== false && note.tags) {
        if (note.tags.some(tag => tag.toLowerCase().includes(searchTerm))) {
          return true;
        }
      }

      return false;
    });
  }

  /**
   * 获取最近的笔记
   * @param {number} count - 数量限制
   * @returns {object[]} 最近的笔记数组
   */
  static getRecentNotes(count = 10) {
    const allNotes = this.getAllNotes();
    
    return allNotes
      .filter(note => note.createdAt)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, count);
  }

  /**
   * 验证笔记集合的完整性
   * @param {object[]} notes - 笔记数组
   * @returns {object} 验证结果
   */
  static validateNotesIntegrity(notes) {
    if (!Array.isArray(notes)) {
      return { valid: false, error: '输入不是数组' };
    }

    const issues = [];
    const duplicateIds = new Set();
    const seenIds = new Set();

    notes.forEach((note, index) => {
      if (!note) {
        issues.push(`索引 ${index}: 笔记为空`);
        return;
      }

      if (!note.id) {
        issues.push(`索引 ${index}: 缺少ID`);
      } else if (seenIds.has(note.id)) {
        duplicateIds.add(note.id);
        issues.push(`索引 ${index}: 重复ID ${note.id}`);
      } else {
        seenIds.add(note.id);
      }

      if (!note.content || typeof note.content !== 'string') {
        issues.push(`索引 ${index}: 内容无效`);
      }

      if (note.tags && !Array.isArray(note.tags)) {
        issues.push(`索引 ${index}: 标签格式错误`);
      }
    });

    return {
      valid: issues.length === 0,
      totalNotes: notes.length,
      issues,
      duplicateIds: Array.from(duplicateIds)
    };
  }
};
