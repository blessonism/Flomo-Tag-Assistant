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
   * 为单条笔记添加单个标签 - 增强错误处理
   * @param {Element} noteElement - 笔记元素
   * @param {string} tag - 要添加的标签
   * @returns {Promise<boolean>} 是否成功添加
   */
  static async addTagToNote(noteElement, tag) {
    try {
      if (!noteElement || !tag) {
        const error = new Error('缺少必要参数：笔记元素或标签名称为空');
        this.notifyError('参数错误', error.message);
        throw error;
      }

      console.log('开始添加标签:', tag, '到笔记');

      // 确保进入编辑模式并获取编辑器
      let inputElement;
      try {
        inputElement = await window.FlomoDOM.EditModeManager.ensureEditMode(noteElement, 6000);
      } catch (editError) {
        const error = new Error(`无法进入编辑模式: ${editError.message}`);
        this.notifyError('编辑模式错误', '无法激活笔记编辑模式，请手动点击笔记进入编辑状态');
        throw error;
      }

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
      try {
        await this.insertTextToEditor(inputElement, toInsert);
      } catch (insertError) {
        const error = new Error(`插入标签失败: ${insertError.message}`);
        this.notifyError('插入失败', '无法将标签插入到笔记中，请检查笔记是否可编辑');
        throw error;
      }

      // 触发保存
      try {
        await this.triggerSave(noteElement);
      } catch (saveError) {
        const error = new Error(`保存失败: ${saveError.message}`);
        this.notifyError('保存失败', '标签已插入但保存失败，请手动保存笔记');
        throw error;
      }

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
   * 显示错误通知
   * @param {string} title - 错误标题
   * @param {string} message - 错误消息
   */
  static notifyError(title, message) {
    try {
      if (window.FlomoUI?.Toast?.error) {
        window.FlomoUI.Toast.error(`${title}: ${message}`);
      } else {
        console.error(`${title}: ${message}`);
      }
    } catch (e) {
      console.error(`${title}: ${message}`);
    }
  }

  /**
   * 为单条笔记添加多个标签
   * @param {Element} noteElement - 笔记元素
   * @param {string[]} tags - 要添加的标签数组
   * @returns {Promise<object>} 添加结果 {added: [], skipped: []}
   */
  static async addTagsToNote(noteElement, tags) {
    console.log('🔍 TagEditor.addTagsToNote 开始:', tags);

    // 去重并过滤空值
    const uniqueTags = Array.from(new Set((tags || []).map(t => (t || '').trim()).filter(Boolean)));
    if (uniqueTags.length === 0) {
      console.log('❌ 没有有效标签');
      return { added: [], skipped: [] };
    }

    console.log('📝 处理标签:', uniqueTags);

    // 确保进入编辑模式并获取编辑器
    try {
      const inputElement = await window.FlomoDOM.EditModeManager.ensureEditMode(noteElement, 6000);
      console.log('✅ 编辑模式已进入，编辑器:', inputElement);

      const currentContent = this.readEditorContent(inputElement);
      console.log('📖 当前内容:', currentContent);

      // 筛选出需要添加的标签（排除已存在的）
      const tagsToAdd = uniqueTags.filter(tag => !(new RegExp(`#${tag}\\b`)).test(currentContent));
      console.log('🏷️ 需要添加的标签:', tagsToAdd);
      console.log('⏭️ 跳过的标签:', uniqueTags.filter(t => !tagsToAdd.includes(t)));

      if (tagsToAdd.length === 0) {
        console.log('✅ 所有标签都已存在，跳过');
        return { added: [], skipped: uniqueTags };
      }

      // 获取插入模式配置
      const insertPrefix = await this.getInsertPrefix();
      const toInsert = insertPrefix + tagsToAdd.map(t => `#${t}`).join(' ');
      console.log('📝 准备插入:', toInsert);

      // 插入标签
      try {
        await this.insertTextToEditor(inputElement, toInsert);
        console.log('✅ 文本插入完成');
      } catch (insertError) {
        console.error('❌ 文本插入失败:', insertError);
        throw insertError;
      }

      // 增强的插入验证机制
      const verify = () => {
        const content = this.readEditorContent(inputElement);
        console.log('🔍 验证内容:', content);
        // 修复验证逻辑：中文标签后面可能没有单词边界
        const hasAnyTag = tagsToAdd.some(t => {
          const patterns = [
            new RegExp(`#${t}\\b`),     // 英文标签后有单词边界
            new RegExp(`#${t}(?=\\s|$)`), // 中文标签后是空格或结尾
            new RegExp(`#${t}`)         // 简单包含检查
          ];
          return patterns.some(pattern => pattern.test(content));
        });
        console.log('✅ 验证结果:', hasAnyTag);
        return hasAnyTag;
      };

      // 多次重试验证，增加成功率
      let verifySuccess = false;
      const maxVerifyAttempts = 5;

      for (let attempt = 0; attempt < maxVerifyAttempts; attempt++) {
        if (verify()) {
          verifySuccess = true;
          console.log(`✅ 验证成功 (尝试 ${attempt + 1})`);
          break;
        }

        if (attempt < maxVerifyAttempts - 1) {
          const waitTime = 100 * (attempt + 1); // 递增等待时间
          console.log(`⏳ 验证失败，等待${waitTime}ms后重试 (尝试 ${attempt + 1}/${maxVerifyAttempts})`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }
      }

      if (!verifySuccess) {
        console.error('❌ 多次验证失败：标签未成功插入');
        throw new Error('标签插入验证失败，请检查笔记是否可编辑');
      }

      // 保存编辑内容 - 使用Shift+Enter
      console.log('💾 保存编辑内容...');
      await this.saveEditContent(inputElement);

      // 保存并处理自动退出
      try {
        console.log('💾 开始保存');
        await this.triggerSave(noteElement);
        console.log('✅ 保存完成');
      } catch (saveError) {
        console.error('❌ 保存失败:', saveError);
        throw saveError;
      }

      try {
        console.log('🚪 处理自动退出');
        await this.handleAutoExit(noteElement, inputElement);
        console.log('✅ 自动退出完成');
      } catch (exitError) {
        console.warn('⚠️ 自动退出失败:', exitError);
        // 自动退出失败不应该影响标签添加的成功
      }

      console.log('🎉 TagEditor.addTagsToNote 完成');
      return {
        added: tagsToAdd,
        skipped: uniqueTags.filter(t => !tagsToAdd.includes(t))
      };
    } catch (error) {
      console.error('❌ TagEditor.addTagsToNote 失败:', error);
      throw error;
    }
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
        // 降级处理 - 修复重复插入问题
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.deleteContents();
          const textNode = document.createTextNode(text);
          range.insertNode(textNode);
          range.setStartAfter(textNode);
          range.setEndAfter(textNode);
          selection.removeAllRanges();
          selection.addRange(range);
        } else {
          // 如果没有选区，追加到末尾
          inputElement.textContent = (inputElement.textContent || '') + text;
        }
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
   * 处理自动退出编辑模式 - 优化时序
   * @param {Element} noteElement - 笔记元素
   * @param {Element} inputElement - 编辑器元素
   * @returns {Promise<void>}
   */
  static async handleAutoExit(noteElement, inputElement) {
    try {
      console.log('🚪 开始处理自动退出');

      // 1. 获取配置，增加重试机制
      let config = {};
      try {
        const response = await Promise.race([
          chrome.runtime.sendMessage({ type: 'GET_CONFIG' }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('获取配置超时')), 3000)
          )
        ]);
        config = response?.data || response || {};
      } catch (configError) {
        console.warn('获取配置失败，使用默认配置:', configError.message);
        config = { autoExitAfterInsert: true }; // 默认启用自动退出
      }

      const autoExit = config.autoExitAfterInsert !== false; // 默认 true
      console.log('🔧 自动退出配置:', autoExit);

      if (autoExit) {
        // 2. 等待保存完成，增加超时保护
        console.log('💾 等待保存完成...');
        try {
          await this.waitForSaveComplete(noteElement, 4000);
          console.log('✅ 保存完成确认');
        } catch (saveError) {
          console.warn('保存等待超时，继续退出流程:', saveError.message);
        }

        // 3. 额外等待确保UI稳定
        await new Promise(resolve => setTimeout(resolve, 300));

        // 4. 执行退出编辑模式，增加错误处理
        console.log('🚪 执行退出编辑模式');
        try {
          await window.FlomoDOM.EditModeManager.ensureExitEditMode(noteElement, inputElement, 2500);
          console.log('✅ 退出编辑模式成功');

          // 5. 通知UI控制器清理推荐界面
          this.notifyTagInsertionComplete();

        } catch (exitError) {
          console.warn('退出编辑模式失败:', exitError.message);
          // 尝试备用退出方法
          try {
            this.fallbackExitEditMode(noteElement, inputElement);
          } catch (fallbackError) {
            console.error('备用退出方法也失败:', fallbackError.message);
          }
        }
      } else {
        console.log('🔧 自动退出已禁用');
        // 即使不自动退出，也要通知完成
        this.notifyTagInsertionComplete();
      }

    } catch (error) {
      console.warn('自动退出处理失败:', error);
      // 确保即使失败也通知完成
      this.notifyTagInsertionComplete();
    }
  }

  /**
   * 通知标签插入完成，触发UI清理
   */
  static notifyTagInsertionComplete() {
    try {
      console.log('📢 通知标签插入完成');

      // 发送自定义事件通知UI控制器
      const event = new CustomEvent('flomo:tag-insertion-complete', {
        detail: { timestamp: Date.now() }
      });
      document.dispatchEvent(event);

      // 直接调用UI控制器的清理方法（如果可用）
      if (window.FlomoUI?.UIController?.handleTagInsertionComplete) {
        window.FlomoUI.UIController.handleTagInsertionComplete();
      }

    } catch (error) {
      console.warn('通知标签插入完成失败:', error);
    }
  }

  /**
   * 备用退出编辑模式方法
   */
  static fallbackExitEditMode(noteElement, inputElement) {
    console.log('🔄 尝试备用退出方法');

    try {
      // 方法1：模拟点击外部区域
      if (inputElement && inputElement.blur) {
        inputElement.blur();
      }

      // 方法2：模拟ESC键
      const escEvent = new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        bubbles: true
      });

      if (inputElement) {
        inputElement.dispatchEvent(escEvent);
      } else if (noteElement) {
        noteElement.dispatchEvent(escEvent);
      }

      console.log('✅ 备用退出方法执行完成');

    } catch (error) {
      console.error('备用退出方法失败:', error);
    }
  }

  /**
   * 等待保存完成
   * @param {Element} noteElement - 笔记元素
   * @param {number} timeout - 超时时间
   * @returns {Promise<boolean>} 是否保存完成
   */
  static async waitForSaveComplete(noteElement, timeout = 3000) {
    const container = window.FlomoDOM.EditModeManager.findNoteContainer(noteElement);
    if (!container) return false;

    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      // 检查是否还有保存按钮可见（保存完成后通常会隐藏）
      const saveButtons = window.FlomoDOM.SelectorManager.getEditSelectors('saveButtons');
      const hasSaveButton = saveButtons.some(selector => {
        const button = container.querySelector(selector);
        return button && button.offsetParent !== null;
      });

      // 检查是否有保存中的指示器
      const isSaving = container.querySelector('.saving, .loading, [data-saving="true"]');

      if (!hasSaveButton && !isSaving) {
        return true; // 保存完成
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return false; // 超时
  }

  /**
   * 保存编辑内容
   * @param {Element} inputElement - 编辑器元素
   * @returns {Promise<void>}
   */
  static async saveEditContent(inputElement) {
    try {
      console.log('💾 开始保存编辑内容');

      // 方法1：使用Shift+Enter保存（Flomo的标准保存方式）
      const shiftEnterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        shiftKey: true,
        bubbles: true,
        cancelable: true
      });

      inputElement.dispatchEvent(shiftEnterEvent);
      console.log('✅ 发送Shift+Enter保存命令');

      // 等待保存完成
      await new Promise(resolve => setTimeout(resolve, 300));

      // 方法2：备用 - 寻找保存按钮
      const noteElement = inputElement.closest('.memo, .note-item, [data-slug]');
      if (noteElement) {
        const saveBtn = noteElement.querySelector('.saveBtn, .save-button, [data-action="save"], button[title*="保存"]');
        if (saveBtn && saveBtn.offsetParent !== null) {
          console.log('🔘 找到保存按钮，点击保存');
          if (typeof saveBtn.click === 'function') {
            saveBtn.click();
          } else {
            saveBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
          }
        }
      }

      // 等待保存处理完成
      await new Promise(resolve => setTimeout(resolve, 500));
      console.log('✅ 保存操作完成');

    } catch (error) {
      console.warn('保存编辑内容失败:', error);
    }
  }
};
