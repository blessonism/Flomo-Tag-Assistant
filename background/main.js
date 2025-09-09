/**
 * Background Service Worker - 主入口文件
 * 处理消息路由、扩展生命周期管理和错误处理
 */

/* global TagHealth */


// 导入其他模块
importScripts(
  'storageManager.js',
  'openaiService.js',
  'tagAnalyzer.js',
  'tagHealth_v2.js',
  'cacheManager.js',
  'batchProcessor.js',
  'errorHandler.js',
  'handlers/TagLibraryHandler.js'
);

class BackgroundManager {
  constructor() {
    this.messageHandlers = new Map();
    this.tagLibraryHandler = new TagLibraryHandler();
    this.startTime = Date.now();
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
    this.messageHandlers.set('CLEAR_TAG_CACHE', this.handleClearTagCache.bind(this));
    this.messageHandlers.set('TEST_API_CONNECTION', this.handleTestApiConnection.bind(this));
    this.messageHandlers.set('REPORT_ERROR', this.handleReportError.bind(this));
    this.messageHandlers.set('CONTENT_SCRIPT_READY', this.handleContentScriptReady.bind(this));
    // 页面变化通知（内容脚本非阻塞上报）
    this.messageHandlers.set('PAGE_CHANGED', this.handlePageChanged.bind(this));

    // 用户标签库持久化（旧版本兼容）
    this.messageHandlers.set('GET_USER_TAGS', this.handleGetUserTags.bind(this));
    this.messageHandlers.set('SAVE_USER_TAGS', this.handleSaveUserTags.bind(this));

    // 新一代标签库管理
    this.messageHandlers.set('GET_TAG_LIBRARY', this.handleGetTagLibrary.bind(this));
    this.messageHandlers.set('SAVE_TAG_LIBRARY', this.handleSaveTagLibrary.bind(this));
    this.messageHandlers.set('BACKUP_TAG_LIBRARY', this.handleBackupTagLibrary.bind(this));
    this.messageHandlers.set('RESTORE_TAG_LIBRARY', this.handleRestoreTagLibrary.bind(this));
    this.messageHandlers.set('SYNC_TAG_USAGE', this.handleSyncTagUsage.bind(this));
    this.messageHandlers.set('SEARCH_TAGS', this.handleSearchTags.bind(this));
    this.messageHandlers.set('GET_TAG_SUGGESTIONS', this.handleGetTagSuggestions.bind(this));

    // 标签分析V2（MVP）
    this.messageHandlers.set('ANALYZE_TAGS_V2', this.handleAnalyzeTagsV2.bind(this));
    // AI 聚类（实验）
    this.messageHandlers.set('ANALYZE_TAGS_AI', this.handleAnalyzeTagsAI.bind(this));
    // 重复标签检测（重构版）
    this.messageHandlers.set('DETECT_DUPLICATE_TAGS', this.handleDetectDuplicateTags.bind(this));

    // 治理队列相关功能已删除

    // 诊断：简单 PING
    this.messageHandlers.set('PING', async ()=>'pong');

    // Service Worker唤醒（增强版）
    this.messageHandlers.set('WAKE_UP', async (data) => {
      const timestamp = new Date().toISOString();
      const attempt = data?.attempt || 1;

      console.log(`[BG] Service Worker已唤醒 (尝试 ${attempt})`, {
        timestamp,
        uptime: Date.now() - (this.startTime || Date.now()),
        memoryUsage: this.getMemoryUsage()
      });

      // 确保关键服务已初始化
      await this.ensureServicesReady();

      return {
        status: 'awake',
        timestamp,
        attempt,
        services: {
          openai: !!this.openaiService,
          storage: !!chrome.storage,
          tagLibrary: !!this.tagLibraryHandler
        }
      };
    });

    // Service Worker保活
    this.messageHandlers.set('KEEP_ALIVE', async () => {
      // 静默处理，不输出日志
      return 'alive';
    });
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

    // 消息监听 - 修复异步响应问题
    console.log('[BG] service worker initialized');
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      // 使用异步包装器确保正确处理异步响应
      (async () => {
        try {
          await this.handleMessage(message, sender, sendResponse);
        } catch (error) {
          console.error('[BG] Message handler error:', error);
          // 确保即使出错也要发送响应
          sendResponse({ 
            success: false, 
            error: error.message || '处理消息时发生未知错误' 
          });
        }
      })();
      
      return true; // 保持消息通道开放用于异步响应
    });

    // 长连接端口（用于在重任务期间保持唤醒）
    chrome.runtime.onConnect.addListener((port) => {
      try {
        if (port?.name === 'KEEP_ALIVE_PORT') {
          console.log('[BG] KEEP_ALIVE_PORT connected');
          port.onMessage.addListener((msg) => {
            if (msg?.type === 'PING') {
              port.postMessage({ type: 'PONG', ts: Date.now() });
            }
          });
          port.onDisconnect.addListener(() => {
            console.log('[BG] KEEP_ALIVE_PORT disconnected');
          });
        }
      } catch (e) {
        console.warn('[BG] onConnect error:', e?.message);
      }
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
      
      if (!this.messageHandlers.has(type)) {
        throw new Error(`Unknown message type: ${type}`);
      }

      const handler = this.messageHandlers.get(type);
      
      // 为AI相关操作添加超时保护，防止Service Worker长时间阻塞
      const AI_OPERATIONS = ['GET_TAG_RECOMMENDATIONS', 'ANALYZE_TAG_SYSTEM', 'ANALYZE_TAGS'];
      const isAIOperation = AI_OPERATIONS.includes(type);
      
      let result;
      if (isAIOperation) {
        // AI操作设置45秒超时保护
        result = await Promise.race([
          handler(data, sender),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('AI服务处理超时，请稍后重试')), 45000)
          )
        ]);
      } else {
        result = await handler(data, sender);
      }

      sendResponse({ success: true, data: result });
    } catch (error) {
      console.error(`[BG] ${message?.type} failed:`, error.message);
      ErrorHandler.logError(error, 'handleMessage', { messageType: message.type });
      sendResponse({ success: false, error: error.message });
    }
  }

  /**
   * 处理标签推荐请求 - 简化版
   * 需求1：从现有标签库匹配3个最符合的标签
   * 需求2：AI生成3个不在标签库中的新标签
   */
  async handleGetTagRecommendations(data) {
    try {
      const { notes, existingTags, options = {} } = data;
      
      if (!notes || !existingTags || notes.length === 0) {
        throw new Error('缺少笔记内容或现有标签库');
      }

      const combinedContent = notes.map(note => note.content || '').join('\n');

      // 确保OpenAI服务可用
      const openaiStatus = await OpenAIService.getStatus();
      if (!openaiStatus.ready) {
        await OpenAIService.initialize();
      }

      // 调用OpenAI获取推荐（集成动态标签数量）
      const recommendations = await OpenAIService.getTagRecommendations(
        combinedContent,
        existingTags,
        {
          focusRange: options.focusRange || 70,                    // 传递焦点范围
          confidenceThreshold: options.confidenceThreshold || 0.7,
          // 移除硬编码的数量，让OpenAI服务动态计算
          // inLibraryCount: 3,
          // outOfLibraryCount: 3,
        }
      );

      // 收集置信度数据用于直方图
      const allRecommendations = [
        ...(recommendations.inLibrary || []),
        ...(recommendations.outOfLibrary || [])
      ];
      const confidenceData = allRecommendations.map(item => item.confidence || 0.5);

      console.log('[TagRecommendations] 使用焦点范围:', options.focusRange);
      console.log('[TagRecommendations] 生成标签数量:', allRecommendations.length);
      console.log('[TagRecommendations] 置信度数据:', confidenceData);

      return {
        inLibrary: recommendations.inLibrary || [],
        outOfLibrary: recommendations.outOfLibrary || [],
        confidenceData: confidenceData, // 新增：用于直方图更新
        focusRange: options.focusRange  // 新增：返回使用的焦点范围
      };
      
    } catch (error) {
      throw new Error(`AI推荐失败: ${error.message}`);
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
   * 🔧 处理查找重复标签请求（全局AI重构版）
   */
  async handleFindDuplicateTags(data) {
    try {
      const { tags, tagStats = [], options = {} } = data;

      if (!tags || !Array.isArray(tags)) {
        throw new Error('标签参数无效');
      }

      console.log('[BG] 重复标签检测 - 使用全局AI分析');

      // 🔧 使用全局AI分析进行重复检测
      const globalResult = await OpenAIService.analyzeTagSystemGlobally(tags, tagStats, {
        maxTagsPerBatch: options.maxTagsPerBatch || 150,
        maxTokens: 4000,
        temperature: 0.1 // 更低温度确保一致性
      });

      // 🔧 转换为重复检测格式
      const duplicateResults = {
        exact: globalResult.duplicateGroups.filter(group => group.type === 'exact'),
        fuzzy: globalResult.duplicateGroups.filter(group => group.type === 'fuzzy'),
        hierarchy: globalResult.duplicateGroups.filter(group => group.type === 'variant'),
        statistics: {
          totalTags: tags.length,
          exactDuplicates: globalResult.duplicateGroups.filter(group => group.type === 'exact').length,
          fuzzyDuplicates: globalResult.duplicateGroups.filter(group => group.type === 'fuzzy').length,
          hierarchicalRelations: globalResult.duplicateGroups.filter(group => group.type === 'variant').length
        },
        source: 'global_ai_analysis'
      };

      // 生成分析报告
      const report = TagAnalyzer.generateAnalysisReport(tags, duplicateResults, []);

      console.log('[BG] 重复标签检测完成:', {
        exact: duplicateResults.exact.length,
        fuzzy: duplicateResults.fuzzy.length,
        hierarchy: duplicateResults.hierarchy.length
      });

      return {
        duplicates: duplicateResults,
        report,
        source: 'global_ai_analysis'
      };
    } catch (error) {
      console.error('[BG] 全局重复检测失败，回退到传统方法:', error);

      // 🔧 回退到传统方法
      try {
        const duplicateResults = await TagAnalyzer.findDuplicateTags(tags, options);
        const report = TagAnalyzer.generateAnalysisReport(tags, duplicateResults, []);

        return {
          duplicates: duplicateResults,
          report,
          source: 'fallback_traditional'
        };
      } catch (fallbackError) {
        // 🎯 增强错误信息，便于前端分类处理
        let enhancedError = fallbackError?.message || '查找重复标签失败';

        if (fallbackError?.message?.includes('fetch') || fallbackError?.message?.includes('network')) {
          enhancedError = '网络连接失败，请检查网络设置';
        } else if (fallbackError?.message?.includes('API') || fallbackError?.message?.includes('key')) {
          enhancedError = '请检查OpenAI API配置';
        }

        const info = ErrorHandler.handleError(fallbackError, 'handleFindDuplicateTags');
        throw new Error(enhancedError);
      }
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
   * 🔧 处理 AI 标签体系审计请求（全局AI重构版）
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

      console.log('[BG] 标签体系审计 - 使用全局AI分析');

      // 🔧 使用全局AI分析，根据标签数量调整参数
      const analysisParams = {
        topN: options.topN || 100,
        maxTagsPerBatch: options.maxTagsPerBatch || 150,
        maxTokens: options.maxTokens || 6000,
        temperature: options.temperature || 0.2
      };

      // 🔧 当标签数量过多时，自动调整参数以提高成功率
      if (tags.length > 150) {
        analysisParams.maxTagsPerBatch = Math.min(100, analysisParams.maxTagsPerBatch);
        analysisParams.maxTokens = Math.min(4000, analysisParams.maxTokens);
        console.log('[BG] 标签数量较多，调整分析参数:', analysisParams);
      }

      const globalResult = await OpenAIService.analyzeTagSystemGlobally(tags, tagStats || [], analysisParams);

      // 🔧 转换为审计格式
      const validClusters = (globalResult.clusters || []).map(cluster => ({
        tags: cluster.items || [],
        name: cluster.center || cluster.name || '相似标签组',
        theme: cluster.center || cluster.theme,
        rationale: cluster.reason || '这些标签在语义上相关',
        similarity: cluster.similarity || 0.8,
        confidence: cluster.confidence || 0.8
      })).filter(cluster => cluster.tags.length > 0);

      const audit = {
        healthScore: globalResult.healthScore,
        healthAnalysis: globalResult.healthAnalysis,
        duplicateGroups: globalResult.duplicateGroups,
        qualityIssues: globalResult.duplicateGroups.map(group => ({
          issue: `重复标签组: ${group.type}`,
          tags: group.tags,
          description: group.reason,
          suggestion: `建议保留: ${group.primaryTag}`
        })),
        statistics: globalResult.statistics,
        clusters: validClusters,
        // ⬇️ 补充四类建议，供前端UI显示
        mergeSuggestions: globalResult.mergeSuggestions || [],
        renameSuggestions: globalResult.renameSuggestions || [],
        pruningSuggestions: globalResult.pruningSuggestions || [],
        hierarchySuggestions: globalResult.hierarchySuggestions || [],
        // 🔧 添加overview信息，确保UI正常显示
        overview: {
          totalTags: tags.length,
          themes: validClusters.map(c => c.name).slice(0, 3),
          notes: [`发现${validClusters.length}个标签聚类`, `检测到${globalResult.duplicateGroups.length}个重复组`]
        }
      };

      console.log('[BG] 标签体系审计完成:', {
        healthScore: audit.healthScore,
        duplicateGroups: audit.duplicateGroups.length,
        qualityIssues: audit.qualityIssues.length
      });

      return {
        source: 'global_ai_analysis',
        ...audit
      };
    } catch (error) {
      console.error('[BG] 全局体系审计失败，回退到传统方法:', error);

      // 🔧 回退到传统AI审计方法
      try {
        const audit = await OpenAIService.getTagAuditAnalysis(tags, tagStats || [], {
          topN: options.topN || 100,
          maxTokens: options.maxTokens || 3500,
          temperature: options.temperature || 0.25
        });

        // 🔧 为传统审计添加完整的UI所需字段
        return {
          source: 'fallback_audit',
          ...audit,
          clusters: audit.clusters || [], // 确保有clusters字段
          overview: audit.overview || {
            totalTags: tags.length,
            themes: [],
            notes: [`检测到${audit.duplicateGroups?.length || 0}个重复组`, `健康度评分: ${audit.healthScore || 0}分`]
          }
        };
      } catch (fallbackError) {
        // 🎯 增强错误信息，便于前端分类处理
        let enhancedError = fallbackError?.message || 'AI 标签审计失败';

        if (fallbackError?.message?.includes('fetch') || fallbackError?.message?.includes('network')) {
          enhancedError = '网络连接失败，请检查网络设置';
        } else if (fallbackError?.message?.includes('API') || fallbackError?.message?.includes('key')) {
          enhancedError = '请检查OpenAI API配置';
        } else if (fallbackError?.message?.includes('quota') || fallbackError?.message?.includes('limit')) {
          enhancedError = 'API配额不足，请检查账户余额';
        }

        const info = ErrorHandler.handleError(fallbackError, 'handleAnalyzeTagSystem');
        throw new Error(enhancedError);
      }
    }
  }

  // 聚类详细分析相关方法已删除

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
   * 读取用户标签库 - 优化版：优先从标签库获取
   */
  async handleGetUserTags() {
    try {
      // 优先方案：从新版标签库获取（性能最优，数据最新）
      try {
        const library = await this.tagLibraryHandler.getTagLibrary();
        if (library?.tags && Array.isArray(library.tags) && library.tags.length > 0) {
          const tagNames = library.tags.map(tag => tag.name || tag).filter(Boolean);
          console.log('[BG] 从标签库获取用户标签:', tagNames.length, '个');
          return tagNames;
        }
      } catch (error) {
        console.warn('[BG] 标签库获取失败，使用备用方案:', error.message);
      }

      // 备用方案：从旧版存储获取
      const tags = await StorageManager.getUserTags();
      console.log('[BG] 从旧版存储获取用户标签:', (tags || []).length, '个');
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

  // ==================== 新一代标签库管理 ====================

  /**
   * 获取标签库
   */
  async handleGetTagLibrary(data) {
    return await this.tagLibraryHandler.handleMessage({ type: 'GET_TAG_LIBRARY', data }, null);
  }

  /**
   * 保存标签库
   */
  async handleSaveTagLibrary(data) {
    return await this.tagLibraryHandler.handleMessage({ type: 'SAVE_TAG_LIBRARY', data }, null);
  }

  /**
   * 备份标签库
   */
  async handleBackupTagLibrary(data) {
    return await this.tagLibraryHandler.handleMessage({ type: 'BACKUP_TAG_LIBRARY', data }, null);
  }

  /**
   * 恢复标签库
   */
  async handleRestoreTagLibrary(data) {
    return await this.tagLibraryHandler.handleMessage({ type: 'RESTORE_TAG_LIBRARY', data }, null);
  }

  /**
   * 同步标签使用情况
   */
  async handleSyncTagUsage(data) {
    return await this.tagLibraryHandler.handleMessage({ type: 'SYNC_TAG_USAGE', data }, null);
  }

  /**
   * 搜索标签
   */
  async handleSearchTags(data) {
    return await this.tagLibraryHandler.handleMessage({ type: 'SEARCH_TAGS', data }, null);
  }

  /**
   * 获取标签建议
   */
  async handleGetTagSuggestions(data) {
    return await this.tagLibraryHandler.handleMessage({ type: 'GET_TAG_SUGGESTIONS', data }, null);
  }

  /**
   * 🔧 分析标签V2（全局AI重构版）：一次性完成所有分析
   */
  async handleAnalyzeTagsV2(data) {
    const startedAt = Date.now();
    try {
      const { tags = [], tagStats = [], options = {} } = data || {};
      const opt = {
        topN: Math.max(10, Math.min(200, parseInt(options.topN || 100))),
        mode: options.mode || 'global', // 🔧 默认使用全局模式
        useGlobalAnalysis: options.useGlobalAnalysis !== false, // 🔧 默认启用全局分析
        maxTagsPerBatch: options.maxTagsPerBatch || 150
      };

      console.log('[BG][AnalyzeV2] 全局分析请求:', {
        count: Array.isArray(tags) ? tags.length : 0,
        opt
      });

      // 1) 预处理与截断
      const take = Array.isArray(tags) ? tags.slice(0, opt.topN) : [];
      const relevantStats = Array.isArray(tagStats) ?
        tagStats.filter(stat => take.includes(stat.name)) : [];

      let result;

      // 2) 🔧 选择分析策略
      if (opt.useGlobalAnalysis && take.length >= 5) {
        console.log('[BG] 使用全局AI分析策略');

        // 🔧 使用新的全局AI分析
        const globalResult = await OpenAIService.analyzeTagSystemGlobally(take, relevantStats, {
          maxTagsPerBatch: opt.maxTagsPerBatch,
          maxTokens: 6000,
          temperature: 0.2
        });

        // 🔧 转换为兼容格式
        result = {
          clusters: globalResult.clusters || [],
          health: {
            score: globalResult.healthScore || 75,
            analysis: globalResult.healthAnalysis || {},
            issues: globalResult.duplicateGroups || []
          },
          stats: globalResult.statistics || {
            total: take.length,
            clusters: (globalResult.clusters || []).length,
            avgClusterSize: 0
          },
          duplicateGroups: globalResult.duplicateGroups || [],
          source: globalResult.source || 'global_ai_analysis'
        };

        console.log('[BG] 全局AI分析完成:', {
          clustersFound: result.clusters.length,
          duplicatesFound: result.duplicateGroups.length,
          healthScore: result.health.score
        });

      } else {
        console.log('[BG] 使用传统分析策略（标签数量不足或禁用全局分析）');

        // 🔧 回退到传统分析方法
        const clusters = await this.performEnhancedClustering(take, 0.8, 'fast');
        const health = TagHealth.computeHealth(take, {});

        result = {
          clusters,
          health,
          stats: {
            total: take.length,
            clusters: clusters.length,
            avgClusterSize: clusters.length ?
              +(clusters.reduce((s, c) => s + c.items.length, 0) / clusters.length).toFixed(2) : 0
          },
          duplicateGroups: [],
          source: 'traditional_analysis'
        };
      }

      const elapsedMs = Date.now() - startedAt;
      console.log('[BG][AnalyzeV2] 分析完成:', {
        source: result.source,
        elapsedMs,
        healthScore: result.health.score
      });

      return {
        ...result,
        elapsedMs,
        algorithm: 'global_ai_v1',
        mode: opt.mode,
        version: 'global-v1'
      };

    } catch (error) {
      const elapsedMs = Date.now() - startedAt;
      console.error('[BG][AnalyzeV2] 全局分析失败:', error?.message, { elapsedMs });

      // 🎯 增强错误信息，便于前端分类处理
      let enhancedError = error?.message || '全局分析失败（V2）';

      if (error?.message?.includes('fetch') || error?.message?.includes('network')) {
        enhancedError = '网络连接失败，请检查网络设置';
      } else if (error?.message?.includes('API') || error?.message?.includes('key') || error?.message?.includes('密钥')) {
        enhancedError = '请检查OpenAI API配置';
      } else if (error?.message?.includes('quota') || error?.message?.includes('limit')) {
        enhancedError = 'API配额不足，请检查账户余额';
      } else if (error?.message?.includes('model') || error?.message?.includes('模型')) {
        enhancedError = 'AI模型访问失败，请稍后重试';
      }

      const info = ErrorHandler.handleError(error, 'handleAnalyzeTagsV2');
      throw new Error(enhancedError);
    }
  }

  /**
   * 🔧 执行增强的聚类分析
   */
  async performEnhancedClustering(tags, threshold, mode) {

    console.log(`[BG] performEnhancedClustering 被调用，模式: ${mode}, 标签数: ${tags.length}, 阈值: ${threshold}`);

    if (mode === 'precise') {
      // 🔧 精确模式：直接全量AI比较，不使用分桶
      console.log(`[BG] 进入精确模式分支：对 ${tags.length} 个标签进行全量AI比较`);
      return await this.performFullAIComparison(tags, threshold);
    } else {
      // 快速模式：使用分桶策略
      console.log(`[BG] 进入快速模式分支：使用分桶策略`);
      const buckets = this.createEnhancedBuckets(tags);
      const clusters = [];

      for (const [bucketKey, bucketTags] of buckets.entries()) {
        if (bucketTags.length < 2) continue;
        const bucketClusters = await this.analyzeBucketSimilarity(bucketTags, threshold, mode);
        clusters.push(...bucketClusters);
      }

      clusters.sort((a, b) => b.items.length - a.items.length);
      return clusters.slice(0, 12);
    }
  }

  /**
   * 🔧 精确模式：全量AI比较
   */
  async performFullAIComparison(tags, threshold) {
    const clusters = [];
    const processed = new Set();
    let totalComparisons = 0;
    let aiCalls = 0;

    console.log(`[BG] 开始全量AI比较，标签数: ${tags.length}`);

    for (let i = 0; i < tags.length; i++) {
      const centerTag = tags[i];
      if (processed.has(centerTag)) continue;

      const similarTags = [centerTag];

      for (let j = i + 1; j < tags.length; j++) {
        const compareTag = tags[j];
        if (processed.has(compareTag)) continue;

        totalComparisons++;

        // 直接使用AI进行语义比较
        try {
          console.log(`[BG] AI比较 ${totalComparisons}: "${centerTag}" vs "${compareTag}"`);
          const semanticSimilarity = await TagAnalyzer.semanticSimilarity(centerTag, compareTag);
          aiCalls++;

          // 🔧 确保相似度是数字类型
          const similarity = typeof semanticSimilarity === 'number' ? semanticSimilarity : parseFloat(semanticSimilarity) || 0;

          console.log(`[BG] AI相似度结果: "${centerTag}" vs "${compareTag}" = ${similarity.toFixed(3)}`);

          if (similarity >= 0.3) { // 低阈值，主要依赖AI判断
            console.log(`[BG] AI发现相似标签: "${centerTag}" vs "${compareTag}", 相似度: ${similarity.toFixed(3)}`);
            similarTags.push(compareTag);
            processed.add(compareTag);
          } else {
            console.log(`[BG] AI判断不相似: "${centerTag}" vs "${compareTag}", 相似度: ${similarity.toFixed(3)} < 0.3`);
          }
        } catch (error) {
          console.error(`[BG] AI比较失败: "${centerTag}" vs "${compareTag}":`, error.message);
          console.error('[BG] AI比较错误详情:', error);
        }
      }

      if (similarTags.length > 1) {
        console.log(`[BG] 创建AI簇: 中心="${centerTag}", 包含 ${similarTags.length} 个标签`);
        clusters.push({
          center: centerTag,
          items: Array.from(new Set(similarTags)),
          similarity: 0.8, // AI模式固定高相似度
          confidence: 0.9   // AI模式固定高置信度
        });
      }

      processed.add(centerTag);
    }

    console.log(`[BG] 全量AI比较完成: 总比较 ${totalComparisons} 次, AI调用 ${aiCalls} 次, 生成 ${clusters.length} 个簇`);

    // 添加AI调用成功率统计
    const aiSuccessRate = totalComparisons > 0 ? (aiCalls / totalComparisons * 100).toFixed(1) : 0;
    console.log(`[BG] AI调用成功率: ${aiSuccessRate}% (${aiCalls}/${totalComparisons})`);

    if (aiCalls === 0 && totalComparisons > 0) {
      console.error('[BG] ⚠️ 警告：所有AI调用都失败了，精确模式可能无法正常工作');
    }

    // 按簇大小排序
    clusters.sort((a, b) => b.items.length - a.items.length);
    return clusters.slice(0, 12);
  }

  /**
   * 🔧 创建增强的分桶策略
   */
  createEnhancedBuckets(tags) {
    const buckets = new Map();

    for (const tag of tags) {
      const normalizedTag = (tag || '').toString().trim();
      if (!normalizedTag) continue;

      // 多维度分桶：首字符 + 长度范围
      const firstChar = normalizedTag.charAt(0).toLowerCase();
      const lengthRange = Math.floor(normalizedTag.length / 3); // 按长度分组：0-2, 3-5, 6-8, ...
      const bucketKey = `${firstChar}_${lengthRange}`;

      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, []);
      }
      buckets.get(bucketKey).push(tag);
    }

    return buckets;
  }

  /**
   * 🔧 分析桶内标签相似度
   */
  async analyzeBucketSimilarity(bucketTags, threshold, mode) {
    const clusters = [];
    const processed = new Set();
    let totalComparisons = 0;
    let validComparisons = 0;

    console.log(`[BG] 分析桶内 ${bucketTags.length} 个标签，模式: ${mode}, 阈值: ${threshold}`);

    for (let i = 0; i < bucketTags.length; i++) {
      const centerTag = bucketTags[i];
      if (processed.has(centerTag)) continue;

      const similarTags = [centerTag];

      for (let j = i + 1; j < bucketTags.length; j++) {
        const compareTag = bucketTags[j];
        if (processed.has(compareTag)) continue;

        totalComparisons++;

        // 🔧 精确模式跳过预筛选，直接使用AI
        if (mode === 'fast') {
          // 快速模式：使用长度预筛选
          if (this.isLengthDifferenceTooBig(centerTag, compareTag)) {
            console.log(`[BG] 快速模式：跳过长度差异过大的标签对: "${centerTag}" vs "${compareTag}"`);
            continue;
          }
        }

        validComparisons++;

        // 计算相似度
        const similarity = await this.calculateEnhancedSimilarity(centerTag, compareTag, mode);

        // 🔧 精确模式使用更低的阈值，主要依赖AI判断
        const effectiveThreshold = mode === 'precise' ? 0.3 : threshold;

        if (similarity >= effectiveThreshold) {
          console.log(`[BG] 发现相似标签对: "${centerTag}" vs "${compareTag}", 相似度: ${similarity.toFixed(3)} (阈值: ${effectiveThreshold})`);
          similarTags.push(compareTag);
          processed.add(compareTag);
        }
      }

      // 只有真正有多个相似标签时才创建簇
      if (similarTags.length > 1) {
        console.log(`[BG] 创建簇: 中心="${centerTag}", 包含 ${similarTags.length} 个标签`);
        clusters.push({
          center: centerTag,
          items: Array.from(new Set(similarTags)),
          similarity: 0.8, // 快速模式固定相似度
          confidence: 0.8   // 快速模式固定置信度
        });
      }

      processed.add(centerTag);
    }

    console.log(`[BG] 桶分析完成: 总比较 ${totalComparisons} 次, 有效比较 ${validComparisons} 次, 生成 ${clusters.length} 个簇`);
    return clusters;
  }

  /**
   * 🔧 检查长度差异是否过大
   */
  isLengthDifferenceTooBig(tag1, tag2) {
    const len1 = tag1.length;
    const len2 = tag2.length;
    const maxLen = Math.max(len1, len2);
    const minLen = Math.min(len1, len2);

    // 如果长度差异超过50%，认为不太可能是相似标签
    return (maxLen - minLen) / maxLen > 0.5;
  }

  /**
   * 🔧 计算增强的相似度
   */
  async calculateEnhancedSimilarity(tag1, tag2, mode) {
    try {
      // 字符相似度（总是计算）
      const charSimilarity = TagAnalyzer.jaccardSimilarity(tag1, tag2);

      if (mode === 'fast') {
        return charSimilarity;
      }

      // 精确模式：主要使用AI语义相似度
      if (mode === 'precise') {
        console.log(`[BG] 精确模式：直接使用AI计算 "${tag1}" vs "${tag2}" 的语义相似度`);

        try {
          const rawSimilarity = await TagAnalyzer.semanticSimilarity(tag1, tag2);
          // 🔧 确保相似度是数字类型
          const semanticSimilarity = typeof rawSimilarity === 'number' ? rawSimilarity : parseFloat(rawSimilarity) || 0;

          // 🔧 精确模式主要依赖AI，字符相似度只作为参考
          const combinedScore = semanticSimilarity * 0.8 + charSimilarity * 0.2;
          console.log(`[BG] AI语义相似度: ${semanticSimilarity.toFixed(3)}, 字符相似度: ${charSimilarity.toFixed(3)}, 最终得分: ${combinedScore.toFixed(3)}`);

          // 验证AI结果的合理性
          if (semanticSimilarity === 0 && charSimilarity > 0.7) {
            console.warn(`[BG] AI可能失效: 字符相似度${charSimilarity.toFixed(3)}但AI返回0，使用字符相似度`);
            return charSimilarity;
          }

          return combinedScore;
        } catch (error) {
          console.error('[BG] AI语义相似度计算失败:', error);
          console.error('[BG] 错误详情:', {
            tag1,
            tag2,
            charSimilarity: charSimilarity.toFixed(3),
            errorMessage: error.message
          });
          console.warn('[BG] 回退到字符相似度:', charSimilarity.toFixed(3));
          return charSimilarity;
        }
      }

      return charSimilarity;
    } catch (error) {
      console.warn('[BG] 相似度计算失败:', error.message);
      return 0;
    }
  }

  /**
   * 🔧 计算组相似度
   */
  async calculateGroupSimilarity(tags, mode) {
    if (tags.length < 2) return 1.0;

    let totalSimilarity = 0;
    let pairCount = 0;

    for (let i = 0; i < tags.length; i++) {
      for (let j = i + 1; j < tags.length; j++) {
        const similarity = await this.calculateEnhancedSimilarity(tags[i], tags[j], mode);
        totalSimilarity += similarity;
        pairCount++;
      }
    }

    return pairCount > 0 ? totalSimilarity / pairCount : 0;
  }

  /**
   * 🔧 计算置信度
   */
  calculateConfidence(tags, mode) {
    const avgLength = tags.reduce((sum, tag) => sum + tag.length, 0) / tags.length;
    const lengthVariance = tags.reduce((sum, tag) => sum + Math.pow(tag.length - avgLength, 2), 0) / tags.length;

    // 基础置信度
    let confidence = 0.5;

    // 标签数量越多，置信度越高
    confidence += Math.min(0.3, tags.length * 0.1);

    // 长度方差越小，置信度越高
    confidence += Math.max(0, 0.2 - lengthVariance * 0.05);

    // 精确模式置信度更高
    if (mode === 'precise') {
      confidence += 0.1;
    }

    return Math.min(1.0, Math.max(0.1, confidence));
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
   * 重复标签检测（重构版）
   */
  async handleDetectDuplicateTags(data) {
    const startedAt = Date.now();
    try {
      const { tags = [], options = {} } = data || {};
      const take = Array.isArray(tags) ? tags.slice(0, Math.max(10, Math.min(200, parseInt(options.topN || 100)))) : [];

      console.log('[BG][DuplicateDetection] 开始重复标签检测:', {
        tagsCount: take.length,
        threshold: options.threshold || 0.8
      });

      // 使用新的重复检测API
      const result = await OpenAIService.detectDuplicateTags(take, {
        threshold: options.threshold || 0.8,
        maxTokens: options.maxTokens || 3000
      });

      const elapsedMs = Date.now() - startedAt;
      console.log('[BG][DuplicateDetection] 检测完成:', {
        duplicateGroups: result.duplicateGroups.length,
        healthScore: result.healthScore,
        elapsedMs
      });

      return {
        ...result,
        elapsedMs,
        version: 'duplicate-detection-v1'
      };
    } catch (error) {
      const elapsedMs = Date.now() - startedAt;
      console.error('[BG][DuplicateDetection] 检测失败:', error?.message, { elapsedMs });
      const info = ErrorHandler.handleError(error, 'handleDetectDuplicateTags');
      throw new Error(info?.message || '重复标签检测失败');
    }
  }


  // 治理队列相关方法已删除

  /**
   * 清理标签缓存
   */
  async handleClearTagCache(_data) {
    try {
      console.log('[BG] 开始清理标签缓存...');

      // 清理Chrome存储中的标签相关缓存
      const tagCacheKeys = [
        'flomo_user_tags',
        'flomo_tag_library_v2',
        'flomo_tag_library_backup',
        'cache_user_tags'
      ];

      await chrome.storage.local.remove(tagCacheKeys);
      console.log('[BG] Chrome存储标签缓存已清理');

      // 清理CacheManager的缓存
      if (typeof CacheManager !== 'undefined' && CacheManager.clearAllCache) {
        await CacheManager.clearAllCache();
        console.log('[BG] CacheManager缓存已清理');
      }

      return {
        success: true,
        message: '标签缓存清理完成',
        clearedKeys: tagCacheKeys
      };

    } catch (error) {
      console.error('[BG] 清理标签缓存失败:', error);
      return {
        success: false,
        error: error.message
      };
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

  /**
   * 确保关键服务已就绪
   */
  async ensureServicesReady() {
    try {
      // 确保OpenAI服务已初始化
      if (!this.openaiService) {
        console.log('[BG] 初始化OpenAI服务...');
        await OpenAIService.initialize();
        this.openaiService = true;
      }

      // 确保存储服务可用
      if (chrome.storage) {
        try {
          await chrome.storage.local.get('test');
        } catch (error) {
          console.warn('[BG] 存储服务不可用:', error.message);
        }
      }

      console.log('[BG] 关键服务检查完成');
    } catch (error) {
      console.warn('[BG] 服务初始化失败:', error.message);
    }
  }

  /**
   * 获取内存使用情况
   */
  getMemoryUsage() {
    try {
      if (performance.memory) {
        return {
          used: Math.round(performance.memory.usedJSHeapSize / 1024 / 1024),
          total: Math.round(performance.memory.totalJSHeapSize / 1024 / 1024),
          limit: Math.round(performance.memory.jsHeapSizeLimit / 1024 / 1024)
        };
      }
    } catch (error) {
      // 忽略错误
    }
    return null;
  }
}

// 初始化Background Manager
new BackgroundManager();

// Service Worker保活机制
let keepAliveInterval;

function startKeepAlive() {
  // 每25秒发送一个内部消息保持活跃
  keepAliveInterval = setInterval(() => {
    chrome.runtime.sendMessage({ type: 'KEEP_ALIVE' }).catch(() => {
      // 忽略错误，可能没有监听器
    });
  }, 25000);
}

function stopKeepAlive() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
  }
}

// 启动保活机制
startKeepAlive();

// 错误监听
self.addEventListener('error', (event) => {
  ErrorHandler.logError(event.error, 'globalError');
});

self.addEventListener('unhandledrejection', (event) => {
  ErrorHandler.logError(event.reason, 'unhandledPromiseRejection');
});

// Service Worker激活时重启保活
self.addEventListener('activate', () => {
  console.log('Service Worker activated');
  startKeepAlive();
});

// Service Worker安装时
self.addEventListener('install', () => {
  console.log('Service Worker installed');
  self.skipWaiting();
});

console.log('Flomo标签管理器 Background Service Worker 已启动');