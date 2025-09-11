/**
 * 选择器管理器
 * 统一管理各种DOM选择器，确保页面适配的一致性
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.SelectorManager = class SelectorManager {
  // 笔记容器选择器
  static NOTE_SELECTORS = [
    '.memo.normal',
    '.memo',
    '[data-slug]',
    '[data-testid="memo-item"]',
    '.memo-item',
    '.note-item',
    '.card-memo',
    '.memo-card'
  ];

  // 标签元素选择器
  static TAG_SELECTORS = [
    '[data-testid="tag"]',
    '.tag-label',
    '.tag-label span',
    '.tag',
    '.tag-item',
    '.hashtag',
    'a[href*="/tag/"]'
  ];

  // 笔记内容选择器
  static CONTENT_SELECTORS = [
    '.richText',
    '.mainContent .content',
    '.memo-content',
    '.note-content',
    '.card-content',
    '[data-testid="memo-content"]',
    '.content'
  ];

  // 时间戳选择器
  static TIMESTAMP_SELECTORS = [
    '.header .time .text',
    '.time .text',
    '.timestamp',
    '.created-at',
    '.date',
    '[data-testid="timestamp"]',
    'time'
  ];

  // 编辑相关选择器
  static EDIT_SELECTORS = {
    triggers: [
      '.edit-button',
      '.edit-icon',
      '[data-action="edit"]',
      'button[title*="编辑"]',
      '.display',
      '.mainContent',
      '.content.copy-allowed',
      '.richText',
      '.editor-content'
    ],
    inputs: [
      '.tiptap.ProseMirror',
      '.ProseMirror[contenteditable="true"]',
      '.editor-content .ProseMirror',
      '[contenteditable="true"]',
      'div[role="textbox"]',
      'textarea',
      'input[type="text"]'
    ],
    saveButtons: [
      '.saveBtn',
      '.save-button',
      '.confirm-button',
      '[data-action="save"]',
      'button[title*="保存"]',
      'button[title*="确认"]'
    ],
    cancelButtons: [
      '.cancelBtn',
      '.cancel-button',
      '.close-button',
      '[data-action="cancel"]',
      'button[title*="取消"]',
      'button[title*="关闭"]',
      'button[aria-label*="取消"]',
      'button[aria-label*="关闭"]'
    ]
  };

  // 选中状态选择器
  static SELECTED_SELECTORS = [
    '.memo.normal.is-selected',
    '.is-selected',
    '.selected',
    '.checked',
    '[data-selected="true"]',
    'input[type="checkbox"]:checked'
  ];

  // 不需要的元素选择器（用于文本提取时过滤）
  static UNWANTED_SELECTORS = [
    '.timestamp',
    '.meta-info',
    '.toolbar',
    '.actions',
    'button',
    '.btn'
  ];

  // 标签列表容器选择器
  static TAG_LIST_SELECTORS = {
    newStructure: 'ul.tags.pinned_tags, ul.tags:not(.pinned_tags)',
    oldStructure: '.allTags .allTags_body',
    tagItems: 'li.tag, li[tag]',
    countElement: '.childCount'
  };

  /**
   * 获取指定类型的选择器数组
   * @param {string} type - 选择器类型
   * @returns {string[]} 选择器数组
   */
  static getSelectors(type) {
    switch (type) {
      case 'note':
        return [...this.NOTE_SELECTORS];
      case 'tag':
        return [...this.TAG_SELECTORS];
      case 'content':
        return [...this.CONTENT_SELECTORS];
      case 'timestamp':
        return [...this.TIMESTAMP_SELECTORS];
      case 'selected':
        return [...this.SELECTED_SELECTORS];
      case 'unwanted':
        return [...this.UNWANTED_SELECTORS];
      default:
        return [];
    }
  }

  /**
   * 获取编辑相关选择器
   * @param {string} subType - 子类型 (triggers, inputs, saveButtons)
   * @returns {string[]} 选择器数组
   */
  static getEditSelectors(subType) {
    return this.EDIT_SELECTORS[subType] || [];
  }

  /**
   * 在指定根元素中查找第一个匹配的元素
   * @param {Element} root - 根元素
   * @param {string} type - 选择器类型
   * @returns {Element|null} 找到的元素
   */
  static findElement(root, type) {
    if (!root || !root.querySelector) {
      return null;
    }

    const selectors = this.getSelectors(type);
    for (const selector of selectors) {
      try {
        const element = root.querySelector(selector);
        if (element) {
          return element;
        }
      } catch (e) {
        console.warn(`Invalid selector: ${selector}`, e);
      }
    }
    return null;
  }

  /**
   * 在指定根元素中查找所有匹配的元素
   * @param {Element} root - 根元素
   * @param {string} type - 选择器类型
   * @returns {Element[]} 找到的元素数组
   */
  static findElements(root, type) {
    if (!root || !root.querySelectorAll) {
      return [];
    }

    const elements = [];
    const selectors = this.getSelectors(type);
    
    for (const selector of selectors) {
      try {
        const found = root.querySelectorAll(selector);
        elements.push(...Array.from(found));
      } catch (e) {
        console.warn(`Invalid selector: ${selector}`, e);
      }
    }

    // 去重
    return [...new Set(elements)];
  }

  /**
   * 检查元素是否匹配指定类型的选择器
   * @param {Element} element - 要检查的元素
   * @param {string} type - 选择器类型
   * @returns {boolean} 是否匹配
   */
  static matches(element, type) {
    if (!element || !element.matches) {
      return false;
    }

    const selectors = this.getSelectors(type);
    return selectors.some(selector => {
      try {
        return element.matches(selector);
      } catch (e) {
        console.warn(`Invalid selector: ${selector}`, e);
        return false;
      }
    });
  }

  /**
   * 在全局文档中查找元素
   * @param {string} type - 选择器类型
   * @returns {Element|null} 找到的元素
   */
  static findGlobalElement(type) {
    return this.findElement(document, type);
  }

  /**
   * 在全局文档中查找所有元素
   * @param {string} type - 选择器类型
   * @returns {Element[]} 找到的元素数组
   */
  static findGlobalElements(type) {
    return this.findElements(document, type);
  }
};
