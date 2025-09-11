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
  static leftGutterPx = 200; // 默认左侧区域宽度

  /**
   * 初始化选择控制器
   */
  static initialize() {
    if (this.isInitialized) return;

    this.setupEventListeners();
    this.injectSelectionUI();
    this.applyLeftGutterWidth(this.leftGutterPx);
    // 异步加载配置并应用左侧区域宽度
    try {
      chrome.runtime.sendMessage({ type: 'GET_CONFIG' }, (response) => {
        const cfg = response?.data || response || {};
        const px = Math.max(24, parseInt(cfg.selectionLeftGutterPx || 200));
        this.applyLeftGutterWidth(px);
        console.log('[SelectionController] 已应用配置(来自GET_CONFIG): leftGutterPx =', px);
      });
    } catch (_) {}
    // 直接从 storage.local 读取一次，作为兜底（避免消息路径异常）
    try {
      chrome.storage?.local?.get?.('extension_config', (obj) => {
        const cfg = obj?.extension_config || {};
        if (cfg && typeof cfg.selectionLeftGutterPx !== 'undefined') {
          const px = Math.max(24, parseInt(cfg.selectionLeftGutterPx));
          if (!isNaN(px)) {
            this.applyLeftGutterWidth(px);
            console.log('[SelectionController] 已应用配置(来自storage.local): leftGutterPx =', px);
          }
        }
      });
    } catch(_) {}
    this.initTutorial();
    this.isInitialized = true;

    console.log('SelectionController 已初始化');
  }

  /**
   * 应用左侧区域宽度（像素）并更新CSS变量
   */
  static applyLeftGutterWidth(px) {
    if (typeof px !== 'number' || isNaN(px)) return;
    const clamped = Math.max(24, px);
    this.leftGutterPx = clamped;
    try {
      document.documentElement.style.setProperty('--flomo-left-gutter-px', `${clamped}px`);
    } catch (_) {}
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
    // 方案A（调整）：单击不再切换选择，避免与双击冲突
    // 仅在点击页面空白处时清空选择，且不干扰站点默认行为
    document.addEventListener(
      'click',
      (e) => {
        const noteElement = this.findNoteElement(e.target);
        if (noteElement) {
          // 左侧区域的单击：阻止进入编辑，但不改变选中状态
          const hasTextSelection = window.getSelection().toString().length > 0;
          if (!hasTextSelection && this.isLeftAreaClick(e, noteElement)) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
          return;
        }

        // 点击在笔记之外，清空选择（不影响站点默认行为，不拦截事件）
        if (!e.target.closest('.flomo-extension-panel')) {
          this.clearSelection();
        }
      },
      true
    );

    // 方案B（调整）：仅当双击发生在左侧区域时才切换选中
    document.addEventListener(
      'dblclick',
      (e) => {
        const noteElement = this.findNoteElement(e.target);
        if (!noteElement) return;

        // 仅在左侧区域内响应双击（不依赖热点，以便左侧也能起始文本选择）
        if (!this.isLeftAreaClick(e, noteElement)) return;

        // 排除保存按钮与内置交互（理论上热点内不会包含这些）
        const isSaveElement = e.target.closest(
          '.saveBtn, .save-button, [data-action="save"], button[title*="保存"], .confirm-button, .submit-button'
        );
        if (isSaveElement) return;

        // 双击左侧区域：切换选中并拦截，防止进入编辑
        e.preventDefault();
        e.stopImmediatePropagation();
        this.toggleNoteSelection(noteElement);
      },
      true
    );

    // 右侧双击进入编辑：立即隐藏选中徽章（不阻止编辑）
    document.addEventListener(
      'dblclick',
      (e) => {
        const noteElement = this.findNoteElement(e.target);
        if (!noteElement) return;
        if (this.isLeftAreaClick(e, noteElement)) return; // 仅处理右侧

        // 预先标记为编辑态，立即隐藏徽章；不拦截事件，保留原生编辑行为
        noteElement.classList.add('flomo-editing-active');
      },
      true
    );

    // 文本选择拖拽期间，禁用左侧热点的指针事件，避免跨越左侧区域时丢失文本选择
    document.addEventListener(
      'mousedown',
      (e) => {
        try {
          if (e.button !== 0) return; // 仅处理左键
          // 若按下发生在热点内，保留热点以便双击/点击逻辑
          if (e.target.closest('.flomo-note-left-hotspot')) return;
          // 其他情况（通常是从正文开始拖拽选择）暂时禁用热点
          document.body.classList.add('flomo-disable-hotspot');
        } catch (_) {}
      },
      true
    );

    document.addEventListener(
      'mouseup',
      () => {
        document.body.classList.remove('flomo-disable-hotspot');
      },
      true
    );

    // 方案C：右键选择作为备选
    document.addEventListener('contextmenu', (e) => {
      const noteElement = this.findNoteElement(e.target);
      if (noteElement && e.ctrlKey) { // Ctrl+右键选择
        e.preventDefault();
        e.stopImmediatePropagation();
        this.toggleNoteSelection(noteElement);
      }
    }, true);

    // 编辑态切换时隐藏/显示选中徽章：根据编辑输入的焦点变化
    const editInputsSelector = (window.FlomoDOM?.SelectorManager?.getEditSelectors('inputs') || []).join(',');
    const saveButtonsSelector = (window.FlomoDOM?.SelectorManager?.getEditSelectors('saveButtons') || []).join(',');
    const cancelButtonsSelector = (window.FlomoDOM?.SelectorManager?.getEditSelectors('cancelButtons') || []).join(',');
    if (editInputsSelector) {
      document.addEventListener('focusin', (e) => {
        const input = e.target.closest(editInputsSelector);
        if (!input) return;
        const noteElement = this.findNoteElement(input);
        if (noteElement) noteElement.classList.add('flomo-editing-active');
      }, true);

      document.addEventListener('focusout', (e) => {
        const input = e.target.closest(editInputsSelector);
        if (!input) return;
        setTimeout(() => {
          const noteElement = this.findNoteElement(input);
          if (!noteElement) return;
          const active = document.activeElement;
          if (!active || !noteElement.contains(active) || !active.matches(editInputsSelector)) {
            noteElement.classList.remove('flomo-editing-active');
          }
        }, 50);
      }, true);
    }

    // 点击保存/取消后，调度一次（或多次）徽章判定，以覆盖部分UI中未触发focusout的情况
    const handleFinalizeClick = (e) => {
      const target = e.target;
      if (!target) return;
      const noteElement = this.findNoteElement(target);
      if (!noteElement) return;

      const isSaveMatch = saveButtonsSelector && target.closest(saveButtonsSelector);
      const isCancelMatch = cancelButtonsSelector && target.closest(cancelButtonsSelector);

      // 额外的文本匹配（适配 <span>取消</span> 这类结构）
      const text = (target.textContent || target.innerText || '').trim();
      const textLooksLikeCancel = /取消|关闭|收起/.test(text);
      const textLooksLikeSave = /保存|确认|完成/.test(text);

      // 限制在当前笔记内寻找“文本按钮”祖先，避免全局误判
      let textAncestorIsButton = false;
      if (textLooksLikeCancel || textLooksLikeSave) {
        let el = target;
        let depth = 0;
        while (el && depth < 3 && noteElement.contains(el)) {
          if (el.matches && el.matches('button, [role="button"], .el-button, .el-button--text, .el-dialog__footer *')) {
            textAncestorIsButton = true;
            break;
          }
          el = el.parentElement;
          depth++;
        }
      }

      const isSave = isSaveMatch || (textLooksLikeSave && textAncestorIsButton);
      const isCancel = isCancelMatch || (textLooksLikeCancel && textAncestorIsButton);
      if (!isSave && !isCancel) return;

      // 不拦截默认行为，仅在UI反应后重新判定徽章
      const schedule = (delay) => setTimeout(() => {
        if (noteElement) {
          if (this.isNoteCurrentlyEditing(noteElement)) {
            noteElement.classList.add('flomo-editing-active');
          } else {
            noteElement.classList.remove('flomo-editing-active');
          }
        }
        this.updateEditingBadges();
      }, delay);
      [30, 120, 300, 600, 1000].forEach(schedule);
    };
    document.addEventListener('click', handleFinalizeClick, true);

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
        // 新增笔记时补充注入热点区域，并同步刷新选中态
        this.addSelectionButtons();
        this.refreshSelectionUI();
      });
      // 结构变化（进入/退出编辑、属性变化等）时，同步编辑态徽章显示
      window.FlomoDOM.ChangeObserver.on('structureChanged', () => {
        this.updateEditingBadges();
      });
    }

    // 监听配置变更（无需刷新页面）：当 options 保存到 chrome.storage.local 后，这里实时更新左侧区域宽度
    try {
      if (chrome?.storage?.onChanged) {
        chrome.storage.onChanged.addListener((changes, areaName) => {
          if (areaName !== 'local') return;
          const cfgChange = changes?.extension_config;
          if (cfgChange && cfgChange.newValue) {
            const px = parseInt(cfgChange.newValue.selectionLeftGutterPx);
            if (!isNaN(px)) {
              this.applyLeftGutterWidth(px);
              console.log('[SelectionController] 监听到配置变更: leftGutterPx =', px);
            }
          }
        });
      }
    } catch (_) {}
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

      // 注入左侧热点区域以增强双击选中体验
      if (!noteElement.querySelector('.flomo-note-left-hotspot')) {
        try {
          if (getComputedStyle(noteElement).position === 'static') {
            noteElement.style.position = 'relative';
          }

          const hotspot = document.createElement('div');
          hotspot.className = 'flomo-note-left-hotspot';
          hotspot.setAttribute('aria-hidden', 'true');

          // 事件：拦截点击序列，避免站点进入编辑
          const stopAll = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            ev.stopImmediatePropagation?.();
          };

          hotspot.addEventListener('mousedown', stopAll, true);
          // 单击左侧热点：不触发选中，避免误操作；仅拦截以防触发编辑
          hotspot.addEventListener('click', stopAll, true);
          hotspot.addEventListener('mouseup', stopAll, true);

          // 双击：在选中/未选中之间切换
          hotspot.addEventListener(
            'dblclick',
            (ev) => {
              stopAll(ev);
              this.toggleNoteSelection(noteElement);
            },
            true
          );

          noteElement.appendChild(hotspot);
        } catch (e) {
          console.warn('[SelectionController] 注入左侧热点失败:', e);
        }
      }
    });
  }

  /**
   * 将笔记设置为选中（幂等），并刷新UI与事件
   * @param {Element} noteElement
   */
  static _selectNoteElement(noteElement) {
    const noteData = window.FlomoDOM?.NoteExtractor?.extract(noteElement);
    if (!noteData) return;
    this.selectNote(noteData);
    this.updateSelectionUI(noteElement, true);
    this.notifySelectionChanged();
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
    // 刷新时也同步一次徽章显示
    this.updateEditingBadges();
  }

  /**
   * 根据当前是否处于编辑态，统一同步徽章隐藏/显示
   */
  static updateEditingBadges() {
    const noteElements = window.FlomoDOM?.SelectorManager?.findGlobalElements('note') || [];
    noteElements.forEach((noteElement) => {
      if (this.isNoteCurrentlyEditing(noteElement)) {
        noteElement.classList.add('flomo-editing-active');
      } else {
        noteElement.classList.remove('flomo-editing-active');
      }
    });
  }

  /**
   * 判断笔记是否处于编辑态（稳健版）
   */
  static isNoteCurrentlyEditing(noteElement) {
    try {
      if (!noteElement) return false;
      const container = window.FlomoDOM?.EditModeManager?.findNoteContainer
        ? window.FlomoDOM.EditModeManager.findNoteContainer(noteElement) || noteElement
        : noteElement;

      // 若容器或卡片带有编辑态class
      if (container.classList.contains('editing') || noteElement.classList.contains('editing')) {
        return true;
      }

      const inputsSel = (window.FlomoDOM?.SelectorManager?.getEditSelectors('inputs') || []).join(',');
      const saveSel = (window.FlomoDOM?.SelectorManager?.getEditSelectors('saveButtons') || []).join(',');
      const editor = inputsSel ? container.querySelector(inputsSel) : null;

      // 存在“保存按钮”通常意味着处于编辑态
      if (saveSel && container.querySelector(saveSel)) return true;

      if (editor) {
        const active = document.activeElement;
        const activeInEditor = !!(active && (active === editor || editor.contains(active)));
        const editorVisible = !!(editor instanceof Element && editor.offsetParent !== null);
        if (activeInEditor && editorVisible) return true;
      }

      return false;
    } catch (_) {
      return false;
    }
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

      // 左侧区域宽度：配置的像素宽度，但不超过卡片实际宽度
      const leftAreaWidth = Math.min(cardWidth, Math.max(24, this.leftGutterPx || 200));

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
