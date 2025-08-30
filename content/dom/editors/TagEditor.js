/**
 * 标签编辑器
 * 负责在笔记中添加、删除和修改标签
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.TagEditor = class TagEditor {
  /**
   * 为单条笔记添加单个标签
   * @param {Element} noteElement - 笔记元素
   * @param {string} tag - 要添加的标签
   * @returns {Promise<boolean>} 是否成功添加
   */
  static async addTagToNote(noteElement, tag) {
    try {
      if (!noteElement || !tag) {
        throw new Error('缺少必要参数');
      }

      console.log('开始添加标签:', tag, '到笔记');

      // 确保进入编辑模式并获取编辑器
      const inputElement = await window.FlomoDOM.EditModeManager.ensureEditMode(noteElement, 6000);

      // 读取当前内容
      const currentContent = this.readEditorContent(inputElement);

      // 检查标签是否已存在（避免重复）
      const tagPattern = new RegExp(`#${tag}\\b`);
      if (tagPattern.test(currentContent)) {
        console.log('标签已存在，跳过添加');
        return false;
      }

      // 插入标签
      const toInsert = ` #${tag}`;
      await this.insertTextToEditor(inputElement, toInsert);

      // 触发保存
      await this.triggerSave(noteElement);

      // 根据配置决定是否退出编辑模式
      await this.handleAutoExit(noteElement, inputElement);

      console.log('标签添加成功');
      return true;
    } catch (error) {
      console.error('添加标签失败:', error);
      throw error;
    }
  }

  /**
   * 为单条笔记添加多个标签
   * @param {Element} noteElement - 笔记元素
   * @param {string[]} tags - 要添加的标签数组
   * @returns {Promise<object>} 添加结果 {added: [], skipped: []}
   */
  static async addTagsToNote(noteElement, tags) {
    // 去重并过滤空值
    const uniqueTags = Array.from(new Set((tags || []).map(t => (t || '').trim()).filter(Boolean)));
    if (uniqueTags.length === 0) {
      return { added: [], skipped: [] };
    }

    // 确保进入编辑模式并获取编辑器
    const inputElement = await window.FlomoDOM.EditModeManager.ensureEditMode(noteElement, 6000);

    const currentContent = this.readEditorContent(inputElement);

    // 筛选出需要添加的标签（排除已存在的）
    const tagsToAdd = uniqueTags.filter(tag => !(new RegExp(`#${tag}\\b`)).test(currentContent));
    if (tagsToAdd.length === 0) {
      return { added: [], skipped: uniqueTags };
    }

    // 获取插入模式配置
    const insertPrefix = await this.getInsertPrefix();
    const toInsert = insertPrefix + tagsToAdd.map(t => `#${t}`).join(' ');

    // 插入标签
    await this.insertTextToEditor(inputElement, toInsert);

    // 验证插入是否成功
    const verify = () => {
      const content = this.readEditorContent(inputElement);
      return tagsToAdd.some(t => new RegExp(`#${t}\\b`).test(content));
    };

    if (!verify()) {
      // 轻微等待后重读一次（渲染/模型同步）
      await new Promise(resolve => setTimeout(resolve, 120));
    }

    // 保存并处理自动退出
    await this.triggerSave(noteElement);
    await this.handleAutoExit(noteElement, inputElement);

    return { 
      added: tagsToAdd, 
      skipped: uniqueTags.filter(t => !tagsToAdd.includes(t)) 
    };
  }

  /**
   * 批量为多个笔记添加标签
   * @param {Element[]} noteElements - 笔记元素数组
   * @param {string[]} tags - 要添加的标签数组
   * @param {Function} progressCallback - 进度回调函数
   * @returns {Promise<object>} 批量操作结果
   */
  static async batchAddTags(noteElements, tags, progressCallback) {
    const results = {
      success: [],
      failed: [],
      total: noteElements.length
    };

    for (let i = 0; i < noteElements.length; i++) {
      const noteElement = noteElements[i];

      try {
        const result = await this.addTagsToNote(noteElement, tags);
        
        // 成功判定：至少有一枚标签被新增，或没有可新增但未抛错
        const addedCount = (result.added || []).length;
        const skippedCount = (result.skipped || []).length;
        
        if (addedCount > 0 || (addedCount === 0 && skippedCount > 0)) {
          results.success.push({ 
            element: noteElement, 
            tags: result.added, 
            skipped: result.skipped 
          });
        } else {
          results.failed.push({ 
            element: noteElement, 
            error: 'no-tags-processed' 
          });
        }
      } catch (error) {
        results.failed.push({ 
          element: noteElement, 
          error: error.message 
        });
      }

      // 调用进度回调
      if (progressCallback) {
        progressCallback({
          completed: i + 1,
          total: noteElements.length,
          successCount: results.success.length,
          failedCount: results.failed.length
        });
      }
    }

    return results;
  }

  /**
   * 读取编辑器内容
   * @param {Element} inputElement - 编辑器元素
   * @returns {string} 编辑器内容
   */
  static readEditorContent(inputElement) {
    if (!inputElement) return '';

    return (inputElement.value !== undefined) 
      ? inputElement.value 
      : (inputElement.innerText || inputElement.textContent || '');
  }

  /**
   * 向编辑器插入文本
   * @param {Element} inputElement - 编辑器元素
   * @param {string} text - 要插入的文本
   * @returns {Promise<void>}
   */
  static async insertTextToEditor(inputElement, text) {
    if (!inputElement || !text) return;

    if (inputElement.isContentEditable || inputElement.getAttribute('contenteditable') === 'true') {
      // 处理富文本编辑器（ProseMirror/Tiptap等）
      inputElement.focus();
      const range = document.createRange();
      range.selectNodeContents(inputElement);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);

      try {
        const success = document.execCommand && document.execCommand('insertText', false, text);
        if (!success) throw new Error('execCommand not applied');
      } catch (e) {
        // 降级处理
        const event = new InputEvent('beforeinput', { 
          inputType: 'insertText', 
          data: text, 
          bubbles: true, 
          cancelable: true 
        });
        inputElement.dispatchEvent(event);
        inputElement.textContent = (inputElement.textContent || '') + text;
        inputElement.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else if (inputElement.value !== undefined) {
      // 处理传统 textarea/input
      inputElement.focus();
      const start = inputElement.selectionStart ?? inputElement.value.length;
      const end = inputElement.selectionEnd ?? inputElement.value.length;
      const prefix = inputElement.value.slice(0, start);
      const suffix = inputElement.value.slice(end);
      inputElement.value = (prefix + text + suffix).trim();
      inputElement.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      // 兜底处理
      inputElement.textContent = (inputElement.textContent || '') + text;
      inputElement.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  /**
   * 触发保存操作
   * @param {Element} noteElement - 笔记元素
   * @returns {Promise<void>}
   */
  static async triggerSave(noteElement) {
    const container = window.FlomoDOM.EditModeManager.findNoteContainer(noteElement);
    if (!container) return;

    // 查找保存按钮
    const saveButtons = window.FlomoDOM.SelectorManager.getEditSelectors('saveButtons');
    
    for (const selector of saveButtons) {
      const saveButton = container.querySelector(selector);
      if (saveButton) {
        saveButton.click();
        await new Promise(resolve => setTimeout(resolve, 800));
        return;
      }
    }

    // 如果没找到保存按钮，使用快捷键
    const inputElement = window.FlomoDOM.EditModeManager.findEditorElement(noteElement);
    const targets = [inputElement, document].filter(Boolean);
    
    const fireKeyEvent = async (base) => {
      for (const target of targets) {
        try {
          target.dispatchEvent(new KeyboardEvent('keydown', base));
          target.dispatchEvent(new KeyboardEvent('keypress', base));
          await new Promise(resolve => setTimeout(resolve, 16));
          target.dispatchEvent(new KeyboardEvent('keyup', base));
        } catch(e) { 
          console.warn('触发键盘事件失败:', e); 
        }
      }
    };

    const commonProps = { 
      key: 'Enter', 
      code: 'Enter', 
      keyCode: 13, 
      which: 13, 
      charCode: 13, 
      bubbles: true, 
      cancelable: true, 
      composed: true 
    };

    // 尝试多种保存快捷键
    await fireKeyEvent({ ...commonProps, shiftKey: true });  // Shift+Enter
    await fireKeyEvent({ ...commonProps, ctrlKey: true });   // Ctrl+Enter
    await fireKeyEvent({ ...commonProps, metaKey: true });   // Cmd+Enter

    if (inputElement) {
      inputElement.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // 等待保存完成
    await new Promise(resolve => setTimeout(resolve, 800));
  }

  /**
   * 获取标签插入前缀（根据配置）
   * @returns {Promise<string>} 插入前缀
   */
  static async getInsertPrefix() {
    try {
      const response = await Promise.race([
        chrome.runtime.sendMessage({ type: 'GET_CONFIG' }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('获取配置超时')), 5000)
        )
      ]);
      const config = response?.data || response || {};
      const mode = config.tagInsertMode || 'same_line';
      return mode === 'newline' ? '\n' : ' ';
    } catch(e) {
      console.warn('获取配置失败，使用默认插入模式:', e);
      return ' '; // 默认同行插入
    }
  }

  /**
   * 处理自动退出编辑模式
   * @param {Element} noteElement - 笔记元素
   * @param {Element} inputElement - 编辑器元素
   * @returns {Promise<void>}
   */
  static async handleAutoExit(noteElement, inputElement) {
    try {
      const response = await Promise.race([
        chrome.runtime.sendMessage({ type: 'GET_CONFIG' }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('获取配置超时')), 5000)
        )
      ]);
      const config = response?.data || response || {};
      const autoExit = config.autoExitAfterInsert !== false; // 默认 true
      
      if (autoExit) {
        await window.FlomoDOM.EditModeManager.ensureExitEditMode(noteElement, inputElement, 2200);
      }
    } catch(e) {
      console.warn('处理自动退出失败:', e);
    }
  }
};
