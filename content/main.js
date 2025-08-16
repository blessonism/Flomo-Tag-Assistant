/**
 * Content Script 主入口文件
 * 负责检测flomo页面、注入UI组件和处理用户交互
 */

// 全局状态管理
const FlomoExtensionState = {
  isInitialized: false,
  pageType: null,
  uiComponents: new Map(),
  isProcessing: false
};

/**
 * 页面检测器 - 识别flomo页面类型和状态
 */
class FlomoPageDetector {
  static PAGE_TYPES = {
    HOME: 'home',
    SEARCH: 'search',
    TAG: 'tag',
    NOTE: 'note',
    UNKNOWN: 'unknown'
  };

  /**
   * 检测当前页面类型
   */
  static detectPageType() {
    const url = window.location.href;
    const pathname = window.location.pathname;

    if (pathname === '/' || pathname === '/home') {
      return this.PAGE_TYPES.HOME;
    } else if (pathname.includes('/search') || url.includes('search=')) {
      return this.PAGE_TYPES.SEARCH;
    } else if (pathname.includes('/tag/') || url.includes('tag=')) {
      return this.PAGE_TYPES.TAG;
    } else if (pathname.includes('/note/')) {
      return this.PAGE_TYPES.NOTE;
    }

    return this.PAGE_TYPES.UNKNOWN;
  }

  /**
   * 检查页面是否为flomo网站
   */
  static isFlomoPage() {
    return window.location.hostname === 'flomoapp.com' ||
           window.location.hostname.endsWith('.flomoapp.com');
  }

  /**
   * 等待页面完全加载
   */
  static async waitForPageReady(timeout = 10000) {
    return new Promise((resolve, _reject) => {
      let attempts = 0;
      const maxAttempts = timeout / 100;

      const checkReady = () => {
        attempts++;

        // 检查DOM是否包含flomo的关键元素
        const keyElements = this.getKeyElements();

        // 如果找到笔记容器或标签列表，认为页面已就绪
        if (keyElements.notesContainer || keyElements.tagList || attempts >= maxAttempts) {
          resolve(keyElements);
        } else {
          setTimeout(checkReady, 100);
        }
      };

      checkReady();
    });
  }

  /**
   * 获取页面关键元素
   */
  static getKeyElements() {
    return {
      notesContainer: document.querySelector('.memo.normal, [data-testid="notes-container"], .memo-list, .note-list'),
      searchBox: document.querySelector('input[placeholder*="搜索"], input[type="search"]'),
      tagList: document.querySelector('.allTags, .tag-list, .tags-container'),
      addButton: document.querySelector('[data-testid="add-button"], .add-memo-btn'),
      sidebar: document.querySelector('.sidebar, .side-nav')
    };
  }

  /**
   * 监听页面变化
   */
  static setupPageChangeListener(callback) {
    // 监听URL变化
    let currentUrl = window.location.href;

    const observer = new MutationObserver(() => {
      if (window.location.href !== currentUrl) {
        currentUrl = window.location.href;
        const newPageType = this.detectPageType();
        callback(newPageType);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    return observer;
  }
}

/**
 * 消息通信管理器
 */
class MessageManager {
  /**
   * 发送消息到background script
   */
  static async sendMessage(type, data = {}, options = {}) {
    const LONG_TASKS = new Set([
      'GET_TAG_RECOMMENDATIONS',
      'ANALYZE_TAG_SIMILARITY',
      'ANALYZE_TAG_SYSTEM',
      'ANALYZE_TAGS_V2',
      'BATCH_ADD_TAGS'
    ]);

    // 动态默认超时：长任务更长
    const defaultTimeout = LONG_TASKS.has(type) ? 120000 : 45000; // 120s for long tasks
    const timeoutMs = Math.max(10000, Number(options.timeoutMs || defaultTimeout));
    const maxRetries = Math.max(0, Number(options.retries || 0));
    const retryDelayMs = Math.max(200, Number(options.retryDelayMs || 1000));

    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        // 检查扩展上下文是否有效
        if (!chrome.runtime?.id) {
          throw new Error('Extension context invalidated');
        }

        const payload = { type, data, timestamp: Date.now(), pageType: FlomoExtensionState.pageType };

        const response = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('请求超时，请稍后重试')), timeoutMs);
          try {
            chrome.runtime.sendMessage(payload, (resp) => {
              if (chrome.runtime.lastError) {
                clearTimeout(timer);
                const msg = chrome.runtime.lastError.message || '消息通道错误';
                return reject(new Error(msg));
              }
              clearTimeout(timer);
              resolve(resp);
            });
          } catch (err) {
            clearTimeout(timer);
            reject(err);
          }
        });

