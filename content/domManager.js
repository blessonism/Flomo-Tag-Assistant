/**
 * DOM操作管理器 - Facade
 * 保持向后兼容的统一接口，内部调用重构后的模块
 * 
 * 注意：此文件中的大部分方法已标记为 @deprecated
 * 建议直接使用 window.FlomoDOM.* 命名空间下的新模块
 */

class DOMManager { // eslint-disable-line no-unused-vars
  static keyElements = {};
  
  // 保持向后兼容的选择器常量
  static noteSelectors = [
    '.memo.normal', '.memo', '[data-slug]', '[data-testid="memo-item"]',
    '.memo-item', '.note-item', '.card-memo', '.memo-card'
  ];

  static tagSelectors = [
    '[data-testid="tag"]', '.tag-label', '.tag-label span', '.tag',
    '.tag-item', '.hashtag', 'a[href*="/tag/"]'
  ];

  /**
   * 检查是否为UI元素文本
   * @deprecated 使用 window.FlomoDOM.TextCleaner.isUIElement() 替代
   */
  static isUIElement(text) {
    return window.FlomoDOM?.TextCleaner?.isUIElement(text) || false;
  }

  /**
   * 清理标签文本，移除多余的数字和字符
   * @deprecated 使用 window.FlomoDOM.TextCleaner.cleanTagText() 替代
   */
  static cleanTagText(tagText) {
    return window.FlomoDOM?.TextCleaner?.cleanTagText(tagText) || '';
  }

  /**
   * 初始化DOM管理器
   */
  static initialize(keyElements) {
    this.keyElements = keyElements;
    this.setupMutationObserver();
    console.log('DOMManager 已初始化');
  }

  /**
   * 设置DOM变化监听器
   * @deprecated 使用 window.FlomoDOM.ChangeObserver.initialize() 替代
   */
  static setupMutationObserver() {
    if (window.FlomoDOM?.ChangeObserver) {
      window.FlomoDOM.ChangeObserver.initialize();
      window.FlomoDOM.ChangeObserver.on('notesChanged', () => {
        this.onNotesChanged();
      });
      return window.FlomoDOM.ChangeObserver.observer;
    }
    return null;
  }

  /**
   * 笔记变化回调
   */
  static onNotesChanged() {
    setTimeout(() => {
      if (typeof UIInjector !== 'undefined' && UIInjector.handleNotesChanged) {
        UIInjector.handleNotesChanged();
      }
    }, 100);
  }

  /**
   * 提取单条笔记内容
   * @deprecated 使用 window.FlomoDOM.NoteExtractor.extract() 替代
   */
  static extractNoteContent(noteElement) {
    return window.FlomoDOM?.NoteExtractor?.extract(noteElement) || null;
  }

  /**
   * 提取文本内容，排除标签部分
   * @deprecated 使用 window.FlomoDOM.NoteExtractor.extractTextWithoutTags() 替代
   */
  static extractTextWithoutTags(element) {
    return window.FlomoDOM?.NoteExtractor?.extractTextWithoutTags(element) || '';
  }

  /**
   * 从笔记中提取标签
   * @deprecated 使用 window.FlomoDOM.NoteExtractor.extractTags() 替代
   */
  static extractTagsFromNote(noteElement) {
    return window.FlomoDOM?.NoteExtractor?.extractTags(noteElement) || [];
  }

  /**
   * 提取笔记时间戳
   * @deprecated 使用 window.FlomoDOM.NoteExtractor.extractTimestamp() 替代
   */
  static extractNoteTimestamp(noteElement) {
    return window.FlomoDOM?.NoteExtractor?.extractTimestamp(noteElement) || null;
  }

  /**
   * 生成笔记唯一ID
   * @deprecated 使用 window.FlomoDOM.HashUtils.generateNoteId() 替代
   */
  static generateNoteId(noteElement) {
    return window.FlomoDOM?.HashUtils?.generateNoteId(noteElement) || 'unknown';
  }

  /**
   * 生成简单哈希
   * @deprecated 使用 window.FlomoDOM.HashUtils.generateHash() 替代
   */
  static generateHash(str) {
    return window.FlomoDOM?.HashUtils?.generateHash(str) || '0';
  }

  /**
   * 获取页面中的所有笔记
   * @deprecated 使用 window.FlomoDOM.NotesCollector.getAllNotes() 替代
   */
  static getAllNotes() {
    return window.FlomoDOM?.NotesCollector?.getAllNotes() || [];
  }

