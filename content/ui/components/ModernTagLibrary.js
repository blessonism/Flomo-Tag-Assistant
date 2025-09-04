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
   * 批量生成AI描述
   */
  async generateAIDescriptions() {
    if (this.isLoading) return;

    // 获取没有描述的标签
    const emptyDescTags = this.tags
      .filter(tag => !tag.description || tag.description.trim() === '')
      .sort((a, b) => b.usage_count - a.usage_count);

    if (emptyDescTags.length === 0) {
      this.showNotification('所有标签都已有描述！', 'info');
      return;
    }

    // 显示确认对话框
    const confirmed = await this.showConfirmDialog(
      `即将为 ${emptyDescTags.length} 个标签生成智能描述`,
      `将按使用频率优先处理，预计需要 ${Math.ceil(emptyDescTags.length / 5)} 批次完成。是否继续？`
    );

    if (!confirmed) return;

    try {
      this.isLoading = true;
      this.aiProgress = { current: 0, total: emptyDescTags.length };
      this.render();

      console.log('[ModernTagLibrary] 开始批量生成AI描述...');

      // 批量处理，每次处理5个标签
      const batchSize = 5;
      let processedCount = 0;

      for (let i = 0; i < emptyDescTags.length; i += batchSize) {
        const batch = emptyDescTags.slice(i, i + batchSize);

        console.log(`[ModernTagLibrary] 处理第 ${Math.floor(i/batchSize) + 1} 批，共 ${batch.length} 个标签`);

        // 为每个标签生成智能描述
        for (const tag of batch) {
          await this.generateSingleTagDescription(tag);
          processedCount++;
          this.aiProgress.current = processedCount;

          // 更新进度显示
          this.updateProgressDisplay();

          // 短暂延迟，让用户看到进度变化
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        // 每批处理完后短暂延迟
        if (i + batchSize < emptyDescTags.length) {
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }

      // 保存到本地存储
      this.saveTags();

      // 显示完成提示
      this.showNotification(`🎉 成功为 ${processedCount} 个标签生成了智能描述！`, 'success');

      console.log(`[ModernTagLibrary] AI描述生成完成，共处理 ${processedCount} 个标签`);

    } catch (error) {
      console.error('[ModernTagLibrary] AI描述生成失败:', error);
      this.showNotification('生成描述时出现错误，请重试', 'error');
    } finally {
      this.isLoading = false;
      this.aiProgress = null;
      this.render();
    }
  }

  /**
   * 更新进度显示
   */
  updateProgressDisplay() {
    if (!this.aiProgress) return;

    const progressElement = document.querySelector('.ai-progress-container');
    if (progressElement) {
      const percentage = Math.round((this.aiProgress.current / this.aiProgress.total) * 100);
      progressElement.innerHTML = `
        <div class="ai-progress-bar">
          <div class="ai-progress-fill" style="width: ${percentage}%"></div>
        </div>
        <div class="ai-progress-text">
          正在生成描述... ${this.aiProgress.current}/${this.aiProgress.total} (${percentage}%)
        </div>
      `;
    }
  }

  /**
   * 显示确认对话框
   */
  async showConfirmDialog(title, message) {
    return new Promise((resolve) => {
      const dialog = document.createElement('div');
      dialog.className = 'modern-dialog-overlay';
      dialog.innerHTML = `
        <div class="modern-dialog">
          <div class="modern-dialog-header">
            <h3>${title}</h3>
          </div>
          <div class="modern-dialog-body">
            <p>${message}</p>
          </div>
          <div class="modern-dialog-footer">
            <button class="modern-dialog-btn modern-dialog-cancel">取消</button>
            <button class="modern-dialog-btn modern-dialog-confirm">确认</button>
          </div>
        </div>
      `;

      document.body.appendChild(dialog);

      // 绑定事件
      dialog.querySelector('.modern-dialog-cancel').onclick = () => {
        document.body.removeChild(dialog);
        resolve(false);
      };

      dialog.querySelector('.modern-dialog-confirm').onclick = () => {
        document.body.removeChild(dialog);
        resolve(true);
      };

      // 点击遮罩关闭
      dialog.onclick = (e) => {
        if (e.target === dialog) {
          document.body.removeChild(dialog);
          resolve(false);
        }
      };
    });
  }

  /**
   * 🎨 智能加载状态展示 - 学习智能推荐的Toast机制
   */
  showIntelligentLoadingState(tagCount) {
    const messages = [
      `🤖 AI正在分析 ${tagCount} 个标签...`,
      '🧠 理解标签语义中...',
      '🔍 匹配最佳描述模板...',
      '✨ 生成智能描述...'
    ];

    // 存储toast引用，用于主动清理
    this.activeToasts = [];

    const showMessage = (index) => {
      if (index >= messages.length) return;

      // 显示当前消息，使用更长的持续时间以实现重叠效果
      const toast = window.FlomoUI?.Toast?.info(messages[index], 2800);
      if (toast) {
        this.activeToasts.push(toast);
      }

      // 计划下一条消息
      if (index + 1 < messages.length) {
        setTimeout(() => showMessage(index + 1), 1000);
      }
    };

    // 开始显示消息序列
    showMessage(0);
  }

  /**
   * 🔄 实时进度Toast反馈
   */
  showProgressToast(message, current, total) {
    const percentage = Math.round((current / total) * 100);
    const progressMessage = `${message} ${current}/${total} (${percentage}%)`;

    // 使用短时间的info toast，创造实时更新的效果
    if (window.FlomoUI?.Toast?.info) {
      window.FlomoUI.Toast.info(progressMessage, 1500);
    }
  }

  /**
   * 显示通知 - 使用项目统一的Toast系统
   */
  showNotification(message, type = 'info') {
    try {
      // 方式1：使用 window.FlomoUI.Toast (项目标准)
      if (window.FlomoUI?.Toast?.show) {
        const duration = type === 'success' ? 3000 : type === 'error' ? 5000 : 3000;
        window.FlomoUI.Toast.show(message, type, duration);
        return;
      }

      // 方式2：使用 window.FlomoUI.Toast 的类型方法
      if (window.FlomoUI?.Toast) {
        const toastMethod = window.FlomoUI.Toast[type];
        if (typeof toastMethod === 'function') {
          toastMethod(message);
          return;
        }
      }

      // 方式3：回退到简单通知
      console.warn('[ModernTagLibrary] FlomoUI.Toast不可用，使用回退方案');
      this.showFallbackNotification(message, type);

    } catch (error) {
      console.error('[ModernTagLibrary] 显示通知失败:', error);
      // 最后的回退方案
      alert(`${type.toUpperCase()}: ${message}`);
    }
  }

  /**
   * 回退通知方案
   */
  showFallbackNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `modern-notification modern-notification-${type}`;
    notification.innerHTML = `
      <div class="modern-notification-content">
        ${message}
      </div>
      <button class="modern-notification-close">×</button>
    `;

    document.body.appendChild(notification);

    // 自动关闭
    setTimeout(() => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification);
      }
    }, 4000);

    // 手动关闭
    notification.querySelector('.modern-notification-close').onclick = () => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification);
      }
    };
  }

  /**
   * 为单个标签生成智能描述
   */
  async generateSingleTagDescription(tag) {
    try {
      // 基于标签名称生成智能描述
      const description = this.generateSmartDescription(tag.name, tag.usage_count);

      // 更新标签描述
      tag.description = description;
      tag.updated_at = new Date();

      console.log(`[ModernTagLibrary] 为标签 #${tag.name} 生成描述: ${description}`);

    } catch (error) {
      console.error(`[ModernTagLibrary] 为标签 #${tag.name} 生成描述失败:`, error);
    }
  }

  /**
   * 生成智能描述
   */
  generateSmartDescription(tagName, usageCount) {
    // 扩展的智能描述模板
    const descriptionTemplates = {
      // 学习相关
      '学习': '记录学习过程中的心得体会、知识点总结和思考感悟',
      '读书': '读书笔记、书籍摘录、阅读感想和知识点整理',
      '思考': '深度思考、哲学思辨、人生感悟和思维训练',
      '笔记': '各类学习笔记、会议记录、重要信息整理',
      '知识': '知识积累、学习总结、认知升级和智慧沉淀',
      '复习': '复习计划、知识回顾、记忆强化和查漏补缺',

      // 工作相关
      '工作': '工作相关的任务记录、项目进展、职场感悟',
      '项目': '项目管理、进度跟踪、问题记录和解决方案',
      '会议': '会议纪要、讨论要点、决策记录和行动计划',
      '计划': '工作计划、目标设定、时间管理和任务安排',
      '总结': '工作总结、经验提炼、成果回顾和改进思考',
      '效率': '效率提升、工作方法、时间管理和生产力优化',

      // 生活相关
      '生活': '日常生活记录、生活感悟、琐事记录和美好时光',
      '健康': '健康管理、运动记录、饮食习惯、身体状况',
      '旅行': '旅行见闻、景点记录、旅游攻略和美好回忆',
      '美食': '美食体验、餐厅推荐、烹饪心得和味觉记忆',
      '运动': '运动记录、健身心得、体能训练和健康管理',
      '睡眠': '睡眠质量、作息调整、休息心得和健康管理',

      // 情感相关
      '感悟': '人生感悟、生活哲理、内心独白和情感表达',
      '回忆': '珍贵回忆、往事回顾、怀念时光和情感记录',
      '心情': '情绪记录、心情变化、内心状态和情感波动',
      '成长': '个人成长、自我提升、人生历程和成熟感悟',
      '反思': '自我反思、经验总结、错误分析和改进思考',

      // 技术相关
      '技术': '技术学习、编程心得、技术分享和问题解决',
      '代码': '代码片段、编程技巧、开发经验和技术总结',
      '工具': '工具使用、效率提升、软件推荐和使用技巧',
      '编程': '编程学习、代码实践、开发心得和技术成长',
      '算法': '算法学习、数据结构、编程思维和逻辑训练',

      // 创作相关
      '写作': '写作练习、文字创作、表达技巧和思维整理',
      '创意': '创意想法、灵感记录、创新思维和头脑风暴',
      '设计': '设计思考、美学感悟、创作过程和视觉体验',

      // 财务相关
      '理财': '理财心得、投资思考、财务规划和金钱观念',
      '投资': '投资学习、市场观察、风险管理和收益分析',
      '消费': '消费记录、购物心得、理性消费和价值判断',

      // 人际关系
      '朋友': '友情记录、社交感悟、人际关系和情感交流',
      '家庭': '家庭生活、亲情记录、家人互动和温馨时光',
      '沟通': '沟通技巧、表达方式、人际交往和关系维护'
    };

    // 直接匹配
    if (descriptionTemplates[tagName]) {
      return descriptionTemplates[tagName];
    }

    // 模糊匹配
    for (const [key, desc] of Object.entries(descriptionTemplates)) {
      if (tagName.includes(key) || key.includes(tagName)) {
        return desc;
      }
    }

    // 根据使用频率生成通用描述
    if (usageCount >= 20) {
      return `核心标签，用于标记"${tagName}"相关的重要内容、深度思考和关键信息`;
    } else if (usageCount >= 10) {
      return `高频使用标签，记录"${tagName}"相关的重要内容和思考感悟`;
    } else if (usageCount >= 5) {
      return `常用标签，记录与"${tagName}"相关的内容、想法和经验分享`;
    } else {
      return `用于标记"${tagName}"相关的内容，帮助分类整理和快速检索`;
    }
  }

  /**
   * 从flomo同步标签
   */
  async syncFromFlomo() {
    if (this.isLoading) return;

    this.isLoading = true;
    this.updateEmptyActionButton(true);

    // 🔧 确保用户在标签库Tab上
    this.ensureTagLibraryTabActive();

    // 🔧 同步前自动清理标签缓存，确保获取最新数据
    console.log('[ModernTagLibrary] 清理标签缓存以确保数据最新...');
    try {
      if (window.FlomoDOM?.NoteExtractor?.clearAllTagCaches) {
        await window.FlomoDOM.NoteExtractor.clearAllTagCaches();
        console.log('[ModernTagLibrary] 标签缓存清理完成');
      }
    } catch (cacheError) {
      console.warn('[ModernTagLibrary] 缓存清理失败，继续同步:', cacheError);
    }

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

      // 🔧 完全替换模式：保留用户描述，但完全同步标签列表
      console.log(`[ModernTagLibrary] 当前库中标签: ${this.tags.length}个，页面提取: ${flomoTags.length}个`);

      // 保存现有标签的描述信息
      const existingDescriptions = new Map();
      this.tags.forEach(tag => {
        if (tag.description && tag.description.trim()) {
          existingDescriptions.set(tag.name, {
            description: tag.description,
            created_at: tag.created_at
          });
        }
      });

      // 完全替换标签列表
      this.tags = flomoTags.map(tagData => {
        const existingInfo = existingDescriptions.get(tagData.name);
        return {
          id: this.generateId(),
          name: tagData.name,
          description: existingInfo?.description || '',
          usage_count: tagData.count,
          created_at: existingInfo?.created_at || new Date(),
          updated_at: new Date()
        };
      });

      const preservedDescCount = existingDescriptions.size;
      console.log(`[ModernTagLibrary] 标签列表已完全替换，保留了 ${preservedDescCount} 个描述`);

      this.saveTags();
      this.render();

      const message = `同步完成！标签库已更新为 ${flomoTags.length} 个最新标签`;
      this.showToast(message, 'success');
      console.log(`[ModernTagLibrary] 同步完成，标签库已完全更新为 ${flomoTags.length} 个标签`);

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
    return 'tag_' + Date.now() + '_' + Math.random().toString(36).substring(2, 11);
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
    let filteredTags;

    if (!this.searchQuery) {
      filteredTags = [...this.tags];
    } else {
      filteredTags = this.tags.filter(tag =>
        tag.name.toLowerCase().includes(this.searchQuery) ||
        tag.description.toLowerCase().includes(this.searchQuery)
      );
    }

    // 按使用次数降序排序，使用次数相同的按名称排序
    return filteredTags.sort((a, b) => {
      if (b.usage_count !== a.usage_count) {
        return b.usage_count - a.usage_count;
      }
      return a.name.localeCompare(b.name);
    });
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
    if (!container) {
      console.warn('[ModernTagLibrary] 渲染失败：容器 .modern-tag-library-container 不存在');
      console.log('[ModernTagLibrary] 当前页面中的容器:', document.querySelectorAll('[class*="tag-library"]'));
      return;
    }

    console.log('[ModernTagLibrary] 开始渲染，标签数量:', this.tags.length);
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
    const emptyDescCount = this.tags.filter(tag => !tag.description || tag.description.trim() === '').length;

    return `
      <div class="modern-header">
        <h1 class="modern-title">标签库</h1>
        <div class="modern-header-actions">
          <span class="modern-stat-badge">共 ${stats.total} 个标签</span>
          ${emptyDescCount > 0 ? `
            <button class="modern-ai-btn" data-action="ai-describe" ${this.isLoading ? 'disabled' : ''}>
              ${this.isLoading && this.aiProgress ? '<span class="modern-spinner"></span>' : '🤖'} 智能描述 (${emptyDescCount})
            </button>
          ` : ''}
          <button class="modern-sync-btn" data-action="sync" ${this.isLoading ? 'disabled' : ''}>
            ${this.isLoading && !this.aiProgress ? '<span class="modern-spinner"></span>' : ''} 同步
          </button>
        </div>
      </div>
      ${this.aiProgress ? `
        <div class="ai-progress-container">
          <div class="ai-progress-bar">
            <div class="ai-progress-fill" style="width: ${Math.round((this.aiProgress.current / this.aiProgress.total) * 100)}%"></div>
          </div>
          <div class="ai-progress-text">
            正在生成描述... ${this.aiProgress.current}/${this.aiProgress.total} (${Math.round((this.aiProgress.current / this.aiProgress.total) * 100)}%)
          </div>
        </div>
      ` : ''}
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
        <div class="modern-empty-description">从flomo页面同步你的标签，然后使用AI智能生成描述，帮助更好地分类和理解</div>
        <div class="modern-empty-actions">
          <button class="modern-empty-action" data-action="sync">
            ${this.isLoading ? '<span class="modern-spinner"></span>同步中...' : '开始同步'}
          </button>
        </div>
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

    // 绑定智能描述按钮事件
    const aiBtn = container.querySelector('[data-action="ai-describe"]');
    if (aiBtn) {
      aiBtn.addEventListener('click', () => {
        this.generateAIDescriptions();
      });
    }

    // 绑定标签卡片事件
    this.bindTagCardEvents();
  }

  /**
   * 确保标签库Tab处于激活状态
   */
  ensureTagLibraryTabActive() {
    try {
      // 查找标签库Tab
      const libraryTab = document.querySelector('.flomo-tab[data-tab="library"]');
      if (libraryTab && !libraryTab.classList.contains('active')) {
        console.log('[ModernTagLibrary] 切换到标签库Tab');

        // 移除其他Tab的active状态
        document.querySelectorAll('.flomo-tab.active').forEach(tab => {
          tab.classList.remove('active');
        });

        // 激活标签库Tab
        libraryTab.classList.add('active');

        // 隐藏其他Tab内容
        document.querySelectorAll('.flomo-tab-content').forEach(content => {
          content.style.display = 'none';
        });

        // 显示标签库Tab内容
        const libraryContent = document.querySelector('#flomo-tab-library');
        if (libraryContent) {
          libraryContent.style.display = 'block';
        }

        console.log('[ModernTagLibrary] 标签库Tab已激活');
      }
    } catch (error) {
      console.warn('[ModernTagLibrary] 切换Tab失败:', error);
    }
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
