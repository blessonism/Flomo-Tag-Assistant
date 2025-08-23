/**
 * 主面板视图
 * 负责创建和管理主控制面板的UI结构
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.PanelView = class PanelView {
  static panel = null;
  static isVisible = false;

  /**
   * 创建主面板
   * @returns {HTMLElement} 面板元素
   */
  static create() {
    if (this.panel) {
      return this.panel;
    }

    const panel = document.createElement('div');
    panel.id = 'flomo-extension-main-panel';
    panel.className = 'flomo-extension-panel';

    panel.innerHTML = this.getTemplate();
    document.body.appendChild(panel);

    this.panel = panel;
    this.setupEventListeners();
    
    console.log('主面板已创建');
    return panel;
  }

  /**
   * 获取面板模板
   * @returns {string} HTML模板
   */
  static getTemplate() {
    return `
      <div class="flomo-panel-header">
        <div class="flomo-panel-title">
          <span>🏷️ 智能标签管理</span>
          <span id="flomo-selected-count-badge" class="flomo-chip" title="当前选中的笔记数">已选 0</span>
        </div>
        <button class="flomo-panel-close" title="关闭">×</button>
      </div>
      <div class="flomo-panel-body">
        <div class="flomo-tab-container">
          <div class="flomo-tab active" data-tab="recommend">智能推荐</div>
          <div class="flomo-tab" data-tab="dedupe">标签整理</div>
          <div class="flomo-tab" data-tab="batch">批量操作</div>
        </div>

        <div id="flomo-tab-recommend" class="flomo-tab-content">
          <!-- 智能推荐内容将由 RecommendTabView 填充 -->
        </div>

        <div id="flomo-tab-dedupe" class="flomo-tab-content" style="display: none;">
          <!-- 标签整理内容将由 DedupeTabView 填充 -->
        </div>

        <div id="flomo-tab-batch" class="flomo-tab-content" style="display: none;">
          <!-- 批量操作内容将由 BatchTabView 填充 -->
        </div>
      </div>
    `;
  }

  /**
   * 设置事件监听器
   */
  static setupEventListeners() {
    if (!this.panel) return;

    // 关闭按钮
    const closeBtn = this.panel.querySelector('.flomo-panel-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.hide();
      });
    }

    // Tab 切换
    const tabs = this.panel.querySelectorAll('.flomo-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.switchTab(tab.dataset.tab);
      });
    });

    // 点击面板外部关闭
    document.addEventListener('click', (e) => {
      if (this.isVisible && !this.panel.contains(e.target) && 
          !e.target.closest('.flomo-toolbar-button')) {
        this.hide();
      }
    });

    // ESC 键关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isVisible) {
        this.hide();
      }
    });
  }

  /**
   * 显示面板
   */
  static show() {
    if (!this.panel) {
      this.create();
    }

    this.panel.classList.add('visible');
    this.isVisible = true;
    
    // 触发显示事件
    this.panel.dispatchEvent(new CustomEvent('panel:show'));
  }

  /**
   * 隐藏面板
   */
  static hide() {
    if (!this.panel) return;

    this.panel.classList.remove('visible');
    this.isVisible = false;
    
    // 触发隐藏事件
    this.panel.dispatchEvent(new CustomEvent('panel:hide'));
  }

  /**
   * 切换面板显示状态
   */
  static toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * 切换Tab
   * @param {string} tabName - Tab名称
   */
  static switchTab(tabName) {
    if (!this.panel) return;

    // 更新Tab状态
    const tabs = this.panel.querySelectorAll('.flomo-tab');
    tabs.forEach(tab => {
      if (tab.dataset.tab === tabName) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });

    // 更新内容显示
    const contents = this.panel.querySelectorAll('.flomo-tab-content');
    contents.forEach(content => {
      if (content.id === `flomo-tab-${tabName}`) {
        content.style.display = 'block';
      } else {
        content.style.display = 'none';
      }
    });

    // 触发Tab切换事件
    this.panel.dispatchEvent(new CustomEvent('panel:tab-switch', {
      detail: { tabName }
    }));
  }

  /**
   * 获取当前活跃的Tab
   * @returns {string} Tab名称
   */
  static getActiveTab() {
    if (!this.panel) return null;

    const activeTab = this.panel.querySelector('.flomo-tab.active');
    return activeTab ? activeTab.dataset.tab : null;
  }

  /**
   * 更新选中计数显示
   * @param {number} count - 选中数量
   */
  static updateSelectedCount(count) {
    if (!this.panel) return;

    const badge = this.panel.querySelector('#flomo-selected-count-badge');
    if (badge) {
      badge.textContent = `已选 ${count}`;
    }

    // 更新批量操作Tab中的计数
    const batchCount = this.panel.querySelector('#flomo-selected-count');
    if (batchCount) {
      batchCount.textContent = count;
    }
  }

  /**
   * 获取Tab内容容器
   * @param {string} tabName - Tab名称
   * @returns {HTMLElement} 容器元素
   */
  static getTabContent(tabName) {
    if (!this.panel) return null;
    return this.panel.querySelector(`#flomo-tab-${tabName}`);
  }

  /**
   * 设置Tab内容
   * @param {string} tabName - Tab名称
   * @param {string} content - HTML内容
   */
  static setTabContent(tabName, content) {
    const container = this.getTabContent(tabName);
    if (container) {
      container.innerHTML = content;
    }
  }

  /**
   * 添加Tab内容
   * @param {string} tabName - Tab名称
   * @param {string} content - HTML内容
   */
  static appendTabContent(tabName, content) {
    const container = this.getTabContent(tabName);
    if (container) {
      container.insertAdjacentHTML('beforeend', content);
    }
  }

  /**
   * 清空Tab内容
   * @param {string} tabName - Tab名称
   */
  static clearTabContent(tabName) {
    const container = this.getTabContent(tabName);
    if (container) {
      container.innerHTML = '';
    }
  }

  /**
   * 销毁面板
   */
  static destroy() {
    if (this.panel && this.panel.parentNode) {
      this.panel.parentNode.removeChild(this.panel);
    }
    this.panel = null;
    this.isVisible = false;
  }

  /**
   * 获取面板元素
   * @returns {HTMLElement} 面板元素
   */
  static getElement() {
    return this.panel;
  }

  /**
   * 检查面板是否可见
   * @returns {boolean} 是否可见
   */
  static isShown() {
    return this.isVisible;
  }
};