  /**
   * 去重笔记（移除重复内容）
   * @deprecated 使用 window.FlomoDOM.NotesCollector.deduplicateNotes() 替代
   */
  static deduplicateNotes(notes) {
    return window.FlomoDOM?.NotesCollector?.deduplicateNotes(notes) || [];
  }

  /**
   * 获取选中的笔记
   * @deprecated 使用 window.FlomoDOM.NotesCollector.getSelectedNotes() 替代
   */
  static getSelectedNotes() {
    return window.FlomoDOM?.NotesCollector?.getSelectedNotes() || [];
  }

  /**
   * 向上查找笔记容器
   * @deprecated 使用 window.FlomoDOM.NotesCollector.findNoteContainer() 替代
   */
  static findNoteContainer(element) {
    return window.FlomoDOM?.NotesCollector?.findNoteContainer(element) || null;
  }

  /**
   * 提取用户所有标签
   * @deprecated 使用 window.FlomoDOM.TagExtractor.extractAllUserTags() 替代
   */
  static extractAllUserTags() {
    return window.FlomoDOM?.TagExtractor?.extractAllUserTags() || [];
  }

  /**
   * 提取标签及其使用次数
   * @deprecated 使用 window.FlomoDOM.TagExtractor.extractAllUserTagsWithCount() 替代
   */
  static extractAllUserTagsWithCount() {
    return window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount() || [];
  }

  /**
   * 模拟添加标签操作
   * @deprecated 使用 window.FlomoDOM.TagEditor.addTagToNote() 替代
   */
  static async addTagToNote(noteElement, tag) {
    if (window.FlomoDOM?.TagEditor) {
      return await window.FlomoDOM.TagEditor.addTagToNote(noteElement, tag);
    }
    return false;
  }

  /**
   * 一次性为单条笔记添加多个标签
   * @deprecated 使用 window.FlomoDOM.TagEditor.addTagsToNote() 替代
   */
  static async addTagsToNote(noteElement, tags) {
    if (window.FlomoDOM?.TagEditor) {
      return await window.FlomoDOM.TagEditor.addTagsToNote(noteElement, tags);
    }
    return { added: [], skipped: [] };
  }

  /**
   * 批量添加标签
   * @deprecated 使用 window.FlomoDOM.BatchProcessor.batchAddTags() 替代
   */
  static async batchAddTags(noteElements, tags, progressCallback) {
    if (window.FlomoDOM?.BatchProcessor) {
      return await window.FlomoDOM.BatchProcessor.batchAddTags(noteElements, tags, {
        progressCallback
      });
    }
    return { success: [], failed: [], total: 0 };
  }

  /**
   * 获取DOM统计信息
   * @deprecated 使用 window.FlomoDOM.StatsCollector.getPageStats() 替代
   */
  static getPageStats() {
    return window.FlomoDOM?.StatsCollector?.getPageStats() || {};
  }

  /**
   * 测试DOM提取功能
   * @deprecated 使用 window.FlomoDOM.StatsCollector.runExtractionTest() 替代
   */
  static testExtraction() {
    return window.FlomoDOM?.StatsCollector?.runExtractionTest() || {};
  }

  // 编辑模式相关方法的简化代理
  static findEditorElement(noteElement) {
    return window.FlomoDOM?.EditModeManager?.findEditorElement(noteElement) || null;
  }

  static async ensureEditMode(noteElement, timeout = 5000) {
    if (window.FlomoDOM?.EditModeManager) {
      return await window.FlomoDOM.EditModeManager.ensureEditMode(noteElement, timeout);
    }
    return null;
  }

  static async waitForEditMode(noteElement, timeout = 5000) {
    if (window.FlomoDOM?.EditModeManager) {
      return await window.FlomoDOM.EditModeManager.waitForEditMode(noteElement, timeout);
    }
    return false;
  }

  static async ensureExitEditMode(noteElement, editorElement = null, timeout = 1800) {
    if (window.FlomoDOM?.EditModeManager) {
      return await window.FlomoDOM.EditModeManager.ensureExitEditMode(noteElement, editorElement, timeout);
    }
    return false;
  }

  static async triggerSave(noteElement) {
    if (window.FlomoDOM?.TagEditor) {
      return await window.FlomoDOM.TagEditor.triggerSave(noteElement);
    }
  }
}

// 暴露到全局，保持向后兼容性
window.DOMManager = DOMManager;

console.log('DOMManager Facade 已加载并暴露到全局');
