/**
 * 标签库处理器
 * 处理新一代标签库管理的所有后端操作
 */

class TagLibraryHandler {
  constructor() {
    this.storageKey = 'flomo_tag_library_v2';
    this.backupKey = 'flomo_tag_library_backup';
    this.legacyKey = 'flomo_user_tags'; // 兼容现有系统
  }

  /**
   * 处理消息
   * @param {Object} message - 消息对象
   * @param {Object} sender - 发送者信息
   * @returns {Promise<any>} 处理结果
   */
  async handleMessage(message, sender) {
    const { type, data } = message;
    
    try {
      switch (type) {
        case 'GET_TAG_LIBRARY':
          return await this.getTagLibrary();
          
        case 'SAVE_TAG_LIBRARY':
          return await this.saveTagLibrary(data.library);
          
        case 'BACKUP_TAG_LIBRARY':
          return await this.backupTagLibrary();
          
        case 'RESTORE_TAG_LIBRARY':
          return await this.restoreTagLibrary(data.backup);
          
        case 'SYNC_TAG_USAGE':
          return await this.syncTagUsage(data.tagUsage);
          
        case 'SEARCH_TAGS':
          return await this.searchTags(data.query, data.options);
          
        case 'GET_TAG_SUGGESTIONS':
          return await this.getTagSuggestions(data.content, data.options);
          
        default:
          return null;
      }
    } catch (error) {
      console.error(`TagLibraryHandler error for ${type}:`, error);
      throw error;
    }
  }

  /**
   * 获取标签库
   * @returns {Promise<Object>} 标签库数据
   */
  async getTagLibrary() {
    try {
      // 首先尝试获取新版本标签库
      const result = await chrome.storage.local.get([this.storageKey, this.legacyKey]);
      const library = result[this.storageKey];

      if (library) {
        console.log('找到新版本标签库');
        return this.validateAndUpgradeLibrary(library);
      }

      // 如果没有新版本，尝试从现有系统迁移
      const legacyData = result[this.legacyKey];
      if (legacyData && legacyData.tags) {
        console.log('从现有系统迁移标签库，标签数量:', legacyData.tags.length);
        const migratedLibrary = this.validateAndUpgradeLibrary(legacyData.tags);

        // 保存迁移后的数据
        await chrome.storage.local.set({
          [this.storageKey]: migratedLibrary
        });

        return migratedLibrary;
      }

      // 如果都没有，返回默认标签库
      console.log('创建默认标签库');
      return this.createDefaultLibrary();

    } catch (error) {
      console.error('获取标签库失败:', error);
      return this.createDefaultLibrary();
    }
  }

  /**
   * 保存标签库
   * @param {Object} library - 标签库数据
   * @returns {Promise<Object>} 保存结果
   */
  async saveTagLibrary(library) {
    try {
      // 验证数据
      const validatedLibrary = this.validateLibrary(library);

      // 更新时间戳
      validatedLibrary.last_sync = new Date().toISOString();

      // 提取标签名称用于向后兼容
      const tagNames = validatedLibrary.tags.map(tag => tag.name);

      // 同时保存到新旧两个位置
      await chrome.storage.local.set({
        [this.storageKey]: validatedLibrary,
        [this.legacyKey]: {
          tags: tagNames,
          timestamp: validatedLibrary.last_sync
        }
      });

      // 创建备份
      await this.createAutoBackup(validatedLibrary);

      console.log('标签库保存成功, 标签数量:', validatedLibrary.tags.length);
      console.log('同时更新了兼容格式');

      return {
        success: true,
        library: validatedLibrary,
        timestamp: validatedLibrary.last_sync
      };

    } catch (error) {
      console.error('保存标签库失败:', error);
      throw new Error('保存标签库失败: ' + error.message);
    }
  }

  /**
   * 备份标签库
   * @returns {Promise<Object>} 备份结果
   */
  async backupTagLibrary() {
    try {
      const library = await this.getTagLibrary();
      const backup = {
        library,
        timestamp: new Date().toISOString(),
        version: library.version
      };
      
      await chrome.storage.local.set({
        [this.backupKey]: backup
      });
      
      return {
        success: true,
        backup,
        message: '标签库备份成功'
      };
      
    } catch (error) {
      console.error('备份标签库失败:', error);
      throw new Error('备份失败: ' + error.message);
    }
  }

