/**
 * 标签库管理弹窗
 * 负责用户标签库的管理界面
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.TagLibModal = class TagLibModal {
  static modal = null;
  static isVisible = false;

  /**
   * 显示标签库管理弹窗
   */
  static show() {
    if (!this.modal) {
      this.create();
    }

    // 使用与uiInjector一致的显示方式
    this.modal.classList.add('visible');
    this.isVisible = true;

    // 加载标签库数据
    this.loadTagLibrary();

    // 阻止页面滚动
    document.body.style.overflow = 'hidden';
  }

  /**
   * 隐藏弹窗
   */
  static hide() {
    if (!this.modal) return;

    // 使用与uiInjector一致的隐藏方式
    this.modal.classList.remove('visible');
    this.isVisible = false;

    // 恢复页面滚动
    document.body.style.overflow = '';
  }

  /**
   * 创建弹窗
   */
  static create() {
    const modal = document.createElement('div');
    modal.className = 'flomo-modal-overlay';
    modal.innerHTML = this.getTemplate();
    
    document.body.appendChild(modal);
    this.modal = modal;
    this.setupEventListeners();
    
    console.log('标签库管理弹窗已创建');
  }

  /**
   * 获取模板
   * @returns {string} HTML模板
   */
  static getTemplate() {
    return `
      <div class="flomo-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="taglib-title">
        <div class="modal-title" id="taglib-title">🏷️ 标签库管理</div>
        <div class="modal-desc">一行一个标签。保存后将在推荐中优先使用，避免每次重新拉取。</div>

        <div class="taglib-toolbar" style="display:flex; align-items:center; justify-content: space-between; gap:8px; margin-bottom: 8px;">
          <div class="taglib-hint" style="font-size:12px; color:#888;">从当前页面抓取标签并填充到文本框</div>
          <button type="button" class="flomo-link-btn" id="taglib-sync" title="同步页面标签">同步页面标签</button>
        </div>

        <textarea id="taglib-textarea" placeholder="例如：&#10;工作&#10;学习&#10;思考" style="width:100%; min-height: 200px; max-height: 50vh; box-sizing: border-box; overflow: auto; resize: vertical; border:1px solid rgba(0,0,0,.12); border-radius:8px; padding:10px; font-size:12px; line-height:1.5; flex: 1 1 auto;"></textarea>

        <div class="flomo-modal-actions">
          <button type="button" class="btn" id="taglib-reset">重置为默认</button>
          <button type="button" class="btn primary" id="taglib-save">保存更改</button>
        </div>
      </div>
    `;
  }

  /**
   * 设置事件监听器
   */
  static setupEventListeners() {
    if (!this.modal) return;

    // 点击遮罩关闭
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) {
        this.hide();
      }
    });

    // ESC键关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isVisible) {
        this.hide();
      }
    });

    // 搜索功能
    const searchInput = this.modal.querySelector('#taglib-search-input');
    searchInput?.addEventListener('input', (e) => {
      this.filterTags(e.target.value);
    });

    // 添加单个标签
    const addTagBtn = this.modal.querySelector('#add-tag-btn');
    const newTagInput = this.modal.querySelector('#new-tag-input');
    
    addTagBtn?.addEventListener('click', () => {
      this.addSingleTag();
    });

    newTagInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.addSingleTag();
      }
    });

    // 批量添加标签
    const batchAddBtn = this.modal.querySelector('#batch-add-btn');
    batchAddBtn?.addEventListener('click', () => {
      this.addBatchTags();
    });

    // 导入导出
    const importBtn = this.modal.querySelector('#taglib-import');
    const exportBtn = this.modal.querySelector('#taglib-export');
    
    importBtn?.addEventListener('click', () => this.importTagLibrary());
    exportBtn?.addEventListener('click', () => this.exportTagLibrary());

    // 同步页面标签
    const syncBtn = this.modal.querySelector('#taglib-sync');
    syncBtn?.addEventListener('click', () => this.syncPageTags());

    // 保存和重置
    const saveBtn = this.modal.querySelector('#taglib-save');
    const resetBtn = this.modal.querySelector('#taglib-reset');

    saveBtn?.addEventListener('click', () => this.saveTagLibrary());
    resetBtn?.addEventListener('click', () => this.hide());
  }

  /**
   * 加载标签库
   */
  static async loadTagLibrary() {
    try {
      const response = await Promise.race([
        chrome.runtime.sendMessage({ type: 'GET_USER_TAGS' }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('加载标签库超时')), 10000)
        )
      ]);
      const tags = Array.isArray(response) ? response : [];

      const textarea = this.modal?.querySelector('#taglib-textarea');
      if (textarea) {
        textarea.value = tags.join('\n');
        setTimeout(() => textarea.focus(), 50);
      }

    } catch (error) {
      console.error('加载标签库失败:', error);
      window.FlomoUI?.Toast?.error('加载标签库失败');
    }
  }

  /**
   * 显示标签列表
   * @param {Array} tags - 标签数组
   */
  static displayTags(tags) {
    const container = this.modal?.querySelector('#taglib-content');
    if (!container) return;

    if (!tags.length) {
      container.innerHTML = '<div class="taglib-empty">暂无标签，请添加或同步页面标签</div>';
      return;
    }

    const tagsHtml = tags.map((tag, index) => `
      <div class="taglib-item" data-tag="${tag}" data-index="${index}">
        <span class="taglib-tag-name">${tag}</span>
        <div class="taglib-item-actions">
          <button class="taglib-edit-btn" title="编辑">✏️</button>
          <button class="taglib-delete-btn" title="删除">🗑️</button>
        </div>
      </div>
    `).join('');

    container.innerHTML = `<div class="taglib-list">${tagsHtml}</div>`;

    // 绑定编辑和删除事件
    container.querySelectorAll('.taglib-edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = e.target.closest('.taglib-item');
        this.editTag(item);
      });
    });

    container.querySelectorAll('.taglib-delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = e.target.closest('.taglib-item');
        this.deleteTag(item);
      });
    });
  }

  /**
   * 更新统计信息
   * @param {Array} tags - 标签数组
   */
  static updateStats(tags) {
    const totalEl = this.modal?.querySelector('#total-tags');
    const lastUpdatedEl = this.modal?.querySelector('#last-updated');

    if (totalEl) {
      totalEl.textContent = tags.length;
    }

    if (lastUpdatedEl) {
      lastUpdatedEl.textContent = new Date().toLocaleString();
    }
  }

  /**
   * 过滤标签
   * @param {string} query - 搜索关键词
   */
  static filterTags(query) {
    const items = this.modal?.querySelectorAll('.taglib-item');
    if (!items) return;

    const lowerQuery = query.toLowerCase();
    
    items.forEach(item => {
      const tagName = item.dataset.tag.toLowerCase();
      const matches = tagName.includes(lowerQuery);
      item.style.display = matches ? 'flex' : 'none';
    });
  }

  /**
   * 添加单个标签
   */
  static addSingleTag() {
    const input = this.modal?.querySelector('#new-tag-input');
    const categoryInput = this.modal?.querySelector('#new-tag-category');
    
    if (!input) return;

    const tagName = input.value.trim();
    if (!tagName) {
      window.FlomoUI?.Toast?.warning('请输入标签名称');
      return;
    }

    // 这里可以添加分类逻辑
    const category = categoryInput?.value.trim() || '';

    this.addTagToLibrary(tagName, category);
    
    // 清空输入框
    input.value = '';
    if (categoryInput) categoryInput.value = '';
  }

  /**
   * 批量添加标签
   */
  static addBatchTags() {
    const textarea = this.modal?.querySelector('#batch-tags-input');
    if (!textarea) return;

    const text = textarea.value.trim();
    if (!text) {
      window.FlomoUI?.Toast?.warning('请输入要添加的标签');
      return;
    }

    const tags = text.split('\n')
      .map(line => line.trim())
      .filter(Boolean);

    if (tags.length === 0) {
      window.FlomoUI?.Toast?.warning('请输入有效的标签');
      return;
    }

    tags.forEach(tag => this.addTagToLibrary(tag));
    
    // 清空输入框
    textarea.value = '';
    
    window.FlomoUI?.Toast?.success(`已添加 ${tags.length} 个标签`);
  }

  /**
   * 添加标签到库中
   * @param {string} tagName - 标签名称
   * @param {string} category - 分类
   */
  static addTagToLibrary(tagName, category = '') {
    // 这里应该更新内存中的标签库数据
    // 暂时直接重新加载
    setTimeout(() => {
      this.loadTagLibrary();
    }, 100);
    
    console.log('添加标签:', tagName, category ? `(${category})` : '');
  }

  /**
   * 编辑标签
   * @param {HTMLElement} item - 标签项元素
   */
  static editTag(item) {
    const tagName = item.dataset.tag;
    const newName = prompt('编辑标签名称:', tagName);
    
    if (newName && newName.trim() !== tagName) {
      // 这里应该更新标签库
      console.log('编辑标签:', tagName, '->', newName.trim());
      this.loadTagLibrary();
    }
  }

  /**
   * 删除标签
   * @param {HTMLElement} item - 标签项元素
   */
  static deleteTag(item) {
    const tagName = item.dataset.tag;
    const confirmed = confirm(`确认删除标签 "${tagName}" 吗？`);
    
    if (confirmed) {
      // 这里应该从标签库中删除
      console.log('删除标签:', tagName);
      item.remove();
      this.updateStats(this.getCurrentTags());
    }
  }

  /**
   * 获取当前标签列表
   * @returns {Array} 当前标签数组
   */
  static getCurrentTags() {
    const items = this.modal?.querySelectorAll('.taglib-item');
    return items ? Array.from(items).map(item => item.dataset.tag) : [];
  }

  /**
   * 同步页面标签
   */
  static async syncPageTags() {
    try {
      window.FlomoUI?.Toast?.info('正在同步页面标签...');

      const pageTags = window.DOMManager?.extractAllUserTags() || [];

      if (pageTags.length === 0) {
        window.FlomoUI?.Toast?.warning('页面中未找到标签');
        return;
      }

      const textarea = this.modal?.querySelector('#taglib-textarea');
      if (textarea) {
        textarea.value = pageTags.join('\n');
        window.FlomoUI?.Toast?.success(`已同步 ${pageTags.length} 个标签`);
      }

    } catch (error) {
      console.error('同步页面标签失败:', error);
      window.FlomoUI?.Toast?.error('同步失败');
    }
  }

  /**
   * 导入标签库
   */
  static importTagLibrary() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.txt';
    
    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const content = e.target.result;
          let tags = [];
          
          if (file.name.endsWith('.json')) {
            const data = JSON.parse(content);
            tags = Array.isArray(data) ? data : data.tags || [];
          } else {
            tags = content.split('\n').map(line => line.trim()).filter(Boolean);
          }
          
          console.log('导入标签:', tags.length, '个');
          window.FlomoUI?.Toast?.success(`已导入 ${tags.length} 个标签`);
          
          // 重新加载
          this.loadTagLibrary();
          
        } catch (error) {
          console.error('导入失败:', error);
          window.FlomoUI?.Toast?.error('导入失败，请检查文件格式');
        }
      };
      
      reader.readAsText(file);
    });
    
    input.click();
  }

  /**
   * 导出标签库
   */
  static exportTagLibrary() {
    try {
      const tags = this.getCurrentTags();
      const data = {
        tags,
        exportTime: new Date().toISOString(),
        version: '1.0'
      };
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { 
        type: 'application/json' 
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `flomo-taglib-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      
      URL.revokeObjectURL(url);
      window.FlomoUI?.Toast?.success('标签库已导出');
      
    } catch (error) {
      console.error('导出失败:', error);
      window.FlomoUI?.Toast?.error('导出失败');
    }
  }

  /**
   * 保存标签库
   */
  static async saveTagLibrary() {
    try {
      const textarea = this.modal?.querySelector('#taglib-textarea');
      const content = textarea?.value.trim() || '';
      const tags = content ? content.split('\n').map(t => t.trim()).filter(Boolean) : [];

      const response = await Promise.race([
        chrome.runtime.sendMessage({
          type: 'SET_USER_TAGS',
          data: tags
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('保存标签库超时')), 10000)
        )
      ]);

      if (response && !response.error) {
        window.FlomoUI?.Toast?.success(`已保存 ${tags.length} 个标签`);
        this.hide();
      } else {
        throw new Error(response?.error || '保存失败');
      }

    } catch (error) {
      console.error('保存失败:', error);
      window.FlomoUI?.Toast?.error('保存失败: ' + error.message);
    }
  }

  /**
   * 重置标签库
   */
  static resetTagLibrary() {
    const confirmed = confirm('确认重置为默认标签库吗？当前标签库将被清空。');
    if (!confirmed) return;

    try {
      // 这里应该重置为默认标签库
      console.log('重置标签库');
      this.loadTagLibrary();
      window.FlomoUI?.Toast?.success('已重置为默认标签库');
      
    } catch (error) {
      console.error('重置失败:', error);
      window.FlomoUI?.Toast?.error('重置失败');
    }
  }

  /**
   * 销毁弹窗
   */
  static destroy() {
    if (this.modal && this.modal.parentNode) {
      this.modal.parentNode.removeChild(this.modal);
    }
    this.modal = null;
    this.isVisible = false;
    
    // 恢复页面滚动
    document.body.style.overflow = '';
  }
};
