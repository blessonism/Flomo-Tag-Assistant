/**
 * StorageManager 测试
 */

// Mock StorageManager
const StorageManager = {
  KEYS: {
    CONFIG: 'extension_config',
    API_KEY: 'openai_api_key',
    CACHE: 'analysis_cache',
    USER_TAGS: 'user_tags',
    USAGE_STATS: 'usage_statistics'
  },

  DEFAULT_CONFIG: {
    openaiApiKey: '',
    apiEndpoint: 'https://api.openai.com/v1',
    model: 'gpt-3.5-turbo',
    maxRequestsPerMinute: 20,
    cacheExpirationHours: 24,
    autoSuggestEnabled: true,
    batchSizeLimit: 50,
    confidenceThreshold: 0.7,
    similarityThreshold: 0.8,
    enableAnalytics: false
  },

  async getConfig() {
    const result = await chrome.storage.local.get(this.KEYS.CONFIG);
    return result[this.KEYS.CONFIG] || this.DEFAULT_CONFIG;
  },

  async saveConfig(config) {
    this.validateConfig(config);
    
    const configWithTimestamp = {
      ...config,
      lastUpdated: Date.now()
    };

    await chrome.storage.local.set({
      [this.KEYS.CONFIG]: configWithTimestamp
    });

    return true;
  },

  async storeApiKey(apiKey) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new Error('无效的API密钥');
    }

    const encoded = btoa(apiKey);
    
    await chrome.storage.local.set({
      [this.KEYS.API_KEY]: encoded
    });

    const config = await this.getConfig();
    config.hasApiKey = true;
    await this.saveConfig(config);

    return true;
  },

  async getApiKey() {
    const result = await chrome.storage.local.get(this.KEYS.API_KEY);
    const encoded = result[this.KEYS.API_KEY];
    
    if (!encoded) {
      return null;
    }

    return atob(encoded);
  },

  validateConfig(config) {
    if (!config || typeof config !== 'object') {
      throw new Error('配置必须是对象格式');
    }

    const requiredFields = ['maxRequestsPerMinute', 'cacheExpirationHours'];
    for (const field of requiredFields) {
      if (!(field in config)) {
        throw new Error(`缺少必要配置字段: ${field}`);
      }
    }

    if (config.maxRequestsPerMinute < 1 || config.maxRequestsPerMinute > 100) {
      throw new Error('每分钟请求数必须在1-100之间');
    }

    if (config.cacheExpirationHours < 1 || config.cacheExpirationHours > 168) {
      throw new Error('缓存过期时间必须在1-168小时之间');
    }

    return true;
  },

  async storeCache(key, data, expirationHours = 24) {
    const cache = await this.getCache();
    const expirationTime = Date.now() + (expirationHours * 60 * 60 * 1000);

    cache[key] = {
      data,
      expirationTime,
      createdAt: Date.now()
    };

    await chrome.storage.local.set({
      [this.KEYS.CACHE]: cache
    });

    return true;
  },

  async getCache() {
    const result = await chrome.storage.local.get(this.KEYS.CACHE);
    return result[this.KEYS.CACHE] || {};
  },

  async getCacheItem(key) {
    const cache = await this.getCache();
    const item = cache[key];

    if (!item) {
      return null;
    }

    if (Date.now() > item.expirationTime) {
      delete cache[key];
      await chrome.storage.local.set({
        [this.KEYS.CACHE]: cache
      });
      return null;
    }

    return item.data;
  }
};

