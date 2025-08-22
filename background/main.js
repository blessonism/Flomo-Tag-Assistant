/**
 * Background Service Worker - 主入口文件
 * 处理消息路由、扩展生命周期管理和错误处理
 */

/* global TagHealth, GovernanceQueue */


// 导入其他模块
importScripts(
  'storageManager.js',
  'openaiService.js',
  'tagAnalyzer.js',
  'tagHealth_v2.js',
  'governanceQueue.js',
  'cacheManager.js',
  'batchProcessor.js',
  'errorHandler.js'
);

class BackgroundManager {
  constructor() {
    this.messageHandlers = new Map();
    this.setupMessageHandlers();
    this.setupLifecycleHandlers();
  }

  /**
   * 设置消息处理器
   */
  setupMessageHandlers() {
    // 智能标签推荐相关
    this.messageHandlers.set('GET_TAG_RECOMMENDATIONS', this.handleGetTagRecommendations.bind(this));
    this.messageHandlers.set('ANALYZE_TAG_SIMILARITY', this.handleAnalyzeTagSimilarity.bind(this));

    // 冗余标签处理相关
    this.messageHandlers.set('FIND_DUPLICATE_TAGS', this.handleFindDuplicateTags.bind(this));
    this.messageHandlers.set('MERGE_TAGS', this.handleMergeTags.bind(this));

    // AI 标签体系审计
    this.messageHandlers.set('ANALYZE_TAG_SYSTEM', this.handleAnalyzeTagSystem.bind(this));

    // 批量操作相关
    this.messageHandlers.set('BATCH_ADD_TAGS', this.handleBatchAddTags.bind(this));

    // 配置和存储相关
    this.messageHandlers.set('SAVE_CONFIG', this.handleSaveConfig.bind(this));
    this.messageHandlers.set('GET_CONFIG', this.handleGetConfig.bind(this));
    this.messageHandlers.set('GET_API_KEY', this.handleGetApiKey.bind(this));
    this.messageHandlers.set('CLEAR_CACHE', this.handleClearCache.bind(this));
    this.messageHandlers.set('TEST_API_CONNECTION', this.handleTestApiConnection.bind(this));
    this.messageHandlers.set('REPORT_ERROR', this.handleReportError.bind(this));
    this.messageHandlers.set('CONTENT_SCRIPT_READY', this.handleContentScriptReady.bind(this));
    // 页面变化通知（内容脚本非阻塞上报）
    this.messageHandlers.set('PAGE_CHANGED', this.handlePageChanged.bind(this));

    // 用户标签库持久化
    this.messageHandlers.set('GET_USER_TAGS', this.handleGetUserTags.bind(this));
    this.messageHandlers.set('SAVE_USER_TAGS', this.handleSaveUserTags.bind(this));

    // 标签分析V2（MVP）
    this.messageHandlers.set('ANALYZE_TAGS_V2', this.handleAnalyzeTagsV2.bind(this));
    // AI 聚类（实验）
    this.messageHandlers.set('ANALYZE_TAGS_AI', this.handleAnalyzeTagsAI.bind(this));

    // 治理队列（MVP）
    this.messageHandlers.set('QUEUE_GET', this.handleQueueGet.bind(this));
    this.messageHandlers.set('QUEUE_CLEAR', this.handleQueueClear.bind(this));
    this.messageHandlers.set('QUEUE_ENQUEUE', this.handleQueueEnqueue.bind(this));
    this.messageHandlers.set('QUEUE_PREVIEW', this.handleQueuePreview.bind(this));
    this.messageHandlers.set('QUEUE_APPLY', this.handleQueueApply.bind(this));
    this.messageHandlers.set('QUEUE_UNDO', this.handleQueueUndo.bind(this));

    // 诊断：简单 PING
    this.messageHandlers.set('PING', async ()=>'pong');
  }

