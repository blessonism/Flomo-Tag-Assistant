/**
 * 编辑模式管理器
 * 负责管理笔记的编辑模式进入、退出和状态检测
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.EditModeManager = class EditModeManager {
  /**
   * 查找笔记容器内的编辑输入元素
   * @param {Element} noteElement - 笔记元素
   * @returns {Element|null} 编辑器元素
   */
  static findEditorElement(noteElement) {
    if (!noteElement) return null;

    const container = this.findNoteContainer(noteElement);
    if (!container) return null;

    // 使用SelectorManager获取编辑输入选择器
    const selectors = window.FlomoDOM.SelectorManager.getEditSelectors('inputs');
    
    for (const selector of selectors) {
      const element = container.querySelector(selector);
      if (element) return element;
    }

    // 特殊情况：查找input-box内的编辑器
    const inputBox = container.querySelector('.input-box');
    if (inputBox) {
      for (const selector of selectors) {
        const element = inputBox.querySelector(selector);
        if (element) return element;
      }
    }

    return null;
  }

  /**
   * 确保进入编辑模式
   * @param {Element} noteElement - 笔记元素
   * @param {number} timeout - 超时时间（毫秒）
   * @returns {Promise<Element>} 编辑器元素
   */
  static async ensureEditMode(noteElement, timeout = 5000) {
    // 先检查是否已经在编辑模式
    let editor = this.findEditorElement(noteElement);
    if (editor) return editor;

    const container = this.findNoteContainer(noteElement);
    if (!container) {
      throw new Error('未找到笔记容器');
    }

    const triggerSelectors = window.FlomoDOM.SelectorManager.getEditSelectors('triggers');

    // 关闭其他编辑器
    const closeOtherEditors = () => {
      const allEditors = document.querySelectorAll('[contenteditable="true"], .ProseMirror, div[role="textbox"], textarea');
      allEditors.forEach(ed => {
        if (!container.contains(ed)) {
          try {
            ed.dispatchEvent(new KeyboardEvent('keydown', { 
              key: 'Escape', 
              code: 'Escape', 
              keyCode: 27, 
              bubbles: true 
            }));
            ed.blur();
          } catch(e) { 
            console.warn('关闭编辑器失败:', e); 
          }
        }
      });
    };

    // 尝试激活编辑模式
    const tryActivate = () => {
      // 先单击目标容器，抢占焦点
      container.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      container.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
      
      triggerSelectors.forEach(selector => {
        container.querySelectorAll(selector).forEach(element => {
          element.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
          if (typeof element.click === 'function') {
            element.click();
          }
        });
      });
    };

    // 关闭弹出层
    const closeOverlays = () => {
      document.querySelectorAll('.el-popover[aria-hidden="false"], .tools-popover, .el-dialog__wrapper').forEach(popup => {
        document.dispatchEvent(new KeyboardEvent('keydown', { 
          key: 'Escape', 
          code: 'Escape', 
          keyCode: 27, 
          bubbles: true 
        }));
        if (popup.style) {
          popup.style.display = 'none';
        }
      });
    };

    // 循环尝试激活编辑模式
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      closeOtherEditors();
      tryActivate();
      await new Promise(resolve => setTimeout(resolve, 180));
      closeOverlays();
      
      editor = this.findEditorElement(noteElement);
      if (editor) return editor;
    }

    throw new Error('未能激活编辑模式');
  }

  /**
   * 等待编辑模式激活
   * @param {Element} noteElement - 笔记元素
   * @param {number} timeout - 超时时间（毫秒）
   * @returns {Promise<boolean>} 是否成功激活
   */
  static async waitForEditMode(noteElement, timeout = 5000) {
    return new Promise((resolve) => {
      let attempts = 0;
      const maxAttempts = Math.max(10, Math.floor(timeout / 100));
      
      const checkEditMode = () => {
        attempts++;
        const editor = this.findEditorElement(noteElement);
        const isInEditMode = !!editor || noteElement.classList.contains('editing');
        
        if (isInEditMode || attempts >= maxAttempts) {
          resolve(isInEditMode);
        } else {
          setTimeout(checkEditMode, 100);
        }
      };
      
      checkEditMode();
    });
  }

  /**
   * 确保退出编辑模式
   * @param {Element} noteElement - 笔记元素
   * @param {Element} editorElement - 编辑器元素（可选）
   * @param {number} timeout - 超时时间（毫秒）
   * @returns {Promise<boolean>} 是否成功退出
   */
  static async ensureExitEditMode(noteElement, editorElement = null, timeout = 1800) {
    const container = this.findNoteContainer(noteElement);
    if (!container) return false;

    const startTime = Date.now();
    
    const isEditing = () => {
      const activeElement = document.activeElement;
      const inEditor = !!(activeElement && 
        container.contains(activeElement) && 
        (activeElement.isContentEditable || 
         activeElement.matches('textarea,input,div[contenteditable="true"],.ProseMirror')));
      
      const hasEditingClass = container.classList.contains('editing') || 
                             noteElement.classList.contains('editing');
      
      const saveVisible = !!container.querySelector(
        window.FlomoDOM.SelectorManager.getEditSelectors('saveButtons').join(',')
      );
      
      return inEditor || hasEditingClass || saveVisible;
    };

    // 等待保存与UI回落
    while (Date.now() - startTime < timeout) {
      if (!isEditing()) return true;

      try {
        const editor = editorElement || this.findEditorElement(noteElement);
        
        // 1) 发送 ESC 键
        if (editor) {
          editor.dispatchEvent(new KeyboardEvent('keydown', { 
            key: 'Escape', 
            code: 'Escape', 
            keyCode: 27, 
            bubbles: true 
          }));
        }
        
        await new Promise(resolve => setTimeout(resolve, 80));
        
        // 2) blur 焦点
        if (editor) editor.blur();
        
        // 3) 点击阅读区域/外部
        const display = container.querySelector('.display, .mainContent, .content.copy-allowed, .richText');
        (display || document.body).dispatchEvent(new MouseEvent('click', { 
          bubbles: true, 
          cancelable: true 
        }));
        
        // 4) 尝试点击"完成/关闭/收起"类按钮
        const exitTexts = ['完成', '关闭', '收起', 'Done', '完成编辑', '退出编辑'];
        const exitButton = Array.from(container.querySelectorAll('button, .btn, .el-button')).find(el => {
          const text = (el.textContent || '').trim();
          return text && exitTexts.some(exitText => text.includes(exitText));
        });
        
        if (exitButton && typeof exitButton.click === 'function') {
          exitButton.click();
        }
      } catch(e) { 
        console.warn('退出编辑模式操作失败:', e); 
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return !isEditing();
  }

  /**
   * 检查是否处于编辑模式
   * @param {Element} noteElement - 笔记元素
   * @returns {boolean} 是否在编辑模式
   */
  static isInEditMode(noteElement) {
    if (!noteElement) return false;

    const container = this.findNoteContainer(noteElement);
    if (!container) return false;

    // 检查是否有活跃的编辑器
    const editor = this.findEditorElement(noteElement);
    if (editor && (editor === document.activeElement || editor.matches(':focus'))) {
      return true;
    }

    // 检查编辑状态类
    if (container.classList.contains('editing') || noteElement.classList.contains('editing')) {
      return true;
    }

    // 检查是否有保存按钮可见
    const saveButtons = window.FlomoDOM.SelectorManager.getEditSelectors('saveButtons');
    return saveButtons.some(selector => container.querySelector(selector));
  }

  /**
   * 查找笔记容器
   * @param {Element} element - 起始元素
   * @returns {Element|null} 笔记容器
   */
  static findNoteContainer(element) {
    if (!element) return null;

    // 如果元素本身就是笔记容器
    if (window.FlomoDOM.SelectorManager.matches(element, 'note')) {
      return element;
    }

    // 向上查找最近的笔记容器
    return element.closest(
      window.FlomoDOM.SelectorManager.getSelectors('note').join(',')
    );
  }

  /**
   * 触发编辑模式（双击或点击编辑按钮）
   * @param {Element} noteElement - 笔记元素
   * @returns {Promise<boolean>} 是否成功触发
   */
  static async triggerEditMode(noteElement) {
    if (!noteElement) return false;

    const container = this.findNoteContainer(noteElement);
    if (!container) return false;

    // 查找编辑触发器
    const triggerSelectors = window.FlomoDOM.SelectorManager.getEditSelectors('triggers');
    
    for (const selector of triggerSelectors) {
      const trigger = container.querySelector(selector);
      if (trigger) {
        if (typeof trigger.click === 'function') {
          trigger.click();
          return await this.waitForEditMode(noteElement, 2000);
        }
      }
    }

    // 如果没找到编辑按钮，尝试双击激活
    container.dispatchEvent(new MouseEvent('dblclick', {
      bubbles: true,
      cancelable: true
    }));

    return await this.waitForEditMode(noteElement, 2000);
  }
};