describe('StorageManager', () => {
  beforeEach(() => {
    // Reset storage before each test
    global.mockStorageData = {};
  });

  describe('getConfig', () => {
    test('应该返回默认配置当没有存储配置时', async () => {
      const config = await StorageManager.getConfig();
      expect(config).toEqual(StorageManager.DEFAULT_CONFIG);
    });

    test('应该返回存储的配置', async () => {
      const savedConfig = {
        ...StorageManager.DEFAULT_CONFIG,
        maxRequestsPerMinute: 30,
        model: 'gpt-4'
      };

      global.mockStorageData[StorageManager.KEYS.CONFIG] = savedConfig;

      const config = await StorageManager.getConfig();
      expect(config).toEqual(savedConfig);
    });
  });

  describe('saveConfig', () => {
    test('应该保存有效配置', async () => {
      const newConfig = {
        ...StorageManager.DEFAULT_CONFIG,
        maxRequestsPerMinute: 25,
        cacheExpirationHours: 48
      };

      await StorageManager.saveConfig(newConfig);

      const saved = global.mockStorageData[StorageManager.KEYS.CONFIG];
      expect(saved).toBeDefined();
      expect(saved.maxRequestsPerMinute).toBe(25);
      expect(saved.cacheExpirationHours).toBe(48);
      expect(saved.lastUpdated).toBeDefined();
    });

    test('应该拒绝无效配置', async () => {
      const invalidConfigs = [
        null,
        'string',
        { maxRequestsPerMinute: 0 }, // 缺少必要字段且值无效
        { maxRequestsPerMinute: 101, cacheExpirationHours: 24 }, // 超出范围
        { maxRequestsPerMinute: 20, cacheExpirationHours: 200 } // 超出范围
      ];

      for (const config of invalidConfigs) {
        await expect(StorageManager.saveConfig(config)).rejects.toThrow();
      }
    });
  });

  describe('API Key Management', () => {
    test('应该正确存储和检索API密钥', async () => {
      const apiKey = 'sk-test1234567890abcdef';
      
      await StorageManager.storeApiKey(apiKey);
      const retrieved = await StorageManager.getApiKey();
      
      expect(retrieved).toBe(apiKey);
    });

    test('应该在存储API密钥时更新配置标记', async () => {
      const apiKey = 'sk-test1234567890abcdef';
      
      await StorageManager.storeApiKey(apiKey);
      const config = await StorageManager.getConfig();
      
      expect(config.hasApiKey).toBe(true);
    });

    test('应该拒绝无效的API密钥', async () => {
      const invalidKeys = [null, '', 123, {}, []];

      for (const key of invalidKeys) {
        await expect(StorageManager.storeApiKey(key)).rejects.toThrow('无效的API密钥');
      }
    });

    test('应该在没有API密钥时返回null', async () => {
      const apiKey = await StorageManager.getApiKey();
      expect(apiKey).toBe(null);
    });
  });

  describe('Cache Management', () => {
    test('应该正确存储和检索缓存项', async () => {
      const testData = { test: 'data', number: 123 };
      const cacheKey = 'test_cache_key';
      
      await StorageManager.storeCache(cacheKey, testData, 1);
      const retrieved = await StorageManager.getCacheItem(cacheKey);
      
      expect(retrieved).toEqual(testData);
    });

    test('应该返回null对于不存在的缓存项', async () => {
      const retrieved = await StorageManager.getCacheItem('nonexistent_key');
      expect(retrieved).toBe(null);
    });

    test('应该正确处理过期的缓存项', async () => {
      const testData = { test: 'expired' };
      const cacheKey = 'expired_cache_key';
      
      // 手动创建过期的缓存项
      const cache = {};
      cache[cacheKey] = {
        data: testData,
        expirationTime: Date.now() - 1000, // 1秒前过期
        createdAt: Date.now() - 2000
      };
      
      global.mockStorageData[StorageManager.KEYS.CACHE] = cache;
      
      const retrieved = await StorageManager.getCacheItem(cacheKey);
      expect(retrieved).toBe(null);
      
      // 验证过期项已被删除
      const updatedCache = await StorageManager.getCache();
      expect(updatedCache[cacheKey]).toBeUndefined();
    });

    test('应该正确计算缓存过期时间', async () => {
      const testData = { test: 'timing' };
      const cacheKey = 'timing_test';
      const hoursToExpire = 2;
      
      const beforeStore = Date.now();
      await StorageManager.storeCache(cacheKey, testData, hoursToExpire);
      const afterStore = Date.now();
      
      const cache = await StorageManager.getCache();
      const item = cache[cacheKey];
      
      expect(item).toBeDefined();
      expect(item.data).toEqual(testData);
      expect(item.createdAt).toBeGreaterThanOrEqual(beforeStore);
      expect(item.createdAt).toBeLessThanOrEqual(afterStore);
      
      const expectedExpiration = item.createdAt + (hoursToExpire * 60 * 60 * 1000);
      expect(item.expirationTime).toBe(expectedExpiration);
    });
  });

  describe('Configuration Validation', () => {
    test('应该接受有效的配置', () => {
      const validConfigs = [
        {
          maxRequestsPerMinute: 1,
          cacheExpirationHours: 1
        },
        {
          maxRequestsPerMinute: 50,
          cacheExpirationHours: 72,
          extraField: 'allowed'
        },
        {
          maxRequestsPerMinute: 100,
          cacheExpirationHours: 168
        }
      ];

      validConfigs.forEach(config => {
        expect(() => StorageManager.validateConfig(config)).not.toThrow();
      });
    });

    test('应该拒绝无效的配置', () => {
      const invalidConfigs = [
        { maxRequestsPerMinute: 0, cacheExpirationHours: 24 },
        { maxRequestsPerMinute: 101, cacheExpirationHours: 24 },
        { maxRequestsPerMinute: 20, cacheExpirationHours: 0 },
        { maxRequestsPerMinute: 20, cacheExpirationHours: 169 },
        { maxRequestsPerMinute: 20 }, // 缺少cacheExpirationHours
        { cacheExpirationHours: 24 }, // 缺少maxRequestsPerMinute
        null,
        'string',
        123
      ];

      invalidConfigs.forEach(config => {
        expect(() => StorageManager.validateConfig(config)).toThrow();
      });
    });
  });
});