  /**
   * 恢复标签库
   * @param {Object} backup - 备份数据
   * @returns {Promise<Object>} 恢复结果
   */
  async restoreTagLibrary(backup) {
    try {
      if (!backup || !backup.library) {
        throw new Error('无效的备份数据');
      }
      
      // 验证备份数据
      const validatedLibrary = this.validateLibrary(backup.library);
      
      // 保存恢复的数据
      await chrome.storage.local.set({
        [this.storageKey]: validatedLibrary
      });
      
      return {
        success: true,
        library: validatedLibrary,
        message: '标签库恢复成功'
      };
      
    } catch (error) {
      console.error('恢复标签库失败:', error);
      throw new Error('恢复失败: ' + error.message);
    }
  }

  /**
   * 同步标签使用情况
   * @param {Object} tagUsage - 标签使用统计
   * @returns {Promise<Object>} 同步结果
   */
  async syncTagUsage(tagUsage) {
    try {
      const library = await this.getTagLibrary();
      
      // 更新使用统计
      Object.entries(tagUsage).forEach(([tagName, count]) => {
        const tag = library.tags.find(t => t.name === tagName);
        if (tag) {
          tag.usage_count = (tag.usage_count || 0) + count;
          tag.updated_at = new Date().toISOString();
        }
      });
      
      // 保存更新后的库
      await this.saveTagLibrary(library);
      
      return {
        success: true,
        message: '标签使用统计同步成功'
      };
      
    } catch (error) {
      console.error('同步标签使用失败:', error);
      throw new Error('同步失败: ' + error.message);
    }
  }

  /**
   * 搜索标签
   * @param {string} query - 搜索查询
   * @param {Object} options - 搜索选项
   * @returns {Promise<Array>} 搜索结果
   */
  async searchTags(query, options = {}) {
    try {
      const library = await this.getTagLibrary();
      const { category, includeDescription = true, limit = 50 } = options;
      
      let tags = library.tags;
      
      // 分类过滤
      if (category && category !== 'all') {
        tags = tags.filter(tag => tag.category === category);
      }
      
      // 搜索过滤
      if (query) {
        const searchQuery = query.toLowerCase();
        tags = tags.filter(tag => {
          const nameMatch = tag.name.toLowerCase().includes(searchQuery);
          const descMatch = includeDescription && 
            tag.description.toLowerCase().includes(searchQuery);
          const keywordMatch = tag.keywords.some(keyword => 
            keyword.toLowerCase().includes(searchQuery)
          );
          const aliasMatch = tag.aliases.some(alias => 
            alias.toLowerCase().includes(searchQuery)
          );
          
          return nameMatch || descMatch || keywordMatch || aliasMatch;
        });
      }
      
      // 排序和限制
      tags.sort((a, b) => {
        // 收藏的在前
        if (a.is_favorite !== b.is_favorite) {
          return b.is_favorite - a.is_favorite;
        }
        // 使用频率高的在前
        return b.usage_count - a.usage_count;
      });
      
      return tags.slice(0, limit);
      
    } catch (error) {
      console.error('搜索标签失败:', error);
      return [];
    }
  }

  /**
   * 获取标签建议
   * @param {string} content - 内容文本
   * @param {Object} options - 选项
   * @returns {Promise<Array>} 标签建议
   */
  async getTagSuggestions(content, options = {}) {
    try {
      const library = await this.getTagLibrary();
      const { maxSuggestions = 10, confidenceThreshold = 0.3 } = options;
      
      const suggestions = [];
      
      // 基于关键词匹配
      library.tags.forEach(tag => {
        let score = 0;
        const contentLower = content.toLowerCase();
        
        // 标签名匹配
        if (contentLower.includes(tag.name.toLowerCase())) {
          score += 1.0;
        }
        
        // 关键词匹配
        tag.keywords.forEach(keyword => {
          if (contentLower.includes(keyword.toLowerCase())) {
            score += 0.8;
          }
        });
        
        // 别名匹配
        tag.aliases.forEach(alias => {
          if (contentLower.includes(alias.toLowerCase())) {
            score += 0.6;
          }
        });
        
        // 描述中的关键词匹配
        if (tag.description) {
          const descWords = tag.description.toLowerCase().split(/\s+/);
          descWords.forEach(word => {
            if (word.length > 2 && contentLower.includes(word)) {
              score += 0.3;
            }
          });
        }
        
        // 使用频率加权
        score *= (1 + Math.log(tag.usage_count + 1) / 10);
        
        if (score >= confidenceThreshold) {
          suggestions.push({
            tag,
            score,
            confidence: Math.min(score, 1.0)
          });
        }
      });
      
      // 排序并返回
      suggestions.sort((a, b) => b.score - a.score);
      return suggestions.slice(0, maxSuggestions);
      
    } catch (error) {
      console.error('获取标签建议失败:', error);
      return [];
    }
  }

