/**
 * 超极简标签库管理器 - 苹果风格
 * 专注两个核心功能：快速拉取标签 + 简单描述编辑
 */

class MinimalTagLibraryManager {
  constructor() {
    this.tags = [];
    this.searchQuery = '';
    this.isInitialized = false;
  }

  /**
   * 初始化
   */
  async initialize() {
    if (this.isInitialized) return;
    
    try {
      await this.loadTags();
      this.isInitialized = true;
    } catch (error) {
      console.warn('[MinimalTagLibraryManager] 初始化失败:', error);
      this.tags = [];
      this.isInitialized = true;
    }
  }

  /**
   * 加载标签
   */
  async loadTags() {
    try {
      // 从localStorage加载
      const localData = localStorage.getItem('flomo_minimal_tags');
      if (localData) {
        this.tags = JSON.parse(localData);
        return;
      }

      // 从页面提取
      await this.extractFromPage();
    } catch (error) {
      this.tags = [];
    }
  }

  /**
   * 从页面提取标签
   */
  async extractFromPage() {
    try {
      let pageTags = [];
      
      // 使用现有工具
      if (window.DOMManager?.extractAllUserTags) {
        pageTags = window.DOMManager.extractAllUserTags();
      } else if (window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount) {
        const extracted = window.FlomoDOM.TagExtractor.extractAllUserTagsWithCount();
        pageTags = extracted.map(item => item.name);
      }
      
      // 转换格式
      this.tags = pageTags.map(tagName => ({
        id: 'tag_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: tagName,
        description: '',
        usage_count: 1
      }));
      
      this.saveTags();
      
    } catch (error) {
      console.warn('[MinimalTagLibraryManager] 提取失败:', error);
    }
  }

  /**
   * 保存标签到本地
   */
  saveTags() {
    try {
      localStorage.setItem('flomo_minimal_tags', JSON.stringify(this.tags));
      console.log('[MinimalTagLibraryManager] 标签已保存');
    } catch (error) {
      console.error('[MinimalTagLibraryManager] 保存失败:', error);
    }
  }

  /**
   * 更新标签描述
   */
  async updateTagDescription(tagId, description) {
    const tag = this.tags.find(t => t.id === tagId);
    if (!tag) return false;
    
    tag.description = description;
    tag.updated_at = new Date();
    
    this.saveTags();
    return true;
  }

  /**
   * 重新从flomo拉取标签
   */
  async refreshFromFlomo() {
    try {
      console.log('[MinimalTagLibraryManager] 重新从flomo拉取标签');
      
      // 清空现有标签
      this.tags = [];
      
      // 重新从页面提取
      await this.extractFromPage();
      
      return this.tags.length;
    } catch (error) {
      console.error('[MinimalTagLibraryManager] 刷新失败:', error);
      return 0;
    }
  }

  /**
   * 搜索标签
   */
  searchTags(query) {
    if (!query) return this.tags;
    
    const lowerQuery = query.toLowerCase();
    return this.tags.filter(tag =>
      tag.name.toLowerCase().includes(lowerQuery) ||
      tag.description.toLowerCase().includes(lowerQuery)
    );
  }

  /**
   * 渲染极简标签库界面
   */
  render() {
    const filteredTags = this.searchTags(this.searchQuery);
    
    return `
      <div class="minimal-tag-library">
        ${this.renderHeader()}
        ${filteredTags.length > 0 ? this.renderContent(filteredTags) : this.renderEmptyState()}
      </div>
    `;
  }

  /**
   * 渲染头部 - 极简苹果风格
   */
  renderHeader() {
    return `
      <div class="minimal-header">
        <div class="minimal-header-content">
          <div class="minimal-title">
            <h1>标签库</h1>
            <div class="minimal-subtitle">
              <span class="minimal-badge">${this.tags.length} 个标签</span>
            </div>
          </div>
          <div class="minimal-actions">
            <button class="minimal-btn minimal-btn-primary" onclick="window.minimalTagManager.refreshFromFlomo()">
              <span class="minimal-btn-icon">↻</span>
              重新拉取
            </button>
          </div>
        </div>
        <div class="minimal-search-wrapper">
          <input type="text" 
                 class="minimal-input" 
                 placeholder="搜索标签名称或描述..."
                 value="${this.searchQuery}"
                 oninput="window.minimalTagManager.handleSearch(this.value)">
        </div>
      </div>
    `;
  }


  /**
   * 渲染内容区域
   */
  renderContent(tags) {
    if (tags.length === 0) {
      return this.renderEmptyState();
    }
    
    return `
      <div class="minimal-content">
        <div class="minimal-grid">
          ${tags.map(tag => this.renderTagCard(tag)).join('')}
        </div>
      </div>
    `;
  }