        if (!response || !response.success) {
          throw new Error(response?.error || 'Unknown error');
        }

        return response.data;
      } catch (error) {
        // 静默处理扩展上下文失效错误，避免污染控制台
        if (error.message.includes('Extension context invalidated') ||
            error.message.includes('receiving end does not exist')) {
          console.warn('扩展上下文已失效，请刷新页面');
          return null;
        }

        // 针对网络/超时错误进行有限次重试
        const isTimeoutLike = /超时|timeout|AbortError|message port closed|no response|could not establish connection/i.test(error.message || '')
          || error.name === 'AbortError';
        if (attempt < maxRetries && isTimeoutLike) {
          attempt += 1;
          console.warn(`[MessageManager] 第 ${attempt} 次重试 ${type}，原因: ${error.message}`);
          await new Promise(r => setTimeout(r, retryDelayMs));
          continue;
        }

        console.error('发送消息失败:', error);
        throw error;
      }
    }
  }

  /**
   * 监听来自background script的消息
   */
  static setupMessageListener() {
    try {
      const ok = (typeof chrome !== 'undefined') && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function';
      if (!ok) {
        console.warn('[MessageManager] chrome.runtime.onMessage 不可用，跳过注册消息监听');
        return;
      }
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        this.handleMessage(message, sender)
          .then(result => sendResponse({ success: true, data: result }))
          .catch(error => sendResponse({ success: false, error: error.message }));

        return true; // 保持消息通道开放
      });
    } catch (e) {
      console.warn('[MessageManager] 注册消息监听失败:', e?.message);
    }
  }

  /**
   * 处理来自background的消息
   */
  static async handleMessage(message, _sender) {
    const { type, data } = message;

    switch (type) {
      case 'INJECT_UI':
        return await UIInjector.injectComponents(data.components);

      case 'UPDATE_RECOMMENDATIONS':
        return await this.updateRecommendations(data.recommendations);

      case 'SHOW_PROGRESS':
        return await this.showProgress(data.progress);

      case 'HIDE_PROGRESS':
        return await this.hideProgress();

      case 'ADD_TAGS_TO_NOTE': {
        const { noteId, tags = [] } = data || {};
        if (!noteId || !Array.isArray(tags) || tags.length === 0) {
          return { success: false, error: '无效的参数' };
        }
        const allNotes = DOMManager.getAllNotes();
        const target = allNotes.find(n => n.id === noteId);
        if (!target || !target.element) {
          return { success: false, error: '未找到目标笔记' };
        }
        const addedTags = [];
        const skippedTags = [];
        for (const tag of tags) {
          try {
            const added = await DOMManager.addTagToNote(target.element, tag);
            if (added) {
              addedTags.push(tag);
            } else {
              skippedTags.push(tag);
            }
          } catch (e) {
            skippedTags.push(tag);
          }
        }
        return { success: true, addedTags, skippedTags };
      }

      case 'BATCH_PROGRESS_UPDATE': {
        const { progress = 0, stage, message = '', details = '' } = data || {};
        try {
          if (stage === 'starting') {
            UIInjector.showProgress(message || '准备批量操作...', details);
          } else if (stage === 'processing') {
            UIInjector.updateProgress(progress, message || '处理中...', details);
          } else if (stage === 'completed') {
            UIInjector.updateProgress(100, message || '完成', details);
            UIInjector.hideProgress();
          } else if (stage === 'cancelled' || stage === 'error') {
            UIInjector.updateProgress(progress, message || (stage === 'error' ? '出错' : '已取消'), details);
            UIInjector.hideProgress();
          } else {
            UIInjector.updateProgress(progress, message || '处理中...', details);
          }
        } catch (e) {
          console.warn('更新批量进度失败:', e);
        }
        return { acknowledged: true };
      }

      default:
        console.warn('未知消息类型:', type);
        return null;
    }
  }

  /**
   * 更新推荐显示
   */
  static async updateRecommendations(recommendations) {
    const recommendationUI = FlomoExtensionState.uiComponents.get('recommendations');
    if (recommendationUI) {
      recommendationUI.updateRecommendations(recommendations);
    }
  }

  /**
   * 显示进度提示
   */
  static async showProgress(progress) {
    const progressUI = FlomoExtensionState.uiComponents.get('progress');
    if (progressUI) {
      progressUI.show(progress);
    }
  }

  /**
   * 隐藏进度提示
   */
  static async hideProgress() {
    const progressUI = FlomoExtensionState.uiComponents.get('progress');
    if (progressUI) {
      progressUI.hide();
    }
  }
}

