/**
 * 缓存管理器
 * 处理API结果缓存、内容哈希生成和缓存优化
 */

class CacheManager {

  /**
   * 生成内容哈希
   */
  static generateContentHash(content) {
    // 标准化内容：去除多余空白、转换为小写
    const normalized = content
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();

    // 生成哈希
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }

    // 包含内容长度以避免碰撞
    return `${Math.abs(hash).toString(36)}_${normalized.length}`;
  }

  /**
   * 生成标签列表哈希
   */
  static generateTagsHash(tags) {
    if (!Array.isArray(tags)) {
      return 'empty_tags';
    }

    // 排序标签以确保一致性
    const sortedTags = [...tags].sort().join('|');
    return this.generateContentHash(sortedTags);
  }

  /**
   * 生成复合缓存键
   */
  static generateCacheKey(type, contentHash, tagsHash = null, options = {}) {
    const version = this.CACHE_VERSIONS[type.toUpperCase()] || 'v1.0';
    const optionsHash = options ? this.generateContentHash(JSON.stringify(options)) : '';

    let key = `${type}_${version}_${contentHash}`;
    if (tagsHash) {
      key += `_${tagsHash}`;
    }
    if (optionsHash) {
      key += `_${optionsHash}`;
    }

    return key;
  }

  /**
   * 缓存标签推荐结果
   */
  static async cacheRecommendations(contentHash, existingTags, recommendations, options = {}) {
    try {
      const tagsHash = this.generateTagsHash(existingTags);
      const cacheKey = this.generateCacheKey('recommendations', contentHash, tagsHash, options);

      const cacheData = {
        recommendations,
        metadata: {
          contentHash,
          tagsHash,
          options,
          createdAt: Date.now(),
          version: this.CACHE_VERSIONS.RECOMMENDATIONS,
          contentLength: contentHash.split('_')[1] || 0,
          tagsCount: existingTags.length
        }
      };

      const expirationHours = await this.getCacheExpirationHours();
      await StorageManager.storeCache(cacheKey, cacheData, expirationHours);

      console.log(`推荐结果已缓存: ${cacheKey}`);
      return true;
    } catch (error) {
      console.error('缓存推荐结果失败:', error);
      return false;
    }
  }

  /**
   * 获取缓存的推荐结果
   */
  static async getCachedRecommendations(contentHash, existingTags, options = {}) {
    try {
      const tagsHash = this.generateTagsHash(existingTags);
      const cacheKey = this.generateCacheKey('recommendations', contentHash, tagsHash, options);

      const cachedData = await StorageManager.getCacheItem(cacheKey);

      if (!cachedData) {
        return null;
      }

      // 验证缓存数据完整性
      if (!this.validateCacheData(cachedData, 'recommendations')) {
        console.warn('缓存数据验证失败，删除缓存');
        await this.invalidateCache(cacheKey);
        return null;
      }

      console.log(`使用缓存的推荐结果: ${cacheKey}`);

      // 更新使用统计
      await StorageManager.recordUsage('cache_hit_recommendations', {
        cacheKey,
        age: Date.now() - cachedData.metadata.createdAt
      });

      return cachedData.recommendations;
    } catch (error) {
      console.error('获取缓存推荐失败:', error);
      return null;
    }
  }

  /**
   * 缓存相似性分析结果
   */
  static async cacheSimilarityAnalysis(tags, similarGroups, options = {}) {
    try {
      const tagsHash = this.generateTagsHash(tags);
      const cacheKey = this.generateCacheKey('similarity', tagsHash, null, options);

      const cacheData = {
        similarGroups,
        metadata: {
          tagsHash,
          originalTags: tags,
          options,
          createdAt: Date.now(),
          version: this.CACHE_VERSIONS.SIMILARITY,
          tagsCount: tags.length
        }
      };

      const expirationHours = await this.getCacheExpirationHours();
      await StorageManager.storeCache(cacheKey, cacheData, expirationHours);

      console.log(`相似性分析结果已缓存: ${cacheKey}`);
      return true;
    } catch (error) {
      console.error('缓存相似性分析失败:', error);
      return false;
    }
  }

  /**
   * 获取缓存的相似性分析结果
   */
  static async getCachedSimilarityAnalysis(tags, options = {}) {
    try {
      const tagsHash = this.generateTagsHash(tags);
      const cacheKey = this.generateCacheKey('similarity', tagsHash, null, options);

      const cachedData = await StorageManager.getCacheItem(cacheKey);

      if (!cachedData) {
        return null;
      }

      // 验证缓存数据
      if (!this.validateCacheData(cachedData, 'similarity')) {
        await this.invalidateCache(cacheKey);
        return null;
      }

      console.log(`使用缓存的相似性分析: ${cacheKey}`);

      // 更新使用统计
      await StorageManager.recordUsage('cache_hit_similarity', {
        cacheKey,
        age: Date.now() - cachedData.metadata.createdAt
      });

      return cachedData.similarGroups;
    } catch (error) {
      console.error('获取缓存相似性分析失败:', error);
      return null;
    }
  }

  /**
   * 缓存 AI 标签审计结果
   */
  static async cacheTagAudit(tags, auditResult, options = {}) {
    try {
      const tagsHash = this.generateTagsHash(tags);
      const cacheKey = this.generateCacheKey('audit', tagsHash, null, options);
      const cacheData = {
        audit: auditResult,
        metadata: {
          tagsHash,
          createdAt: Date.now(),
          version: this.CACHE_VERSIONS.AUDIT,
          tagsCount: tags.length
        }
      };
      const expirationHours = await this.getCacheExpirationHours();
      await StorageManager.storeCache(cacheKey, cacheData, expirationHours);
      return true;
    } catch (e) {
      console.error('缓存标签审计失败:', e);
      return false;
    }
  }

  /**
   * 获取缓存的标签审计
   */
  static async getCachedTagAudit(tags, options = {}) {
    try {
      const tagsHash = this.generateTagsHash(tags);
      const cacheKey = this.generateCacheKey('audit', tagsHash, null, options);
      const cached = await StorageManager.getCacheItem(cacheKey);
      if (!cached) return null;
      if (!this.validateCacheData(cached, 'audit')) return null;
      return cached.audit;
    } catch (e) {
      return null;
    }
  }

  /**
   * 缓存用户标签列表
   */
  static async cacheUserTags(tags) {
    try {
      const cacheData = {
        tags: [...tags].sort(), // 排序以便比较
        metadata: {
          count: tags.length,
          createdAt: Date.now(),
          hash: this.generateTagsHash(tags)
        }
      };

      // 用户标签缓存较短时间（1小时）
      await StorageManager.storeCache(this.CACHE_KEYS.USER_TAGS, cacheData, 1);
      return true;
    } catch (error) {
      console.error('缓存用户标签失败:', error);
      return false;
    }
  }

  /**
   * 获取缓存的用户标签
   */
  static async getCachedUserTags() {
    try {
      const cachedData = await StorageManager.getCacheItem(this.CACHE_KEYS.USER_TAGS);

      if (!cachedData || !cachedData.tags) {
        return null;
      }

      return cachedData.tags;
    } catch (error) {
      console.error('获取缓存用户标签失败:', error);
      return null;
    }
  }

  /**
   * 检查用户标签是否已更新
   */
  static async isUserTagsUpdated(currentTags) {
    try {
      const cachedData = await StorageManager.getCacheItem(this.CACHE_KEYS.USER_TAGS);

      if (!cachedData) {
        return true; // 没有缓存，视为已更新
      }

      const currentHash = this.generateTagsHash(currentTags);
      return currentHash !== cachedData.metadata.hash;
    } catch (error) {
      return true; // 出错时视为已更新
    }
  }

  /**
   * 智能缓存清理
   */
  static async intelligentCacheCleanup() {
    try {
      const cache = await StorageManager.getCache();
      const now = Date.now();
      let cleanedCount = 0;
      let freedSpace = 0;

      // 统计各类缓存
      const cacheStats = {
        recommendations: 0,
        similarity: 0,
        expired: 0,
        corrupted: 0
      };

      const keysToDelete = [];

      for (const [key, item] of Object.entries(cache)) {
        // 检查是否过期
        if (item.expirationTime < now) {
          keysToDelete.push(key);
          cacheStats.expired++;
          continue;
        }

        // 检查数据完整性
        if (!this.validateCacheItem(item)) {
          keysToDelete.push(key);
          cacheStats.corrupted++;
          continue;
        }

        // 统计缓存类型
        if (key.includes('recommendations')) {
          cacheStats.recommendations++;
        } else if (key.includes('similarity')) {
          cacheStats.similarity++;
        }
      }

      // 如果缓存过多，清理最旧的
      const maxCacheItems = 100;
      const totalItems = Object.keys(cache).length - keysToDelete.length;

      if (totalItems > maxCacheItems) {
        const sortedItems = Object.entries(cache)
          .filter(([key]) => !keysToDelete.includes(key))
          .sort(([, a], [, b]) => a.createdAt - b.createdAt);

        const itemsToRemove = totalItems - maxCacheItems;
        for (let i = 0; i < itemsToRemove; i++) {
          keysToDelete.push(sortedItems[i][0]);
        }
      }

      // 执行清理
      if (keysToDelete.length > 0) {
        for (const key of keysToDelete) {
          if (cache[key]) {
            freedSpace += this.estimateItemSize(cache[key]);
            delete cache[key];
            cleanedCount++;
          }
        }

        await StorageManager.setCache(cache);
      }

      const cleanupResult = {
        cleanedCount,
        freedSpaceKB: Math.round(freedSpace / 1024),
        cacheStats,
        remainingItems: Object.keys(cache).length
      };

      console.log('智能缓存清理完成:', cleanupResult);

      // 记录清理统计
      await StorageManager.recordUsage('cache_cleanup', cleanupResult);

      return cleanupResult;
    } catch (error) {
      console.error('智能缓存清理失败:', error);
      return null;
    }
  }

  /**
   * 预热缓存
   */
  static async warmupCache(notes, tags) {
    try {
      console.log('开始预热缓存...');

      // 缓存用户标签
      await this.cacheUserTags(tags);

      // 为最近的笔记预生成缓存键
      const recentNotes = notes
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, 10); // 只处理最近10条笔记

      const warmupTasks = recentNotes.map(note => {
        const contentHash = this.generateContentHash(note.content);
        const tagsHash = this.generateTagsHash(tags);

        return {
          contentHash,
          tagsHash,
          noteId: note.id
        };
      });

      console.log(`预热缓存完成，处理了 ${warmupTasks.length} 条笔记`);
      return warmupTasks;
    } catch (error) {
      console.error('预热缓存失败:', error);
      return [];
    }
  }

  /**
   * 获取缓存统计信息
   */
  static async getCacheStatistics() {
    try {
      const cache = await StorageManager.getCache();
      const now = Date.now();

      const stats = {
        totalItems: 0,
        totalSizeKB: 0,
        byType: {
          recommendations: 0,
          similarity: 0,
          userTags: 0,
          other: 0
        },
        byAge: {
          lessThan1Hour: 0,
          lessThan1Day: 0,
          lessThan1Week: 0,
          older: 0
        },
        expired: 0,
        corrupted: 0
      };

      for (const [key, item] of Object.entries(cache)) {
        stats.totalItems++;
        stats.totalSizeKB += this.estimateItemSize(item) / 1024;

        // 按类型统计
        if (key.includes('recommendations')) {
          stats.byType.recommendations++;
        } else if (key.includes('similarity')) {
          stats.byType.similarity++;
        } else if (key.includes('user_tags')) {
          stats.byType.userTags++;
        } else {
          stats.byType.other++;
        }

        // 检查是否过期
        if (item.expirationTime < now) {
          stats.expired++;
          continue;
        }

        // 检查完整性
        if (!this.validateCacheItem(item)) {
          stats.corrupted++;
          continue;
        }

        // 按年龄统计
        const age = now - (item.createdAt || item.expirationTime - 24 * 60 * 60 * 1000);
        if (age < 60 * 60 * 1000) {
          stats.byAge.lessThan1Hour++;
        } else if (age < 24 * 60 * 60 * 1000) {
          stats.byAge.lessThan1Day++;
        } else if (age < 7 * 24 * 60 * 60 * 1000) {
          stats.byAge.lessThan1Week++;
        } else {
          stats.byAge.older++;
        }
      }

      stats.totalSizeKB = Math.round(stats.totalSizeKB);
      return stats;
    } catch (error) {
      console.error('获取缓存统计失败:', error);
      return null;
    }
  }

  /**
   * 批量失效缓存
   */
  static async batchInvalidateCache(pattern) {
    try {
      const cache = await StorageManager.getCache();
      const keysToDelete = [];

      for (const key of Object.keys(cache)) {
        if (key.includes(pattern)) {
          keysToDelete.push(key);
        }
      }

      for (const key of keysToDelete) {
        delete cache[key];
      }

      await StorageManager.setCache(cache);

      console.log(`批量失效缓存完成，删除了 ${keysToDelete.length} 个项目`);
      return keysToDelete.length;
    } catch (error) {
      console.error('批量失效缓存失败:', error);
      return 0;
    }
  }

  /**
   * 清除所有缓存
   */
  static async clearAll() {
    try {
      // 获取当前缓存统计
      const stats = await this.getCacheStatistics();

      // 清除所有缓存
      await StorageManager.setCache({});

      console.log('所有缓存已清除');

      // 记录清除操作
      await StorageManager.recordUsage('cache_clear_all', stats);

      return true;
    } catch (error) {
      console.error('清除所有缓存失败:', error);
      return false;
    }
  }

  /**
   * 验证缓存数据完整性
   */
  static validateCacheData(cacheData, type) {
    if (!cacheData || typeof cacheData !== 'object') {
      return false;
    }

    if (!cacheData.metadata || !cacheData.metadata.createdAt) {
      return false;
    }

    switch (type) {
      case 'recommendations':
        return Array.isArray(cacheData.recommendations) &&
               cacheData.recommendations.every(rec =>
                 rec.tag && typeof rec.confidence === 'number'
               );

      case 'similarity':
        return Array.isArray(cacheData.similarGroups) &&
               cacheData.similarGroups.every(group =>
                 Array.isArray(group.tags) && group.tags.length >= 2
               );

      case 'audit':
        return cacheData.audit && typeof cacheData.audit === 'object';

      default:
        return true;
    }
  }

  /**
   * 验证缓存项
   */
  static validateCacheItem(item) {
    return item &&
           typeof item === 'object' &&
           typeof item.expirationTime === 'number' &&
           item.data;
  }

  /**
   * 估算缓存项大小
   */
  static estimateItemSize(item) {
    try {
      return JSON.stringify(item).length * 2; // 粗略估算（UTF-16编码）
    } catch {
      return 1000; // 默认估算值
    }
  }

  /**
   * 失效特定缓存
   */
  static async invalidateCache(cacheKey) {
    try {
      const cache = await StorageManager.getCache();
      if (cache[cacheKey]) {
        delete cache[cacheKey];
        await StorageManager.setCache(cache);
        return true;
      }
      return false;
    } catch (error) {
      console.error('失效缓存失败:', error);
      return false;
    }
  }

  /**
   * 获取缓存过期时间配置
   */
  static async getCacheExpirationHours() {
    try {
      const config = await StorageManager.getConfig();
      return config.cacheExpirationHours || 24;
    } catch {
      return 24; // 默认24小时
    }
  }
}

// 定期执行智能缓存清理（每2小时）
setInterval(() => {
  CacheManager.intelligentCacheCleanup().catch(console.error);
}, 2 * 60 * 60 * 1000);

// 缓存版本定义 - 用于缓存失效
CacheManager.CACHE_VERSIONS = {
  RECOMMENDATIONS: 'v1.2',
  SIMILARITY: 'v1.1',
  USER_TAGS: 'v1.0',
  AUDIT: 'v1.0'
};

// 缓存键定义
CacheManager.CACHE_KEYS = {
  USER_TAGS: 'flomo_user_tags',
  SIMILARITY_ANALYSIS: 'flomo_similarity_analysis'
};

console.log('CacheManager 已加载');