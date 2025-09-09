/**
 * 导入导出模态框
 * 提供标签库的导入导出功能
 */

class ImportExportModal {
  constructor() {
    this.isVisible = false;
    this.library = null;
  }

  /**
   * 显示模态框
   * @param {Object} library - 当前标签库
   */
  show(library) {
    this.library = library;
    this.render();
    this.isVisible = true;
  }

  /**
   * 隐藏模态框
   */
  hide() {
    const modal = document.getElementById('import-export-modal');
    if (modal) {
      modal.remove();
    }
    this.isVisible = false;
  }

  /**
   * 渲染模态框
   */
  render() {
    const modalHtml = `
      <div id="import-export-modal" class="flomo-modal-overlay visible">
        <div class="flomo-modal-dialog import-export-dialog">
          <div class="modal-header">
            <h3>📁 导入导出标签库</h3>
            <button class="modal-close" onclick="window.importExportModal.hide()">×</button>
          </div>
          
          <div class="modal-body">
            <div class="ie-tabs">
              <button class="ie-tab active" onclick="window.importExportModal.switchTab('export')">
                📤 导出
              </button>
              <button class="ie-tab" onclick="window.importExportModal.switchTab('import')">
                📥 导入
              </button>
            </div>
            
            <div id="export-panel" class="ie-panel active">
              ${this.renderExportPanel()}
            </div>
            
            <div id="import-panel" class="ie-panel">
              ${this.renderImportPanel()}
            </div>
          </div>
          
          <div class="modal-footer">
            <button type="button" class="flomo-btn secondary" onclick="window.importExportModal.hide()">
              关闭
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    this.bindEvents();
  }

  /**
   * 渲染导出面板
   */
  renderExportPanel() {
    const stats = this.library.statistics;
    
    return `
      <div class="export-content">
        <div class="export-info">
          <h4>当前标签库信息</h4>
          <div class="library-stats">
            <div class="stat-item">
              <span class="stat-label">标签总数:</span>
              <span class="stat-value">${stats.total_tags}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">分类数量:</span>
              <span class="stat-value">${stats.total_categories}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">最后更新:</span>
              <span class="stat-value">${this.formatDate(stats.last_updated)}</span>
            </div>
          </div>
        </div>
        
        <div class="export-options">
          <h4>导出选项</h4>
          
          <div class="option-group">
            <label class="checkbox-label">
              <input type="checkbox" id="export-tags" checked>
              <span class="checkbox-text">导出标签数据</span>
            </label>
            <div class="option-desc">包含标签名称、描述、分类等完整信息</div>
          </div>
          
          <div class="option-group">
            <label class="checkbox-label">
              <input type="checkbox" id="export-categories" checked>
              <span class="checkbox-text">导出分类数据</span>
            </label>
            <div class="option-desc">包含自定义分类的设置信息</div>
          </div>
          
          <div class="option-group">
            <label class="checkbox-label">
              <input type="checkbox" id="export-settings">
              <span class="checkbox-text">导出设置信息</span>
            </label>
            <div class="option-desc">包含个人偏好和配置信息</div>
          </div>
        </div>
        
        <div class="export-formats">
          <h4>导出格式</h4>
          
          <div class="format-options">
            <label class="radio-label">
              <input type="radio" name="export-format" value="json" checked>
              <span class="radio-text">JSON格式 (推荐)</span>
              <div class="format-desc">完整的数据结构，支持重新导入</div>
            </label>
            
            <label class="radio-label">
              <input type="radio" name="export-format" value="csv">
              <span class="radio-text">CSV格式</span>
              <div class="format-desc">表格格式，便于在Excel中查看编辑</div>
            </label>
            
            <label class="radio-label">
              <input type="radio" name="export-format" value="txt">
              <span class="radio-text">纯文本格式</span>
              <div class="format-desc">简单的标签列表，一行一个</div>
            </label>
          </div>
        </div>
        
        <div class="export-actions">
          <button class="flomo-btn primary" onclick="window.importExportModal.exportLibrary()">
            <span class="btn-icon">📤</span>
            导出标签库
          </button>
        </div>
      </div>
    `;
  }

  /**
   * 渲染导入面板
   */
  renderImportPanel() {
    return `
      <div class="import-content">
        <div class="import-methods">
          <div class="import-method">
            <h4>📁 从文件导入</h4>
            <p>支持JSON、CSV、TXT格式的标签库文件</p>
            
            <div class="file-upload">
              <input type="file"
                     id="import-file"
                     accept=".json,.csv,.txt"
                     onchange="window.importExportModal.handleFileSelect(event)">
              <label for="import-file" class="file-upload-label">
                <span class="upload-icon">📁</span>
                <span class="upload-text">选择文件</span>
              </label>
            </div>
            
            <div id="file-info" class="file-info" style="display: none;">
              <div class="file-details">
                <span class="file-name"></span>
                <span class="file-size"></span>
              </div>
              <button class="flomo-btn primary" onclick="window.importExportModal.importFromFile()">
                导入文件
              </button>
            </div>
          </div>
          
          <div class="import-method">
            <h4>📝 从文本导入</h4>
            <p>粘贴标签文本，一行一个标签</p>
            
            <textarea id="import-text" 
                      placeholder="工作&#10;学习&#10;思考&#10;生活&#10;..."
                      rows="8"></textarea>
            
            <div class="import-options">
              <label class="checkbox-label">
                <input type="checkbox" id="auto-categorize" checked>
                <span class="checkbox-text">自动分类</span>
              </label>
              <div class="option-desc">根据标签内容自动分配到合适的分类</div>
            </div>
            
            <button class="flomo-btn primary" onclick="window.importExportModal.importFromText()">
              <span class="btn-icon">📝</span>
              导入文本
            </button>
          </div>
          
          <div class="import-method">
            <h4>🔄 从flomo同步</h4>
            <p>从当前flomo页面抓取所有标签</p>
            
            <div class="sync-options">
              <label class="checkbox-label">
                <input type="checkbox" id="merge-existing" checked>
                <span class="checkbox-text">合并现有标签</span>
              </label>
              <div class="option-desc">保留现有标签，只添加新的标签</div>
            </div>
            
            <button class="flomo-btn primary" onclick="window.importExportModal.syncFromFlomo()">
              <span class="btn-icon">🔄</span>
              同步标签
            </button>
          </div>
        </div>
        
        <div class="import-preview" id="import-preview" style="display: none;">
          <h4>导入预览</h4>
          <div class="preview-content">
            <div class="preview-stats">
              <span id="preview-count">0</span> 个标签待导入
            </div>
            <div class="preview-list" id="preview-list">
              <!-- 预览列表 -->
            </div>
          </div>
          
          <div class="preview-actions">
            <button class="flomo-btn secondary" onclick="window.importExportModal.cancelImport()">
              取消
            </button>
            <button class="flomo-btn primary" onclick="window.importExportModal.confirmImport()">
              确认导入
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 绑定事件
   */
  bindEvents() {
    // ESC键关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isVisible) {
        this.hide();
      }
    });
    
    // 点击背景关闭
    document.getElementById('import-export-modal').addEventListener('click', (e) => {
      if (e.target.id === 'import-export-modal') {
        this.hide();
      }
    });
  }

  /**
   * 切换标签页
   */
  switchTab(tab) {
    // 更新标签页状态
    document.querySelectorAll('.ie-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`[onclick="window.importExportModal.switchTab('${tab}')"]`).classList.add('active');

    // 更新面板状态
    document.querySelectorAll('.ie-panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`${tab}-panel`).classList.add('active');
  }

  /**
   * 导出标签库
   */
  async exportLibrary() {
    try {
      const format = document.querySelector('input[name="export-format"]:checked').value;
      const includeTags = document.getElementById('export-tags').checked;
      const includeCategories = document.getElementById('export-categories').checked;
      const includeSettings = document.getElementById('export-settings').checked;
      
      let data, filename, mimeType;
      
      switch (format) {
        case 'json':
          data = this.exportToJSON(includeTags, includeCategories, includeSettings);
          filename = `flomo-tags-${this.getDateString()}.json`;
          mimeType = 'application/json';
          break;
          
        case 'csv':
          data = this.exportToCSV(includeTags);
          filename = `flomo-tags-${this.getDateString()}.csv`;
          mimeType = 'text/csv';
          break;
          
        case 'txt':
          data = this.exportToTXT(includeTags);
          filename = `flomo-tags-${this.getDateString()}.txt`;
          mimeType = 'text/plain';
          break;
      }
      
      this.downloadFile(data, filename, mimeType);
      window.FlomoUI?.Toast?.success('标签库导出成功');
      
    } catch (error) {
      console.error('导出失败:', error);
      window.FlomoUI?.Toast?.error('导出失败: ' + error.message);
    }
  }

  /**
   * 导出为JSON格式
   */
  exportToJSON(includeTags, includeCategories, includeSettings) {
    const exportData = {
      version: this.library.version,
      exported_at: new Date(),
      exported_by: 'FlomoScript'
    };
    
    if (includeTags) {
      exportData.tags = this.library.tags;
    }
    
    if (includeCategories) {
      exportData.categories = this.library.categories;
    }
    
    if (includeSettings) {
      exportData.settings = this.library.settings;
    }
    
    return JSON.stringify(exportData, null, 2);
  }

  /**
   * 导出为CSV格式
   */
  exportToCSV(includeTags) {
    if (!includeTags) return '';
    
    const headers = ['名称', '描述', '分类', '关键词', '别名', '使用次数', '收藏', '创建时间'];
    const rows = [headers];
    
    this.library.tags.forEach(tag => {
      const category = this.library.categories.find(c => c.id === tag.category);
      rows.push([
        tag.name,
        tag.description,
        category?.name || '',
        tag.keywords.join(';'),
        tag.aliases.join(';'),
        tag.usage_count,
        tag.is_favorite ? '是' : '否',
        this.formatDate(tag.created_at)
      ]);
    });
    
    return rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
  }

  /**
   * 导出为TXT格式
   */
  exportToTXT(includeTags) {
    if (!includeTags) return '';
    
    return this.library.tags
      .map(tag => tag.name)
      .sort()
      .join('\n');
  }

  /**
   * 下载文件
   */
  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    URL.revokeObjectURL(url);
  }

  /**
   * 获取日期字符串
   */
  getDateString() {
    return new Date().toISOString().split('T')[0];
  }

  /**
   * 格式化日期
   */
  formatDate(date) {
    if (!date) return '';
    return new Date(date).toLocaleString('zh-CN');
  }

  // ==================== 导入功能 ====================

  /**
   * 处理文件选择
   */
  handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    const fileInfo = document.getElementById('file-info');
    const fileName = fileInfo.querySelector('.file-name');
    const fileSize = fileInfo.querySelector('.file-size');

    fileName.textContent = file.name;
    fileSize.textContent = this.formatFileSize(file.size);
    fileInfo.style.display = 'block';
  }

  /**
   * 从文件导入
   */
  async importFromFile() {
    const fileInput = document.getElementById('import-file');
    const file = fileInput.files[0];
    if (!file) return;

    try {
      const content = await this.readFile(file);
      const extension = file.name.split('.').pop().toLowerCase();

      let tags = [];
      switch (extension) {
        case 'json':
          tags = this.parseJSONFile(content);
          break;
        case 'csv':
          tags = this.parseCSVFile(content);
          break;
        case 'txt':
          tags = this.parseTXTFile(content);
          break;
        default:
          throw new Error('不支持的文件格式');
      }

      this.showImportPreview(tags);

    } catch (error) {
      console.error('文件导入失败:', error);
      window.FlomoUI?.Toast?.error('文件导入失败: ' + error.message);
    }
  }

  /**
   * 从文本导入
   */
  importFromText() {
    const textArea = document.getElementById('import-text');
    const content = textArea.value.trim();

    if (!content) {
      window.FlomoUI?.Toast?.warning('请输入要导入的标签文本');
      return;
    }

    const tags = this.parseTXTFile(content);
    const autoCategorize = document.getElementById('auto-categorize').checked;

    if (autoCategorize) {
      tags.forEach(tag => {
        tag.category = this.guessCategory(tag.name);
      });
    }

    this.showImportPreview(tags);
  }

  /**
   * 从flomo同步
   */
  async syncFromFlomo() {
    try {
      // 🔧 同步前自动清理标签缓存，确保获取最新数据
      console.log('[ImportExportModal] 清理标签缓存以确保数据最新...');
      try {
        if (window.FlomoDOM?.NoteExtractor?.clearAllTagCaches) {
          await window.FlomoDOM.NoteExtractor.clearAllTagCaches();
          console.log('[ImportExportModal] 标签缓存清理完成');
        }
      } catch (cacheError) {
        console.warn('[ImportExportModal] 缓存清理失败，继续同步:', cacheError);
      }

      const flomoTags = window.DOMManager?.extractAllUserTags() || [];
      if (flomoTags.length === 0) {
        window.FlomoUI?.Toast?.warning('当前页面未找到标签');
        return;
      }

      const mergeExisting = document.getElementById('merge-existing').checked;
      const tags = flomoTags.map(name => ({
        name,
        description: '从flomo同步的标签',
        category: this.guessCategory(name),
        keywords: [],
        aliases: [],
        is_favorite: false
      }));

      if (mergeExisting) {
        // 过滤掉已存在的标签
        const existingNames = new Set(this.library.tags.map(t => t.name));
        const newTags = tags.filter(tag => !existingNames.has(tag.name));
        this.showImportPreview(newTags);
      } else {
        this.showImportPreview(tags);
      }

    } catch (error) {
      console.error('同步失败:', error);
      window.FlomoUI?.Toast?.error('同步失败: ' + error.message);
    }
  }

  /**
   * 显示导入预览
   */
  showImportPreview(tags) {
    this.pendingImportTags = tags;

    const preview = document.getElementById('import-preview');
    const countSpan = document.getElementById('preview-count');
    const listDiv = document.getElementById('preview-list');

    countSpan.textContent = tags.length;

    if (tags.length === 0) {
      listDiv.innerHTML = '<div class="no-tags">没有新标签需要导入</div>';
    } else {
      listDiv.innerHTML = tags.slice(0, 10).map(tag =>
        `<div class="preview-tag">
          <span class="tag-name">${tag.name}</span>
          <span class="tag-category">${this.getCategoryName(tag.category)}</span>
        </div>`
      ).join('') + (tags.length > 10 ? `<div class="more-tags">还有 ${tags.length - 10} 个标签...</div>` : '');
    }

    preview.style.display = 'block';
  }

  /**
   * 确认导入
   */
  async confirmImport() {
    if (!this.pendingImportTags || this.pendingImportTags.length === 0) {
      return;
    }

    try {
      let addedCount = 0;

      this.pendingImportTags.forEach(tagData => {
        const existing = this.library.tags.find(t => t.name === tagData.name);
        if (!existing) {
          const newTag = window.FlomoData.TagLibrarySchema.createTag(tagData);
          this.library.tags.push(newTag);
          addedCount++;
        }
      });

      await window.tagLibManager.saveLibrary();
      window.tagLibManager.refreshContent();

      this.hide();
      window.FlomoUI?.Toast?.success(`导入完成，新增 ${addedCount} 个标签`);

    } catch (error) {
      console.error('导入失败:', error);
      window.FlomoUI?.Toast?.error('导入失败: ' + error.message);
    }
  }

  /**
   * 取消导入
   */
  cancelImport() {
    this.pendingImportTags = null;
    document.getElementById('import-preview').style.display = 'none';
  }

  /**
   * 读取文件内容
   */
  readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = e => reject(new Error('文件读取失败'));
      reader.readAsText(file, 'utf-8');
    });
  }

  /**
   * 解析JSON文件
   */
  parseJSONFile(content) {
    try {
      const data = JSON.parse(content);
      return data.tags || [];
    } catch (error) {
      throw new Error('JSON格式错误');
    }
  }

  /**
   * 解析CSV文件
   */
  parseCSVFile(content) {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
    const nameIndex = headers.findIndex(h => h.includes('名称') || h.toLowerCase().includes('name'));

    if (nameIndex === -1) {
      throw new Error('CSV文件缺少标签名称列');
    }

    return lines.slice(1).map(line => {
      const values = line.split(',').map(v => v.replace(/"/g, '').trim());
      return {
        name: values[nameIndex] || '',
        description: values[1] || '',
        category: 'default',
        keywords: [],
        aliases: [],
        is_favorite: false
      };
    }).filter(tag => tag.name);
  }

  /**
   * 解析TXT文件
   */
  parseTXTFile(content) {
    return content.split('\n')
      .map(line => line.trim())
      .filter(line => line)
      .map(name => ({
        name,
        description: '',
        category: 'default',
        keywords: [],
        aliases: [],
        is_favorite: false
      }));
  }

  /**
   * 猜测标签分类
   */
  guessCategory(tagName) {
    const workKeywords = ['工作', '项目', '会议', '任务', '计划', '管理', '业务'];
    const studyKeywords = ['学习', '读书', '笔记', '知识', '技能', '课程', '研究'];
    const lifeKeywords = ['生活', '健康', '运动', '旅行', '美食', '家庭', '朋友'];

    const name = tagName.toLowerCase();

    if (workKeywords.some(keyword => name.includes(keyword))) {
      return 'work';
    } else if (studyKeywords.some(keyword => name.includes(keyword))) {
      return 'study';
    } else if (lifeKeywords.some(keyword => name.includes(keyword))) {
      return 'life';
    }

    return 'default';
  }

  /**
   * 获取分类名称
   */
  getCategoryName(categoryId) {
    const category = this.library.categories.find(c => c.id === categoryId);
    return category ? `${category.icon} ${category.name}` : '默认分类';
  }

  /**
   * 格式化文件大小
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// 创建全局实例
window.importExportModal = new ImportExportModal();

// 导出到全局命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.ImportExportModal = ImportExportModal;

console.log('ImportExportModal 已加载');
