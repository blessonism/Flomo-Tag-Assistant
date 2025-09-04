/**
 * 标签库管理器 - 新一代标签管理界面
 * 提供完整的标签CRUD操作和智能管理功能
 */

class TagLibraryManager {
  constructor() {
    this.library = null;
    this.currentView = 'list'; // list, edit, category
    this.searchQuery = '';
    this.selectedCategory = 'all';
    this.selectedTags = new Set();
    this.isInitialized = false;
  }

  /**
   * 初始化标签库管理器
   */
  async initialize() {
    if (this.isInitialized) return;

    try {
      // 添加调试信息
      this.debugEnvironment();

      // 使用错误边界保护加载过程
      await this.safeLoadLibrary();

      this.isInitialized = true;
      console.log('TagLibraryManager 已初始化');

      // 显示成功提示
      const tagCount = this.library?.tags?.length || 0;
      if (tagCount > 0) {
        window.FlomoUI?.Toast?.success(`标签库加载成功，共 ${tagCount} 个标签`);
      } else {
        window.FlomoUI?.Toast?.info('标签库已就绪，可以开始添加标签');
      }
    } catch (error) {
      console.error('TagLibraryManager 初始化失败:', error);

      // 即使初始化失败，也要确保有一个基本可用的库
      this.ensureMinimalLibrary();
      this.isInitialized = true;

      window.FlomoUI?.Toast?.warning('标签库初始化遇到问题，已启用基本模式');
    }
  }

  /**
   * 安全加载标签库（带错误边界）
   */
  async safeLoadLibrary() {
    try {
      await this.loadLibrary();
    } catch (error) {
      console.warn('标签库加载失败，尝试恢复:', error);

      // 尝试从备用源恢复
      await this.recoverFromFailure();
    }
  }

  /**
   * 从失败中恢复
   */
  async recoverFromFailure() {
    console.log('尝试从失败中恢复标签库...');

    try {
      // 1. 尝试从localStorage恢复
      const localData = this.loadFromLocalStorage();
      if (localData && localData.tags) {
        this.library = localData;
        console.log('从localStorage恢复成功');
        return;
      }

      // 2. 尝试创建包含页面标签的默认库
      this.createDefaultLibrary();
      console.log('创建包含页面标签的默认库');

    } catch (error) {
      console.error('恢复失败，使用最小库:', error);
      this.ensureMinimalLibrary();
    }
  }

  /**
   * 确保有一个最小可用的标签库
   */
  ensureMinimalLibrary() {
    this.library = {
      version: '2.0.0',
      last_sync: new Date(),
      tags: [],
      categories: [
        { id: 'default', name: '默认分类', icon: '📝', color: '#6b7280' }
      ],
      settings: { auto_sync: false },
      statistics: { total_tags: 0, total_categories: 1 }
    };

    try {
      this.saveToLocalStorage();
    } catch (error) {
      console.warn('保存最小库失败:', error);
    }
  }

  /**
   * 调试环境信息
   */
  debugEnvironment() {
    console.log('=== TagLibraryManager 环境调试 ===');
    console.log('MessageManager 可用:', typeof MessageManager !== 'undefined');
    console.log('chrome.storage 可用:', typeof chrome !== 'undefined' && !!chrome.storage);
    console.log('TagLibrarySchema 可用:', typeof window.FlomoData?.TagLibrarySchema !== 'undefined');
    console.log('TagExtractor 可用:', typeof window.FlomoDOM?.TagExtractor !== 'undefined');
    console.log('localStorage 可用:', typeof localStorage !== 'undefined');

    // 检查页面标签提取能力
    try {
      if (window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount) {
        const extractedTags = window.FlomoDOM.TagExtractor.extractAllUserTagsWithCount();
        console.log('页面可提取标签数量:', extractedTags.length);
      }
    } catch (error) {
      console.log('页面标签提取失败:', error.message);
    }

    // 检查localStorage中的数据
    try {
      const localData = localStorage.getItem('flomo_tag_library_local');
      console.log('localStorage中的标签库:', localData ? '存在' : '不存在');
      if (localData) {
        const parsed = JSON.parse(localData);
        console.log('本地标签库标签数量:', parsed.tags?.length || 0);
      }
    } catch (error) {
      console.log('localStorage检查失败:', error.message);
    }

    if (typeof MessageManager !== 'undefined') {
      console.log('MessageManager 方法:', Object.getOwnPropertyNames(MessageManager));
    }

    console.log('当前页面URL:', window.location.href);
    console.log('=== 调试信息结束 ===');
  }

  /**
   * 加载标签库数据 - 完全本地化版本
   */
  async loadLibrary() {
    try {
      console.log('开始加载本地标签库...');

      // 优先从localStorage加载
      const localData = this.loadFromLocalStorage();
      if (localData) {
        this.library = localData;
        this.updateStatistics();
        console.log('从localStorage加载成功，标签数量:', this.library.tags?.length || 0);
        return;
      }

      // 如果localStorage没有数据，尝试从扩展存储迁移
      await this.migrateFromExtensionStorage();

    } catch (error) {
      console.warn('加载标签库失败，使用默认库:', error);
      this.createDefaultLibrary();
    }
  }

  /**
   * 从localStorage加载数据
   */
  loadFromLocalStorage() {
    try {
      const data = localStorage.getItem('flomo_tag_library_local');
      if (data) {
        const parsed = JSON.parse(data);
        console.log('localStorage数据加载成功');
        return parsed;
      }
    } catch (error) {
      console.warn('localStorage数据解析失败:', error);
    }
    return null;
  }