/**
 * 扩展初始化管理器
 */
class ExtensionInitializer {
  /**
   * 初始化扩展
   */
  static async initialize() {
    try {
      console.log('开始初始化Flomo标签管理器扩展...');

      // 1. 检查是否为flomo页面
      if (!FlomoPageDetector.isFlomoPage()) {
        console.log('非flomo页面，跳过初始化');
        return false;
      }

      // 2. 检测页面类型
      FlomoExtensionState.pageType = FlomoPageDetector.detectPageType();
      console.log('检测到页面类型:', FlomoExtensionState.pageType);

      // 3. 等待页面加载完成
      console.log('等待页面加载完成...');
      const keyElements = await FlomoPageDetector.waitForPageReady();

      if (!keyElements.notesContainer && !keyElements.tagList) {
        console.warn('未找到笔记容器或标签列表，可能页面结构已改变');
      } else {
        console.log('找到的关键元素:', {
          notesContainer: !!keyElements.notesContainer,
          tagList: !!keyElements.tagList,
          searchBox: !!keyElements.searchBox
        });
      }

      // 4. 设置消息监听
      MessageManager.setupMessageListener();

      // 5. 初始化DOM管理器
      DOMManager.initialize(keyElements);

      // 6. 注入UI组件
      await UIInjector.initialize();

      // 7. 设置页面变化监听
      FlomoPageDetector.setupPageChangeListener((newPageType) => {
        this.handlePageChange(newPageType);
      });

      // 8. 标记初始化完成
      FlomoExtensionState.isInitialized = true;
      console.log('Flomo标签管理器扩展初始化完成');

      // 9. （非阻塞）通知 background：扩展已准备就绪
      try {
        // 先快速 PING 唤醒 SW；即便失败也不阻塞初始化
        await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
      } catch (_) { /* ignore */ }
      const notifyReady = async () => {
        try {
          await MessageManager.sendMessage('CONTENT_SCRIPT_READY', {
            pageType: FlomoExtensionState.pageType,
            keyElements: Object.keys(keyElements).filter(key => keyElements[key] !== null)
          }, { timeoutMs: 15000, retries: 1, retryDelayMs: 800 });
        } catch (e) {
          console.warn('CONTENT_SCRIPT_READY 通知失败，将忽略：', e?.message);
        }
      };
      if (typeof window.requestIdleCallback === 'function') {
        requestIdleCallback(() => setTimeout(notifyReady, 0), { timeout: 2000 });
      } else {
        setTimeout(notifyReady, 0);
      }

      return true;
    } catch (error) {
      console.error('扩展初始化失败:', error);
      return false;
    }
  }

