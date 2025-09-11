/**
 * 存储管理器
 * 处理API密钥的安全存储、用户配置管理和数据清理
 */

class StorageManager {
  // 存储键名常量
  static KEYS = {
    CONFIG: 'extension_config',
    API_KEY: 'openai_api_key',
    CACHE: 'analysis_cache',
    USER_TAGS: 'user_tags',
    USAGE_STATS: 'usage_statistics'
  };

  // 默认配置
  static DEFAULT_CONFIG = {
    openaiApiKey: '',
    apiEndpoint: 'https://api.openai.com/v1',
    model: 'gpt-4o',
    modelType: 'preset',
    presetModel: 'gpt-4o',
    customModel: '',
    maxRequestsPerMinute: 20,
    cacheExpirationHours: 24,
    autoSuggestEnabled: true,
    batchSizeLimit: 50,
    confidenceThreshold: 0.7,
    similarityThreshold: 0.8,
    enableAnalytics: false,
    // 新增：标签插入模式 same_line | newline
    tagInsertMode: 'same_line',
    // 新增：插入后是否自动退出编辑（默认：自动退出）
    autoExitAfterInsert: true,
    // 新增：左侧选择区域宽度（像素）
    selectionLeftGutterPx: 200
  };

  /**
   * 初始化默认配置
   */
  static async initializeDefaults() {
    try {
      const existingConfig = await this.getConfig();

      // 合并默认配置和现有配置
      const mergedConfig = {
        ...this.DEFAULT_CONFIG,
        ...existingConfig,
        // 确保新添加的配置项有默认值
        version: '1.0.0',
        lastUpdated: Date.now()
      };

      await this.saveConfig(mergedConfig);
      console.log('默认配置已初始化');
    } catch (error) {
      throw new Error(`初始化配置失败: ${error.message}`);
    }
  }