  /**
   * 从扩展存储迁移数据（快速失败版本）
   */
  async migrateFromExtensionStorage() {
    try {
      console.log('尝试从扩展存储迁移数据（快速失败模式）...');

      // 快速检查chrome.storage是否可用
      if (typeof chrome === 'undefined' || !chrome.storage) {
        console.log('chrome.storage不可用，跳过迁移');
        this.createDefaultLibrary();
        return;
      }

      // 使用极短的超时避免阻塞
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('迁移超时')), 500)
      );

      try {
        const storagePromise = chrome.storage.local.get(['flomo_tag_library_v2']);
        const result = await Promise.race([storagePromise, timeoutPromise]);

        if (result.flomo_tag_library_v2) {
          console.log('迁移新格式标签库');
          this.library = result.flomo_tag_library_v2;
          this.saveToLocalStorage();
          this.updateStatistics();
          return;
        }
      } catch (error) {
        console.log('扩展存储访问失败，使用纯本地模式');
      }

      // 如果迁移失败，创建默认库
      this.createDefaultLibrary();

    } catch (error) {
      console.warn('迁移过程失败:', error);
      this.createDefaultLibrary();
    }
  }

  /**
   * 创建默认标签库
   */
  createDefaultLibrary() {
    console.log('创建默认标签库');
    try {
      this.library = window.FlomoData.TagLibrarySchema.createDefaultLibrary();

      // 尝试从页面提取标签来填充默认库
      this.populateFromPageTags();

      this.updateStatistics();
      this.saveToLocalStorage();
    } catch (error) {
      console.error('创建默认标签库失败:', error);
      // 手动创建最基本的库结构
      this.library = {
        version: '2.0.0',
        last_sync: new Date(),
        tags: [],
        categories: [
          { id: 'default', name: '默认分类', icon: '📝', color: '#6b7280' }
        ],
        settings: {},
        statistics: { total_tags: 0, total_categories: 1 }
      };
      this.saveToLocalStorage();
    }
  }

  /**
   * 从页面标签填充标签库
   */
  populateFromPageTags() {
    try {
      // 检查是否有TagExtractor可用
      if (typeof window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount === 'function') {
        const extractedTags = window.FlomoDOM.TagExtractor.extractAllUserTagsWithCount();
        console.log('从页面提取到标签:', extractedTags.length, '个');

        if (extractedTags.length > 0) {
          // 转换为标签库格式
          const convertedTags = extractedTags.map(item =>
            window.FlomoData.TagLibrarySchema.createTag({
              name: item.name,
              description: `从页面自动提取的标签`,
              category: 'default',
              usage_count: item.count || 1,
              keywords: [item.name],
              aliases: []
            })
          );

          this.library.tags = convertedTags;
          console.log('已将', convertedTags.length, '个页面标签添加到标签库');
        }
      }
    } catch (error) {
      console.warn('从页面提取标签失败:', error);
    }
  }

  /**
   * 将旧版本标签转换为新格式
   */
  convertLegacyTags(userTags) {
    const library = window.FlomoData.TagLibrarySchema.createDefaultLibrary();

    library.tags = userTags.map(tagName =>
      window.FlomoData.TagLibrarySchema.createTag({
        name: tagName,
        description: '从现有标签库迁移',
        category: 'default',
        usage_count: 1
      })
    );

    library.statistics.total_tags = library.tags.length;
    console.log('已转换旧版本标签:', library.tags.length, '个');

    return library;
  }

  /**
   * 保存标签库数据 - 完全本地化版本
   */
  async saveLibrary() {
    // 去抖：频繁变更时聚合保存
    clearTimeout(this._saveTimer);
    return new Promise((resolve) => {
      this._saveTimer = setTimeout(async () => {
        try {
          const result = await this._saveLibraryCore();
          resolve(result);
        } catch (error) {
          resolve({ success: false, error: error.message });
        }
      }, 500);
    });
  }

  /**
   * 保存标签库的核心实现 - 纯本地存储版本
   */
  async _saveLibraryCore() {
    try {
      if (!this.library) {
        throw new Error('标签库数据不存在');
      }

      this.library.last_sync = new Date();
      this.updateStatistics();

      console.log('保存本地标签库，标签数量:', this.library.tags?.length || 0);

      // 仅保存到localStorage，不再依赖扩展存储
      this.saveToLocalStorage();

      // 通知快速标签刷新
      this.notifyQuickTagsRefresh();

      return { success: true };

    } catch (error) {
      console.error('保存标签库失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 保存到localStorage
   */
  saveToLocalStorage() {
    try {
      const data = JSON.stringify(this.library);
      localStorage.setItem('flomo_tag_library_local', data);
      console.log('localStorage保存成功');
    } catch (error) {
      console.error('localStorage保存失败:', error);
      throw error;
    }
  }

  /**
   * 渲染主界面 - 苹果风格设计
   */
  render() {
    // 如果还没有初始化完成，显示加载状态
    if (!this.library) {
      return `
        <div class="apple-style tag-library-manager">
          <div class="apple-empty-state">
            <div class="apple-spinner"></div>
            <div class="apple-empty-state-title">正在加载标签库</div>
            <div class="apple-empty-state-description">请稍候，正在准备您的标签管理体验</div>
          </div>
        </div>
      `;
    }

    return `
      <div class="apple-style tag-library-manager">
        ${this.renderAppleHeader()}
        ${this.renderAppleToolbar()}
        ${this.renderAppleContent()}
      </div>
    `;
  }

  /**
   * 渲染苹果风格头部
   */
  renderAppleHeader() {
    const stats = this.library?.statistics || { total_tags: 0, total_categories: 0 };
    return `
      <div class="apple-header">
        <div class="apple-header-content">
          <div class="apple-header-title">
            <h1>标签库</h1>
            <div class="apple-header-subtitle">
              <span class="apple-badge">${stats.total_tags || 0} 个标签</span>
              <span class="apple-badge">${stats.total_categories || 0} 个分类</span>
            </div>
          </div>
          <div class="apple-header-actions">
            <button class="apple-btn apple-btn-text" data-action="sync">
              <span class="apple-btn-icon">↻</span>
              同步flomo
            </button>
            <button class="apple-btn apple-btn-text" data-action="import-export">
              <span class="apple-btn-icon">⇅</span>
              导入导出
            </button>
            <button class="apple-btn apple-btn-primary" data-action="create">
              <span class="apple-btn-icon">+</span>
              新建标签
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 渲染苹果风格工具栏
   */
  renderAppleToolbar() {
    return `
      <div class="apple-toolbar">
        <div class="apple-search-section">
          <div class="apple-search-wrapper">
            <input type="text" 
                   class="apple-input apple-input-search" 
                   placeholder="搜索标签名称、描述或关键词..."
                   value="${this.searchQuery}">
          </div>
        </div>
        
        <div class="apple-filters">
          <select class="apple-input apple-category-filter">
            <option value="all">所有分类</option>
            ${(this.library?.categories || []).map(cat =>
              `<option value="${cat.id}" ${this.selectedCategory === cat.id ? 'selected' : ''}>
                ${cat.icon} ${cat.name}
              </option>`
            ).join('')}
          </select>

          <div class="apple-view-toggle">
            <button class="apple-btn apple-btn-text apple-view-btn ${this.currentView === 'list' ? 'active' : ''}"
                    data-view="list" title="列表视图">
              <span class="apple-btn-icon">☰</span>
            </button>
            <button class="apple-btn apple-btn-text apple-view-btn ${this.currentView === 'grid' ? 'active' : ''}"
                    data-view="grid" title="网格视图">
              <span class="apple-btn-icon">⊞</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 渲染苹果风格内容区域
   */
  renderAppleContent() {
    const filteredTags = this.getFilteredTags();
    
    if (filteredTags.length === 0) {
      return this.renderAppleEmptyState();
    }
    
    return `
      <div class="apple-content">
        ${this.currentView === 'list' ? this.renderAppleListView(filteredTags) : this.renderAppleGridView(filteredTags)}
      </div>
    `;
  }

  /**
   * 渲染苹果风格列表视图
   */
  renderAppleListView(tags) {
    return `
      <div class="apple-list-view">
        <div class="apple-list-header">
          <div class="apple-list-actions">
            <button class="apple-btn apple-btn-sm" data-action="select-all"
                    ${this.selectedTags.size === tags.length ? 'disabled' : ''}>
              全选
            </button>
            <button class="apple-btn apple-btn-sm apple-btn-secondary" data-action="clear-selection"
                    ${this.selectedTags.size === 0 ? 'disabled' : ''}>
              取消选择
            </button>
            ${this.selectedTags.size > 0 ? `
              <button class="apple-btn apple-btn-sm apple-btn-danger" data-action="delete-selected">
                删除选中 (${this.selectedTags.size})
              </button>
            ` : ''}
          </div>
        </div>
        
        <div class="apple-list">
          ${tags.map(tag => this.renderAppleTagListItem(tag)).join('')}
        </div>
      </div>
    `;
  }

  /**
   * 渲染苹果风格网格视图
   */
  renderAppleGridView(tags) {
    return `
      <div class="apple-grid-view">
        <div class="apple-grid">
          ${tags.map(tag => this.renderAppleTagGridItem(tag)).join('')}
        </div>
      </div>
    `;
  }

  /**
   * 渲染苹果风格标签列表项
   */
  renderAppleTagListItem(tag) {
    const category = (this.library?.categories || []).find(c => c.id === tag.category);
    const isSelected = this.selectedTags.has(tag.id);
    
    return `
      <div class="apple-card apple-list-item ${isSelected ? 'selected' : ''}" data-tag-id="${tag.id}">
        <div class="apple-list-item-content">
          <div class="apple-list-item-main">
            <div class="apple-list-item-checkbox">
              <input type="checkbox"
                     ${isSelected ? 'checked' : ''}
                     data-tag-id="${tag.id}">
            </div>
            
            <div class="apple-list-item-info">
              <div class="apple-list-item-header">
                <div class="apple-list-item-title">
                  <span class="apple-tag-name" style="color: ${tag.color || 'var(--apple-primary)'}">${tag.name}</span>
                  ${tag.is_favorite ? '<span class="apple-tag-favorite">★</span>' : ''}
                </div>
                <div class="apple-list-item-meta">
                  <span class="apple-badge apple-badge-primary">${category?.icon || '📝'} ${category?.name || '默认分类'}</span>
                  <span class="apple-text-sm">使用 ${tag.usage_count || 0} 次</span>
                </div>
              </div>
              
              ${tag.description ? `
                <div class="apple-list-item-description">
                  ${tag.description}
                </div>
              ` : ''}
              
              ${tag.keywords.length > 0 ? `
                <div class="apple-list-item-keywords">
                  <span class="apple-text-xs apple-gray-5">关键词:</span>
                  ${tag.keywords.slice(0, 5).map(keyword => 
                    `<span class="apple-tag">${keyword}</span>`
                  ).join('')}
                  ${tag.keywords.length > 5 ? `<span class="apple-text-xs apple-gray-5">+${tag.keywords.length - 5}</span>` : ''}
                </div>
              ` : ''}
            </div>
          </div>
          
          <div class="apple-list-item-actions">
            <button class="apple-btn apple-btn-text apple-btn-sm" data-action="edit" data-tag-id="${tag.id}" title="编辑">
              <span class="apple-btn-icon">✏</span>
            </button>
            <button class="apple-btn apple-btn-text apple-btn-sm" data-action="favorite" data-tag-id="${tag.id}" title="${tag.is_favorite ? '取消收藏' : '收藏'}">
              <span class="apple-btn-icon">${tag.is_favorite ? '★' : '☆'}</span>
            </button>
            <button class="apple-btn apple-btn-text apple-btn-sm apple-btn-danger" data-action="delete" data-tag-id="${tag.id}" title="删除">
              <span class="apple-btn-icon">🗑</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 渲染苹果风格标签网格项
   */
  renderAppleTagGridItem(tag) {
    const category = (this.library?.categories || []).find(c => c.id === tag.category);
    const isSelected = this.selectedTags.has(tag.id);
    
    return `
      <div class="apple-card apple-grid-item ${isSelected ? 'selected' : ''}" data-tag-id="${tag.id}">
        <div class="apple-grid-item-checkbox">
          <input type="checkbox"
                 ${isSelected ? 'checked' : ''}
                 data-tag-id="${tag.id}">
        </div>
        
        <div class="apple-grid-item-content">
          <div class="apple-grid-item-header">
            <div class="apple-grid-item-title">
              <span class="apple-tag-name" style="color: ${tag.color || 'var(--apple-primary)'}">${tag.name}</span>
              ${tag.is_favorite ? '<span class="apple-tag-favorite">★</span>' : ''}
            </div>
            <div class="apple-badge apple-badge-primary">${category?.icon || '📝'} ${category?.name || '默认分类'}</div>
          </div>
          
          ${tag.description ? `
            <div class="apple-grid-item-description">
              ${tag.description}
            </div>
          ` : ''}
          
          <div class="apple-grid-item-meta">
            <span class="apple-text-sm">使用 ${tag.usage_count || 0} 次</span>
          </div>
        </div>
        
        <div class="apple-grid-item-actions">
          <button class="apple-btn apple-btn-text apple-btn-sm" data-action="edit" data-tag-id="${tag.id}" title="编辑">
            <span class="apple-btn-icon">✏</span>
          </button>
          <button class="apple-btn apple-btn-text apple-btn-sm" data-action="favorite" data-tag-id="${tag.id}" title="${tag.is_favorite ? '取消收藏' : '收藏'}">
            <span class="apple-btn-icon">${tag.is_favorite ? '★' : '☆'}</span>
          </button>
          <button class="apple-btn apple-btn-text apple-btn-sm apple-btn-danger" data-action="delete" data-tag-id="${tag.id}" title="删除">
            <span class="apple-btn-icon">🗑</span>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * 渲染苹果风格空状态
   */
  renderAppleEmptyState() {
    return `
      <div class="apple-empty-state">
        <div class="apple-empty-state-icon">🏷️</div>
        <div class="apple-empty-state-title">暂无标签</div>
        <div class="apple-empty-state-description">
          开始创建您的第一个标签，或从flomo同步现有标签
        </div>
        <div class="apple-empty-state-actions">
          <button class="apple-btn apple-btn-primary" data-action="create">
            <span class="apple-btn-icon">+</span>
            创建标签
          </button>
          <button class="apple-btn apple-btn-secondary" data-action="sync">
            <span class="apple-btn-icon">↻</span>
            从flomo同步
          </button>
        </div>
      </div>
    `;
  }

  /**
   * 获取过滤后的标签
   */
  getFilteredTags() {
    let tags = [...(this.library?.tags || [])];
    
    // 分类过滤
    if (this.selectedCategory !== 'all') {
      tags = tags.filter(tag => tag.category === this.selectedCategory);
    }
    
    // 搜索过滤
    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      tags = tags.filter(tag => 
        tag.name.toLowerCase().includes(query) ||
        tag.description.toLowerCase().includes(query) ||
        tag.keywords.some(keyword => keyword.toLowerCase().includes(query))
      );
    }
    
    // 排序
    tags.sort((a, b) => {
      if (a.is_favorite !== b.is_favorite) {
        return b.is_favorite - a.is_favorite; // 收藏的在前
      }
      return b.usage_count - a.usage_count; // 使用频率高的在前
    });
    
    return tags;
  }

  /**
   * 更新统计信息
   */
  updateStatistics() {
    if (!this.library) return;

    const stats = this.library.statistics || {};
    stats.total_tags = (this.library.tags || []).length;
    stats.total_categories = (this.library.categories || []).length;
    stats.last_updated = new Date();

    // 找出使用最多的标签
    if (this.library.tags && this.library.tags.length > 0) {
      const mostUsed = this.library.tags.reduce((max, tag) =>
        (tag.usage_count || 0) > (max.usage_count || 0) ? tag : max
      );
      stats.most_used_tag = mostUsed.name;
    }

    this.library.statistics = stats;
  }

  /**
   * 格式化日期
   */
  formatDate(date) {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('zh-CN');
  }

  // ==================== 交互方法 ====================

  /**
   * 处理搜索
   */
  handleSearch(query) {
    this.searchQuery = query;
    this.refreshContent();
  }

  /**
   * 处理分类过滤
   */
  handleCategoryFilter(categoryId) {
    this.selectedCategory = categoryId;
    this.refreshContent();
  }

  /**
   * 设置视图模式
   */
  setView(view) {
    console.log('[TagLibraryManager] setView 方法被调用，view:', view);

    try {
      if (!['list', 'grid'].includes(view)) {
        console.warn('[TagLibraryManager] 无效的视图模式:', view);
        this.showToast('无效的视图模式', 'warning');
        return;
      }

      this.currentView = view;
      console.log('[TagLibraryManager] 切换到视图模式:', view);
      this.refreshContent();
      this.showToast(`已切换到${view === 'list' ? '列表' : '网格'}视图`, 'info');
    } catch (error) {
      console.error('[TagLibraryManager] setView 执行失败:', error);
      this.showToast(`视图切换失败: ${error.message}`, 'error');
    }
  }

  /**
   * 切换标签选择状态
   */
  toggleTagSelection(tagId) {
    console.log('[TagLibraryManager] toggleTagSelection 方法被调用，tagId:', tagId);

    try {
      const tag = this.library.tags.find(t => t.id === tagId);
      if (!tag) {
        console.warn('[TagLibraryManager] 未找到标签:', tagId);
        this.showToast('标签不存在', 'warning');
        return;
      }

      if (this.selectedTags.has(tagId)) {
        this.selectedTags.delete(tagId);
        console.log('[TagLibraryManager] 取消选择标签:', tag.name);
      } else {
        this.selectedTags.add(tagId);
        console.log('[TagLibraryManager] 选择标签:', tag.name);
      }

      console.log('[TagLibraryManager] 当前选中标签数量:', this.selectedTags.size);
      this.refreshContent();
    } catch (error) {
      console.error('[TagLibraryManager] toggleTagSelection 执行失败:', error);
      this.showToast(`选择操作失败: ${error.message}`, 'error');
    }
  }

  /**
   * 全选标签
   */
  selectAll() {
    console.log('[TagLibraryManager] selectAll 方法被调用');

    try {
      const filteredTags = this.getFilteredTags();
      console.log('[TagLibraryManager] 可选择的标签数量:', filteredTags.length);

      if (filteredTags.length === 0) {
        this.showToast('没有可选择的标签', 'info');
        return;
      }

      filteredTags.forEach(tag => this.selectedTags.add(tag.id));
      console.log('[TagLibraryManager] 已选择所有标签，总数:', this.selectedTags.size);

      this.refreshContent();
      this.showToast(`已选择 ${filteredTags.length} 个标签`, 'success');
    } catch (error) {
      console.error('[TagLibraryManager] selectAll 执行失败:', error);
      this.showToast(`全选操作失败: ${error.message}`, 'error');
    }
  }

  /**
   * 清除选择
   */
  clearSelection() {
    this.selectedTags.clear();
    this.refreshContent();
  }

  /**
   * 创建新标签
   */
  async createTag() {
    console.log('[TagLibraryManager] createTag 方法被调用');

    try {
      // 显示立即反馈
      this.showToast('正在打开标签编辑器...', 'info');

      // 使用全局实例而不是创建新实例
      if (!window.tagEditModal) {
        console.error('[TagLibraryManager] window.tagEditModal 不存在');
        this.showToast('标签编辑器不可用', 'error');
        return;
      }

      console.log('[TagLibraryManager] 调用 tagEditModal.show()');
      const result = await window.tagEditModal.show();
      console.log('[TagLibraryManager] tagEditModal.show() 返回结果:', result);

      if (result) {
        console.log('[TagLibraryManager] 创建新标签，数据:', result);

        if (!window.FlomoData?.TagLibrarySchema?.createTag) {
          console.error('[TagLibraryManager] TagLibrarySchema.createTag 不可用');
          this.showToast('标签创建功能不可用', 'error');
          return;
        }

        const newTag = window.FlomoData.TagLibrarySchema.createTag(result);
        this.library.tags.push(newTag);

        console.log('[TagLibraryManager] 保存标签库...');
        await this.saveLibrary();

        console.log('[TagLibraryManager] 刷新内容...');
        this.refreshContent();

        this.showToast('标签创建成功', 'success');
        console.log('[TagLibraryManager] 标签创建完成');
      } else {
        console.log('[TagLibraryManager] 用户取消了标签创建');
        this.showToast('已取消创建标签', 'info');
      }
    } catch (error) {
      console.error('[TagLibraryManager] createTag 执行失败:', error);
      this.showToast(`创建标签失败: ${error.message}`, 'error');
    }
  }

  /**
   * 编辑标签
   */
  async editTag(tagId) {
    console.log('[TagLibraryManager] editTag 方法被调用，tagId:', tagId);

    try {
      const tag = this.library.tags.find(t => t.id === tagId);
      if (!tag) {
        console.warn('[TagLibraryManager] 未找到标签:', tagId);
        this.showToast('未找到要编辑的标签', 'warning');
        return;
      }

      this.showToast('正在打开标签编辑器...', 'info');

      if (!window.tagEditModal) {
        console.error('[TagLibraryManager] window.tagEditModal 不存在');
        this.showToast('标签编辑器不可用', 'error');
        return;
      }

      console.log('[TagLibraryManager] 调用 tagEditModal.show() 编辑标签:', tag);
      const result = await window.tagEditModal.show(tag);
      console.log('[TagLibraryManager] 编辑结果:', result);

      if (result) {
        console.log('[TagLibraryManager] 更新标签数据');
        Object.assign(tag, result);
        tag.updated_at = new Date();

        await this.saveLibrary();
        this.refreshContent();

        this.showToast('标签更新成功', 'success');
        console.log('[TagLibraryManager] 标签编辑完成');
      } else {
        console.log('[TagLibraryManager] 用户取消了标签编辑');
        this.showToast('已取消编辑标签', 'info');
      }
    } catch (error) {
      console.error('[TagLibraryManager] editTag 执行失败:', error);
      this.showToast(`编辑标签失败: ${error.message}`, 'error');
    }
  }

  /**
   * 复制标签
   */
  async duplicateTag(tagId) {
    const tag = this.library.tags.find(t => t.id === tagId);
    if (!tag) return;

    const newTag = window.FlomoData.TagLibrarySchema.createTag({
      ...tag,
      name: tag.name + ' (副本)',
      usage_count: 0
    });

    this.library.tags.push(newTag);
    await this.saveLibrary();
    this.refreshContent();

    window.FlomoUI?.Toast?.success('标签复制成功');
  }

  /**
   * 切换收藏状态
   */
  async toggleFavorite(tagId) {
    const tag = this.library.tags.find(t => t.id === tagId);
    if (!tag) return;

    tag.is_favorite = !tag.is_favorite;
    tag.updated_at = new Date();
    await this.saveLibrary();
    this.refreshContent();
  }

  /**
   * 删除标签
   */
  async deleteTag(tagId) {
    console.log('[TagLibraryManager] deleteTag 方法被调用，tagId:', tagId);

    try {
      const tag = this.library.tags.find(t => t.id === tagId);
      if (!tag) {
        console.warn('[TagLibraryManager] 未找到要删除的标签:', tagId);
        this.showToast('未找到要删除的标签', 'warning');
        return;
      }

      // 显示确认对话框
      const confirmed = confirm(`确定要删除标签"${tag.name}"吗？此操作不可撤销。`);
      if (!confirmed) {
        console.log('[TagLibraryManager] 用户取消了删除操作');
        this.showToast('已取消删除操作', 'info');
        return;
      }

      console.log('[TagLibraryManager] 删除标签:', tag.name);
      this.library.tags = this.library.tags.filter(t => t.id !== tagId);
      this.selectedTags.delete(tagId);

      await this.saveLibrary();
      this.refreshContent();

      this.showToast('标签删除成功', 'success');
      console.log('[TagLibraryManager] 标签删除完成');
    } catch (error) {
      console.error('[TagLibraryManager] deleteTag 执行失败:', error);
      this.showToast(`删除标签失败: ${error.message}`, 'error');
    }
  }

  /**
   * 删除选中的标签
   */
  async deleteSelected() {
    if (this.selectedTags.size === 0) return;

    if (!confirm(`确定要删除选中的 ${this.selectedTags.size} 个标签吗？此操作不可撤销。`)) {
      return;
    }

    this.library.tags = this.library.tags.filter(t => !this.selectedTags.has(t.id));
    this.selectedTags.clear();
    await this.saveLibrary();
    this.refreshContent();

    window.FlomoUI?.Toast?.success('选中标签删除成功');
  }

  /**
   * 从flomo同步标签
   */
  async syncFromFlomo() {
    try {
      console.log('[TagLibraryManager] 开始同步flomo标签');
      this.showToast('正在从flomo同步标签...', 'info');

      // 🔧 同步前自动清理标签缓存，确保获取最新数据
      console.log('[TagLibraryManager] 清理标签缓存以确保数据最新...');
      try {
        if (window.FlomoDOM?.NoteExtractor?.clearAllTagCaches) {
          await window.FlomoDOM.NoteExtractor.clearAllTagCaches();
          console.log('[TagLibraryManager] 标签缓存清理完成');
        }
      } catch (cacheError) {
        console.warn('[TagLibraryManager] 缓存清理失败，继续同步:', cacheError);
      }

      // 检查DOM管理器依赖
      if (!window.DOMManager?.extractAllUserTags) {
        console.error('[TagLibraryManager] DOMManager.extractAllUserTags不可用');
        this.showToast('页面标签提取功能不可用，请检查页面状态', 'error');
        return;
      }

      const flomoTags = window.DOMManager.extractAllUserTags();
      console.log('[TagLibraryManager] 从页面提取到标签:', flomoTags.length, '个');
      
      if (flomoTags.length === 0) {
        this.showToast('当前页面未找到标签', 'warning');
        return;
      }

      // 检查标签库架构依赖
      if (!window.FlomoData?.TagLibrarySchema?.createTag) {
        console.error('[TagLibraryManager] TagLibrarySchema.createTag不可用');
        this.showToast('标签创建功能不可用', 'error');
        return;
      }

      let addedCount = 0;
      flomoTags.forEach(tagName => {
        const existing = this.library.tags.find(t => t.name === tagName);
        if (!existing) {
          const newTag = window.FlomoData.TagLibrarySchema.createTag({
            name: tagName,
            description: `从flomo同步的标签`,
            category: 'default'
          });
          this.library.tags.push(newTag);
          addedCount++;
        } else {
          existing.usage_count++;
        }
      });

      await this.saveLibrary();
      this.refreshContent();

      this.showToast(`同步完成，新增 ${addedCount} 个标签`, 'success');
      console.log('[TagLibraryManager] flomo标签同步完成，新增:', addedCount, '个');
      
    } catch (error) {
      console.error('[TagLibraryManager] 同步flomo标签失败:', error);
      this.showToast('同步失败: ' + error.message, 'error');
    }
  }

  /**
   * 显示导入导出界面
   */
  showImportExport() {
    try {
      // 使用全局实例而不是创建新实例
      if (!window.importExportModal) {
        console.error('ImportExportModal全局实例不存在');
        this.showToast('导入导出功能不可用', 'error');
        return;
      }
      
      console.log('打开导入导出界面');
      window.importExportModal.show(this.library);
    } catch (error) {
      console.error('显示导入导出界面失败:', error);
      this.showToast(`导入导出功能异常: ${error.message}`, 'error');
    }
  }

  /**
   * 刷新内容区域
   */
  refreshContent() {
    const container = document.querySelector('.tag-library-manager');
    if (container) {
      container.innerHTML = this.render();
      // 重新绑定事件监听器
      this.bindEventListeners();
    }
  }

  /**
   * 绑定事件监听器 - 苹果风格交互
   */
  bindEventListeners() {
    try {
      console.log('[TagLibraryManager] 开始绑定苹果风格事件监听器');

      // 绑定头部按钮事件
      this.bindAppleHeaderButtons();
      
      // 绑定工具栏事件
      this.bindAppleToolbarEvents();
      
      // 绑定列表操作事件
      this.bindAppleListEvents();
      
      // 绑定标签项事件
      this.bindAppleTagItemEvents();

      console.log('[TagLibraryManager] 苹果风格事件监听器绑定完成');
    } catch (error) {
      console.error('[TagLibraryManager] 事件绑定失败:', error);
    }
  }

  /**
   * 绑定苹果风格头部按钮事件
   */
  bindAppleHeaderButtons() {
    const syncBtn = document.querySelector('.apple-header button[data-action="sync"]');
    const importExportBtn = document.querySelector('.apple-header button[data-action="import-export"]');
    const createBtn = document.querySelector('.apple-header button[data-action="create"]');

    if (syncBtn) {
      syncBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.syncFromFlomo();
      });
    }

    if (importExportBtn) {
      importExportBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.showImportExport();
      });
    }

    if (createBtn) {
      createBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.createTag();
      });
    }
  }

  /**
   * 绑定苹果风格工具栏事件
   */
  bindAppleToolbarEvents() {
    const searchInput = document.querySelector('.apple-toolbar .apple-input-search');
    const categoryFilter = document.querySelector('.apple-toolbar .apple-category-filter');
    const viewButtons = document.querySelectorAll('.apple-toolbar .apple-view-btn');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.handleSearch(e.target.value);
      });
    }

    if (categoryFilter) {
      categoryFilter.addEventListener('change', (e) => {
        this.handleCategoryFilter(e.target.value);
      });
    }

    viewButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const view = btn.dataset.view;
        if (view) this.setView(view);
      });
    });
  }

  /**
   * 绑定苹果风格列表操作事件
   */
  bindAppleListEvents() {
    const selectAllBtn = document.querySelector('.apple-list-actions button[data-action="select-all"]');
    const clearSelectionBtn = document.querySelector('.apple-list-actions button[data-action="clear-selection"]');
    const deleteSelectedBtn = document.querySelector('.apple-list-actions button[data-action="delete-selected"]');

    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.selectAll();
      });
    }

    if (clearSelectionBtn) {
      clearSelectionBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.clearSelection();
      });
    }

    if (deleteSelectedBtn) {
      deleteSelectedBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.deleteSelected();
      });
    }
  }

  /**
   * 绑定苹果风格标签项事件
   */
  bindAppleTagItemEvents() {
    // 绑定复选框事件
    const checkboxes = document.querySelectorAll('.apple-list-item input[type="checkbox"], .apple-grid-item input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const tagId = checkbox.dataset.tagId;
        if (tagId) this.toggleTagSelection(tagId);
      });
    });

    // 绑定操作按钮事件
    const actionButtons = document.querySelectorAll('.apple-list-item-actions button[data-action], .apple-grid-item-actions button[data-action]');
    actionButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const action = btn.dataset.action;
        const tagId = btn.dataset.tagId;
        
        if (!tagId) return;

        switch (action) {
          case 'edit':
            this.editTag(tagId);
            break;
          case 'duplicate':
            this.duplicateTag(tagId);
            break;
          case 'favorite':
            this.toggleFavorite(tagId);
            break;
          case 'delete':
            this.deleteTag(tagId);
            break;
        }
      });
    });

    // 绑定空状态按钮
    const emptyStateButtons = document.querySelectorAll('.apple-empty-state button[data-action]');
    emptyStateButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const action = btn.dataset.action;
        
        switch (action) {
          case 'create':
            this.createTag();
            break;
          case 'sync':
            this.syncFromFlomo();
            break;
        }
      });
    });
  }

  /**
   * 通知快速标签刷新
   */
  notifyQuickTagsRefresh() {
    try {
      // 尝试刷新PanelView中的快速标签
      if (window.FlomoUI?.PanelView?.forceRefreshQuickTags) {
        window.FlomoUI.PanelView.forceRefreshQuickTags();
        console.log('已通知快速标签刷新');
      } else if (window.FlomoUI?.PanelView?.loadQuickTags) {
        window.FlomoUI.PanelView.loadQuickTags();
        console.log('已通知快速标签刷新（loadQuickTags）');
      } else if (window.PanelView?.loadQuickTags) {
        window.PanelView.loadQuickTags();
        console.log('已通知快速标签刷新（兼容模式）');
      } else {
        console.warn('PanelView快速标签刷新方法不可用');
      }
    } catch (error) {
      console.warn('通知快速标签刷新失败:', error);
    }
  }

  /**
   * 统一的Toast显示方法（带多重回退）
   */
  showToast(message, type = 'info', duration = 3000) {
    console.log(`[TagLibraryManager] 显示Toast: ${message} (${type})`);

    try {
      // 方式1：使用 window.FlomoUI.Toast
      if (window.FlomoUI?.Toast?.show) {
        window.FlomoUI.Toast.show(message, type, duration);
        return;
      }

      // 方式2：使用 ErrorHandler.showToast
      if (typeof ErrorHandler !== 'undefined' && ErrorHandler.showToast) {
        ErrorHandler.showToast(message, type, duration);
        return;
      }

      // 方式3：使用 UIInjector.showToast
      if (window.UIInjector?.showToast) {
        window.UIInjector.showToast(message, type, duration);
        return;
      }

      // 方式4：简单的alert作为最后回退
      console.warn('[TagLibraryManager] 所有Toast方法都不可用，使用alert');
      alert(`${type.toUpperCase()}: ${message}`);

    } catch (error) {
      console.error('[TagLibraryManager] Toast显示失败:', error);
      // 最后的回退
      console.log(`[Toast回退] ${type}: ${message}`);
    }
  }
}

