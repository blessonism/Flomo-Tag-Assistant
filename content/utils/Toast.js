/**
 * Toast 通知组件
 * 负责显示临时通知消息
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.Toast = class Toast {
  static activeToasts = new Set();
  static maxToasts = 5;

  /**
   * 显示Toast通知
   * @param {string} message - 消息内容
   * @param {string} type - 类型 ('info', 'success', 'warning', 'error')
   * @param {number} duration - 显示时长（毫秒）
   * @returns {HTMLElement} Toast元素
   */
  static show(message, type = 'info', duration = 3000) {
    // 限制同时显示的Toast数量
    if (this.activeToasts.size >= this.maxToasts) {
      const oldestToast = this.activeToasts.values().next().value;
      this.hide(oldestToast);
    }

    const toast = this.create(message, type);
    this.position(toast);

    document.body.appendChild(toast);
    this.activeToasts.add(toast);

    // 触发显示动画 - 确保渐进式出现
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(0)';
      });
    });

    // 自动隐藏
    if (duration > 0) {
      setTimeout(() => {
        this.hide(toast);
      }, duration);
    }

    return toast;
  }

  /**
   * 创建Toast元素
   * @param {string} message - 消息内容
   * @param {string} type - 类型
   * @returns {HTMLElement} Toast元素
   */
  static create(message, type) {
    const toast = document.createElement('div');
    toast.className = `flomo-toast ${type}`;
    toast.textContent = message;
    
    // 初始样式
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    
    // 添加关闭按钮
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '×';
    closeBtn.style.cssText = `
      position: absolute;
      top: 4px;
      right: 8px;
      background: none;
      border: none;
      color: inherit;
      font-size: 18px;
      cursor: pointer;
      opacity: 0.7;
      line-height: 1;
    `;
    closeBtn.addEventListener('click', () => this.hide(toast));
    
    toast.appendChild(closeBtn);
    toast.style.position = 'relative';
    toast.style.paddingRight = '32px';

    return toast;
  }

  /**
   * 定位Toast
   * @param {HTMLElement} toast - Toast元素
   */
  static position(toast) {
    const index = this.activeToasts.size;
    const topOffset = 20 + (index * 60); // 每个Toast间隔60px
    
    toast.style.position = 'fixed';
    toast.style.top = topOffset + 'px';
    toast.style.right = '20px';
    toast.style.zIndex = '10002';
    toast.style.maxWidth = '320px';
    toast.style.padding = '12px 16px';
    toast.style.borderRadius = '10px';
    toast.style.fontSize = '14px';
    toast.style.boxShadow = '0 8px 24px rgba(0,0,0,.22)';
    toast.style.backdropFilter = 'saturate(180%) blur(12px)';
    
    // 根据类型设置样式
    switch (toast.classList.contains('success') ? 'success' :
            toast.classList.contains('warning') ? 'warning' :
            toast.classList.contains('error') ? 'error' : 'info') {
      case 'success':
        toast.style.background = 'rgba(255, 255, 255, 0.85)';
        toast.style.color = '#0b6e45';
        toast.style.border = '1px solid rgba(48, 207, 121, 0.3)';
        toast.style.boxShadow = '0 8px 24px rgba(0,0,0,.22), inset 0 1px 0 rgba(48, 207, 121, 0.1)';
        break;
      case 'warning':
        toast.style.background = '#ffc107';
        toast.style.color = '#333';
        break;
      case 'error':
        toast.style.background = '#dc3545';
        toast.style.color = '#fff';
        break;
      default:
        // 苹果风格毛玻璃效果 - 白色半透明背景
        toast.style.background = 'rgba(255, 255, 255, 0.75)';
        toast.style.color = '#1d1d1f';
        toast.style.border = '1px solid rgba(0, 0, 0, 0.04)';
        toast.style.backdropFilter = 'saturate(180%) blur(20px)';
        toast.style.webkitBackdropFilter = 'saturate(180%) blur(20px)';
        break;
    }
  }

  /**
   * 隐藏Toast
   * @param {HTMLElement} toast - Toast元素
   */
  static hide(toast) {
    if (!toast || !this.activeToasts.has(toast)) {
      return;
    }

    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
      this.activeToasts.delete(toast);
      this.repositionToasts();
    }, 750);
  }

  /**
   * 重新定位所有Toast
   */
  static repositionToasts() {
    let index = 0;
    this.activeToasts.forEach(toast => {
      const topOffset = 20 + (index * 60);
      toast.style.top = topOffset + 'px';
      index++;
    });
  }

  /**
   * 清除所有Toast
   */
  static clearAll() {
    this.activeToasts.forEach(toast => {
      this.hide(toast);
    });
  }

  /**
   * 显示成功消息
   * @param {string} message - 消息内容
   * @param {number} duration - 显示时长
   */
  static success(message, duration = 3000) {
    return this.show(message, 'success', duration);
  }

  /**
   * 显示警告消息
   * @param {string} message - 消息内容
   * @param {number} duration - 显示时长
   */
  static warning(message, duration = 4000) {
    return this.show(message, 'warning', duration);
  }

  /**
   * 显示错误消息
   * @param {string} message - 消息内容
   * @param {number} duration - 显示时长
   */
  static error(message, duration = 5000) {
    return this.show(message, 'error', duration);
  }

  /**
   * 显示信息消息 - 默认短暂持续时间
   * @param {string} message - 消息内容
   * @param {number} duration - 显示时长
   */
  static info(message, duration = 2000) { // 从3000改为2000
    return this.show(message, 'info', duration);
  }

  /**
   * 获取当前活跃的Toast数量
   * @returns {number} Toast数量
   */
  static getActiveCount() {
    return this.activeToasts.size;
  }
};