  /**
   * 设置扩展生命周期处理器
   */
  setupLifecycleHandlers() {
    // 扩展安装时的初始化
    chrome.runtime.onInstalled.addListener((details) => {
      this.handleInstalled(details);
    });

    // 扩展启动时的初始化
    chrome.runtime.onStartup.addListener(() => {
      this.handleStartup();
      // 尽早初始化 OpenAI（非阻塞）
      OpenAIService.initialize().catch(err=>console.warn('OpenAI init failed (startup):', err?.message));
    });

    // 消息监听
    console.log('[BG] service worker initialized');
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // 保持消息通道开放用于异步响应
    });
  }

  /**
   * 处理扩展安装事件
   */
  async handleInstalled(details) {
    try {
      if (details.reason === 'install') {
        console.log('Flomo标签管理器扩展已安装');

        // 初始化默认配置
        await StorageManager.initializeDefaults();

        // 可选：打开欢迎页面或设置页面
        // 安装后也初始化（非阻塞）
        OpenAIService.initialize().catch(err=>console.warn('OpenAI init failed (install):', err?.message));
        chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
      } else if (details.reason === 'update') {
        console.log('Flomo标签管理器扩展已更新');

        // 处理更新逻辑，如数据迁移
        await this.handleUpdate(details.previousVersion);
      }
    } catch (error) {
      ErrorHandler.logError(error, 'handleInstalled');
    }
  }

  /**
   * 处理扩展启动事件
   */
  async handleStartup() {
    try {
      console.log('Flomo标签管理器扩展已启动');

      // 清理过期缓存
      await CacheManager.cleanExpiredCache();

      // 检查配置完整性
      await this.validateConfiguration();
    } catch (error) {
      ErrorHandler.logError(error, 'handleStartup');
    }
  }

  /**
   * 处理来自content script或popup的消息
   */
  async handleMessage(message, sender, sendResponse) {
    try {
      const { type, data } = message;
      console.log('[BG] onMessage:', type, { from: sender?.tab?.url || 'unknown' });

      if (!this.messageHandlers.has(type)) {
        throw new Error(`Unknown message type: ${type}`);
      }

      const handler = this.messageHandlers.get(type);
      const result = await handler(data, sender);
      const safeStringify = (v)=>{ try { return typeof v === 'string' ? v : JSON.stringify(v); } catch { return '[Unserializable]'; } };
      console.log('[BG] respond:', type, safeStringify(result));

      sendResponse({ success: true, data: result });
    } catch (error) {
      console.error('[BG] respond:', message?.type, { ok: false, error: error?.message });
      ErrorHandler.logError(error, 'handleMessage', { messageType: message.type });
      sendResponse({ success: false, error: error.message });
    }
  }

  /**
   * 处理标签推荐请求
   */
  async handleGetTagRecommendations(data) {
    try {
      const { notes, existingTags, options = {} } = data;

      if (!notes || !existingTags) {
        throw new Error('Missing required parameters: notes or existingTags');
      }

      const allRecommendations = [];

      for (const note of notes) {
        const contentHash = CacheManager.generateContentHash(note.content);

        // 检查缓存
        const cachedResult = await CacheManager.getCachedRecommendations(
          contentHash,
          existingTags,
          options
        );

        if (cachedResult) {
          allRecommendations.push({
            noteId: note.id,
            recommendations: cachedResult
          });
          continue;
        }

        // 调用OpenAI API进行分析
        const recommendations = await OpenAIService.getTagRecommendations(
          note.content,
          existingTags,
          options
        );

        // 缓存结果
        await CacheManager.cacheRecommendations(
          contentHash,
          existingTags,
          recommendations,
          options
        );

        allRecommendations.push({
          noteId: note.id,
          recommendations
        });
      }

      // 新：将 per-note 的分级结果“合并”为整体两桶，便于 UI 展示
      const merged = { inLibrary: [], outOfLibrary: [] };
      for (const item of allRecommendations) {
        const rec = item.recommendations;
        if (Array.isArray(rec)) {
          // 兼容老返回，直接合并到 inLibrary
          merged.inLibrary.push(...rec);
        } else {
          merged.inLibrary.push(...(rec.inLibrary || []));
          merged.outOfLibrary.push(...(rec.outOfLibrary || []));
        }
      }

      // 简单去重（按 tag）并按置信度排序
      const dedup = (arr)=>{
        const map=new Map();
        for(const r of arr){
          if(!r || !r.tag) continue;
          const e=map.get(r.tag);
          if(!e || (r.confidence||0)>(e.confidence||0)) map.set(r.tag,r);
        }
        return Array.from(map.values()).sort((a,b)=> (b.confidence||0)-(a.confidence||0));
      };

      return {
        byNote: allRecommendations,
        inLibrary: dedup(merged.inLibrary).slice(0, (data.options?.inLibraryCount)||3),
        outOfLibrary: dedup(merged.outOfLibrary).slice(0, (data.options?.outLibraryCount)||3)
      };
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleGetTagRecommendations');
      throw new Error(info.message || '获取标签推荐失败');
    }
  }

  /**
   * 处理标签相似性分析请求
   */
  async handleAnalyzeTagSimilarity(data) {
    try {
      const { tags, threshold = 0.8, algorithm = 'hybrid' } = data;

      if (!tags || !Array.isArray(tags)) {
        throw new Error('Invalid tags parameter');
      }

      // 检查缓存
      const cachedResult = await CacheManager.getCachedSimilarityAnalysis(tags, { threshold, algorithm });

      if (cachedResult) {
        return cachedResult;
      }

      // 执行分析
      const similarGroups = await TagAnalyzer.findSimilarTags(tags, threshold, algorithm);

      // 缓存结果
      await CacheManager.cacheSimilarityAnalysis(tags, similarGroups, { threshold, algorithm });

      return similarGroups;
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleAnalyzeTagSimilarity');
      throw new Error(info.message || '标签相似性分析失败');
    }
  }

  /**
   * 处理查找重复标签请求
   */
  async handleFindDuplicateTags(data) {
    try {
      const { tags, options = {} } = data;

      if (!tags || !Array.isArray(tags)) {
        throw new Error('Invalid tags parameter');
      }

      const duplicateResults = await TagAnalyzer.findDuplicateTags(tags, options);

      // 生成分析报告
      const report = TagAnalyzer.generateAnalysisReport(tags, duplicateResults, []);

      return {
        duplicates: duplicateResults,
        report
      };
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleFindDuplicateTags');
      throw new Error(info.message || '查找重复标签失败');
    }
  }

  /**
   * 处理标签合并请求
   */
  async handleMergeTags(data) {
    const { tagGroups, mergeStrategy = 'keep_most_used' } = data;

    if (!tagGroups || !Array.isArray(tagGroups)) {
      throw new Error('Invalid tagGroups parameter');
    }

    return await TagAnalyzer.mergeTags(tagGroups, mergeStrategy);
  }

  /**
   * 处理批量添加标签请求
   */
  async handleBatchAddTags(data) {
    const { noteIds, tags, options = {} } = data;

    if (!noteIds || !tags || !Array.isArray(noteIds) || !Array.isArray(tags)) {
      throw new Error('Invalid parameters for batch operation');
    }

    return await BatchProcessor.addTagsToNotes(noteIds, tags, options);
  }

  /**
   * 处理保存配置请求
   */
  async handleSaveConfig(data) {
    const { config, apiKey } = data;

    if (!config || typeof config !== 'object') {
      throw new Error('Invalid config parameter');
    }

    // 先保存API密钥（如果提供了）
    if (apiKey) {
      await StorageManager.storeApiKey(apiKey);
    }

    // 然后保存配置
    return await StorageManager.saveConfig(config);
  }

  /**
   * 处理获取配置请求
   */
  async handleGetConfig() {
    return await StorageManager.getConfig();
  }

  /**
   * 处理获取API密钥请求
   */
  async handleGetApiKey() {
    return await StorageManager.getApiKey();
  }

  /**
   * 处理清理缓存请求
   */
  async handleClearCache() {
    return await CacheManager.clearAll();
  }

  /**
   * 处理 AI 标签体系审计请求
   */
  async handleAnalyzeTagSystem(_data) {
    try {
      let { tags } = _data || {};
      const tagStats = (_data && _data.tagStats) || [];
      const options = (_data && _data.options) || {};

      if (!tags || !Array.isArray(tags) || tags.length === 0) {
        const cachedTags = await CacheManager.getCachedUserTags();
        if (cachedTags) tags = cachedTags;
      }

      if (!tags || !Array.isArray(tags) || tags.length === 0) {
        throw new Error('未提供标签列表，且无可用缓存');
      }

      // 缓存命中
      const cachedAudit = await CacheManager.getCachedTagAudit(tags, options);
      if (cachedAudit) return { source: 'cache', ...cachedAudit };

      // 执行AI审计
      const audit = await OpenAIService.getTagAuditAnalysis(tags, tagStats || [], {
        topN: options.topN || 100,
        maxTokens: options.maxTokens || 3500,
        temperature: options.temperature || 0.25
      });

      await CacheManager.cacheTagAudit(tags, audit, { topN: options.topN || 100 });
      return { source: 'live', ...audit };
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleAnalyzeTagSystem');
      throw new Error(info.message || 'AI 标签审计失败');
    }
  }

    /**
   * 处理API连接测试请求
   */
  async handleTestApiConnection(data) {
    try {

      console.log('收到API连接测试请求:', data);

      const { apiEndpoint, apiKey, model } = data;

      if (!apiEndpoint || !apiKey) {
        throw new Error('API端点和密钥不能为空');
      }

      console.log('开始测试API连接:', {
        endpoint: apiEndpoint,
        hasApiKey: !!apiKey,
        apiKeyLength: apiKey ? apiKey.length : 0,
        model: model
      });

      // 测试API连接
      const testResult = await OpenAIService.testConnection(apiEndpoint, apiKey, model);

      console.log('API连接测试成功:', testResult);

      return {
        success: true,
        message: '连接测试成功',
        details: testResult
      };
    } catch (error) {
      console.error('API连接测试失败:', error);

      return {
        success: false,
        message: '连接测试失败',
        error: error.message
      };
    }
  }

  /**
   * 处理错误报告请求
   */
  async handleReportError(data) {
    try {
      const { error, pageInfo } = data;

      // 记录错误到控制台和存储
      console.error('[Content Script Error]', error, pageInfo);

      // 可以在这里添加错误统计或上报逻辑
      await ErrorHandler.logError(
        new Error(error.message),
        'content-script',
        pageInfo
      );

      return { success: true };
    } catch (err) {
      console.error('处理错误报告失败:', err);
      return { success: false, error: err.message };
    }
  }

  /**
   * 处理页面变化上报
   */
  async handlePageChanged(data, sender) {
    try {
      const pageType = data?.pageType || 'unknown';
      console.log('[BG] PAGE_CHANGED:', pageType, 'from', sender?.tab?.id);
      // 可在此处执行按页面类型的预热/缓存逻辑
      return { ok: true, pageType };
    } catch (e) {
      ErrorHandler.logError(e, 'handlePageChanged', { data });
      throw e;
    }
  }

  /**
   * 处理Content Script就绪通知
   */
  async handleContentScriptReady(data) {
    try {
      const { pageType, keyElements } = data;

      console.log('Content Script已就绪:', {
        pageType,
        keyElements: keyElements.length,
        timestamp: new Date().toISOString()
      });

      // 可以在这里添加统计或状态更新逻辑

      return { success: true };
    } catch (error) {
      console.error('处理Content Script就绪通知失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 处理扩展更新
   */
  async handleUpdate(previousVersion) {
    // 这里可以添加版本迁移逻辑
    console.log(`从版本 ${previousVersion} 更新`);

    // 例如：数据格式迁移、新功能初始化等
  }

  /**
   * 读取用户标签库
   */
  async handleGetUserTags() {
    try {
      const tags = await StorageManager.getUserTags();
      return tags || [];
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleGetUserTags');
      throw new Error(info?.message || '获取用户标签失败');
    }
  }

  /**
   * 保存用户标签库
   */
  async handleSaveUserTags(data) {
    try {
      // 防御：限制一次存入的标签条数，避免消息体过大导致通道异常
      if (Array.isArray(data?.tags) && data.tags.length > 2000) {
        console.warn('[BG] handleSaveUserTags trimming large list:', data.tags.length);
        data.tags = data.tags.slice(0, 2000);
      }
      const { tags } = data || {};
      console.log('[BG] handleSaveUserTags called, count:', Array.isArray(tags) ? tags.length : 'invalid');
      if (!Array.isArray(tags)) throw new Error('Invalid tags');
      await StorageManager.storeUserTags(tags);
      console.log('[BG] handleSaveUserTags saved');
      return true;
    } catch (error) {
      console.error('[BG] handleSaveUserTags failed:', error?.message);
      const info = ErrorHandler.handleError(error, 'handleSaveUserTags');
      throw new Error(info?.message || '保存用户标签失败');
    }
  }

  /**
   * 分析标签V2（MVP）：本地集群 + 健康度评分 + 统计
   */
  async handleAnalyzeTagsV2(data) {
    const startedAt = Date.now();
    try {
      const { tags = [], options = {} } = data || {};
      const opt = {
        topN: Math.max(10, Math.min(200, parseInt(options.topN || 60))),
        threshold: typeof options.threshold === 'number' ? options.threshold : 0.65,
        algo: options.algo || 'local_v1'
      };
      console.log('[BG][AnalyzeV2] request:', { count: Array.isArray(tags)? tags.length : 0, opt });

      // 1) 预处理与截断
      const take = Array.isArray(tags) ? tags.slice(0, opt.topN) : [];

      // 2) 轻量聚类：按首字符做桶 + 局部二元组相似度
      const buckets = new Map();
      for (const t of take) {
        const key = (t || '').toString().trim().charAt(0) || '#';
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(t);
      }
      const clusters = [];
      buckets.forEach(arr => {
        if (!arr.length) return;
        // 选第一个为中心，筛选 jaccard>=threshold
        const center = arr[0];
        const ok = arr.filter(x => {
          try { return TagAnalyzer.jaccardSimilarity(center, x) >= opt.threshold; } catch { return false; }
        });
        clusters.push({ center, items: Array.from(new Set(ok)) });
      });
      clusters.sort((a,b)=> b.items.length - a.items.length);
      const topClusters = clusters.slice(0, 12);

      // 3) 健康度评分（MVP）
      const health = TagHealth.computeHealth(take, {});

      // 4) 汇总统计
      const stats = {
        total: take.length,
        clusters: topClusters.length,
        avgClusterSize: topClusters.length ? +(topClusters.reduce((s,c)=> s + c.items.length, 0)/topClusters.length).toFixed(2) : 0,
      };

      const elapsedMs = Date.now() - startedAt;
      console.log('[BG][AnalyzeV2] done:', { clusters: topClusters.length, elapsedMs, health: health.score });
      return { clusters: topClusters, health, stats, elapsedMs, version: 'local-mvp-1' };
    } catch (error) {
      const elapsedMs = Date.now() - startedAt;
      console.error('[BG][AnalyzeV2] failed:', error?.message, { elapsedMs });
      const info = ErrorHandler.handleError(error, 'handleAnalyzeTagsV2');
      throw new Error(info?.message || '分析失败（V2）');
    }
  }

  /**
   * AI 嵌入聚类（实验）
   */
  async handleAnalyzeTagsAI(data) {
    const startedAt = Date.now();
    try {
      const { tags = [], options = {} } = data || {};
      const take = Array.isArray(tags) ? tags.slice(0, Math.max(10, Math.min(200, parseInt(options.topN||80)))) : [];
      const strictness = Math.max(70, Math.min(95, parseInt(options.strictness || 82)));
      console.log('[BG][AnalyzeAI] start(chat)', { n: take.length, strictness });
      const clusters = await OpenAIService.generateClustersByChat(take, { strictness });
      const health = TagHealth.computeHealth(take, {});
      const stats = { total: take.length, clusters: clusters.length, avgClusterSize: clusters.length? +(clusters.reduce((s,c)=>s+c.items.length,0)/clusters.length).toFixed(2):0 };
      const elapsedMs = Date.now() - startedAt;
      console.log('[BG][AnalyzeAI] done(chat)', { clusters: clusters.length, elapsedMs, avgClusterSize: stats.avgClusterSize });
      return { clusters, health, stats, elapsedMs, version: 'ai-chat-1' };
    } catch (error) {
      const elapsedMs = Date.now() - startedAt;
      console.error('[BG][AnalyzeAI] failed(chat):', error?.message, { elapsedMs });
      const info = ErrorHandler.handleError(error, 'handleAnalyzeTagsAI');
      throw new Error(info?.message || 'AI 聚类失败');
    }
  }


  /**
   * 治理队列：读取队列
   */
  async handleQueueGet(_data) {
    try {
      return GovernanceQueue.getQueue();
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleQueueGet');
      throw new Error(info?.message || '获取治理队列失败');
    }
  }

  /**
   * 治理队列：清空队列
   */
  async handleQueueClear(_data) {
    try {
      return GovernanceQueue.clear();
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleQueueClear');
      throw new Error(info?.message || '清空治理队列失败');
    }
  }

  /**
   * 治理队列：入队一个操作
   */
  async handleQueueEnqueue(data) {
    try {
      const type = (data && data.type) || (data && data.operation) || '';
      const payload = (data && data.payload) || {};
      if (!type) throw new Error('缺少操作类型');
      return GovernanceQueue.enqueue({ type, payload });
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleQueueEnqueue');
      throw new Error(info?.message || '加入治理操作失败');
    }
  }

  /**
   * 治理队列：预览应用后的效果
   */
  async handleQueuePreview(_data) {
    try {
      return await GovernanceQueue.preview();
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleQueuePreview');
      throw new Error(info?.message || '预览治理操作失败');
    }
  }

  /**
   * 治理队列：应用操作
   */
  async handleQueueApply(_data) {
    try {
      return await GovernanceQueue.apply();
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleQueueApply');
      throw new Error(info?.message || '应用治理操作失败');
    }
  }

  /**
   * 治理队列：撤销上次应用
   */
  async handleQueueUndo(_data) {
    try {
      return await GovernanceQueue.undo();
    } catch (error) {
      const info = ErrorHandler.handleError(error, 'handleQueueUndo');
      throw new Error(info?.message || '撤销治理操作失败');
    }
  }

  /**
   * 验证配置完整性
   */
  async validateConfiguration() {
    const config = await StorageManager.getConfig();

    if (!config.hasApiKey) {
      console.warn('OpenAI API密钥未配置');
    }

    // 其他配置验证逻辑
  }
}

// 初始化Background Manager
new BackgroundManager();

// 错误监听
self.addEventListener('error', (event) => {
  ErrorHandler.logError(event.error, 'globalError');
});

self.addEventListener('unhandledrejection', (event) => {
  ErrorHandler.logError(event.reason, 'unhandledPromiseRejection');
});

console.log('Flomo标签管理器 Background Service Worker 已启动');