// 导出到全局命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.TagLibraryManager = TagLibraryManager;

// 创建全局实例（立即初始化）
if (!window.tagLibManager) {
  window.tagLibManager = new TagLibraryManager();
  console.log('TagLibraryManager 全局实例已创建');
}

// 确保实例在DOM加载后立即可用
document.addEventListener('DOMContentLoaded', () => {
  if (!window.tagLibManager) {
    window.tagLibManager = new TagLibraryManager();
    console.log('TagLibraryManager 实例在DOMContentLoaded时创建');
  }
});

// 添加全局调试方法
window.checkFlomoInstances = function() {
  console.log('=== FlomoScript 全局实例检查 ===');
  console.log('window.tagLibManager:', !!window.tagLibManager, window.tagLibManager);
  console.log('window.tagEditModal:', !!window.tagEditModal, window.tagEditModal);
  console.log('window.importExportModal:', !!window.importExportModal, window.importExportModal);
  console.log('window.FlomoUI:', !!window.FlomoUI, Object.keys(window.FlomoUI || {}));
  console.log('window.FlomoData:', !!window.FlomoData, Object.keys(window.FlomoData || {}));
  console.log('window.DOMManager:', !!window.DOMManager, Object.keys(window.DOMManager || {}));
  console.log('=== 检查完成 ===');
  return {
    tagLibManager: !!window.tagLibManager,
    tagEditModal: !!window.tagEditModal,
    importExportModal: !!window.importExportModal,
    FlomoUI: !!window.FlomoUI,
    FlomoData: !!window.FlomoData,
    DOMManager: !!window.DOMManager
  };
};

