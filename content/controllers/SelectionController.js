/**
 * 选择控制器
 * 负责管理笔记选择状态和相关操作
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.SelectionController = class SelectionController {
  static selectedNotes = new Map(); // noteId -> noteData
  static selectionMode = 'manual'; // 'manual', 'all', 'visible', 'filtered'
  static isInitialized = false;

  /**
   * 初始化选择控制器
   */
  static initialize() {
    if (this.isInitialized) return;

    this.setupEventListeners();
    this.injectSelectionUI();
    this.isInitialized = true;
    
    console.log('SelectionController 已初始化');
  }

  /**
   * 设置事件监听器
   */
  static setupEventListeners() {
    // 监听笔记点击选择
    document.addEventListener('click', (e) => {
      const noteElement = this.findNoteElement(e.target);
      if (noteElement && e.target.classList.contains('flomo-note-selector')) {
        e.preventDefault();
        e.stopPropagation();
        this.toggleNoteSelection(noteElement);
      }
    });

    // 监听键盘快捷键
    document.addEventListener('keydown', (e) => {
      this.handleKeyboardShortcuts(e);
    });

    // 监听页面变化
    if (window.FlomoDOM?.ChangeObserver) {
      window.FlomoDOM.ChangeObserver.on('notesChanged', () => {
        this.refreshSelectionUI();
      });
    }
  }

  /**
   * 注入选择UI
   */
  static injectSelectionUI() {
    // 为页面中的笔记添加选择按钮
    this.addSelectionButtons();
    
    // 定期检查新笔记
    setInterval(() => {
      this.addSelectionButtons();
    }, 2000);
  }

  /**
   * 为笔记添加选择按钮
   */
  static addSelectionButtons() {
    const noteElements = window.FlomoDOM?.SelectorManager?.findGlobalElements('note') || [];
    
    noteElements.forEach(noteElement => {
      if (!noteElement.querySelector('.flomo-note-selector')) {
        this.addSelectionButton(noteElement);
      }
    });
  }

  /**
   * 为单个笔记添加选择按钮
   * @param {Element} noteElement - 笔记元素
   */
  static addSelectionButton(noteElement) {
    const button = document.createElement('button');
    button.className = 'flomo-note-selector';
    button.innerHTML = '☐';
    button.title = '选择此笔记';
    
    // 设置按钮样式
    button.style.cssText = `
      position: absolute;
      top: 8px;
      right: 8px;
      width: 24px;
      height: 24px;
      border: 2px solid #ddd;
      border-radius: 4px;
      background: white;
      cursor: pointer;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
      transition: all 0.2s ease;
    `;

    // 确保笔记元素有相对定位
    if (getComputedStyle(noteElement).position === 'static') {
      noteElement.style.position = 'relative';
    }

    noteElement.appendChild(button);
  }

  /**
   * 切换笔记选择状态
   * @param {Element} noteElement - 笔记元素
   */
  static toggleNoteSelection(noteElement) {
    const noteData = window.FlomoDOM?.NoteExtractor?.extract(noteElement);
    if (!noteData) return;

    const isSelected = this.selectedNotes.has(noteData.id);
    
    if (isSelected) {
      this.deselectNote(noteData.id);
    } else {
      this.selectNote(noteData);
    }

    this.updateSelectionUI(noteElement, !isSelected);
    this.notifySelectionChanged();
  }

  /**
   * 选择笔记
   * @param {Object} noteData - 笔记数据
   */
  static selectNote(noteData) {
    this.selectedNotes.set(noteData.id, noteData);
  }

  /**
   * 取消选择笔记
   * @param {string} noteId - 笔记ID
   */
  static deselectNote(noteId) {
    this.selectedNotes.delete(noteId);
  }

  /**
   * 全选笔记
   */
  static selectAllNotes() {
    const allNotes = window.FlomoDOM?.NotesCollector?.getAllNotes() || [];
    
    allNotes.forEach(noteData => {
      this.selectNote(noteData);
    });

    this.selectionMode = 'all';
    this.refreshSelectionUI();
    this.notifySelectionChanged();
  }

  /**
   * 清空选择
   */
  static clearSelection() {
    this.selectedNotes.clear();
    this.selectionMode = 'manual';
    this.refreshSelectionUI();
    this.notifySelectionChanged();
  }

  /**
   * 选择无标签笔记
   */
  static selectUntaggedNotes() {
    const allNotes = window.FlomoDOM?.NotesCollector?.getAllNotes() || [];
    let untaggedCount = 0;

    allNotes.forEach(noteData => {
      // 检查笔记是否有标签
      const hasTags = noteData.tags && noteData.tags.length > 0;

      if (!hasTags) {
        this.selectNote(noteData);
        untaggedCount++;
      }
    });

    this.selectionMode = 'untagged';
    this.refreshSelectionUI();
    this.notifySelectionChanged();

    // 显示选择结果
    if (window.FlomoUI?.Toast) {
      if (untaggedCount > 0) {
        window.FlomoUI.Toast.success(`已选择 ${untaggedCount} 条无标签笔记`);
      } else {
        window.FlomoUI.Toast.info('没有找到无标签的笔记');
      }
    }
  }

  /**
   * 反选
   */
  static invertSelection() {
    const allNotes = window.FlomoDOM?.NotesCollector?.getAllNotes() || [];
    const newSelection = new Map();

    allNotes.forEach(noteData => {
      if (!this.selectedNotes.has(noteData.id)) {
        newSelection.set(noteData.id, noteData);
      }
    });

    this.selectedNotes = newSelection;
    this.selectionMode = 'manual';
    this.refreshSelectionUI();
    this.notifySelectionChanged();
  }

  /**
   * 更新选择UI
   * @param {Element} noteElement - 笔记元素
   * @param {boolean} isSelected - 是否选中
   */
  static updateSelectionUI(noteElement, isSelected) {
    const button = noteElement.querySelector('.flomo-note-selector');
    if (!button) return;

    if (isSelected) {
      button.innerHTML = '☑';
      button.classList.add('is-on');
      button.style.background = 'var(--accent)';
      button.style.color = 'white';
      button.style.borderColor = 'var(--accent)';
      noteElement.classList.add('is-selected');
    } else {
      button.innerHTML = '☐';
      button.classList.remove('is-on');
      button.style.background = 'white';
      button.style.color = '#666';
      button.style.borderColor = '#ddd';
      noteElement.classList.remove('is-selected');
    }
  }

  /**
   * 刷新所有选择UI
   */
  static refreshSelectionUI() {
    const noteElements = window.FlomoDOM?.SelectorManager?.findGlobalElements('note') || [];
    
    noteElements.forEach(noteElement => {
      const noteData = window.FlomoDOM?.NoteExtractor?.extract(noteElement);
      if (noteData) {
        const isSelected = this.selectedNotes.has(noteData.id);
        this.updateSelectionUI(noteElement, isSelected);
      }
    });
  }

  /**
   * 查找笔记元素
   * @param {Element} element - 起始元素
   * @returns {Element|null} 笔记元素
   */
  static findNoteElement(element) {
    if (!element) return null;

    // 检查元素本身
    if (window.FlomoDOM?.SelectorManager?.matches(element, 'note')) {
      return element;
    }

    // 向上查找
    return element.closest(
      window.FlomoDOM?.SelectorManager?.getSelectors('note').join(',') || '.memo'
    );
  }

  /**
   * 处理键盘快捷键
   * @param {KeyboardEvent} e - 键盘事件
   */
  static handleKeyboardShortcuts(e) {
    // Ctrl/Cmd + A: 全选
    if ((e.ctrlKey || e.metaKey) && e.key === 'a' && e.shiftKey) {
      e.preventDefault();
      this.selectAllNotes();
      return;
    }

    // Ctrl/Cmd + D: 清空选择
    if ((e.ctrlKey || e.metaKey) && e.key === 'd' && e.shiftKey) {
      e.preventDefault();
      this.clearSelection();
      return;
    }

    // Ctrl/Cmd + I: 反选
    if ((e.ctrlKey || e.metaKey) && e.key === 'i' && e.shiftKey) {
      e.preventDefault();
      this.invertSelection();
      return;
    }
  }

  /**
   * 通知选择变化
   */
  static notifySelectionChanged() {
    const selectedNotes = Array.from(this.selectedNotes.values());
    
    document.dispatchEvent(new CustomEvent('notes:selection-changed', {
      detail: {
        count: selectedNotes.length,
        selectedNotes,
        selectionMode: this.selectionMode
      }
    }));
  }

  /**
   * 更新选择（外部调用）
   * @param {Array} selectedNotes - 选中的笔记数组
   */
  static updateSelection(selectedNotes) {
    // 这个方法由UIController调用，用于同步选择状态
    console.log('SelectionController 收到选择更新:', selectedNotes.length);
  }

  /**
   * 获取选中的笔记
   * @returns {Array} 选中的笔记数组
   */
  static getSelectedNotes() {
    return Array.from(this.selectedNotes.values());
  }

  /**
   * 获取选中的笔记元素
   * @returns {Array} 选中的笔记元素数组
   */
  static getSelectedNoteElements() {
    return this.getSelectedNotes().map(note => note.element).filter(Boolean);
  }

  /**
   * 检查笔记是否被选中
   * @param {string} noteId - 笔记ID
   * @returns {boolean} 是否被选中
   */
  static isNoteSelected(noteId) {
    return this.selectedNotes.has(noteId);
  }

  /**
   * 获取选择统计
   * @returns {Object} 选择统计信息
   */
  static getSelectionStats() {
    const selectedNotes = this.getSelectedNotes();
    const totalWords = selectedNotes.reduce((sum, note) => sum + (note.wordCount || 0), 0);
    const allTags = new Set();
    
    selectedNotes.forEach(note => {
      if (note.tags) {
        note.tags.forEach(tag => allTags.add(tag));
      }
    });

    return {
      count: selectedNotes.length,
      totalWords,
      uniqueTags: allTags.size,
      selectionMode: this.selectionMode
    };
  }

  /**
   * 销毁选择控制器
   */
  static destroy() {
    this.selectedNotes.clear();
    this.selectionMode = 'manual';
    
    // 移除所有选择按钮
    document.querySelectorAll('.flomo-note-selector').forEach(button => {
      button.remove();
    });

    // 移除选中状态
    document.querySelectorAll('.is-selected').forEach(element => {
      element.classList.remove('is-selected');
    });

    this.isInitialized = false;
    console.log('SelectionController 已销毁');
  }
};
