/**
 * 页面适配器
 * 处理不同页面结构和版本的兼容性
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.PageAdapter = class PageAdapter {
  /**
   * 检测页面类型
   * @returns {string} 页面类型
   */
  static detectPageType() {
    // 检查URL路径
    const path = window.location.pathname;
    const search = window.location.search;

    if (path.includes('/tag/')) {
      return 'tag';
    }
    if (path.includes('/search') || search.includes('q=')) {
      return 'search';
    }
    if (path.includes('/archive')) {
      return 'archive';
    }
    if (path.includes('/trash')) {
      return 'trash';
    }
    if (path === '/' || path === '/home') {
      return 'home';
    }

    // 根据页面元素检测
    if (document.querySelector('.memo.normal')) {
      return 'notes';
    }
    if (document.querySelector('.allTags')) {
      return 'tags';
    }

    return 'unknown';
  }

  /**
   * 检测页面结构版本
   * @returns {string} 结构版本
   */
  static detectStructureVersion() {
    // 检测新版本标签结构
    if (document.querySelector('ul.tags.pinned_tags')) {
      return 'v2';
    }
    
    // 检测旧版本标签结构
    if (document.querySelector('.allTags .allTags_body')) {
      return 'v1';
    }

    // 检测编辑器类型
    if (document.querySelector('.tiptap.ProseMirror')) {
      return 'tiptap';
    }
    if (document.querySelector('.ProseMirror')) {
      return 'prosemirror';
    }

    return 'legacy';
  }

  /**
   * 获取页面关键元素
   * @returns {object} 关键元素对象
   */
  static getKeyElements() {
    const pageType = this.detectPageType();
    const structureVersion = this.detectStructureVersion();

    return {
      pageType,
      structureVersion,
      notesContainer: this.findNotesContainer(),
      tagListContainer: this.findTagListContainer(),
      searchBox: this.findSearchBox(),
      navigationMenu: this.findNavigationMenu(),
      hasNotes: this.hasNotes(),
      hasTagList: this.hasTagList(),
      isEditingMode: this.isInEditingMode()
    };
  }

  /**
   * 查找笔记容器
   * @returns {Element|null} 笔记容器元素
   */
  static findNotesContainer() {
    const selectors = [
      '.notes-container',
      '.memo-list',
      '.content-area',
      'main',
      '.main-content'
    ];

    for (const selector of selectors) {
      const container = document.querySelector(selector);
      if (container && container.querySelector('.memo.normal, .memo, [data-slug]')) {
        return container;
      }
    }

    // 如果没找到专门的容器，返回包含笔记的最近公共祖先
    const notes = window.FlomoDOM.SelectorManager.findGlobalElements('note');
    if (notes.length > 0) {
      return this.findCommonAncestor(notes);
    }

    return document.body;
  }

  /**
   * 查找标签列表容器
   * @returns {Element|null} 标签列表容器
   */
  static findTagListContainer() {
    // 新版本结构
    const newStructure = document.querySelector('ul.tags.pinned_tags, ul.tags:not(.pinned_tags)');
    if (newStructure) {
      return newStructure.closest('.sidebar, .tag-sidebar, .tags-panel') || newStructure.parentElement;
    }

    // 旧版本结构
    const oldStructure = document.querySelector('.allTags .allTags_body');
    if (oldStructure) {
      return oldStructure;
    }

    return null;
  }

  /**
   * 查找搜索框
   * @returns {Element|null} 搜索框元素
   */
  static findSearchBox() {
    const selectors = [
      'input[type="search"]',
      'input[placeholder*="搜索"]',
      'input[placeholder*="search"]',
      // '.search-input', // 避免匹配到扩展内的搜索框
      '.search-box input'
    ];

    for (const selector of selectors) {
      const candidates = Array.from(document.querySelectorAll(selector));
      // 过滤掉扩展面板内部的元素，确保仅匹配页面原生搜索框
      const element = candidates.find(el => !el.closest('.flomo-extension-panel'));
      if (element) return element;
    }

    return null;
  }

  /**
   * 查找导航菜单
   * @returns {Element|null} 导航菜单元素
   */
  static findNavigationMenu() {
    const selectors = [
      '.navigation',
      '.nav-menu',
      '.sidebar-nav',
      '.menu',
      'nav'
    ];

    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) {
        return element;
      }
    }

    return null;
  }

  /**
   * 检查页面是否有笔记
   * @returns {boolean} 是否有笔记
   */
  static hasNotes() {
    return window.FlomoDOM.SelectorManager.findGlobalElements('note').length > 0;
  }

  /**
   * 检查页面是否有标签列表
   * @returns {boolean} 是否有标签列表
   */
  static hasTagList() {
    return !!this.findTagListContainer();
  }

  /**
   * 检查是否处于编辑模式
   * @returns {boolean} 是否在编辑模式
   */
  static isInEditingMode() {
    const activeElement = document.activeElement;
    if (!activeElement) return false;

    return activeElement.isContentEditable ||
           activeElement.matches('textarea, input[type="text"]') ||
           activeElement.matches('.ProseMirror, .tiptap') ||
           document.querySelector('.editing, [contenteditable="true"]:focus');
  }

  /**
   * 查找多个元素的最近公共祖先
   * @param {Element[]} elements - 元素数组
   * @returns {Element|null} 公共祖先元素
   */
  static findCommonAncestor(elements) {
    if (!elements || elements.length === 0) return null;
    if (elements.length === 1) return elements[0].parentElement;

    let ancestor = elements[0];
    while (ancestor && ancestor !== document.body) {
      const isCommonAncestor = elements.every(element => 
        ancestor.contains(element)
      );
      
      if (isCommonAncestor) {
        return ancestor;
      }
      
      ancestor = ancestor.parentElement;
    }

    return document.body;
  }

  /**
   * 等待页面元素加载完成
   * @param {string} selector - 要等待的选择器
   * @param {number} timeout - 超时时间（毫秒）
   * @returns {Promise<Element|null>} 找到的元素
   */
  static async waitForElement(selector, timeout = 5000) {
    return new Promise((resolve) => {
      const element = document.querySelector(selector);
      if (element) {
        resolve(element);
        return;
      }

      const observer = new MutationObserver(() => {
        const element = document.querySelector(selector);
        if (element) {
          observer.disconnect();
          resolve(element);
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true
      });

      setTimeout(() => {
        observer.disconnect();
        resolve(null);
      }, timeout);
    });
  }

  /**
   * 获取页面适配信息
   * @returns {object} 适配信息
   */
  static getAdaptationInfo() {
    return {
      pageType: this.detectPageType(),
      structureVersion: this.detectStructureVersion(),
      userAgent: navigator.userAgent,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      },
      url: window.location.href,
      timestamp: new Date().toISOString()
    };
  }
};