// 添加依赖检查方法
window.validateFlomoSystemIntegrity = function() {
  console.log('=== FlomoScript 系统完整性检查 ===');
  const issues = [];
  
  // 检查核心实例
  if (!window.tagLibManager) issues.push('❌ TagLibraryManager全局实例缺失');
  if (!window.tagEditModal) issues.push('❌ TagEditModal全局实例缺失');  
  if (!window.importExportModal) issues.push('❌ ImportExportModal全局实例缺失');
  
  // 检查命名空间
  if (!window.FlomoUI) issues.push('❌ FlomoUI命名空间缺失');
  if (!window.FlomoData) issues.push('❌ FlomoData命名空间缺失');
  if (!window.DOMManager) issues.push('❌ DOMManager命名空间缺失');
  
  // 检查关键方法
  if (!window.FlomoData?.TagLibrarySchema?.createTag) issues.push('❌ TagLibrarySchema.createTag方法不可用');
  if (!window.DOMManager?.extractAllUserTags) issues.push('❌ DOMManager.extractAllUserTags方法不可用');
  
  // 检查TagLibraryManager初始化状态
  if (window.tagLibManager && !window.tagLibManager.isInitialized) {
    issues.push('⚠️ TagLibraryManager未初始化');
  }
  
  if (issues.length === 0) {
    console.log('✅ 系统完整性检查通过');
    return { valid: true, issues: [] };
  } else {
    console.error('❌ 系统完整性检查失败:');
    issues.forEach(issue => console.error(issue));
    return { valid: false, issues };
  }
};

console.log('TagLibraryManager 已加载');

// 自动进行完整性检查（延迟执行以确保所有组件都已加载）
setTimeout(() => {
  window.validateFlomoSystemIntegrity();
}, 2000);