describe('StorageManager Integration Tests', () => {
  test('应该正确处理完整的配置生命周期', async () => {
    // 1. 获取默认配置
    const config = await StorageManager.getConfig();
    expect(config).toEqual(StorageManager.DEFAULT_CONFIG);

    // 2. 修改并保存配置
    config.maxRequestsPerMinute = 35;
    config.model = 'gpt-4';
    await StorageManager.saveConfig(config);

    // 3. 重新获取配置验证保存成功
    const savedConfig = await StorageManager.getConfig();
    expect(savedConfig.maxRequestsPerMinute).toBe(35);
    expect(savedConfig.model).toBe('gpt-4');
    expect(savedConfig.lastUpdated).toBeDefined();

    // 4. 添加API密钥
    const apiKey = 'sk-test-key-12345';
    await StorageManager.storeApiKey(apiKey);

    // 5. 验证API密钥保存和配置更新
    const retrievedKey = await StorageManager.getApiKey();
    expect(retrievedKey).toBe(apiKey);

    const finalConfig = await StorageManager.getConfig();
    expect(finalConfig.hasApiKey).toBe(true);
  });

  test('应该正确处理缓存的生命周期', async () => {
    const testData1 = { type: 'recommendations', data: ['tag1', 'tag2'] };
    const testData2 = { type: 'similarity', data: { similar: true } };

    // 存储多个缓存项
    await StorageManager.storeCache('rec_cache', testData1, 1);
    await StorageManager.storeCache('sim_cache', testData2, 2);

    // 验证都能正确检索
    const retrieved1 = await StorageManager.getCacheItem('rec_cache');
    const retrieved2 = await StorageManager.getCacheItem('sim_cache');

    expect(retrieved1).toEqual(testData1);
    expect(retrieved2).toEqual(testData2);

    // 验证缓存结构
    const cache = await StorageManager.getCache();
    expect(Object.keys(cache)).toHaveLength(2);
    expect(cache.rec_cache).toBeDefined();
    expect(cache.sim_cache).toBeDefined();
  });
});