/**
 * 批量操作Tab视图
 * 负责批量添加标签功能的UI和逻辑
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.BatchTabView = class BatchTabView {
  static isInitialized = false;

  /**
   * 初始化批量操作Tab
   * @param {HTMLElement} container - Tab容器元素
   */
  static initialize(container) {
    if (this.isInitialized) return;

    container.innerHTML = this.getTemplate();
    this.setupEventListeners(container);
    this.isInitialized = true;
    
    console.log('批量操作Tab已初始化');
  }

  /**
   * 获取模板
   * @returns {string} HTML模板
   */
  static getTemplate() {
    return `
      <div class="flomo-section">
        <div class="flomo-section-header">
          <h3>📝 选择笔记</h3>
          <div class="flomo-section-actions">
            <span id="flomo-selected-count" class="flomo-count-badge">已选 0</span>
          </div>
        </div>
        <div class="flomo-selection-controls">
          <button class="flomo-button secondary" id="flomo-batch-select-all">全选</button>
          <button class="flomo-button secondary" id="flomo-batch-clear-selection">清空</button>
          <button class="flomo-button secondary" id="flomo-batch-select-visible">选择可见</button>
        </div>
      </div>

      <div class="flomo-section">
        <div class="flomo-section-header">
          <h3>🏷️ 批量添加标签</h3>
          <div class="flomo-section-actions">
            <button class="flomo-button secondary" id="flomo-manage-taglib">管理标签库</button>
          </div>
        </div>
        
        <div class="flomo-batch-input-group">
          <label for="flomo-batch-tags-input">输入标签（空格分隔）:</label>
          <div class="flomo-input-with-actions">
            <input type="text" 
                   id="flomo-batch-tags-input" 
                   class="flomo-input" 
                   placeholder="例如: 工作 学习 思考"
                   autocomplete="off">
            <button class="flomo-button secondary" id="flomo-clear-input">清空</button>
          </div>
          <div class="flomo-input-hint">
            提示：可以从推荐标签中选择，或直接输入新标签
          </div>
        </div>

        <div class="flomo-batch-actions">
          <button class="flomo-button" id="flomo-batch-add-tags" disabled>
            批量添加标签
          </button>
        </div>
      </div>

      <div class="flomo-section" id="flomo-quick-tags-section">
        <div class="flomo-section-header">
          <h3>⚡ 快速标签</h3>
          <div class="flomo-section-actions">
            <button class="flomo-button secondary" id="flomo-refresh-quick-tags">刷新</button>
          </div>
        </div>
        
        <div id="flomo-quick-tags-container" class="flomo-quick-tags-container">
          <!-- 快速标签将动态填充 -->
        </div>
      </div>

      <div class="flomo-section" id="flomo-batch-history-section" style="display: none;">
        <div class="flomo-section-header">
          <h3>📋 操作历史</h3>
          <div class="flomo-section-actions">
            <button class="flomo-button secondary" id="flomo-clear-history">清空历史</button>
          </div>
        </div>
        
        <div id="flomo-batch-history-container" class="flomo-batch-history-container">
          <!-- 操作历史将动态填充 -->
        </div>
      </div>
    `;
  }

  /**
   * 设置事件监听器
   * @param {HTMLElement} container - 容器元素
   */
  static setupEventListeners(container) {
    // 选择控制按钮
    const selectAllBtn = container.querySelector('#flomo-batch-select-all');
    selectAllBtn?.addEventListener('click', () => {
      this.selectAllNotes();
    });

    const clearSelectionBtn = container.querySelector('#flomo-batch-clear-selection');
    clearSelectionBtn?.addEventListener('click', () => {
      this.clearNoteSelection();
    });

    const selectVisibleBtn = container.querySelector('#flomo-batch-select-visible');
    selectVisibleBtn?.addEventListener('click', () => {
      this.selectVisibleNotes();
    });

    // 标签输入框
    const tagsInput = container.querySelector('#flomo-batch-tags-input');
    tagsInput?.addEventListener('input', () => {
      this.updateBatchButtonState();
    });

    tagsInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.handleBatchAddTags();
      }
    });

    // 清空输入按钮
    const clearInputBtn = container.querySelector('#flomo-clear-input');
    clearInputBtn?.addEventListener('click', () => {
      if (tagsInput) {
        tagsInput.value = '';
        this.updateBatchButtonState();
      }
    });

    // 批量添加按钮
    const batchAddBtn = container.querySelector('#flomo-batch-add-tags');
    batchAddBtn?.addEventListener('click', () => {
      this.handleBatchAddTags();
    });

    // 管理标签库按钮
    const manageTaglibBtn = container.querySelector('#flomo-manage-taglib');
    manageTaglibBtn?.addEventListener('click', () => {
      this.showTagLibModal();
    });

    // 刷新快速标签按钮
    const refreshQuickTagsBtn = container.querySelector('#flomo-refresh-quick-tags');
    refreshQuickTagsBtn?.addEventListener('click', () => {
      this.loadQuickTags();
    });

    // 清空历史按钮
    const clearHistoryBtn = container.querySelector('#flomo-clear-history');
    clearHistoryBtn?.addEventListener('click', () => {
      this.clearBatchHistory();
    });

    // 监听笔记选择变化
    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('flomo-note-checkbox')) {
        this.updateSelectionCount();
        this.updateBatchButtonState();
      }
    });

    // 初始化快速标签
    this.loadQuickTags();
  }

  /**
   * 全选笔记
   */
  static selectAllNotes() {
    const checkboxes = document.querySelectorAll('.flomo-note-checkbox');
    checkboxes.forEach(checkbox => {
      checkbox.checked = true;
    });
    this.updateSelectionCount();
    this.updateBatchButtonState();
  }

  /**
   * 清空笔记选择
   */
  static clearNoteSelection() {
    const checkboxes = document.querySelectorAll('.flomo-note-checkbox');
    checkboxes.forEach(checkbox => {
      checkbox.checked = false;
    });
    this.updateSelectionCount();
    this.updateBatchButtonState();
  }

  /**
   * 选择可见笔记
   */
  static selectVisibleNotes() {
    const visibleCheckboxes = Array.from(document.querySelectorAll('.flomo-note-checkbox'))
      .filter(checkbox => {
        const rect = checkbox.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= window.innerHeight;
      });

    visibleCheckboxes.forEach(checkbox => {
      checkbox.checked = true;
    });
    
    this.updateSelectionCount();
    this.updateBatchButtonState();
  }

  /**
   * 更新选择计数
   */
  static updateSelectionCount() {
    const selectedCheckboxes = document.querySelectorAll('.flomo-note-checkbox:checked');
    const count = selectedCheckboxes.length;

    const countEl = document.querySelector('#flomo-selected-count');
    if (countEl) {
      countEl.textContent = `已选 ${count}`;
    }

    // 更新面板中的选中计数
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.updateSelectedCount(count);
    }
  }

  /**
   * 更新批量添加按钮状态
   */
  static updateBatchButtonState() {
    const selectedCount = document.querySelectorAll('.flomo-note-checkbox:checked').length;
    const tagsInput = document.querySelector('#flomo-batch-tags-input');
    const batchAddBtn = document.querySelector('#flomo-batch-add-tags');

    if (batchAddBtn) {
      const hasSelection = selectedCount > 0;
      const hasTags = tagsInput && tagsInput.value.trim().length > 0;
      
      batchAddBtn.disabled = !hasSelection || !hasTags;
      batchAddBtn.textContent = hasSelection ? 
        `批量添加标签 (${selectedCount})` : 
        '批量添加标签';
    }
  }

  /**
   * 处理批量添加标签
   */
  static async handleBatchAddTags() {
    const selectedNotes = this.getSelectedNotes();
    if (selectedNotes.length === 0) {
      window.FlomoUI?.Toast?.warning('请先选择要添加标签的笔记');
      return;
    }

    const tagsInput = document.querySelector('#flomo-batch-tags-input');
    const tagsText = tagsInput?.value?.trim();
    
    if (!tagsText) {
      window.FlomoUI?.Toast?.warning('请输入要添加的标签');
      return;
    }

    const tags = tagsText.split(/\s+/).filter(Boolean);
    if (tags.length === 0) {
      window.FlomoUI?.Toast?.warning('请输入有效的标签');
      return;
    }

    // 显示进度
    window.FlomoUI?.ProgressIndicator?.show(
      '批量添加标签...',
      `目标标签: ${tags.join('、')}；笔记数: ${selectedNotes.length}`
    );

    try {
      const noteElements = selectedNotes.map(note => note.element);
      let completed = 0;

      const onProgress = ({ completed: c, total, successCount, failedCount }) => {
        completed = c;
        const percentage = Math.round((completed / total) * 100);
        window.FlomoUI?.ProgressIndicator?.update(
          percentage,
          `添加中... (${completed}/${total})`,
          `成功: ${successCount}, 失败: ${failedCount}`
        );
      };

      const result = await window.FlomoDOM?.BatchProcessor?.batchAddTags(
        noteElements,
        tags,
        { progressCallback: onProgress }
      );

      window.FlomoUI?.ProgressIndicator?.showSuccess(
        `完成：成功 ${result.success.length}，失败 ${result.failed.length}`,
        2000
      );

      // 记录到历史
      this.addToHistory({
        timestamp: new Date(),
        tags,
        noteCount: selectedNotes.length,
        successCount: result.success.length,
        failedCount: result.failed.length
      });

      // 清空输入框
      if (tagsInput) {
        tagsInput.value = '';
      }
      this.updateBatchButtonState();

    } catch (error) {
      console.error('批量添加标签失败:', error);
      window.FlomoUI?.ProgressIndicator?.showError(
        '批量添加失败',
        error.message,
        3000
      );
    }
  }

  /**
   * 获取选中的笔记
   * @returns {Array} 选中的笔记数组
   */
  static getSelectedNotes() {
    const selectedCheckboxes = document.querySelectorAll('.flomo-note-checkbox:checked');
    const allNotes = window.FlomoDOM?.NotesCollector?.getAllNotes() || [];
    
    return Array.from(selectedCheckboxes).map(checkbox => {
      const index = parseInt(checkbox.dataset.index);
      return allNotes[index];
    }).filter(Boolean);
  }

  /**
   * 加载快速标签
   */
  static async loadQuickTags() {
    const container = document.querySelector('#flomo-quick-tags-container');
    if (!container) return;

    try {
      // 获取用户标签库
      let tags = [];
      try {
        const response = await chrome.runtime.sendMessage({ type: 'GET_USER_TAGS' });
        if (Array.isArray(response)) {
          tags = response.slice(0, 20); // 取前20个
        }
      } catch (e) {
        console.warn('获取用户标签库失败:', e);
      }

      // 如果没有用户标签库，从页面提取常用标签
      if (!tags.length) {
        const allTags = window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount() || [];
        tags = allTags.slice(0, 20).map(item => item.name);
      }

      if (!tags.length) {
        container.innerHTML = '<div class="flomo-empty-state"><p>暂无快速标签</p></div>';
        return;
      }

      const tagsHtml = tags.map(tag => `
        <button class="flomo-quick-tag" data-tag="${tag}">
          ${tag}
        </button>
      `).join('');

      container.innerHTML = tagsHtml;

      // 绑定点击事件
      container.querySelectorAll('.flomo-quick-tag').forEach(btn => {
        btn.addEventListener('click', () => {
          this.addQuickTag(btn.dataset.tag);
        });
      });

    } catch (error) {
      console.error('加载快速标签失败:', error);
      container.innerHTML = '<div class="flomo-error-state"><p>加载失败</p></div>';
    }
  }

  /**
   * 添加快速标签到输入框
   * @param {string} tag - 标签名
   */
  static addQuickTag(tag) {
    const tagsInput = document.querySelector('#flomo-batch-tags-input');
    if (!tagsInput) return;

    const currentTags = tagsInput.value.trim().split(/\s+/).filter(Boolean);
    if (!currentTags.includes(tag)) {
      currentTags.push(tag);
      tagsInput.value = currentTags.join(' ');
      this.updateBatchButtonState();
    }
  }

  /**
   * 显示标签库管理弹窗
   */
  static showTagLibModal() {
    // 这里可以调用 TagLibModal 组件
    if (window.FlomoUI?.TagLibModal) {
      window.FlomoUI.TagLibModal.show();
    } else {
      // 简化版本：直接跳转到推荐Tab的标签库管理
      window.FlomoUI?.Toast?.info('请在智能推荐Tab中管理标签库');
    }
  }

  /**
   * 添加到操作历史
   * @param {Object} record - 历史记录
   */
  static addToHistory(record) {
    try {
      const history = this.getBatchHistory();
      history.unshift(record);
      
      // 只保留最近20条记录
      const trimmed = history.slice(0, 20);
      localStorage.setItem('flomo-batch-history', JSON.stringify(trimmed));
      
      this.updateHistoryDisplay();
      this.showHistorySection();

    } catch (error) {
      console.warn('保存历史记录失败:', error);
    }
  }

  /**
   * 获取批量操作历史
   * @returns {Array} 历史记录数组
   */
  static getBatchHistory() {
    try {
      const stored = localStorage.getItem('flomo-batch-history');
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.warn('读取历史记录失败:', error);
      return [];
    }
  }

  /**
   * 更新历史显示
   */
  static updateHistoryDisplay() {
    const container = document.querySelector('#flomo-batch-history-container');
    if (!container) return;

    const history = this.getBatchHistory();
    
    if (!history.length) {
      container.innerHTML = '<div class="flomo-empty-state"><p>暂无操作历史</p></div>';
      return;
    }

    const historyHtml = history.map((record, index) => `
      <div class="flomo-history-item">
        <div class="flomo-history-header">
          <span class="flomo-history-time">${new Date(record.timestamp).toLocaleString()}</span>
          <span class="flomo-history-result ${record.failedCount > 0 ? 'partial' : 'success'}">
            ${record.successCount}/${record.noteCount}
          </span>
        </div>
        <div class="flomo-history-tags">
          ${record.tags.map(tag => `<span class="flomo-history-tag">${tag}</span>`).join('')}
        </div>
      </div>
    `).join('');

    container.innerHTML = historyHtml;
  }

  /**
   * 显示历史区域
   */
  static showHistorySection() {
    const section = document.querySelector('#flomo-batch-history-section');
    if (section) {
      section.style.display = 'block';
    }
  }

  /**
   * 清空批量操作历史
   */
  static clearBatchHistory() {
    try {
      const confirmed = confirm('确认清空操作历史吗？');
      if (!confirmed) return;

      localStorage.removeItem('flomo-batch-history');
      this.updateHistoryDisplay();
      window.FlomoUI?.Toast?.success('历史记录已清空');

    } catch (error) {
      console.error('清空历史失败:', error);
      window.FlomoUI?.Toast?.error('清空历史失败');
    }
  }
};
