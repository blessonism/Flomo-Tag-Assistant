/**
 * DOM变化观察器
 * 负责监听页面DOM变化并触发相应的更新
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.ChangeObserver = class ChangeObserver {
  static observer = null;
  static callbacks = new Map();
  static isObserving = false;

  /**
   * 初始化DOM变化监听器
   * @param {object} options - 监听选项
   * @returns {MutationObserver} 观察器实例
   */
  static initialize(options = {}) {
    if (this.observer) {
      this.disconnect();
    }

    const {
      childList = true,
      subtree = true,
      attributes = false,
      attributeOldValue = false,
      characterData = false,
      characterDataOldValue = false
    } = options;

    this.observer = new MutationObserver((mutations) => {
      this.handleMutations(mutations);
    });

    this.observer.observe(document.body, {
      childList,
      subtree,
      attributes,
      attributeOldValue,
      characterData,
      characterDataOldValue
    });

    this.isObserving = true;
    console.log('ChangeObserver 已初始化');
    return this.observer;
  }

  /**
   * 处理DOM变化
   * @param {MutationRecord[]} mutations - 变化记录数组
   */
  static handleMutations(mutations) {
    const changes = {
      notesAdded: [],
      notesRemoved: [],
      tagsChanged: false,
      structureChanged: false
    };

    mutations.forEach((mutation) => {
      if (mutation.type === 'childList') {
        // 检查添加的节点
        Array.from(mutation.addedNodes).forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            this.analyzeAddedNode(node, changes);
          }
        });

        // 检查移除的节点
        Array.from(mutation.removedNodes).forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            this.analyzeRemovedNode(node, changes);
          }
        });
      } else if (mutation.type === 'attributes') {
        this.analyzeAttributeChange(mutation, changes);
      }
    });

    // 触发相应的回调
    this.triggerCallbacks(changes);
  }

  /**
   * 分析添加的节点
   * @param {Element} node - 添加的节点
   * @param {object} changes - 变化记录
   */
  static analyzeAddedNode(node, changes) {
    // 检查是否为笔记元素
    if (window.FlomoDOM.SelectorManager.matches(node, 'note')) {
      changes.notesAdded.push(node);
      changes.structureChanged = true;
    }

    // 检查是否包含笔记元素
    const noteElements = window.FlomoDOM.SelectorManager.findElements(node, 'note');
    if (noteElements.length > 0) {
      changes.notesAdded.push(...noteElements);
      changes.structureChanged = true;
    }

    // 检查是否为标签相关元素
    if (this.isTagRelatedElement(node)) {
      changes.tagsChanged = true;
    }
  }

  /**
   * 分析移除的节点
   * @param {Element} node - 移除的节点
   * @param {object} changes - 变化记录
   */
  static analyzeRemovedNode(node, changes) {
    // 检查是否为笔记元素
    if (window.FlomoDOM.SelectorManager.matches(node, 'note')) {
      changes.notesRemoved.push(node);
      changes.structureChanged = true;
    }

    // 检查是否包含笔记元素
    const noteElements = window.FlomoDOM.SelectorManager.findElements(node, 'note');
    if (noteElements.length > 0) {
      changes.notesRemoved.push(...noteElements);
      changes.structureChanged = true;
    }

    // 检查是否为标签相关元素
    if (this.isTagRelatedElement(node)) {
      changes.tagsChanged = true;
    }
  }

  /**
   * 分析属性变化
   * @param {MutationRecord} mutation - 变化记录
   * @param {object} changes - 变化记录
   */
  static analyzeAttributeChange(mutation, changes) {
    const { target, attributeName } = mutation;

    // 检查选中状态变化
    if (attributeName === 'class' || attributeName === 'data-selected') {
      if (window.FlomoDOM.SelectorManager.matches(target, 'note')) {
        changes.structureChanged = true;
      }
    }

    // 检查编辑状态变化
    if (attributeName === 'contenteditable' || attributeName === 'class') {
      if (target.matches('[contenteditable], .editing, .ProseMirror')) {
        changes.structureChanged = true;
      }
    }
  }

  /**
   * 检查是否为标签相关元素
   * @param {Element} element - 要检查的元素
   * @returns {boolean} 是否为标签相关元素
   */
  static isTagRelatedElement(element) {
    // 检查是否为标签元素
    if (window.FlomoDOM.SelectorManager.matches(element, 'tag')) {
      return true;
    }

    // 检查是否为标签容器
    const tagContainerSelectors = [
      '.allTags',
      '.tags',
      '.tag-list',
      '.tag-sidebar',
      'ul.tags'
    ];

    return tagContainerSelectors.some(selector => 
      element.matches(selector) || element.querySelector(selector)
    );
  }

  /**
   * 触发回调函数
   * @param {object} changes - 变化记录
   */
  static triggerCallbacks(changes) {
    // 如果有笔记变化，触发笔记变化回调
    if (changes.notesAdded.length > 0 || changes.notesRemoved.length > 0) {
      this.executeCallbacks('notesChanged', {
        added: changes.notesAdded,
        removed: changes.notesRemoved
      });
    }

    // 如果有标签变化，触发标签变化回调
    if (changes.tagsChanged) {
      this.executeCallbacks('tagsChanged', {});
    }

    // 如果有结构变化，触发结构变化回调
    if (changes.structureChanged) {
      this.executeCallbacks('structureChanged', changes);
    }
  }

  /**
   * 执行指定类型的回调函数
   * @param {string} type - 回调类型
   * @param {object} data - 传递给回调的数据
   */
  static executeCallbacks(type, data) {
    const callbacks = this.callbacks.get(type) || [];
    
    callbacks.forEach(callback => {
      try {
        if (typeof callback === 'function') {
          callback(data);
        }
      } catch (error) {
        console.error(`执行${type}回调失败:`, error);
      }
    });
  }

  /**
   * 注册回调函数
   * @param {string} type - 回调类型 ('notesChanged', 'tagsChanged', 'structureChanged')
   * @param {Function} callback - 回调函数
   */
  static on(type, callback) {
    if (!this.callbacks.has(type)) {
      this.callbacks.set(type, []);
    }
    
    this.callbacks.get(type).push(callback);
  }

  /**
   * 移除回调函数
   * @param {string} type - 回调类型
   * @param {Function} callback - 要移除的回调函数
   */
  static off(type, callback) {
    if (!this.callbacks.has(type)) return;
    
    const callbacks = this.callbacks.get(type);
    const index = callbacks.indexOf(callback);
    
    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  /**
   * 清除所有回调函数
   * @param {string} type - 回调类型（可选，不提供则清除所有）
   */
  static clearCallbacks(type) {
    if (type) {
      this.callbacks.delete(type);
    } else {
      this.callbacks.clear();
    }
  }

  /**
   * 断开观察器
   */
  static disconnect() {
    if (this.observer) {
      this.observer.disconnect();
      this.isObserving = false;
      console.log('ChangeObserver 已断开');
    }
  }

  /**
   * 重新连接观察器
   * @param {object} options - 监听选项
   */
  static reconnect(options = {}) {
    this.disconnect();
    this.initialize(options);
  }

  /**
   * 获取观察器状态
   * @returns {object} 状态信息
   */
  static getStatus() {
    return {
      isObserving: this.isObserving,
      callbackTypes: Array.from(this.callbacks.keys()),
      totalCallbacks: Array.from(this.callbacks.values()).reduce((sum, arr) => sum + arr.length, 0)
    };
  }

  /**
   * 手动触发笔记变化检测
   */
  static triggerNotesChanged() {
    // 延迟执行，避免频繁触发
    setTimeout(() => {
      if (typeof UIInjector !== 'undefined' && UIInjector.handleNotesChanged) {
        UIInjector.handleNotesChanged();
      }
    }, 100);
  }
};
