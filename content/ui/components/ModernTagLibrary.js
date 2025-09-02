/**
 * 现代化标签库 - 苹果风格设计
 * 专注核心功能：快速拉取标签 + 便捷添加描述
 */

class ModernTagLibrary {
  constructor() {
    this.tags = [];
    this.searchQuery = '';
    this.editingTagId = null;
    this.isLoading = false;
  }

  /**
   * 初始化标签库
   */
  async initialize() {
    console.log('[ModernTagLibrary] 初始化中...');
    await this.loadTags();
    this.render();
    this.bindEvents();
  }

  /**
   * 加载标签数据
   */
  async loadTags() {
    try {
      // 从localStorage加载现有标签
      const saved = localStorage.getItem('modern_tag_library');
      if (saved) {
        this.tags = JSON.parse(saved);
        console.log(`[ModernTagLibrary] 加载了 ${this.tags.length} 个标签`);
      }
    } catch (error) {
      console.warn('[ModernTagLibrary] 加载标签失败:', error);
      this.tags = [];
    }
  }

  /**
   * 保存标签数据
   */
  saveTags() {
    try {
      localStorage.setItem('modern_tag_library', JSON.stringify(this.tags));
      console.log('[ModernTagLibrary] 标签已保存');
    } catch (error) {
      console.error('[ModernTagLibrary] 保存失败:', error);
    }
  }

  /**
   * 从flomo同步标签
   */
  async syncFromFlomo() {
    if (this.isLoading) return;

    this.isLoading = true;
    this.updateEmptyActionButton(true);

    try {
      console.log('[ModernTagLibrary] 开始同步flomo标签...');

      // 按优先级尝试不同的标签提取方法
      let flomoTags = [];

      // 方法1: 使用FlomoDOM.TagExtractor带计数版本 (推荐)
      if (window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount) {
        console.log('[ModernTagLibrary] 使用FlomoDOM.TagExtractor提取带计数标签');
        const tagsWithCount = window.FlomoDOM.TagExtractor.extractAllUserTagsWithCount();
        flomoTags = tagsWithCount.map(item => ({
          name: item.name,
          count: item.count || 1
        }));
      }
      // 方法2: 使用FlomoDOM.TagExtractor普通版本
      else if (window.FlomoDOM?.TagExtractor?.extractAllUserTags) {
        console.log('[ModernTagLibrary] 使用FlomoDOM.TagExtractor提取标签');
        const tagNames = window.FlomoDOM.TagExtractor.extractAllUserTags();
        flomoTags = tagNames.map(name => ({ name, count: 1 }));
      }
      // 方法3: 使用DOMManager (兼容性)
      else if (window.DOMManager?.extractAllUserTags) {
        console.log('[ModernTagLibrary] 使用DOMManager提取标签');
        const tagNames = window.DOMManager.extractAllUserTags();
        flomoTags = tagNames.map(name => ({ name, count: 1 }));
      }
      // 方法4: 直接DOM查询 (回退方案)
      else {
        console.log('[ModernTagLibrary] 使用回退方案提取标签');
        const tagNames = this.extractTagsDirectly();
        flomoTags = tagNames.map(name => ({ name, count: 1 }));
      }

      console.log(`[ModernTagLibrary] 提取到 ${flomoTags.length} 个标签:`, flomoTags.slice(0, 5));

      if (flomoTags.length === 0) {
        this.showToast('当前页面未找到标签，请确保在flomo页面中操作', 'warning');
        return;
      }

      // 合并新标签
      let addedCount = 0;
      let updatedCount = 0;

      flomoTags.forEach(tagData => {
        const existing = this.tags.find(t => t.name === tagData.name);
        if (!existing) {
          this.tags.push({
            id: this.generateId(),
            name: tagData.name,
            description: '',
            usage_count: tagData.count,
            created_at: new Date(),
            updated_at: new Date()
          });
          addedCount++;
        } else {
          // 使用真实的使用次数，而不是简单递增
          existing.usage_count = tagData.count;
          existing.updated_at = new Date();
          updatedCount++;
        }
      });

      this.saveTags();
      this.render();

      const message = addedCount > 0 ?
        `同步完成！新增 ${addedCount} 个标签，更新 ${updatedCount} 个标签` :
        `同步完成！更新了 ${updatedCount} 个已有标签`;

      this.showToast(message, 'success');
      console.log(`[ModernTagLibrary] 同步完成，新增 ${addedCount} 个，更新 ${updatedCount} 个`);

    } catch (error) {
      console.error('[ModernTagLibrary] 同步失败:', error);
      this.showToast('同步失败：' + error.message, 'error');
    } finally {
      this.isLoading = false;
      this.updateEmptyActionButton(false);
      this.render(); // 重新渲染以更新按钮状态
    }
  }