  // 简易超时包装器
static withTimeout(promise, ms, label = 'storage') {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label + ' timeout')), ms))
  ]);
}

  // 统一的 Promise 封装，避免在部分 Chrome 版本中 storage.* 不返回 Promise 导致挂起
  static getLocal(keys, timeoutMs = 5000, label = 'storage.get') {
    return this.withTimeout(new Promise((resolve, reject) => {
      try {
        chrome.storage.local.get(keys, (result) => {
          if (chrome.runtime.lastError) {
            return reject(new Error(chrome.runtime.lastError.message));
          }
          resolve(result || {});
        });
      } catch (e) {
        reject(e);
      }
    }), timeoutMs, label);
  }

  static setLocal(items, timeoutMs = 5000, label = 'storage.set') {
    return this.withTimeout(new Promise((resolve, reject) => {
      try {
        chrome.storage.local.set(items, () => {
          if (chrome.runtime.lastError) {
            return reject(new Error(chrome.runtime.lastError.message));
          }
          resolve(true);
        });
      } catch (e) {
        reject(e);
      }
    }), timeoutMs, label);
  }

  static removeLocal(keys, timeoutMs = 5000, label = 'storage.remove') {
    return this.withTimeout(new Promise((resolve, reject) => {
      try {
        chrome.storage.local.remove(keys, () => {
          if (chrome.runtime.lastError) {
            return reject(new Error(chrome.runtime.lastError.message));
          }
          resolve(true);
        });
      } catch (e) {
        reject(e);
      }
    }), timeoutMs, label);
  }

  static async getConfig() {
    try {
      const result = await this.getLocal(this.KEYS.CONFIG, 5000, 'getConfig');
      return result[this.KEYS.CONFIG] || this.DEFAULT_CONFIG;
    } catch (error) {
      console.error('获取配置失败:', error);
      return this.DEFAULT_CONFIG;
    }
  }

  /**
   * 保存配置
   */
  static async saveConfig(config) {
    try {
      // 合并默认配置，确保所有字段都有值
      const mergedConfig = {
        ...this.DEFAULT_CONFIG,
        ...config,
        lastUpdated: Date.now()
      };

      // 验证配置格式
      this.validateConfig(mergedConfig);

      await this.setLocal({ [this.KEYS.CONFIG]: mergedConfig }, 5000, 'saveConfig');

      console.log('配置已保存:', mergedConfig);
      return true;
    } catch (error) {
      throw new Error(`保存配置失败: ${error.message}`);
    }
  }

  /**
   * 安全存储API密钥
   */
  static async storeApiKey(apiKey) {
    try {
      if (!apiKey || typeof apiKey !== 'string') {
        throw new Error('无效的API密钥');
      }

      // 简单的编码处理（注意：这不是真正的加密）
      const encoded = btoa(apiKey);

      await this.setLocal({ [this.KEYS.API_KEY]: encoded }, 5000, 'storeApiKey');

      // 更新配置中的标记
      const config = await this.getConfig();
      config.hasApiKey = true;
      await this.saveConfig(config);

      console.log('API密钥已安全存储');
      return true;
    } catch (error) {
      throw new Error(`存储API密钥失败: ${error.message}`);
    }
  }

  /**
   * 获取API密钥
   */
  static async getApiKey() {
    try {
      const result = await this.getLocal(this.KEYS.API_KEY, 5000, 'getApiKey');
      const encoded = result[this.KEYS.API_KEY];

      if (!encoded) {
        return null;
      }

      // 解码API密钥
      return atob(encoded);
    } catch (error) {
      console.error('获取API密钥失败:', error);
      return null;
    }
  }

  /**
   * 删除API密钥
   */
  static async removeApiKey() {
    try {
      await this.removeLocal(this.KEYS.API_KEY, 5000, 'deleteApiKey');

      // 更新配置
      const config = await this.getConfig();
      config.hasApiKey = false;
      await this.saveConfig(config);

      console.log('API密钥已删除');
      return true;
    } catch (error) {
      throw new Error(`删除API密钥失败: ${error.message}`);
    }
  }

  /**
   * 存储缓存数据
   */
  static async storeCache(key, data, expirationHours = 24) {
    try {
      const cache = await this.getCache();
      const expirationTime = Date.now() + (expirationHours * 60 * 60 * 1000);

      cache[key] = {
        data,
        expirationTime,
        createdAt: Date.now()
      };

      await this.setLocal({ [this.KEYS.CACHE]: cache }, 5000, 'setCache-item');

      return true;
    } catch (error) {
      console.error('存储缓存失败:', error);
      return false;
    }
  }

  /**
   * 获取缓存数据
   */
  static async getCacheItem(key) {
    try {
      const cache = await this.getCache();
      const item = cache[key];

      if (!item) {
        return null;
      }

      // 检查是否过期
      if (Date.now() > item.expirationTime) {
        // 删除过期项
        delete cache[key];
        await this.setLocal({ [this.KEYS.CACHE]: cache }, 5000, 'setCache-expired');
        return null;
      }

      return item.data;
    } catch (error) {
      console.error('获取缓存失败:', error);
      return null;
    }
  }

  /**
   * 获取完整缓存
   */
  static async getCache() {
    try {
      const result = await this.getLocal(this.KEYS.CACHE, 5000, 'getCache');
      return result[this.KEYS.CACHE] || {};
    } catch (error) {
      console.error('获取缓存失败:', error);
      return {};
    }
  }

  /**
   * 覆盖写回完整缓存对象（小心使用）
   */
  static async setCache(cacheObj) {
    try {
      await this.setLocal({ [this.KEYS.CACHE]: cacheObj || {} }, 5000, 'setCache');
      return true;
    } catch (error) {
      console.error('设置缓存失败:', error);
      return false;
    }
  }

  /**
   * 清理过期缓存
   */
  static async cleanExpiredCache() {
    try {
      const cache = await this.getCache();
      const now = Date.now();
      let cleaned = 0;

      Object.keys(cache).forEach(key => {
        if (cache[key].expirationTime < now) {
          delete cache[key];
          cleaned++;
        }
      });

      if (cleaned > 0) {
        await this.setLocal({ [this.KEYS.CACHE]: cache }, 5000, 'setCache-cleanup');
        console.log(`已清理 ${cleaned} 个过期缓存项`);
      }

      return cleaned;
    } catch (error) {
      console.error('清理缓存失败:', error);
      return 0;
    }
  }

  /**
   * 存储用户标签
   */
  static async storeUserTags(tags) {
    try {
      if (!Array.isArray(tags)) {
        throw new Error('标签必须是数组格式');
      }

      const tagData = {
        tags,
        lastUpdated: Date.now(),
        count: tags.length
      };

      await this.setLocal({ [this.KEYS.USER_TAGS]: tagData }, 5000, 'storeUserTags');

      return true;
    } catch (error) {
      throw new Error(`存储用户标签失败: ${error.message}`);
    }
  }

  /**
   * 获取用户标签
   */
  static async getUserTags() {
    try {
      const result = await this.getLocal(this.KEYS.USER_TAGS, 5000, 'getUserTags');
      const tagData = result[this.KEYS.USER_TAGS];

      return tagData ? tagData.tags : [];
    } catch (error) {
      console.error('获取用户标签失败:', error);
      return [];
    }
  }

  /**
   * 记录使用统计
   */
  static async recordUsage(action, details = {}) {
    try {
      const stats = await this.getUsageStats();
      const today = new Date().toISOString().split('T')[0];

      if (!stats[today]) {
        stats[today] = {};
      }

      if (!stats[today][action]) {
        stats[today][action] = 0;
      }

      stats[today][action]++;

      // 记录详细信息
      if (Object.keys(details).length > 0) {
        if (!stats[today]._details) {
          stats[today]._details = [];
        }
        stats[today]._details.push({
          action,
          details,
          timestamp: Date.now()
        });
      }

      await this.setLocal({ [this.KEYS.USAGE_STATS]: stats }, 5000, 'setUsageStats');

      return true;
    } catch (error) {
      console.error('记录使用统计失败:', error);
      return false;
    }
  }

  /**
   * 获取使用统计
   */
  static async getUsageStats() {
    try {
      const result = await this.getLocal(this.KEYS.USAGE_STATS, 5000, 'getUsageStats');
      return result[this.KEYS.USAGE_STATS] || {};
    } catch (error) {
      console.error('获取使用统计失败:', error);
      return {};
    }
  }

  /**
   * 清理所有数据
   */
  static async clearAllData() {
    try {
      await chrome.storage.local.clear();
      console.log('所有数据已清理');
      return true;
    } catch (error) {
      throw new Error(`清理数据失败: ${error.message}`);
    }
  }

  /**
   * 导出数据
   */
  static async exportData() {
    try {
      const config = await this.getConfig();
      const userTags = await this.getUserTags();
      const usageStats = await this.getUsageStats();

      // 导出时排除敏感信息
      const exportData = {
        config: {
          ...config,
          openaiApiKey: config.hasApiKey ? '[已配置]' : '[未配置]'
        },
        userTags,
        usageStats,
        exportedAt: new Date().toISOString(),
        version: '1.0.0'
      };

      return exportData;
    } catch (error) {
      throw new Error(`导出数据失败: ${error.message}`);
    }
  }

  /**
   * 导入数据
   */
  static async importData(data) {
    try {
      if (!data || typeof data !== 'object') {
        throw new Error('无效的导入数据格式');
      }

      if (data.config && data.config !== '[已配置]') {
        await this.saveConfig(data.config);
      }

      if (data.userTags) {
        await this.storeUserTags(data.userTags);
      }

      // 使用统计数据通常不导入，避免覆盖当前统计

      console.log('数据导入完成');
      return true;
    } catch (error) {
      throw new Error(`导入数据失败: ${error.message}`);
    }
  }

  /**
   * 验证配置格式
   */
  static validateConfig(config) {
    if (!config || typeof config !== 'object') {
      throw new Error('配置必须是对象格式');
    }

    // 验证必要字段
    const requiredFields = ['maxRequestsPerMinute', 'cacheExpirationHours'];
    for (const field of requiredFields) {
      if (!(field in config)) {
        throw new Error(`缺少必要配置字段: ${field}`);
      }
    }

    // 验证数值范围
    if (config.maxRequestsPerMinute < 1 || config.maxRequestsPerMinute > 100) {
      throw new Error('每分钟请求数必须在1-100之间');
    }

    if (config.cacheExpirationHours < 1 || config.cacheExpirationHours > 168) {
      throw new Error('缓存过期时间必须在1-168小时之间');
    }

    // 左侧选择区域宽度范围校验（24-200px）
    if (typeof config.selectionLeftGutterPx !== 'number' || isNaN(config.selectionLeftGutterPx)) {
      config.selectionLeftGutterPx = 200;
    }
    if (config.selectionLeftGutterPx < 24) config.selectionLeftGutterPx = 24;

    return true;
  }

  /**
   * 获取存储使用情况
   */
  static async getStorageInfo() {
    try {
      const usage = await chrome.storage.local.getBytesInUse();
      const quota = chrome.storage.local.QUOTA_BYTES;

      return {
        used: usage,
        quota: quota,
        available: quota - usage,
        usagePercentage: Math.round((usage / quota) * 100)
      };
    } catch (error) {
      console.error('获取存储信息失败:', error);
      return null;
    }
  }
}

// 定期清理过期缓存（每小时执行一次）
setInterval(() => {
  StorageManager.cleanExpiredCache();
}, 60 * 60 * 1000);

console.log('StorageManager 已加载');
