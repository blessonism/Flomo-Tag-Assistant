/**
 * DOM操作管理器
 * 负责提取笔记内容、标签数据和模拟用户操作
 */

class DOMManager { // eslint-disable-line no-unused-vars
  /**
   * 检查是否为UI元素文本
   */
  static isUIElement(text) {
    const uiPatterns = [
      /^(取消置顶|编辑标签|图标|仅移除标签|删除标签|删除笔记|和笔记)/,
      /\d+(取消置顶|编辑标签|图标|仅移除标签|删除标签|删除笔记|和笔记)/,
      /(👥|💬|📃|✨|🙋‍♂️|🧠|💼|📷)\d+/,
      /^(确定|取消|保存|删除|编辑|添加)$/,
      /^(全部|所有|选择|清空)$/
    ];

    return uiPatterns.some(pattern => pattern.test(text));
  }

  /**
   * 清理标签文本，移除多余的数字和字符
   */
  static cleanTagText(tagText) {
    if (!tagText || typeof tagText !== 'string') {
      return '';
    }

    return tagText
      .trim()                    // 移除首尾空格
      .replace(/^#+/, '')        // 移除开头的#号
      // 移除常见的前置emoji装饰（flomo侧边栏图标等，不属于标签名）
      .replace(/^(👥|💬|📃|✨|🙋‍♂️|🧠|💼|📷)+\s*/, '')
      .replace(/\(\d+\)$/, '')   // 移除末尾的 (数字)
      .replace(/\s+\d+$/, '')    // 移除末尾的 空格+数字
      .replace(/^\d+\s+/, '')    // 移除开头的 数字+空格
      .replace(/\d+$/, '')       // 移除纯数字后缀
      .replace(/\d+[^a-zA-Z\u4e00-\u9fa5]*$/, '')  // 移除末尾的数字和特殊符号组合
      .replace(/(取消置顶|编辑标签|图标|仅移除标签|删除标签|删除笔记|和笔记).*$/, '') // 移除UI操作文本
      .replace(/\d+(👥|💬|📃|✨|🙋‍♂️|🧠|💼|📷)/, '$1') // 移除emoji前的数字
      .replace(/\s{2,}/g, ' ')   // 将多个空格替换为单个空格
      .trim();                   // 再次清理首尾空格
  }

  static keyElements = {};
  static noteSelectors = [
    '.memo.normal',
    '.memo',
    '[data-slug]',
    '[data-testid="memo-item"]',
    '.memo-item',
    '.note-item',
    '.card-memo',
    '.memo-card'
  ];

  static tagSelectors = [
    '[data-testid="tag"]',
    '.tag-label',
    '.tag-label span',
    '.tag',
    '.tag-item',
    '.hashtag',
    'a[href*="/tag/"]'
  ];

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
   */
  static setupMutationObserver() {
    const observer = new MutationObserver((mutations) => {
      let hasNoteChanges = false;

      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          // 检查是否有笔记元素的变化
          const hasNoteElements = Array.from(mutation.addedNodes).some(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              return this.noteSelectors.some(selector =>
                node.matches && node.matches(selector) ||
                node.querySelector && node.querySelector(selector)
              );
            }
            return false;
          });

          if (hasNoteElements) {
            hasNoteChanges = true;
          }
        }
      });

      if (hasNoteChanges) {
        this.onNotesChanged();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    return observer;
  }

  /**
   * 笔记变化回调
   */
  static onNotesChanged() {
    // 通知UI组件更新
    setTimeout(() => {
      UIInjector.handleNotesChanged();
    }, 100);
  }

  /**
   * 提取单条笔记内容
   */
  static extractNoteContent(noteElement) {
    try {
      if (!noteElement) return null;

      // 多种选择器尝试获取笔记内容
      const contentSelectors = [
        '.richText',
        '.mainContent .content',
        '.memo-content',
        '.note-content',
        '.card-content',
        '[data-testid="memo-content"]',
        '.content'
      ];

      let contentElement = null;
      for (const selector of contentSelectors) {
        contentElement = noteElement.querySelector(selector);
        if (contentElement) break;
      }

      // 如果没找到专门的内容元素，使用整个笔记元素
      if (!contentElement) {
        contentElement = noteElement;
      }

      // 提取文本内容，排除标签
      const textContent = this.extractTextWithoutTags(contentElement);

      // 提取笔记中的标签
      const tags = this.extractTagsFromNote(noteElement);

      // 提取创建时间
      const createdAt = this.extractNoteTimestamp(noteElement);

      return {
        id: this.generateNoteId(noteElement),
        content: textContent.trim(),
        tags,
        createdAt,
        element: noteElement,
        wordCount: textContent.trim().split(/\s+/).length
      };
    } catch (error) {
      console.error('提取笔记内容失败:', error);
      return null;
    }
  }

  /**
   * 提取文本内容，排除标签部分
   */
  static extractTextWithoutTags(element) {
    const clone = element.cloneNode(true);

    // 移除标签元素
    this.tagSelectors.forEach(selector => {
      const tagElements = clone.querySelectorAll(selector);
      tagElements.forEach(tag => tag.remove());
    });

    // 移除其他不需要的元素
    const unwantedSelectors = [
      '.timestamp',
      '.meta-info',
      '.toolbar',
      '.actions',
      'button',
      '.btn'
    ];

    unwantedSelectors.forEach(selector => {
      const elements = clone.querySelectorAll(selector);
      elements.forEach(el => el.remove());
    });

    return clone.textContent || clone.innerText || '';
  }

  /**
   * 从笔记中提取标签
   */
  static extractTagsFromNote(noteElement) {
    const tags = new Set();

    // 从笔记内容中使用正则表达式提取#标签
    const contentElement = noteElement.querySelector('.richText') || noteElement;
    const content = contentElement.textContent || contentElement.innerText || '';

    // 匹配 #标签 格式
    const tagMatches = content.match(/#[\u4e00-\u9fa5\w\-_]+/g);
    if (tagMatches) {
      tagMatches.forEach(match => {
        const tagText = match.replace('#', '').trim();
        if (tagText.length > 0) {
          tags.add(tagText);
        }
      });
    }

    // 也尝试从其他标签元素提取
    this.tagSelectors.forEach(selector => {
      const tagElements = noteElement.querySelectorAll(selector);
      tagElements.forEach(tagEl => {
        let tagText = tagEl.textContent || tagEl.innerText;

        // 清理标签文本
        tagText = this.cleanTagText(tagText);

        if (tagText && tagText.length > 0) {
          tags.add(tagText);
        }
      });
    });

    return Array.from(tags);
  }

  /**
   * 提取笔记时间戳
   */
  static extractNoteTimestamp(noteElement) {
    const timestampSelectors = [
      '.header .time .text',
      '.time .text',
      '.timestamp',
      '.created-at',
      '.date',
      '[data-testid="timestamp"]',
      'time'
    ];

    for (const selector of timestampSelectors) {
      const timestampEl = noteElement.querySelector(selector);
      if (timestampEl) {
        const datetime = timestampEl.getAttribute('datetime') ||
                        timestampEl.getAttribute('data-time') ||
                        timestampEl.textContent;

        if (datetime) {
          const date = new Date(datetime);
          if (!isNaN(date.getTime())) {
            return date;
          }
        }
      }
    }

    return null;
  }

  /**
   * 生成笔记唯一ID
   */
  static generateNoteId(noteElement) {
    // 优先使用元素的ID或data属性
    const elementId = noteElement.id ||
                     noteElement.getAttribute('data-id') ||
                     noteElement.getAttribute('data-memo-id') ||
                     noteElement.getAttribute('data-slug');

    if (elementId) {
      return elementId;
    }

    // 使用位置和内容生成哈希
    const content = noteElement.textContent || '';
    const position = Array.from(noteElement.parentNode.children).indexOf(noteElement);

    return this.generateHash(`${content.substring(0, 100)}_${position}`);
  }

  /**
   * 生成简单哈希
   */
  static generateHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * 获取页面中的所有笔记
   */
  static getAllNotes() {
    const allNotes = [];

    this.noteSelectors.forEach(selector => {
      const noteElements = document.querySelectorAll(selector);
      noteElements.forEach(element => {
        const noteData = this.extractNoteContent(element);
        if (noteData && noteData.content.length > 0) {
          allNotes.push(noteData);
        }
      });
    });

    // 去重（根据内容相似度）
    return this.deduplicateNotes(allNotes);
  }

  /**
   * 去重笔记（移除重复内容）
   */
  static deduplicateNotes(notes) {
    const uniqueNotes = [];
    const seenContent = new Set();

    notes.forEach(note => {
      const contentHash = this.generateHash(note.content);
      if (!seenContent.has(contentHash)) {
        seenContent.add(contentHash);
        uniqueNotes.push(note);
      }
    });

    return uniqueNotes;
  }

  /**
   * 获取选中的笔记
   */
  static getSelectedNotes() {
    const selectedNotes = [];

    // 查找带有选中状态的笔记元素（兼容新老两套选择机制）
    const selectedSelectors = [
      '.memo.normal.is-selected',
      '.is-selected',
      '.selected',
      '.checked',
      '[data-selected="true"]',
      'input[type="checkbox"]:checked'
    ];

    const seen = new Set();
    selectedSelectors.forEach(selector => {
      const selectedElements = document.querySelectorAll(selector);
      selectedElements.forEach(element => {
        // 向上查找笔记容器
        const noteElement = this.findNoteContainer(element) || element.closest('.memo.normal, .memo, [data-testid="memo-item"], .memo-item, .note-item, .card-memo, .memo-card');
        if (noteElement && !seen.has(noteElement)) {
          seen.add(noteElement);
          const noteData = this.extractNoteContent(noteElement);
          if (noteData) {
            selectedNotes.push(noteData);
          }
        }
      });
    });

    return selectedNotes;
  }

  /**
   * 向上查找笔记容器
   */
  static findNoteContainer(element) {
    let current = element;

    while (current && current !== document.body) {
      if (this.noteSelectors.some(selector => current.matches(selector))) {
        return current;
      }
      current = current.parentElement;
    }

    return null;
  }

  /**
   * 提取用户所有标签
   */
  static extractAllUserTags() {
    const allTags = new Set();

    // 新结构优先：侧边栏 ul.tags（包含置顶 .pinned_tags 与普通）
    try {
      const lists = document.querySelectorAll('ul.tags.pinned_tags, ul.tags:not(.pinned_tags)');
      console.log('[Tags] 侧边栏列表数量:', lists.length);
      lists.forEach((ul, idx) => {
        const items = ul.querySelectorAll('li.tag');
        console.log(`[Tags] 第${idx + 1}个列表 li.tag 数量:`, items.length);
        items.forEach(li => {
          let name = li.getAttribute('tag');
          if (!name) {
            const span = li.querySelector('.tag-label span');
            name = span ? (span.textContent || span.innerText || '') : '';
          }
          name = this.cleanTagText(name);
          if (name && name.length > 0 && name.length < 100 && name !== '全部标签' && !this.isUIElement(name)) {
            allTags.add(name);
          }
        });
      });
    } catch (e) { console.warn('[Tags] 新结构提取出错:', e); }

    // 从标签侧边栏提取（根据你的HTML结构）
    const tagListContainer = document.querySelector('.allTags .allTags_body');
    if (tagListContainer) {
      const tagItems = tagListContainer.querySelectorAll('li[tag]');
      tagItems.forEach(tagItem => {
        const rawTagName = tagItem.getAttribute('tag');
        const tagName = this.cleanTagText(rawTagName);
        if (tagName) {
          allTags.add(tagName);
        }
      });
    }

    // 补强：在侧边栏容器内再抓取锚点/标签元素，避免结构差异漏抓
    try {
      const extraEls = tagListContainer.querySelectorAll('a[href*="/tag/"], [data-testid="tag"], .tag-label, .hashtag');
      extraEls.forEach(el => {
        let txt = el.textContent || el.innerText || '';
        txt = this.cleanTagText(txt);
        if (txt && txt.length > 0 && txt.length < 100 && txt !== '全部标签' && !this.isUIElement(txt)) {
          allTags.add(txt);
        }
      });
    } catch (e) { /* ignore */ }


    // 从笔记中提取标签（作为补充）
    const notes = this.getAllNotes();
    notes.forEach(note => {
      note.tags.forEach(tag => allTags.add(tag));
    });

    // 统计与返回
    const result = Array.from(allTags).sort();
    console.log('[Tags] 提取到的标签数量:', result.length, '示例:', result.slice(0, 20));
    return result;
  }

  /**
   * 提取标签及其使用次数
   */
  static extractAllUserTagsWithCount() {
    const tagData = new Map();

    try {
      // 1) 侧边栏固定结构列表（置顶与普通）
      const lists = document.querySelectorAll('ul.tags.pinned_tags, ul.tags:not(.pinned_tags)');
      console.log('[Tags] 计数-侧边栏列表数量:', lists.length);

      lists.forEach((ul, idx) => {
        const items = ul.querySelectorAll('li.tag');
        console.log(`[Tags] 计数-第${idx + 1}个列表 li.tag 数量:`, items.length);
        items.forEach(li => {
          let name = li.getAttribute('tag');
          if (!name) {
            const span = li.querySelector('.tag-label span');
            name = span ? (span.textContent || span.innerText || '') : '';
          }
          name = this.cleanTagText(name);

          // 计数
          let count = 0;
          const countEl = li.querySelector('.childCount');
          if (countEl) {
            const countText = countEl.textContent || countEl.innerText || '';
            const match = countText.match(/\d+/);
            count = match ? parseInt(match[0]) : 0;
          }

          if (name && name.length > 0 && name.length < 100 && name !== '全部标签' && !this.isUIElement(name)) {
            // 如果同名已存在（置顶与普通重复），取较大值，避免重复累加
            const prev = tagData.get(name);
            const finalCount = prev ? Math.max(prev.count, count) : count;
            tagData.set(name, { name, count: finalCount, id: li.getAttribute('tag_id') || null });
          }
        });
      });

      // 2) 若没有抓到任何项，保守回退（不含计数）
      if (tagData.size === 0) {
        const anchors = document.querySelectorAll('a[href*="/tag/"]');
        console.log('[Tags] 计数-回退 anchors 数量:', anchors.length);
        anchors.forEach(a => {
          const text = this.cleanTagText(a.textContent || a.innerText || '');
          if (text && text.length > 0 && text.length < 100 && text !== '全部标签' && !this.isUIElement(text)) {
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
   * 模拟添加标签操作
   */
  static async addTagToNote(noteElement, tag) {
    try {
      console.log('开始添加标签:', tag, '到笔记');

      // 查找笔记的编辑入口
      const editTriggers = [
        '.edit-button',
        '.edit-icon',
        '[data-action="edit"]',
        'button[title*="编辑"]'
      ];

      let editButton = null;
      for (const selector of editTriggers) {
        editButton = noteElement.querySelector(selector);
        if (editButton) break;
      }

      if (!editButton) {
        // 尝试双击激活编辑模式
        noteElement.dispatchEvent(new MouseEvent('dblclick', {
          bubbles: true,
          cancelable: true
        }));

        // 等待编辑模式激活
        await this.waitForEditMode(noteElement);
      } else {
        // 点击编辑按钮
        editButton.click();
        await this.waitForEditMode(noteElement);
      }

      // 查找编辑输入框（仅在当前笔记容器内查找，避免误命中顶部搜索框）
      const inputSelectors = [
        'textarea',
        'input[type="text"]',
        '.editor',
        '.content-editable',
        '[contenteditable="true"]'
      ];

      const container = noteElement.closest('[data-slug], .memo.normal, .memo, .memo-item, .note-item, .card-memo, .memo-card') || noteElement;

      let inputElement = null;
      for (const selector of inputSelectors) {
        inputElement = container.querySelector(selector);
        if (inputElement) break;
      }

      if (!inputElement) {
        throw new Error('未找到编辑输入框');
      }

      // 针对不同编辑器处理：先检测当前文本再决定插入方式
      const readCurrent = () => (inputElement.value !== undefined)
        ? inputElement.value
        : (inputElement.innerText || inputElement.textContent || '');

      const currentContent = readCurrent();

      // 检查标签是否已存在（避免重复）
      const tagPattern = new RegExp(`#${tag}\\b`);
      if (tagPattern.test(currentContent)) {
        console.log('标签已存在，跳过添加');
        return false;
      }

      const toInsert = ` #${tag}`;

      if (inputElement.isContentEditable || inputElement.getAttribute('contenteditable') === 'true') {
        // ProseMirror/Tiptap 等：用 Range + execCommand/输入事件插入
        inputElement.focus();
        const range = document.createRange();
        range.selectNodeContents(inputElement);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        // 优先 execCommand，失败则 InputEvent
        try {
          const ok = document.execCommand && document.execCommand('insertText', false, toInsert);
          if (!ok) throw new Error('execCommand not applied');
        } catch (_e) {
          const evt = new InputEvent('beforeinput', { inputType: 'insertText', data: toInsert, bubbles: true, cancelable: true });
          inputElement.dispatchEvent(evt);
          inputElement.textContent = (inputElement.textContent || '') + toInsert;
          inputElement.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } else if (inputElement.value !== undefined) {
        // 传统 textarea/input
        inputElement.focus();
        const start = inputElement.selectionStart ?? inputElement.value.length;
        const end = inputElement.selectionEnd ?? inputElement.value.length;
        const prefix = inputElement.value.slice(0, start);
        const suffix = inputElement.value.slice(end);
        inputElement.value = (prefix + toInsert + suffix).trim();
        inputElement.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        // 兜底：直接追加
        inputElement.textContent = (inputElement.textContent || '') + toInsert;
        inputElement.dispatchEvent(new Event('input', { bubbles: true }));
      }

      // 触发保存
      await this.triggerSave(noteElement);

      // 若配置允许，尝试退出编辑态
      try {
        const cfgResp = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
        const cfg = cfgResp?.data || cfgResp || {};
        const autoExit = cfg.autoExitAfterInsert !== false; // 默认 true
        if (autoExit) {
          await this.ensureExitEditMode(noteElement, inputElement, 1800);
        }
      } catch(_) { /* noop */ }

      console.log('标签添加成功');
      return true;
    } catch (error) {
      console.error('添加标签失败:', error);
      throw error;
    }
  }

/**
 * 寻找当前笔记容器内的编辑输入元素
 */
static findEditorElement(noteElement) {
  const container = noteElement.closest('[data-slug], .memo.normal, .memo, .memo-item, .note-item, .card-memo, .memo-card') || noteElement;
  const selectors = [
    '.tiptap.ProseMirror',
    '.ProseMirror[contenteditable="true"]',
    '.editor-content .ProseMirror',
    '[contenteditable="true"]',
    'div[role="textbox"]',
    'textarea',
    'input[type="text"]'
  ];
  for (const sel of selectors) {
    const el = container.querySelector(sel);
    if (el) return el;
  }
  const inputBox = container.querySelector('.input-box');
  if (inputBox) {
    const el = inputBox.querySelector('.ProseMirror, [contenteditable="true"], textarea, input[type="text"]');
    if (el) return el;
  }
  return null;
}

/**
 * 触发并确保进入编辑模式，返回编辑输入元素
 */
static async ensureEditMode(noteElement, timeout = 5000) {
  let editor = this.findEditorElement(noteElement);
  if (editor) return editor;

  const container = noteElement.closest('[data-slug], .memo.normal, .memo, .memo-item, .note-item, .card-memo, .memo-card') || noteElement;
  const triggerSelectors = [
    '.edit-button', '.edit-icon', '[data-action="edit"]', 'button[title*="编辑"]',
    '.display', '.mainContent', '.content.copy-allowed', '.richText', '.editor-content'
  ];

  const closeOtherEditors = () => {
    const allEditors = document.querySelectorAll('[contenteditable="true"], .ProseMirror, div[role="textbox"], textarea');
    allEditors.forEach(ed => {
      if (!container.contains(ed)) {
        try {
          ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
          ed.blur();
        } catch(_) { /* noop */ }
      }
    });
  };

  const tryActivate = () => {
    // 先单击目标容器，抢占焦点
    container.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    container.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    triggerSelectors.forEach(sel => {
      container.querySelectorAll(sel).forEach(el => {
        el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
        if (typeof el.click === 'function') el.click();
      });
    });
  };

  const closeOverlays = () => {
    document.querySelectorAll('.el-popover[aria-hidden="false"], .tools-popover, .el-dialog__wrapper').forEach(pop => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      if (pop.style) pop.style.display = 'none';
    });
  };

  const start = Date.now();
  while (Date.now() - start < timeout) {
    closeOtherEditors();
    tryActivate();
    await new Promise(r => setTimeout(r, 180));
    closeOverlays();
    editor = this.findEditorElement(noteElement);
    if (editor) return editor;
  }
  throw new Error('未找到编辑输入框');
}

  /**
   * 一次性为单条笔记添加多个标签（打开一次编辑器 -> 插入全部 -> 保存一次）
   */
  static async addTagsToNote(noteElement, tags) {
    // 去重并过滤空值
    const uniqueTags = Array.from(new Set((tags || []).map(t => (t || '').trim()).filter(Boolean)));
    if (uniqueTags.length === 0) return { added: [], skipped: [] };

    // 确保进入编辑模式并拿到编辑器
    const inputElement = await this.ensureEditMode(noteElement, 6000);

    const readCurrent = () => (inputElement.value !== undefined) ? inputElement.value : (inputElement.innerText || inputElement.textContent || '');
    const currentContent = readCurrent();

    const tagsToAdd = uniqueTags.filter(tag => !(new RegExp(`#${tag}\\b`)).test(currentContent));
    if (tagsToAdd.length === 0) {
      // 直接保存（可选）；这里认为无需修改
      return { added: [], skipped: uniqueTags };
    }

    // 读取配置决定插入是否换行
    let insertPrefix = ' ';
    try {
      const cfg = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
      const mode = cfg && cfg.tagInsertMode ? cfg.tagInsertMode : (cfg?.data?.tagInsertMode || 'same_line');
      insertPrefix = mode === 'newline' ? '\n' : ' ';
    } catch(_e) { /* ignore, fallback to same_line */ }
    const toInsert = insertPrefix + tagsToAdd.map(t => `#${t}`).join(' ');

    if (inputElement.isContentEditable || inputElement.getAttribute('contenteditable') === 'true') {
      inputElement.focus();
      const range = document.createRange(); range.selectNodeContents(inputElement); range.collapse(false);
    // 插入后再次读取，若文本已包含要插入的任意标签，则视为成功
    const verify = () => {
      const txt = (typeof inputElement.value === 'string') ? inputElement.value : (inputElement.innerText || inputElement.textContent || '');
      return tagsToAdd.some(t => new RegExp(`#${t}\b`).test(txt));
    };
    if (!verify()) {
      // 轻微等待后重读一次（渲染/模型同步）
      await new Promise(r => setTimeout(r, 120));
    }

      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      try {
        const ok = document.execCommand && document.execCommand('insertText', false, toInsert);
        if (!ok) throw new Error('execCommand not applied');
      } catch (_e) {
        const evt = new InputEvent('beforeinput', { inputType: 'insertText', data: toInsert, bubbles: true, cancelable: true });
        inputElement.dispatchEvent(evt);
        inputElement.textContent = (inputElement.textContent || '') + toInsert;
        inputElement.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else if (inputElement.value !== undefined) {
      inputElement.focus();
      const start = inputElement.selectionStart ?? inputElement.value.length;
      const end = inputElement.selectionEnd ?? inputElement.value.length;
      const prefix = inputElement.value.slice(0, start);
      const suffix = inputElement.value.slice(end);
      inputElement.value = (prefix + toInsert + suffix).trim();
      inputElement.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      inputElement.textContent = (inputElement.textContent || '') + toInsert;
      inputElement.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // 保存并依据设置决定是否退出编辑
    try {
      const cfgResp = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
      const cfg = cfgResp?.data || cfgResp || {};
      const autoExit = cfg.autoExitAfterInsert !== false; // 默认 true，除非显式为 false
      await this.triggerSave(noteElement);
      if (autoExit) {
        await this.ensureExitEditMode(noteElement, inputElement, 2200);
      }
    } catch(_e) {
      // 兜底也至少触发保存
      await this.triggerSave(noteElement);
    }

    return { added: tagsToAdd, skipped: uniqueTags.filter(t => !tagsToAdd.includes(t)) };
  }

  /**
   * 等待编辑模式激活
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
   * 确保退出编辑模式：等待保存完成后，若仍处于编辑态则发送 ESC 与 blur
   */
  static async ensureExitEditMode(noteElement, editorEl = null, timeout = 1800) {
    const container = noteElement.closest('[data-slug], .memo.normal, .memo, .memo-item, .note-item, .card-memo, .memo-card') || noteElement;
    const start = Date.now();
    const isEditing = () => {
      const ae = document.activeElement;
      const inEditor = !!(ae && container.contains(ae) && (ae.isContentEditable || ae.matches('textarea,input,div[contenteditable="true"],.ProseMirror')));
      const hasEditingClass = container.classList.contains('editing') || noteElement.classList.contains('editing');
      const saveVisible = !!container.querySelector('.saveBtn, .save-button, .confirm-button, [data-action="save"], button[title*="保存"], button[title*="确认"]');
      return inEditor || hasEditingClass || saveVisible;
    };

    // 等待保存与UI回落
    while (Date.now() - start < timeout) {
      await new Promise(r => setTimeout(r, 140));
      if (!isEditing()) return true;
    }

    // 仍在编辑：尝试多通道退出
    try {
      const ed = editorEl || this.findEditorElement(noteElement);
      // 1) 全局与定向 ESC
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      if (ed) ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      await new Promise(r => setTimeout(r, 80));
      // 2) blur 焦点
      if (ed) ed.blur();
      // 3) 点击阅读区域/外部
      const display = container.querySelector('.display, .mainContent, .content.copy-allowed, .richText');
      (display || document.body).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      // 4) 尝试点击“完成/关闭/收起”类按钮
      const texts = ['完成', '关闭', '收起', 'Done', '完成编辑', '退出编辑'];
      const btn = Array.from(container.querySelectorAll('button, .btn, .el-button')).find(el => {
        const t = (el.textContent || '').trim();
        return t && texts.some(x => t.includes(x));
      });
      if (btn && typeof btn.click === 'function') btn.click();
    } catch(_e) { /* noop */ }

    // 最后确认
    await new Promise(r => setTimeout(r, 200));
    return !isEditing();
  }
  /**
   * 触发保存操作
   */
  static async triggerSave(noteElement) {
    // flomo 编辑态保存按钮
    const saveButtons = [
      '.saveBtn', // 你提供的 DOM 中保存按钮 class
      '.save-button',
      '.confirm-button',
      '[data-action="save"]',
      'button[title*="保存"]',
      'button[title*="确认"]'
    ];

    let saveButton = null;
    for (const selector of saveButtons) {
      saveButton = (noteElement.querySelector(selector));
      if (saveButton) break;
    }

    if (saveButton) {
      saveButton.click();
    } else {
      // flomo 使用 Shift+Enter 保存；同时保留常见提交快捷键做兜底
      const inputElement = noteElement.querySelector('textarea') ||
                           noteElement.querySelector('[contenteditable="true"]') ||
                           this.findEditorElement(noteElement);
      const targets = [inputElement, document].filter(Boolean);
      const fire = async (base) => {
        for (const t of targets) {
          try {
            t.dispatchEvent(new KeyboardEvent('keydown', base));
            t.dispatchEvent(new KeyboardEvent('keypress', base));
            await new Promise(r => setTimeout(r, 16));
            t.dispatchEvent(new KeyboardEvent('keyup', base));
          } catch(_) { /* noop */ }
        }
      };
      const common = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, charCode: 13, bubbles: true, cancelable: true, composed: true };
      await fire({ ...common, shiftKey: true });      // 主要：Shift+Enter
      await fire({ ...common, ctrlKey: true });       // 兜底：Ctrl+Enter
      await fire({ ...common, metaKey: true });       // 兜底：Cmd+Enter
      if (inputElement) inputElement.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // 等待保存完成/状态回落
    await new Promise(resolve => setTimeout(resolve, 800));
  }

  /**
   * 批量添加标签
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
        const res = await this.addTagsToNote(noteElement, tags);
        // 成功判定：至少有一枚标签被新增，或没有可新增但未抛错
        const addedCount = (res.added || []).length;
        const skippedCount = (res.skipped || []).length;
        if (addedCount > 0 || (addedCount === 0 && skippedCount > 0)) {
          results.success.push({ element: noteElement, tags: res.added, skipped: res.skipped });
        } else {
          // 既无新增也无跳过（罕见），视为失败以便排查
          results.failed.push({ element: noteElement, error: 'no-tags-processed' });
        }
      } catch (error) {
        results.failed.push({ element: noteElement, error: error.message });
      }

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
   * 获取DOM统计信息
   */
  static getPageStats() {
    const notes = this.getAllNotes();
    const tags = this.extractAllUserTags();

    return {
      noteCount: notes.length,
      tagCount: tags.length,
      averageTagsPerNote: notes.length > 0 ?
        notes.reduce((sum, note) => sum + note.tags.length, 0) / notes.length : 0,
      totalWords: notes.reduce((sum, note) => sum + note.wordCount, 0),
      pageType: FlomoExtensionState.pageType
    };
  }

  /**
   * 测试DOM提取功能
   */
  static testExtraction() {
    console.log('=== DOM提取测试 ===');

    // 测试笔记提取
    const notes = this.getAllNotes();
    console.log('提取到的笔记数量:', notes.length);
    if (notes.length > 0) {
      console.log('第一条笔记示例:', notes[0]);
    }

    // 测试标签提取
    const tags = this.extractAllUserTags();
    console.log('提取到的标签数量:', tags.length);
    console.log('标签列表:', tags.slice(0, 10)); // 显示前10个标签

    // 测试带计数的标签提取
    const tagsWithCount = this.extractAllUserTagsWithCount();
    console.log('带计数的标签:', tagsWithCount.slice(0, 5)); // 显示前5个

    // 测试页面元素检测
    const keyElements = {
      notesContainer: document.querySelector('.memo.normal'),
      tagList: document.querySelector('.allTags'),
      hasNotes: document.querySelectorAll('.memo.normal').length,
      hasTagList: !!document.querySelector('.allTags .allTags_body')
    };
    console.log('关键元素检测:', keyElements);

    return {
      notes: notes.length,
      tags: tags.length,
      tagsWithCount: tagsWithCount.length,
      keyElements
    };
  }
}

console.log('DOMManager 已加载');