  /**
   * 直接DOM查询提取标签 (回退方案)
   */
  extractTagsDirectly() {
    const allTags = new Set();

    // 尝试多种选择器
    const selectors = [
      'ul.tags li.tag',
      'li[tag]',
      'a[href*="/tag/"]',
      '.tag-label',
      '.tag'
    ];

    selectors.forEach(selector => {
      try {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
          let tagName = el.getAttribute('tag') || el.textContent || '';
          tagName = tagName.trim().replace(/\d+$/, '').replace(/[()[\]]/g, '');
          if (tagName && tagName.length > 0 && tagName !== '全部标签') {
            allTags.add(tagName);
          }
        });
      } catch (error) {
        console.warn('[ModernTagLibrary] 选择器错误:', selector, error);
      }
    });

    return Array.from(allTags);
  }

  /**
   * 生成唯一ID
   */
  generateId() {
    return 'tag_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * 更新空状态按钮状态
   */
  updateEmptyActionButton(loading) {
    const btn = document.querySelector('.modern-empty-action');
    if (!btn) return;

    if (loading) {
      btn.innerHTML = '<span class="modern-spinner"></span>同步中...';
      btn.disabled = true;
    } else {
      btn.innerHTML = '开始同步';
      btn.disabled = false;
    }
  }

  /**
   * 搜索标签
   */
  searchTags(query) {
    this.searchQuery = query.toLowerCase();
    this.updateTagGrid();
  }

  /**
   * 只更新标签网格部分，避免重新渲染搜索框
   */
  updateTagGrid() {
    const container = document.querySelector('.modern-tag-library-container');
    if (!container) return;

    const tagGridContainer = container.querySelector('.modern-tag-library');
    if (!tagGridContainer) return;

    const filteredTags = this.getFilteredTags();
    const stats = this.getStats();

    // 只更新统计信息和标签网格
    const statsElement = tagGridContainer.querySelector('.modern-stats');
    if (statsElement) {
      statsElement.outerHTML = this.renderStats(stats);
    }

    const gridElement = tagGridContainer.querySelector('.modern-tag-grid, .modern-empty-state');
    if (gridElement) {
      gridElement.outerHTML = this.renderTagGrid(filteredTags);
    }

    // 重新绑定标签卡片的事件
    this.bindTagCardEvents();
  }

  /**
   * 获取过滤后的标签
   */
  getFilteredTags() {
    if (!this.searchQuery) return this.tags;
    
    return this.tags.filter(tag =>
      tag.name.toLowerCase().includes(this.searchQuery) ||
      tag.description.toLowerCase().includes(this.searchQuery)
    );
  }

  /**
   * 开始编辑标签
   */
  startEdit(tagId) {
    this.editingTagId = tagId;
    this.render();
    
    // 聚焦到编辑框
    setTimeout(() => {
      const textarea = document.querySelector(`[data-tag-id="${tagId}"] .modern-edit-textarea`);
      if (textarea) {
        textarea.focus();
        textarea.select();
      }
    }, 100);
  }

  /**
   * 保存编辑
   */
  saveEdit(tagId, description) {
    const tag = this.tags.find(t => t.id === tagId);
    if (!tag) return;
    
    tag.description = description.trim();
    tag.updated_at = new Date();
    
    this.editingTagId = null;
    this.saveTags();
    this.render();
    
    this.showToast('描述已保存', 'success');
  }

  /**
   * 取消编辑
   */
  cancelEdit() {
    this.editingTagId = null;
    this.render();
  }

  /**
   * 显示提示消息
   */
  showToast(message, type = 'info') {
    // 使用现有的Toast系统
    if (window.FlomoUI?.Toast?.show) {
      window.FlomoUI.Toast.show(message, type);
    } else {
      console.log(`[Toast] ${type}: ${message}`);
    }
  }

  /**
   * 渲染主界面
   */
  render() {
    const container = document.querySelector('.modern-tag-library-container');
    if (!container) return;

    const filteredTags = this.getFilteredTags();
    const stats = this.getStats();

    container.innerHTML = `
      <div class="modern-tag-library">
        ${this.renderHeader(stats)}
        ${this.renderSearchBar()}
        ${this.renderStats(stats)}
        ${this.renderTagGrid(filteredTags)}
      </div>
    `;

    // 重新绑定事件监听器
    this.bindEventListeners();
  }

  /**
   * 渲染头部
   */
  renderHeader(stats) {
    return `
      <div class="modern-header">
        <h1 class="modern-title">标签库</h1>
        <div class="modern-header-actions">
          <span class="modern-stat-badge">共 ${stats.total} 个标签</span>
          <button class="modern-sync-btn" data-action="sync" ${this.isLoading ? 'disabled' : ''}>
            ${this.isLoading ? '<span class="modern-spinner"></span>' : ''} 同步
          </button>
        </div>
      </div>
    `;
  }

  /**
   * 渲染搜索栏
   */
  renderSearchBar() {
    return `
      <div class="modern-search-container">
        <div class="modern-search-wrapper">
          <span class="modern-search-icon">🔍</span>
          <input
            type="text"
            class="modern-search-input"
            placeholder="搜索标签名称或描述..."
            value="${this.searchQuery}"
          >
        </div>
      </div>
    `;
  }

  /**
   * 渲染统计信息
   */
  renderStats(stats) {
    return `
      <div class="modern-stats">
        <span class="modern-stat-item">共 ${stats.total} 个标签</span>
        <span class="modern-stat-separator">|</span>
        <span class="modern-stat-item">已描述 ${stats.described} 个</span>
        <span class="modern-stat-separator">|</span>
        <span class="modern-stat-item">待完善 ${stats.pending} 个</span>
      </div>
    `;
  }

  /**
   * 渲染标签网格
   */
  renderTagGrid(tags) {
    if (tags.length === 0) {
      return this.renderEmptyState();
    }
    
    return `
      <div class="modern-tag-grid">
        ${tags.map(tag => this.renderTagCard(tag)).join('')}
      </div>
    `;
  }

  /**
   * 渲染标签卡片
   */
  renderTagCard(tag) {
    const isEditing = this.editingTagId === tag.id;
    const hasDescription = tag.description && tag.description.trim();
    
    return `
      <div class="modern-tag-card ${isEditing ? 'editing' : ''}" data-tag-id="${tag.id}">
        <div class="modern-tag-header">
          <span class="modern-tag-name">#${tag.name}</span>
          ${isEditing ?
            '<button class="modern-save-btn">✓</button>' :
            '<button class="modern-edit-btn">✏️</button>'
          }
        </div>
        
        <div class="modern-tag-content">
          ${isEditing ? `
            <textarea
              class="modern-edit-textarea"
              placeholder="在此输入标签描述，帮助AI更好地理解这个标签的含义..."
            >${tag.description}</textarea>
          ` : `
            <div class="modern-tag-description ${!hasDescription ? 'empty' : ''}">
              ${hasDescription ? tag.description : '点击添加描述，帮助AI更好地理解这个标签'}
            </div>
          `}
        </div>
        
        <div class="modern-tag-footer">
          <span class="modern-usage-count">使用 ${tag.usage_count} 次</span>
          <span class="modern-update-time">${this.formatTime(tag.updated_at)}</span>
        </div>
      </div>
    `;
  }

  /**
   * 渲染空状态
   */
  renderEmptyState() {
    return `
      <div class="modern-empty-state">
        <div class="modern-empty-icon">🏷️</div>
        <div class="modern-empty-title">还没有标签</div>
        <div class="modern-empty-description">从flomo页面同步你的标签，开始为它们添加描述，帮助AI更好地理解</div>
        <button class="modern-empty-action" data-action="sync">
          ${this.isLoading ? '<span class="modern-spinner"></span>同步中...' : '开始同步'}
        </button>
      </div>
    `;
  }

  /**
   * 获取统计信息
   */
  getStats() {
    const total = this.tags.length;
    const described = this.tags.filter(t => t.description && t.description.trim()).length;
    const pending = total - described;
    
    return { total, described, pending };
  }

  /**
   * 格式化时间
   */
  formatTime(date) {
    if (!date) return '';
    
    const now = new Date();
    const time = new Date(date);
    const diff = now - time;
    
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
    if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';
    
    return time.toLocaleDateString();
  }

  /**
   * 处理编辑键盘事件
   */
  handleEditKeydown(event, tagId) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEdit();
    } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      this.saveEditFromCard(tagId);
    }
  }

  /**
   * 从卡片保存编辑
   */
  saveEditFromCard(tagId) {
    const textarea = document.querySelector(`[data-tag-id="${tagId}"] .modern-edit-textarea`);
    if (textarea) {
      this.saveEdit(tagId, textarea.value);
    }
  }

  /**
   * 绑定事件监听器
   */
  bindEvents() {
    // ESC键取消编辑
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.editingTagId) {
        this.cancelEdit();
      }
    });
  }

  /**
   * 绑定动态生成元素的事件监听器
   */
  bindEventListeners() {
    const container = document.querySelector('.modern-tag-library-container');
    if (!container) return;

    // 绑定搜索框事件
    const searchInput = container.querySelector('.modern-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchTags(e.target.value);
      });
    }

    // 绑定同步按钮事件（包括头部和空状态的同步按钮）
    const syncBtns = container.querySelectorAll('[data-action="sync"]');
    syncBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        this.syncFromFlomo();
      });
    });

    // 绑定标签卡片事件
    this.bindTagCardEvents();
  }

  /**
   * 绑定标签卡片相关的事件监听器
   */
  bindTagCardEvents() {
    const container = document.querySelector('.modern-tag-library-container');
    if (!container) return;

    // 绑定编辑按钮事件
    const editBtns = container.querySelectorAll('.modern-edit-btn');
    editBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tagId = e.target.closest('[data-tag-id]').dataset.tagId;
        this.startEdit(tagId);
      });
    });

    // 绑定保存按钮事件
    const saveBtns = container.querySelectorAll('.modern-save-btn');
    saveBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tagId = e.target.closest('[data-tag-id]').dataset.tagId;
        this.saveEditFromCard(tagId);
      });
    });

    // 绑定文本框键盘事件
    const textareas = container.querySelectorAll('.modern-edit-textarea');
    textareas.forEach(textarea => {
      textarea.addEventListener('keydown', (e) => {
        const tagId = e.target.closest('[data-tag-id]').dataset.tagId;
        this.handleEditKeydown(e, tagId);
      });
    });

    // 重新绑定空状态同步按钮（如果存在）
    const emptySyncBtn = container.querySelector('.modern-empty-state [data-action="sync"]');
    if (emptySyncBtn) {
      emptySyncBtn.addEventListener('click', () => {
        this.syncFromFlomo();
      });
    }
  }
}

// 创建全局实例
window.modernTagLibrary = new ModernTagLibrary();

// 导出到FlomoUI命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}
window.FlomoUI.ModernTagLibrary = ModernTagLibrary;

console.log('[ModernTagLibrary] 组件已加载');