  /**
   * 处理页面变化
   */
  static async handlePageChange(newPageType) {
    console.log('页面类型变化:', FlomoExtensionState.pageType, '->', newPageType);

    FlomoExtensionState.pageType = newPageType;

    // 重新初始化UI组件
    await UIInjector.handlePageChange(newPageType);

    // 通知background script页面变化（非阻塞）
    const sendPageChanged = async () => {
      try {
        await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
      } catch(_) { /* ignore */ }
      try {
        await MessageManager.sendMessage('PAGE_CHANGED', {
          pageType: newPageType
        }, { timeoutMs: 10000, retries: 1, retryDelayMs: 500 });
      } catch (e) {
        console.warn('PAGE_CHANGED 通知失败，将忽略：', e?.message);
      }
    };
    if (typeof window.requestIdleCallback === 'function') {
      requestIdleCallback(() => setTimeout(sendPageChanged, 0), { timeout: 2000 });
    } else {
      setTimeout(sendPageChanged, 0);
    }
  }

  /**
   * 清理扩展
   */
  static cleanup() {
    console.log('清理扩展资源...');

    // 移除UI组件
    UIInjector.cleanup();

    // 重置状态
    FlomoExtensionState.isInitialized = false;
    FlomoExtensionState.pageType = null;
    FlomoExtensionState.uiComponents.clear();
  }
}

/* 错误处理器 */
class ErrorHandler {
  /**
   * 处理错误
   */
  static handleError(error, context = '') {
    console.error(`[Flomo扩展错误] ${context}:`, error);

    // 向background script报告错误
    MessageManager.sendMessage('REPORT_ERROR', {
      error: {
        message: error.message,
        stack: error.stack,
        context
      },
      pageInfo: {
        url: window.location.href,
        pageType: FlomoExtensionState.pageType
      }
    }).catch(err => {
      console.error('报告错误失败:', err);
    });
  }

  /**
   * 显示用户友好的错误信息
   */
  static showUserError(message, type = 'error') {
    // 这里可以显示一个用户友好的错误提示
    console.error('用户错误:', message);

    // 可以集成一个toast通知系统
    this.showToast(message, type);
  }

  /**
   * 显示toast通知
   */
  static showToast(message, type = 'info', duration = 3000) {
    // 创建toast元素
    const toast = document.createElement('div');
    toast.className = `flomo-extension-toast flomo-toast-${type}`;
    toast.textContent = message;

    // 读取主题色，避免全局变量未定义
    let accent = '#30CF79';
    try {
      // 动态从 style 变量中读取（与 uiInjector 一致）
      const root = getComputedStyle(document.documentElement);
      const cssAccent = root.getPropertyValue('--accent').trim();
      if (cssAccent) accent = cssAccent;
    } catch (e) { /* ignore */ }

    // 添加样式
    Object.assign(toast.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      padding: '12px 16px',
      borderRadius: '4px',
      color: 'white',
      fontSize: '14px',
      zIndex: '10000',
      backgroundColor: type === 'error' ? '#dc3545' :
                      type === 'success' ? accent : 'rgba(48,207,121,.9)',
      transition: 'opacity 0.3s ease'
    });

    document.body.appendChild(toast);

    // 自动移除
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, duration);
  }
}

// 全局错误处理
window.addEventListener('error', (event) => {
  ErrorHandler.handleError(event.error, 'globalError');
});

window.addEventListener('unhandledrejection', (event) => {
  ErrorHandler.handleError(event.reason, 'unhandledPromiseRejection');
});

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', ExtensionInitializer.initialize);
} else {
  ExtensionInitializer.initialize();
}

// 页面卸载时清理
window.addEventListener('beforeunload', ExtensionInitializer.cleanup);

console.log('Flomo标签管理器 Content Script 已加载');