  /**
   * 创建默认标签库
   * @returns {Object} 默认标签库
   */
  createDefaultLibrary() {
    return {
      version: '2.0.0',
      last_sync: new Date().toISOString(),
      tags: [],
      categories: [
        {
          id: 'default',
          name: '默认分类',
          description: '未分类的标签',
          color: '#6b7280',
          icon: '📝',
          sort_order: 0,
          created_at: new Date().toISOString()
        },
        {
          id: 'work',
          name: '工作',
          description: '工作相关标签',
          color: '#ef4444',
          icon: '💼',
          sort_order: 1,
          created_at: new Date().toISOString()
        },
        {
          id: 'study',
          name: '学习',
          description: '学习相关标签',
          color: '#3b82f6',
          icon: '📚',
          sort_order: 2,
          created_at: new Date().toISOString()
        },
        {
          id: 'life',
          name: '生活',
          description: '生活相关标签',
          color: '#10b981',
          icon: '🏠',
          sort_order: 3,
          created_at: new Date().toISOString()
        }
      ],
      settings: {
        auto_sync: true,
        show_usage_count: true,
        default_category: 'default',
        max_tags: 1000,
        enable_ai_suggestions: true
      },
      statistics: {
        total_tags: 0,
        total_categories: 4,
        most_used_tag: null,
        last_updated: new Date().toISOString()
      }
    };
  }

  /**
   * 验证标签库数据
   * @param {Object} library - 标签库数据
   * @returns {Object} 验证后的标签库
   */
  validateLibrary(library) {
    if (!library || typeof library !== 'object') {
      throw new Error('无效的标签库数据');
    }
    
    // 确保必要字段存在
    const validated = {
      version: library.version || '2.0.0',
      last_sync: library.last_sync || new Date().toISOString(),
      tags: Array.isArray(library.tags) ? library.tags : [],
      categories: Array.isArray(library.categories) ? library.categories : [],
      settings: library.settings || {},
      statistics: library.statistics || {}
    };
    
    // 验证标签数据
    validated.tags = validated.tags.filter(tag => 
      tag && typeof tag === 'object' && tag.name
    );
    
    // 验证分类数据
    validated.categories = validated.categories.filter(cat => 
      cat && typeof cat === 'object' && cat.name
    );
    
    return validated;
  }

  /**
   * 验证和升级标签库
   * @param {Object} library - 旧版本标签库
   * @returns {Object} 升级后的标签库
   */
  validateAndUpgradeLibrary(library) {
    // 如果是旧版本的简单数组格式
    if (Array.isArray(library)) {
      const newLibrary = this.createDefaultLibrary();
      newLibrary.tags = library.map(tagName => ({
        id: this.generateId(),
        name: tagName,
        description: '',
        category: 'default',
        keywords: [],
        aliases: [],
        usage_count: 0,
        color: '#30CF79',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        is_system: false,
        is_favorite: false,
        metadata: {}
      }));
      newLibrary.statistics.total_tags = newLibrary.tags.length;
      return newLibrary;
    }
    
    return this.validateLibrary(library);
  }

  /**
   * 创建自动备份
   * @param {Object} library - 标签库数据
   */
  async createAutoBackup(library) {
    try {
      const backup = {
        library,
        timestamp: new Date().toISOString(),
        type: 'auto',
        version: library.version
      };
      
      await chrome.storage.local.set({
        [`${this.backupKey}_auto`]: backup
      });
      
    } catch (error) {
      console.warn('创建自动备份失败:', error);
    }
  }

  /**
   * 生成唯一ID
   * @returns {string} 唯一标识符
   */
  generateId() {
    return 'tag_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
}

// 导出处理器 - 环境兼容
if (typeof module !== 'undefined' && module.exports) {
  // Node.js 环境
  module.exports = TagLibraryHandler;
} else if (typeof window !== 'undefined') {
  // Content Script 环境
  window.TagLibraryHandler = TagLibraryHandler;
} else {
  // Service Worker 环境，使用 globalThis 或 self
  (typeof globalThis !== 'undefined' ? globalThis : self).TagLibraryHandler = TagLibraryHandler;
}

console.log('TagLibraryHandler 已加载');
