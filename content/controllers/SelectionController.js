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
    this.initTutorial();
    this.isInitialized = true;

    console.log('SelectionController 已初始化');
  }

  /**
   * 初始化教程
   */
  static initTutorial() {
    // 检查是否需要显示教程
    const hasShown = localStorage.getItem('flomo-tutorial-shown');
    if (!hasShown) {
      // 延迟3秒显示教程，让用户先熟悉界面
      setTimeout(() => {
        this.showTutorial();
        localStorage.setItem('flomo-tutorial-shown', 'true');
      }, 3000);
    }
  }

  /**
   * 显示教程
   */
  static showTutorial() {
    if (window.FlomoTutorial) {
      window.FlomoTutorial.show();
    } else {
      // 如果教程组件还没加载，创建简单版本
      this.showSimpleTutorial();
    }
  }

  /**
   * 显示简单教程
   */
  static showSimpleTutorial() {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(4px);
    `;

    overlay.innerHTML = `
      <div style="background: white; border-radius: 16px; padding: 32px; max-width: 500px; width: 90%;
                  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3); text-align: center;">
        <h2 style="font-size: 24px; font-weight: 700; color: #1a1a1a; margin-bottom: 16px;">
          🎯 笔记选择功能
        </h2>
        <p style="font-size: 16px; color: #64748b; line-height: 1.6; margin-bottom: 24px;">
          您可以通过以下方式选择笔记：<br><br>
          • <strong>双击卡片左侧</strong>选择笔记<br>
          • <strong>双击卡片右侧</strong>进入编辑模式<br>
          • <strong>Ctrl+右键</strong>点击笔记<br>
          • 选中的笔记会显示<strong>绿色光晕</strong>
        </p>
        <button onclick="this.parentElement.parentElement.remove()"
                style="padding: 12px 24px; border: none; background: var(--accent);
                       color: white; border-radius: 8px; cursor: pointer; font-size: 16px;">
          开始使用
        </button>
      </div>
    `;

    document.body.appendChild(overlay);
  }

  /**
   * 设置事件监听器
   */
  static setupEventListeners() {
    // 方案A：高优先级事件捕获
    document.addEventListener('click', (e) => {
      const noteElement = this.findNoteElement(e.target);

      if (noteElement) {
        // 检查是否点击了链接、按钮等交互元素
        const isInteractiveElement = e.target.closest('a, button, input, textarea, select, [contenteditable="true"]');
        const isEditElement = e.target.closest('.edit-button, .edit-icon, [data-action="edit"], .display, .mainContent, .content.copy-allowed, .richText');
        // 排除保存按钮和编辑相关按钮
        const isSaveElement = e.target.closest('.saveBtn, .save-button, [data-action="save"], button[title*="保存"], .confirm-button, .submit-button');

        // 检查是否有文本被选中（用户可能正在选择文本）
        const hasTextSelection = window.getSelection().toString().length > 0;

        if (!isInteractiveElement && !isEditElement && !isSaveElement && !hasTextSelection) {
          // 只有在没有文本选择的情况下才阻止默认行为
          e.preventDefault();
          e.stopImmediatePropagation();
          this.toggleNoteSelection(noteElement);
        }
      }
    }, true); // 使用捕获阶段

    // 方案B：区域划分的双击处理
    document.addEventListener('dblclick', (e) => {
      const noteElement = this.findNoteElement(e.target);
      if (noteElement) {
        // 排除保存按钮和编辑相关元素
        const isSaveElement = e.target.closest('.saveBtn, .save-button, [data-action="save"], button[title*="保存"], .confirm-button, .submit-button');
        const isEditElement = e.target.closest('button, input, textarea, select, [contenteditable="true"]');

        if (!isSaveElement && !isEditElement) {
          // 检查是否有文本被选中
          const hasTextSelection = window.getSelection().toString().length > 0;

          // 检测双击位置是否在左侧区域
          if (this.isLeftAreaClick(e, noteElement) && !hasTextSelection) {
            // 左侧区域且无文本选择：选中标签
            e.preventDefault();
            e.stopImmediatePropagation();
            this.toggleNoteSelection(noteElement);
          }
          // 右侧区域或有文本选择：不阻止事件，保持Flomo原有编辑功能
        }
      }
    }, true);

    // 方案C：右键选择作为备选
    document.addEventListener('contextmenu', (e) => {
      const noteElement = this.findNoteElement(e.target);
      if (noteElement && e.ctrlKey) { // Ctrl+右键选择
        e.preventDefault();
        e.stopImmediatePropagation();
        this.toggleNoteSelection(noteElement);
      }
    }, true);

    // 监听键盘快捷键和区域提示
    document.addEventListener('keydown', (e) => {
      this.handleKeyboardShortcuts(e);

      // Shift键显示区域划分提示
      if (e.key === 'Shift') {
        document.body.classList.add('show-area-hints');
      }
    });

    document.addEventListener('keyup', (e) => {
      // 释放Shift键隐藏区域提示
      if (e.key === 'Shift') {
        document.body.classList.remove('show-area-hints');
      }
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

    // 移除定期检查 - 改为事件驱动
    // setInterval 会导致频繁的日志输出和性能问题
  }

  /**
   * 为笔记添加选择按钮
   */
  static addSelectionButtons() {
    const noteElements = window.FlomoDOM?.SelectorManager?.findGlobalElements('note') || [];

    // 只在首次初始化时输出日志
    if (noteElements.length > 0 && !this._hasLoggedNoteCount) {
      console.log(`🔍 SelectionController: 找到 ${noteElements.length} 个笔记元素`);
      this._hasLoggedNoteCount = true;
    }

    noteElements.forEach((noteElement) => {
      if (!noteElement.querySelector('.flomo-note-selector')) {
        this.addSelectionButton(noteElement);
      }
    });
  }

  /**
   * 为单个笔记添加选择按钮 - 不再需要按钮
   * @param {Element} noteElement - 笔记元素
   */
  static addSelectionButton(noteElement) {
    // 完全移除按钮，只保持卡片原有样式
    if (getComputedStyle(noteElement).position === 'static') {
      noteElement.style.position = 'relative';
    }
    // 移除冗余日志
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
    // 极简设计：只切换CSS类，通过光晕和胶囊显示选中状态
    if (isSelected) {
      noteElement.classList.add('is-selected');
    } else {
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
   * 检测点击是否在卡片左侧区域
   * @param {MouseEvent} event - 鼠标事件
   * @param {Element} noteElement - 笔记元素
   * @returns {boolean} 是否在左侧区域
   */
  static isLeftAreaClick(event, noteElement) {
    try {
      // 获取笔记卡片的边界信息
      const rect = noteElement.getBoundingClientRect();

      // 计算点击位置相对于卡片的坐标
      const clickX = event.clientX - rect.left;
      const cardWidth = rect.width;

      // 左侧区域占40%，右侧区域占60%
      const leftAreaWidth = cardWidth * 0.4;

      console.log(`[SelectionController] 双击检测: 点击位置=${clickX.toFixed(1)}, 卡片宽度=${cardWidth.toFixed(1)}, 左侧区域=${leftAreaWidth.toFixed(1)}`);

      return clickX <= leftAreaWidth;
    } catch (error) {
      console.warn('[SelectionController] 区域检测失败:', error);
      // 出错时默认为左侧区域，保持选中功能
      return true;
    }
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
    // 这个方法已废弃，不再需要外部同步
    // SelectionController 自己管理选择状态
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
