/**
 * 进度指示器
 * 负责显示操作进度和状态信息
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.ProgressIndicator = class ProgressIndicator {
  static indicator = null;
  static isVisible = false;

  /**
   * 创建进度指示器
   * @returns {HTMLElement} 指示器元素
   */
  static create() {
    if (this.indicator) {
      return this.indicator;
    }

    const indicator = document.createElement('div');
    indicator.id = 'flomo-extension-progress';
    indicator.className = 'flomo-progress-indicator';

    indicator.innerHTML = this.getTemplate();
    document.body.appendChild(indicator);

    this.indicator = indicator;
    console.log('进度指示器已创建');
    return indicator;
  }

  /**
   * 获取模板
   * @returns {string} HTML模板
   */
  static getTemplate() {
    return `
      <div id="flomo-progress-text">处理中...</div>
      <div class="flomo-progress-bar">
        <div class="flomo-progress-fill" id="flomo-progress-fill"></div>
      </div>
      <div id="flomo-progress-details" style="font-size: 12px; color: #666; margin-top: 8px;"></div>
    `;
  }

  /**
   * 显示进度指示器
   * @param {string} text - 主要文本
   * @param {string} details - 详细信息
   */
  static show(text = '处理中...', details = '') {
    if (!this.indicator) {
      this.create();
    }

    this.setText(text);
    this.setDetails(details);
    this.setProgress(0);

    this.indicator.classList.add('visible');
    this.isVisible = true;

    // 阻止页面滚动
    document.body.style.overflow = 'hidden';
  }

  /**
   * 隐藏进度指示器
   */
  static hide() {
    if (!this.indicator) return;

    this.indicator.classList.remove('visible');
    this.isVisible = false;

    // 恢复页面滚动
    document.body.style.overflow = '';

    // 重置状态
    setTimeout(() => {
      this.setText('处理中...');
      this.setDetails('');
      this.setProgress(0);
    }, 300);
  }

  /**
   * 设置主要文本
   * @param {string} text - 文本内容
   */
  static setText(text) {
    if (!this.indicator) return;

    const textEl = this.indicator.querySelector('#flomo-progress-text');
    if (textEl) {
      textEl.textContent = text;
    }
  }

  /**
   * 设置详细信息
   * @param {string} details - 详细信息
   */
  static setDetails(details) {
    if (!this.indicator) return;

    const detailsEl = this.indicator.querySelector('#flomo-progress-details');
    if (detailsEl) {
      detailsEl.textContent = details;
      detailsEl.style.display = details ? 'block' : 'none';
    }
  }

  /**
   * 设置进度百分比
   * @param {number} percentage - 进度百分比 (0-100)
   */
  static setProgress(percentage) {
    if (!this.indicator) return;

    const fillEl = this.indicator.querySelector('#flomo-progress-fill');
    if (fillEl) {
      const pct = Math.max(0, Math.min(100, percentage));
      fillEl.style.width = pct + '%';
    }
  }

  /**
   * 更新进度信息
   * @param {number} percentage - 进度百分比
   * @param {string} text - 主要文本
   * @param {string} details - 详细信息
   */
  static update(percentage, text, details) {
    if (text !== undefined) this.setText(text);
    if (details !== undefined) this.setDetails(details);
    if (percentage !== undefined) this.setProgress(percentage);
  }

  /**
   * 显示不确定进度（无具体百分比）
   * @param {string} text - 主要文本
   * @param {string} details - 详细信息
   */
  static showIndeterminate(text = '处理中...', details = '') {
    this.show(text, details);
    
    // 移除确定进度的填充，使用动画
    const fillEl = this.indicator?.querySelector('#flomo-progress-fill');
    if (fillEl) {
      fillEl.style.width = '0%';
    }

    const progressBar = this.indicator?.querySelector('.flomo-progress-bar');
    if (progressBar) {
      progressBar.classList.add('indeterminate');
    }
  }

  /**
   * 显示成功状态
   * @param {string} text - 成功文本
   * @param {number} duration - 显示时长（毫秒）
   */
  static showSuccess(text = '操作完成', duration = 2000) {
    this.setText(text);
    this.setDetails('');
    this.setProgress(100);

    // 添加成功样式
    if (this.indicator) {
      this.indicator.classList.add('success');
    }

    // 自动隐藏
    if (duration > 0) {
      setTimeout(() => {
        this.hide();
        if (this.indicator) {
          this.indicator.classList.remove('success');
        }
      }, duration);
    }
  }

  /**
   * 显示错误状态
   * @param {string} text - 错误文本
   * @param {string} details - 错误详情
   * @param {number} duration - 显示时长（毫秒）
   */
  static showError(text = '操作失败', details = '', duration = 3000) {
    this.setText(text);
    this.setDetails(details);
    this.setProgress(0);

    // 添加错误样式
    if (this.indicator) {
      this.indicator.classList.add('error');
    }

    // 自动隐藏
    if (duration > 0) {
      setTimeout(() => {
        this.hide();
        if (this.indicator) {
          this.indicator.classList.remove('error');
        }
      }, duration);
    }
  }

  /**
   * 检查是否可见
   * @returns {boolean} 是否可见
   */
  static isShown() {
    return this.isVisible;
  }

  /**
   * 销毁指示器
   */
  static destroy() {
    if (this.indicator && this.indicator.parentNode) {
      this.indicator.parentNode.removeChild(this.indicator);
    }
    this.indicator = null;
    this.isVisible = false;
    
    // 恢复页面滚动
    document.body.style.overflow = '';
  }

  /**
   * 获取指示器元素
   * @returns {HTMLElement} 指示器元素
   */
  static getElement() {
    return this.indicator;
  }

  /**
   * 添加自定义样式
   * @param {object} styles - 样式对象
   */
  static setStyles(styles) {
    if (!this.indicator) return;
    Object.assign(this.indicator.style, styles);
  }

  /**
   * 添加CSS类
   * @param {string} className - 类名
   */
  static addClass(className) {
    if (!this.indicator) return;
    this.indicator.classList.add(className);
  }

  /**
   * 移除CSS类
   * @param {string} className - 类名
   */
  static removeClass(className) {
    if (!this.indicator) return;
    this.indicator.classList.remove(className);
  }
};
