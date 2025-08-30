/**
 * 标签库数据结构定义
 * 新一代标签管理系统的核心数据模型
 */

/**
 * 标签对象结构
 * @typedef {Object} TagItem
 * @property {string} id - 唯一标识符
 * @property {string} name - 标签名称
 * @property {string} description - 标签注释/描述
 * @property {string} category - 标签分类
 * @property {string[]} keywords - 关键词列表
 * @property {string[]} aliases - 别名列表
 * @property {number} usage_count - 使用次数
 * @property {string} color - 标签颜色
 * @property {Date} created_at - 创建时间
 * @property {Date} updated_at - 更新时间
 * @property {boolean} is_system - 是否为系统标签
 * @property {boolean} is_favorite - 是否为收藏标签
 * @property {Object} metadata - 扩展元数据
 */

/**
 * 标签分类结构
 * @typedef {Object} TagCategory
 * @property {string} id - 分类ID
 * @property {string} name - 分类名称
 * @property {string} description - 分类描述
 * @property {string} color - 分类颜色
 * @property {string} icon - 分类图标
 * @property {number} sort_order - 排序顺序
 * @property {Date} created_at - 创建时间
 */

/**
 * 标签库结构
 * @typedef {Object} TagLibrary
 * @property {string} version - 数据版本
 * @property {Date} last_sync - 最后同步时间
 * @property {TagItem[]} tags - 标签列表
 * @property {TagCategory[]} categories - 分类列表
 * @property {Object} settings - 库设置
 * @property {Object} statistics - 统计信息
 */

class TagLibrarySchema {
  /**
   * 创建新标签
   * @param {Object} data - 标签数据
   * @returns {TagItem} 标签对象
   */
  static createTag(data) {
    const now = new Date();
    return {
      id: this.generateId(),
      name: data.name || '',
      description: data.description || '',
      category: data.category || 'default',
      keywords: data.keywords || [],
      aliases: data.aliases || [],
      usage_count: data.usage_count || 0,
      color: data.color || '#30CF79',
      created_at: now,
      updated_at: now,
      is_system: data.is_system || false,
      is_favorite: data.is_favorite || false,
      metadata: data.metadata || {}
    };
  }

  /**
   * 创建新分类
   * @param {Object} data - 分类数据
   * @returns {TagCategory} 分类对象
   */
  static createCategory(data) {
    return {
      id: this.generateId(),
      name: data.name || '',
      description: data.description || '',
      color: data.color || '#666',
      icon: data.icon || '📁',
      sort_order: data.sort_order || 0,
      created_at: new Date()
    };
  }

  /**
   * 创建默认标签库
   * @returns {TagLibrary} 标签库对象
   */
  static createDefaultLibrary() {
    return {
      version: '2.0.0',
      last_sync: new Date(),
      tags: [],
      categories: [
        this.createCategory({
          id: 'default',
          name: '默认分类',
          description: '未分类的标签',
          icon: '📝',
          sort_order: 0
        }),
        this.createCategory({
          id: 'work',
          name: '工作',
          description: '工作相关标签',
          color: '#FF6B6B',
          icon: '💼',
          sort_order: 1
        }),
        this.createCategory({
          id: 'study',
          name: '学习',
          description: '学习相关标签',
          color: '#4ECDC4',
          icon: '📚',
          sort_order: 2
        }),
        this.createCategory({
          id: 'life',
          name: '生活',
          description: '生活相关标签',
          color: '#45B7D1',
          icon: '🏠',
          sort_order: 3
        })
      ],
      settings: {
        auto_sync: true,
        show_usage_count: true,
        default_category: 'default',
        max_tags: 1000
      },
      statistics: {
        total_tags: 0,
        total_categories: 4,
        most_used_tag: null,
        last_updated: new Date()
      }
    };
  }

  /**
   * 生成唯一ID
   * @returns {string} 唯一标识符
   */
  static generateId() {
    return 'tag_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * 验证标签数据
   * @param {Object} data - 标签数据
   * @returns {Object} 验证结果
   */
  static validateTag(data) {
    const errors = [];
    
    if (!data.name || data.name.trim().length === 0) {
      errors.push('标签名称不能为空');
    }
    
    if (data.name && data.name.length > 50) {
      errors.push('标签名称不能超过50个字符');
    }
    
    if (data.description && data.description.length > 500) {
      errors.push('标签描述不能超过500个字符');
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证分类数据
   * @param {Object} data - 分类数据
   * @returns {Object} 验证结果
   */
  static validateCategory(data) {
    const errors = [];
    
    if (!data.name || data.name.trim().length === 0) {
      errors.push('分类名称不能为空');
    }
    
    if (data.name && data.name.length > 30) {
      errors.push('分类名称不能超过30个字符');
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }
}

// 导出到全局命名空间
if (!window.FlomoData) {
  window.FlomoData = {};
}

window.FlomoData.TagLibrarySchema = TagLibrarySchema;

console.log('TagLibrarySchema 已加载');
