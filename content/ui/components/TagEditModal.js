/**
 * 标签编辑模态框
 * 提供标签的创建和编辑功能
 */

class TagEditModal {
  constructor() {
    this.isVisible = false;
    this.currentTag = null;
    this.resolve = null;
  }

  /**
   * 显示模态框
   * @param {Object} tag - 要编辑的标签（为空则创建新标签）
   * @returns {Promise} 返回编辑结果
   */
  show(tag = null) {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.currentTag = tag;
      this.render();
      this.isVisible = true;
    });
  }

  /**
   * 隐藏模态框
   */
  hide() {
    const modal = document.getElementById('tag-edit-modal');
    if (modal) {
      modal.remove();
    }
    this.isVisible = false;
  }

  /**
   * 渲染模态框
   */
  render() {
    const isEdit = !!this.currentTag;
    const tag = this.currentTag || {};
    
    const modalHtml = `
      <div id="tag-edit-modal" class="flomo-modal-overlay visible">
        <div class="flomo-modal-dialog tag-edit-dialog">
          <div class="modal-header">
            <h3>${isEdit ? '编辑标签' : '创建标签'}</h3>
            <button class="modal-close" onclick="window.tagEditModal.cancel()">×</button>
          </div>

          <div class="modal-body">
            <form id="tag-edit-form" onsubmit="window.tagEditModal.submit(event)">
              <!-- 基本信息 -->
              <div class="form-section">
                <h4>基本信息</h4>
                
                <div class="form-group">
                  <label for="tag-name">标签名称 *</label>
                  <input type="text" 
                         id="tag-name" 
                         name="name" 
                         value="${tag.name || ''}" 
                         placeholder="输入标签名称"
                         required
                         maxlength="50">
                  <div class="field-hint">标签的显示名称，建议简洁明了</div>
                </div>
                
                <div class="form-group">
                  <label for="tag-category">分类</label>
                  <select id="tag-category" name="category">
                    ${this.renderCategoryOptions(tag.category)}
                  </select>
                </div>
                
                <div class="form-group">
                  <label for="tag-color">标签颜色</label>
                  <div class="color-picker">
                    <input type="color" 
                           id="tag-color" 
                           name="color" 
                           value="${tag.color || '#30CF79'}">
                    <div class="color-presets">
                      ${this.renderColorPresets(tag.color)}
                    </div>
                  </div>
                </div>
              </div>
              
              <!-- 描述和注释 -->
              <div class="form-section">
                <h4>描述和注释</h4>
                
                <div class="form-group">
                  <label for="tag-description">标签描述</label>
                  <textarea id="tag-description" 
                            name="description" 
                            placeholder="详细描述这个标签的含义和用途，帮助AI更好地理解..."
                            maxlength="500"
                            rows="4">${tag.description || ''}</textarea>
                  <div class="field-hint">
                    <span>详细的描述有助于AI更准确地推荐标签</span>
                    <span class="char-count">
                      <span id="desc-count">${(tag.description || '').length}</span>/500
                    </span>
                  </div>
                </div>
                
                <div class="form-group">
                  <label for="tag-keywords">关键词</label>
                  <input type="text" 
                         id="tag-keywords" 
                         name="keywords" 
                         value="${(tag.keywords || []).join(', ')}" 
                         placeholder="相关关键词，用逗号分隔">
                  <div class="field-hint">添加相关关键词，提高标签匹配准确性</div>
                </div>
                
                <div class="form-group">
                  <label for="tag-aliases">别名</label>
                  <input type="text" 
                         id="tag-aliases" 
                         name="aliases" 
                         value="${(tag.aliases || []).join(', ')}" 
                         placeholder="标签别名，用逗号分隔">
                  <div class="field-hint">设置标签的其他叫法，增强搜索匹配</div>
                </div>
              </div>
              
              <!-- 高级选项 -->
              <div class="form-section">
                <h4>高级选项</h4>
                
                <div class="form-group checkbox-group">
                  <label class="checkbox-label">
                    <input type="checkbox" 
                           id="tag-favorite" 
                           name="is_favorite" 
                           ${tag.is_favorite ? 'checked' : ''}>
                    <span class="checkbox-text">⭐ 设为收藏标签</span>
                  </label>
                </div>
                
                ${isEdit ? `
                <div class="form-group">
                  <label>使用统计</label>
                  <div class="usage-stats">
                    <span>使用次数: ${tag.usage_count || 0}</span>
                    <span>创建时间: ${this.formatDate(tag.created_at)}</span>
                    ${tag.updated_at ? `<span>更新时间: ${this.formatDate(tag.updated_at)}</span>` : ''}
                  </div>
                </div>
                ` : ''}
              </div>
            </form>
          </div>
          
          <div class="modal-footer">
            <button type="button" class="flomo-btn secondary" onclick="window.tagEditModal.cancel()">
              取消
            </button>
            <button type="submit" form="tag-edit-form" class="flomo-btn primary">
              ${isEdit ? '保存更改' : '创建标签'}
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // 绑定事件
    this.bindEvents();
    
    // 聚焦到名称输入框
    setTimeout(() => {
      document.getElementById('tag-name').focus();
    }, 100);
  }

  /**
   * 渲染分类选项
   */
  renderCategoryOptions(selectedCategory) {
    const categories = window.tagLibManager?.library?.categories || [
      { id: 'default', name: '默认分类', icon: '📝' }
    ];
    return categories.map(cat =>
      `<option value="${cat.id}" ${selectedCategory === cat.id ? 'selected' : ''}>
        ${cat.icon} ${cat.name}
      </option>`
    ).join('');
  }

  /**
   * 渲染颜色预设
   */
  renderColorPresets(selectedColor) {
    const colors = [
      '#30CF79', '#FF6B6B', '#4ECDC4', '#45B7D1', 
      '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8',
      '#F7DC6F', '#BB8FCE', '#85C1E9', '#F8C471'
    ];
    
    return colors.map(color =>
      `<div class="color-preset ${selectedColor === color ? 'selected' : ''}"
            style="background: ${color}"
            onclick="window.tagEditModal.selectColor('${color}')">
      </div>`
    ).join('');
  }

  /**
   * 绑定事件
   */
  bindEvents() {
    // 字符计数
    const descTextarea = document.getElementById('tag-description');
    const countSpan = document.getElementById('desc-count');
    
    descTextarea.addEventListener('input', () => {
      countSpan.textContent = descTextarea.value.length;
    });
    
    // ESC键关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isVisible) {
        this.cancel();
      }
    });
    
    // 点击背景关闭
    document.getElementById('tag-edit-modal').addEventListener('click', (e) => {
      if (e.target.id === 'tag-edit-modal') {
        this.cancel();
      }
    });
  }

  /**
   * 选择颜色
   */
  selectColor(color) {
    document.getElementById('tag-color').value = color;
    
    // 更新预设选中状态
    document.querySelectorAll('.color-preset').forEach(preset => {
      preset.classList.remove('selected');
    });
    document.querySelector(`[onclick="window.tagEditModal.selectColor('${color}')"]`).classList.add('selected');
  }

  /**
   * 提交表单
   */
  submit(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const data = {
      name: formData.get('name').trim(),
      description: formData.get('description').trim(),
      category: formData.get('category'),
      color: formData.get('color'),
      keywords: formData.get('keywords').split(',').map(k => k.trim()).filter(Boolean),
      aliases: formData.get('aliases').split(',').map(a => a.trim()).filter(Boolean),
      is_favorite: formData.has('is_favorite')
    };
    
    // 验证数据
    const validation = window.FlomoData.TagLibrarySchema.validateTag(data);
    if (!validation.valid) {
      window.FlomoUI?.Toast?.error(validation.errors[0]);
      return;
    }
    
    // 检查重名
    if (this.checkDuplicateName(data.name)) {
      window.FlomoUI?.Toast?.error('标签名称已存在');
      return;
    }
    
    this.hide();
    this.resolve(data);
  }

  /**
   * 取消编辑
   */
  cancel() {
    this.hide();
    this.resolve(null);
  }

  /**
   * 检查重名
   */
  checkDuplicateName(name) {
    const tags = window.tagLibManager?.library?.tags || [];
    return tags.some(tag => 
      tag.name === name && 
      (!this.currentTag || tag.id !== this.currentTag.id)
    );
  }

  /**
   * 格式化日期
   */
  formatDate(date) {
    if (!date) return '';
    return new Date(date).toLocaleString('zh-CN');
  }
}

// 创建全局实例
window.tagEditModal = new TagEditModal();

// 导出到全局命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.TagEditModal = TagEditModal;

console.log('TagEditModal 已加载');
