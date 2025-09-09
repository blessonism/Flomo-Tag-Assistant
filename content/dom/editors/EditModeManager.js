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
    console.log('🔍 EditModeManager.ensureEditMode 开始');

    // 先检查是否已经在编辑模式
    let editor = this.findEditorElement(noteElement);
    if (editor) {
      console.log('✅ 已在编辑模式，编辑器:', editor);
      return editor;
    }

    const container = this.findNoteContainer(noteElement);
    if (!container) {
      console.error('❌ 未找到笔记容器');
      throw new Error('未找到笔记容器');
    }
    console.log('📦 找到笔记容器:', container);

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

    // 智能编辑模式激活方法 - 模拟真实用户交互
    const tryActivate = () => {
      // 方法1：智能检测并使用真实的双击激活
      console.log('🎯 尝试智能双击激活编辑模式');

      // 寻找最佳的双击目标
      const bestTarget = this.findBestDoubleClickTarget(container);
      if (bestTarget) {
        console.log('✅ 找到最佳双击目标:', bestTarget);
        this.simulateRealDoubleClick(bestTarget);
        return;
      }

      // 方法2：备用 - 寻找并点击编辑按钮
      const editBtn = container.querySelector('[data-action="edit"], .edit-btn, .edit-button, .memo-edit-btn, button[title*="编辑"]');
      if (editBtn && editBtn.offsetParent !== null) {
        console.log('🎯 找到编辑按钮，尝试点击');
        // 使用原生click方法，更可能被信任
        if (typeof editBtn.click === 'function') {
          editBtn.click();
        } else {
          editBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        }
        return;
      }

      // 方法3：备用 - 使用triggerSelectors
      console.log('🎯 尝试triggerSelectors激活');
      triggerSelectors.forEach(selector => {
        const elements = container.querySelectorAll(selector);
        elements.forEach(element => {
          if (element.offsetParent !== null) {
            if (typeof element.click === 'function') {
              element.click();
            } else {
              element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            }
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

    // 优化的循环尝试激活编辑模式
    const startTime = Date.now();
    let attemptCount = 0;
    const maxAttempts = 10; // 减少最大尝试次数
    console.log('🔄 开始循环尝试激活编辑模式');

    while (Date.now() - startTime < timeout && attemptCount < maxAttempts) {
      attemptCount++;
      console.log(`🔄 第${attemptCount}次尝试激活编辑模式`);

      closeOtherEditors();
      tryActivate();

      // 根据尝试次数调整等待时间
      const waitTime = attemptCount <= 3 ? 250 : 400;
      await new Promise(resolve => setTimeout(resolve, waitTime));
      closeOverlays();

      editor = this.findEditorElement(noteElement);
      if (editor) {
        console.log(`✅ 第${attemptCount}次尝试成功，找到编辑器:`, editor);
        return editor;
      }
      console.log(`❌ 第${attemptCount}次尝试失败`);

      // 每3次尝试后稍作休息
      if (attemptCount % 3 === 0 && attemptCount < maxAttempts) {
        console.log('⏳ 稍作休息，等待600ms...');
        await new Promise(resolve => setTimeout(resolve, 600));
      }
    }

    console.error(`❌ 所有尝试都失败了，共尝试${attemptCount}次`);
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

    // 等待保存与UI回落 - 优化退出策略
    let attemptCount = 0;
    const maxAttempts = Math.floor(timeout / 300); // 每300ms一次尝试

    while (Date.now() - startTime < timeout && attemptCount < maxAttempts) {
      if (!isEditing()) return true;

      try {
        const editor = editorElement || this.findEditorElement(noteElement);

        // 策略1: 优先尝试ESC键（最温和）
        if (attemptCount < 3 && editor) {
          editor.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape',
            code: 'Escape',
            keyCode: 27,
            bubbles: true
          }));
          await new Promise(resolve => setTimeout(resolve, 150));
          if (!isEditing()) return true;
        }

        // 策略2: blur焦点
        if (attemptCount >= 1 && editor) {
          editor.blur();
          await new Promise(resolve => setTimeout(resolve, 100));
          if (!isEditing()) return true;
        }

        // 策略3: 点击外部区域
        if (attemptCount >= 2) {
          const display = container.querySelector('.display, .mainContent, .content.copy-allowed, .richText');
          if (display) {
            display.dispatchEvent(new MouseEvent('click', {
              bubbles: true,
              cancelable: true
            }));
            await new Promise(resolve => setTimeout(resolve, 100));
            if (!isEditing()) return true;
          }
        }

        // 策略4: 查找并点击退出按钮（最后手段）
        if (attemptCount >= 3) {
          const exitTexts = ['完成', '关闭', '收起', 'Done', '完成编辑', '退出编辑'];
          const exitButton = Array.from(container.querySelectorAll('button, .btn, .el-button')).find(el => {
            const text = (el.textContent || '').trim();
            return text && exitTexts.some(exitText => text.includes(exitText));
          });

          if (exitButton && typeof exitButton.click === 'function') {
            exitButton.click();
            await new Promise(resolve => setTimeout(resolve, 200));
            if (!isEditing()) return true;
          }
        }

      } catch(e) {
        console.warn('退出编辑模式操作失败:', e);
      }

      attemptCount++;
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    return !isEditing();
  }

  /**
   * 检查是否处于编辑模式 - 增强版
   * @param {Element} noteElement - 笔记元素
   * @returns {boolean} 是否在编辑模式
   */
  static isInEditMode(noteElement) {
    if (!noteElement) return false;

    const container = this.findNoteContainer(noteElement);
    if (!container) return false;

    // 1. 检查是否有活跃的编辑器
    const editor = this.findEditorElement(noteElement);
    if (editor) {
      const isActive = editor === document.activeElement ||
                      editor.matches(':focus') ||
                      container.contains(document.activeElement);
      if (isActive) return true;
    }

    // 2. 检查编辑状态类（更精确）
    const hasEditingClass = container.classList.contains('editing') ||
                           noteElement.classList.contains('editing') ||
                           container.querySelector('.editing');
    if (hasEditingClass) return true;

    // 3. 检查保存按钮可见性（更精确）
    const saveButtons = window.FlomoDOM.SelectorManager.getEditSelectors('saveButtons');
    const hasSaveButton = saveButtons.some(selector => {
      const button = container.querySelector(selector);
      return button && button.offsetParent !== null; // 确保按钮真正可见
    });
    if (hasSaveButton) return true;

    // 4. 检查是否有可编辑元素获得焦点
    const activeElement = document.activeElement;
    if (activeElement && container.contains(activeElement)) {
      const isEditable = activeElement.isContentEditable ||
                        activeElement.matches('textarea, input') ||
                        activeElement.getAttribute('contenteditable') === 'true';
      if (isEditable) return true;
    }

    return false;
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

  /**
   * 寻找最佳的双击目标
   * @param {Element} container - 笔记容器
   * @returns {Element|null} 最佳双击目标
   */
  static findBestDoubleClickTarget(container) {
    // 优先级1：内容区域（最可能触发编辑的区域）
    const contentSelectors = [
      '.richText',
      '.mainContent .content',
      '.memo-content',
      '.content',
      '.note-content'
    ];

    for (const selector of contentSelectors) {
      const element = container.querySelector(selector);
      if (element && element.offsetParent !== null) {
        console.log(`找到内容区域: ${selector}`);
        return element;
      }
    }

    // 优先级2：显示区域
    const displaySelectors = [
      '.display',
      '.mainContent',
      '.memo-display'
    ];

    for (const selector of displaySelectors) {
      const element = container.querySelector(selector);
      if (element && element.offsetParent !== null) {
        console.log(`找到显示区域: ${selector}`);
        return element;
      }
    }

    // 优先级3：容器本身
    if (container.offsetParent !== null) {
      console.log('使用容器本身作为双击目标');
      return container;
    }

    return null;
  }

  /**
   * 模拟真实的双击事件
   * @param {Element} target - 目标元素
   */
  static simulateRealDoubleClick(target) {
    const rect = target.getBoundingClientRect();

    // 计算右侧区域的点击位置（避免与选择功能冲突）
    const clickX = rect.left + rect.width * 0.75; // 右侧75%位置
    const clickY = rect.top + rect.height * 0.5;  // 垂直中心

    console.log(`模拟双击位置: (${clickX.toFixed(1)}, ${clickY.toFixed(1)})`);

    // 创建更真实的鼠标事件
    const mouseEventOptions = {
      bubbles: true,
      cancelable: true,
      view: window,
      detail: 1,
      clientX: clickX,
      clientY: clickY,
      screenX: clickX + window.screenX,
      screenY: clickY + window.screenY,
      button: 0,
      buttons: 1,
      isTrusted: false // 虽然是合成事件，但尽量模拟真实
    };

    // 模拟完整的鼠标交互序列
    setTimeout(() => {
      target.dispatchEvent(new MouseEvent('mousedown', mouseEventOptions));
    }, 0);

    setTimeout(() => {
      target.dispatchEvent(new MouseEvent('mouseup', mouseEventOptions));
    }, 50);

    setTimeout(() => {
      target.dispatchEvent(new MouseEvent('click', mouseEventOptions));
    }, 60);

    setTimeout(() => {
      target.dispatchEvent(new MouseEvent('mousedown', mouseEventOptions));
    }, 120);

    setTimeout(() => {
      target.dispatchEvent(new MouseEvent('mouseup', mouseEventOptions));
    }, 170);

    setTimeout(() => {
      const dblclickOptions = {
        ...mouseEventOptions,
        detail: 2
      };
      target.dispatchEvent(new MouseEvent('click', dblclickOptions));
      target.dispatchEvent(new MouseEvent('dblclick', dblclickOptions));
    }, 180);
  }
};