  /**
   * 渲染标签卡片
   */
  renderTagCard(tag) {
    return `
      <div class="minimal-card" data-tag-id="${tag.id}">
        <div class="minimal-card-header">
          <div class="minimal-tag-name">#${tag.name}</div>
          <div class="minimal-tag-meta">
            <span class="minimal-usage">使用 ${tag.usage_count || 0} 次</span>
          </div>
        </div>
        
        <div class="minimal-card-content">
          ${tag.description ? `
            <div class="minimal-description">${tag.description}</div>
          ` : `
            <div class="minimal-empty-desc">
              <span class="minimal-hint">点击添加描述，帮助AI更好地理解这个标签</span>
            </div>
          `}
        </div>
        
        <div class="minimal-card-actions">
          <button class="minimal-btn minimal-btn-text" onclick="window.minimalTagManager.editTag('${tag.id}')">
            ${tag.description ? '编辑描述' : '添加描述'}
          </button>
        </div>
      </div>
    `;
  }

  /**
   * 渲染空状态
   */
  renderEmptyState() {
    return `
      <div class="minimal-empty-state">
        <div class="minimal-empty-icon">🏷️</div>
        <div class="minimal-empty-title">暂无标签</div>
        <div class="minimal-empty-description">
          点击"重新拉取"从当前页面获取标签
        </div>
      </div>
    `;
  }

  /**
   * 编辑标签描述 - 极简内联编辑
   */
  editTag(tagId) {
    const tag = this.tags.find(t => t.id === tagId);
    if (!tag) return;
    
    this.showInlineEditor(tag);
  }

  /**
   * 显示内联编辑器
   */
  showInlineEditor(tag) {
    const card = document.querySelector(`[data-tag-id="${tag.id}"]`);
    if (!card) return;
    
    const content = card.querySelector('.minimal-card-content');
    const actions = card.querySelector('.minimal-card-actions');
    
    // 保存原始内容
    const originalContent = content.innerHTML;
    
    // 替换为编辑器
    content.innerHTML = `
      <textarea 
        class="minimal-textarea" 
        placeholder="简述这个标签的含义..."
        rows="3"
        maxlength="500">${tag.description || ''}</textarea>
      <div class="minimal-edit-help">
        <span class="minimal-char-count">${tag.description?.length || 0}</span> / 500
      </div>
    `;
    
    // 更新按钮
    actions.innerHTML = `
      <button class="minimal-btn minimal-btn-secondary" onclick="window.minimalTagManager.cancelEdit('${tag.id}')">
        取消
      </button>
      <button class="minimal-btn minimal-btn-primary" onclick="window.minimalTagManager.saveInlineEdit('${tag.id}')">
        保存
      </button>
    `;
    
    // 聚焦文本框
    const textarea = content.querySelector('.minimal-textarea');
    textarea.focus();
    textarea.select();
    
    // 字符计数
    textarea.addEventListener('input', () => {
      const count = textarea.value.length;
      const charCount = content.querySelector('.minimal-char-count');
      if (charCount) charCount.textContent = count;
    });
    
    // 快捷键保存
    textarea.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        this.saveInlineEdit(tag.id);
      }
      if (e.key === 'Escape') {
        this.cancelEdit(tag.id);
      }
    });
  }

  /**
   * 保存内联编辑
   */
  async saveInlineEdit(tagId) {
    const card = document.querySelector(`[data-tag-id="${tagId}"]`);
    if (!card) return;
    
    const textarea = card.querySelector('.minimal-textarea');
    if (!textarea) return;
    
    const description = textarea.value.trim();
    
    try {
      await this.updateTagDescription(tagId, description);
      this.refresh();
      this.showToast('描述已保存');
    } catch (error) {
      console.error('保存失败:', error);
      this.showToast('保存失败', 'error');
    }
  }

  /**
   * 取消编辑
   */
  cancelEdit(tagId) {
    this.refresh();
  }

  /**
   * 显示提示消息
   */
  showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `minimal-toast minimal-toast-${type}`;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    // 动画显示
    setTimeout(() => toast.classList.add('minimal-toast-show'), 10);
    
    // 3秒后自动消失
    setTimeout(() => {
      toast.classList.remove('minimal-toast-show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  /**
   * 处理搜索
   */
  handleSearch(query) {
    this.searchQuery = query;
    this.refresh();
  }

  /**
   * 刷新界面
   */
  refresh() {
    const container = document.querySelector('.minimal-tag-library');
    if (container) {
      container.innerHTML = this.render();
    }
  }

  /**
   * 显示标签库
   */
  show() {
    const existingContainer = document.querySelector('.minimal-tag-library');
    if (existingContainer) {
      existingContainer.remove();
    }
    
    const container = document.createElement('div');
    container.innerHTML = this.render();
    document.body.appendChild(container.firstElementChild);
  }

  /**
   * 隐藏标签库
   */
  hide() {
    const container = document.querySelector('.minimal-tag-library');
    if (container) {
      container.remove();
    }
  }
}

// 创建全局实例
if (typeof window !== 'undefined') {
  window.minimalTagManager = new MinimalTagLibraryManager();
  console.log('MinimalTagLibraryManager 已加载');
}

// 导出模块（用于测试）
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MinimalTagLibraryManager;
}