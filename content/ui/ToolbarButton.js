/**
 * 工具栏按钮
 * 负责创建和管理浮动工具栏按钮
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.ToolbarButton = class ToolbarButton {
  static button = null;
  static isActive = false;

  /**
   * 创建工具栏按钮
   * @returns {HTMLElement} 按钮元素
   */
  static create() {
    if (this.button) {
      return this.button;
    }

    const button = document.createElement('button');
    button.id = 'flomo-extension-toolbar-button';
    button.className = 'flomo-toolbar-button';
    button.innerHTML = '🏷️';
    button.title = '智能标签管理';

    document.body.appendChild(button);
    this.button = button;
    this.setupEventListeners();
    
    console.log('工具栏按钮已创建');
    return button;
  }

  /**
   * 设置事件监听器
   */
  static setupEventListeners() {
    if (!this.button) return;

    // 点击切换面板
    this.button.addEventListener('click', () => {
      this.handleClick();
    });

    // 鼠标悬停效果
    this.button.addEventListener('mouseenter', () => {
      this.button.style.transform = 'translateY(-50%) scale(1.05)';
    });

    this.button.addEventListener('mouseleave', () => {
      this.button.style.transform = 'translateY(-50%) scale(1)';
    });
  }

  /**
   * 处理按钮点击
   */
  static handleClick() {
    // 触发点击事件，让外部处理
    this.button.dispatchEvent(new CustomEvent('toolbar:click'));
    
    // 切换激活状态
    this.toggleActive();
  }

  /**
   * 设置激活状态
   * @param {boolean} active - 是否激活
   */
  static setActive(active) {
    if (!this.button) return;

    this.isActive = active;
    
    if (active) {
      this.button.classList.add('active');
    } else {
      this.button.classList.remove('active');
    }
  }

  /**
   * 切换激活状态
   */
  static toggleActive() {
    this.setActive(!this.isActive);
  }

  /**
   * 显示按钮
   */
  static show() {
    if (!this.button) return;
    this.button.style.display = 'flex';
  }

  /**
   * 隐藏按钮
   */
  static hide() {
    if (!this.button) return;
    this.button.style.display = 'none';
  }

  /**
   * 设置按钮位置
   * @param {object} position - 位置配置 {top?, right?, bottom?, left?}
   */
  static setPosition(position) {
    if (!this.button) return;

    const { top, right, bottom, left } = position;
    
    if (top !== undefined) this.button.style.top = top;
    if (right !== undefined) this.button.style.right = right;
    if (bottom !== undefined) this.button.style.bottom = bottom;
    if (left !== undefined) this.button.style.left = left;
  }

  /**
   * 设置按钮图标
   * @param {string} icon - 图标内容
   */
  static setIcon(icon) {
    if (!this.button) return;
    this.button.innerHTML = icon;
  }

  /**
   * 设置按钮标题
   * @param {string} title - 标题文本
   */
  static setTitle(title) {
    if (!this.button) return;
    this.button.title = title;
  }

  /**
   * 添加加载状态
   */
  static setLoading(loading) {
    if (!this.button) return;

    if (loading) {
      this.button.classList.add('loading');
      this.button.disabled = true;
      // 可以添加加载动画
      const originalContent = this.button.innerHTML;
      this.button.dataset.originalContent = originalContent;
      this.button.innerHTML = '⏳';
    } else {
      this.button.classList.remove('loading');
      this.button.disabled = false;
      if (this.button.dataset.originalContent) {
        this.button.innerHTML = this.button.dataset.originalContent;
        delete this.button.dataset.originalContent;
      }
    }
  }

  /**
   * 设置按钮样式
   * @param {object} styles - 样式对象
   */
  static setStyles(styles) {
    if (!this.button) return;

    Object.assign(this.button.style, styles);
  }

  /**
   * 添加CSS类
   * @param {string} className - 类名
   */
  static addClass(className) {
    if (!this.button) return;
    this.button.classList.add(className);
  }

  /**
   * 移除CSS类
   * @param {string} className - 类名
   */
  static removeClass(className) {
    if (!this.button) return;
    this.button.classList.remove(className);
  }

  /**
   * 销毁按钮
   */
  static destroy() {
    if (this.button && this.button.parentNode) {
      this.button.parentNode.removeChild(this.button);
    }
    this.button = null;
    this.isActive = false;
  }

  /**
   * 获取按钮元素
   * @returns {HTMLElement} 按钮元素
   */
  static getElement() {
    return this.button;
  }

  /**
   * 检查按钮是否激活
   * @returns {boolean} 是否激活
   */
  static isButtonActive() {
    return this.isActive;
  }

  /**
   * 添加事件监听器
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理器
   */
  static addEventListener(event, handler) {
    if (!this.button) return;
    this.button.addEventListener(event, handler);
  }

  /**
   * 移除事件监听器
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理器
   */
  static removeEventListener(event, handler) {
    if (!this.button) return;
    this.button.removeEventListener(event, handler);
  }
};
