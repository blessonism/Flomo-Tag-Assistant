/**
 * OpenAI API服务模块
 * 处理与OpenAI API的交互，包括标签推荐和相似性分析
 */

// eslint-disable-next-line no-unused-vars
class OpenAIService {
  static DEFAULT_CONFIG = {
    apiEndpoint: 'https://api.openai.com/v1',
    model: 'gpt-4o',
    maxTokens: 1000,
    temperature: 0.3,
    timeout: 60000
  };

  static rateLimiter = null;

  /**
   * 确保服务已初始化（惰性初始化）
   */
  static async ensureInitialized() {
    if (!this.rateLimiter) {
      try {
        console.warn('[OpenAIService] rateLimiter 未初始化，正在惰性初始化...');
        await this.initialize();
      } catch (e) {
        console.error('[OpenAIService] 惰性初始化失败:', e?.message);
        throw e;
      }
    }
  }


  /**
   * 初始化服务
   */
  static async initialize() {
    const config = await StorageManager.getConfig();
    this.rateLimiter = new APIRateLimiter(config.maxRequestsPerMinute || 20);
    console.log('OpenAI服务已初始化');
  }

  /**
   * 获取服务状态
   * @returns {Object} 服务状态信息
   */
  static async getStatus() {
    try {
      const config = await StorageManager.getConfig();
      const apiKey = await StorageManager.getApiKey();
      
      return {
        ready: !!(this.rateLimiter && apiKey && config),
        hasApiKey: !!apiKey,
        hasRateLimiter: !!this.rateLimiter,
        hasConfig: !!config,
        initialized: !!this.rateLimiter
      };
    } catch (error) {
      console.error('获取OpenAI服务状态失败:', error);
      return {
        ready: false,
        hasApiKey: false,
        hasRateLimiter: false,
        hasConfig: false,
        initialized: false,
        error: error.message
      };
    }
  }

  /**
   * 验证API密钥
   */
  static async validateApiKey(apiKey = null) {
    try {
      const key = apiKey || await StorageManager.getApiKey();
      if (!key) {
        throw new Error('API密钥未配置');
      }

      // 发送简单的测试请求
      const response = await this.makeRequest('/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json'
        }
      });

      return response.ok;
    } catch (error) {
      console.error('API密钥验证失败:', error);
      return false;
    }
  }

  /**
   * 测试API连接
   */
  static async testConnection(apiEndpoint, apiKey, model) {
    try {
      console.log('OpenAI服务开始测试连接:', {
        endpoint: apiEndpoint,
        hasApiKey: !!apiKey,
        apiKeyStart: apiKey ? apiKey.substring(0, 7) + '...' : '无',
        model: model
      });

      if (!apiEndpoint || !apiKey) {
        throw new Error('API端点和密钥不能为空');
      }

      // 构建测试URL
      const testUrl = apiEndpoint.endsWith('/') ?
        apiEndpoint + 'models' :
        apiEndpoint + '/models';

      console.log('发送测试请求到:', testUrl);

      // 发送测试请求
      const response = await fetch(testUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        signal: AbortSignal.timeout(10000) // 10秒超时
      });

      console.log('收到API响应:', {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
        headers: Object.fromEntries(response.headers.entries())
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('API返回错误:', {
          status: response.status,
          statusText: response.statusText,
          errorData: errorData
        });
        throw new Error(`HTTP ${response.status}: ${errorData.error?.message || response.statusText}`);
      }

      const data = await response.json();
      console.log('API返回数据:', data);

      // 一些兼容服务可能在 200 响应中返回 error 字段
      if (data && data.error) {
        const errMsg = data.error.message || data.error.code || '认证失败或接口返回错误';
        throw new Error(errMsg);
      }

      // 检查是否有可用模型
      const availableModels = Array.isArray(data.data) ? data.data : [];
      const modelExists = model ?
        availableModels.some(m => m.id === model) :
        availableModels.length > 0;

      const result = {
        connected: true,
        modelsCount: availableModels.length,
        modelExists,
        testedModel: model,
        endpoint: apiEndpoint,
        latency: response.headers.get('X-Response-Time') || 'N/A'
      };

      console.log('连接测试成功:', result);
      return result;
    } catch (error) {
      console.error('连接测试失败:', {
        error: error.message,
        name: error.name,
        stack: error.stack
      });

      if (error.name === 'AbortError') {
        throw new Error('连接超时，请检查网络或API端点');
      }
      throw new Error(`连接失败: ${error.message}`);
    }
  }

  /**
   * 获取标签推荐 - 增强健壮性版本
   */
  static async getTagRecommendations(noteContent, existingTags, options = {}) {
    const startTime = Date.now();
    let lastError = null;

    try {
      // 1. 验证输入参数
      if (!noteContent || typeof noteContent !== 'string' || noteContent.trim().length === 0) {
        throw new Error('笔记内容不能为空');
      }

      if (!Array.isArray(existingTags)) {
        console.warn('[OpenAI] existingTags不是数组，使用空数组');
        existingTags = [];
      }

      // 2. 获取配置和API密钥，增加重试机制
      let config, apiKey;
      for (let i = 0; i < 3; i++) {
        try {
          config = await StorageManager.getConfig();
          apiKey = await StorageManager.getApiKey();
          break;
        } catch (configError) {
          lastError = configError;
          if (i === 2) throw new Error(`配置获取失败: ${configError.message}`);
          await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
        }
      }

      if (!apiKey || apiKey.trim().length === 0) {
        throw new Error('请先配置OpenAI API密钥');
      }

      // 3. 确保服务初始化，增强状态检查
      await this.ensureInitializedRobust();

      // 4. 构建提示词
      const prompt = this.buildTagRecommendationPrompt(noteContent, existingTags, options);
      console.log('[OpenAI] 构建提示词完成，长度:', prompt.length);

      // 5. 调用OpenAI API，增加超时和重试
      let response;
      const maxRetries = 2;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          console.log(`[OpenAI] API调用尝试 ${attempt + 1}/${maxRetries + 1}`);

          response = await Promise.race([
            this.rateLimiter.throttledRequest(async () => {
              return await this.callChatCompletion(prompt, {
                model: config.model || this.DEFAULT_CONFIG.model,
                maxTokens: 500,
                temperature: 0.3
              });
            }),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('API调用超时')), 30000)
            )
          ]);

          console.log('[OpenAI] API调用成功');
          break;

        } catch (apiError) {
          lastError = apiError;
          console.warn(`[OpenAI] API调用失败 (尝试 ${attempt + 1}):`, apiError.message);

          if (attempt === maxRetries) {
            throw new Error(`API调用失败: ${apiError.message}`);
          }

          // 指数退避重试
          await new Promise(resolve => setTimeout(resolve, 2000 * Math.pow(2, attempt)));
        }
      }

      // 6. 解析响应，增强容错性
      let recommendations;
      try {
        recommendations = this.parseTagRecommendationsRobust(response, existingTags);
        console.log('[OpenAI] 响应解析成功，推荐数量:',
          (recommendations.inLibrary?.length || 0) + (recommendations.outOfLibrary?.length || 0));
      } catch (parseError) {
        console.error('[OpenAI] 响应解析失败:', parseError);
        // 使用增强的降级方案
        recommendations = this.generateFallbackRecommendations(noteContent, existingTags, options);
      }

      // 7. 记录使用统计
      try {
        await StorageManager.recordUsage('tag_recommendations', {
          noteLength: noteContent.length,
          existingTagsCount: existingTags.length,
          recommendationsCount: (recommendations.inLibrary?.length || 0) + (recommendations.outOfLibrary?.length || 0),
          duration: Date.now() - startTime,
          success: true
        });
      } catch (statsError) {
        console.warn('[OpenAI] 统计记录失败:', statsError);
      }

      return recommendations;

    } catch (error) {
      console.error('[OpenAI] getTagRecommendations 最终失败:', error);

      // 记录失败统计
      try {
        await StorageManager.recordUsage('tag_recommendations', {
          noteLength: noteContent?.length || 0,
          existingTagsCount: existingTags?.length || 0,
          duration: Date.now() - startTime,
          success: false,
          error: error.message
        });
      } catch (statsError) {
        console.warn('[OpenAI] 失败统计记录失败:', statsError);
      }

      // 抛出更详细的错误信息
      throw new Error(`获取标签推荐失败: ${error.message}`);
    }
  }

  /**
   * 分析标签相似性
   */
  static async analyzeTagSimilarity(tags, options = {}) {
    try {
      const apiKey = await StorageManager.getApiKey();
      if (!apiKey) {
        throw new Error('请先配置OpenAI API密钥');
      }

      // 分批处理大量标签
      const batchSize = 50;
      const batches = this.chunkArray(tags, batchSize);
      const allSimilarGroups = [];

      for (const batch of batches) {
        const prompt = this.buildSimilarityAnalysisPrompt(batch, options);

        await this.ensureInitialized();
        const response = await this.rateLimiter.throttledRequest(async () => {
          return await this.callChatCompletion(prompt, {
            maxTokens: 800,
            temperature: 0.1 // 更低的温度确保一致性
          });
        });

        const similarGroups = this.parseSimilarityAnalysis(response);
        allSimilarGroups.push(...similarGroups);
      }

      // 记录使用统计
      await StorageManager.recordUsage('similarity_analysis', {
        tagsCount: tags.length,
        batchesCount: batches.length,
        similarGroupsFound: allSimilarGroups.length
      });

      return allSimilarGroups;
    } catch (error) {
      throw new Error(`标签相似性分析失败: ${error.message}`);
    }
  }

  /**
   * 构建标签推荐提示词
   */
  static buildTagRecommendationPrompt(noteContent, existingTags, options) {
    const inLibCount = options.inLibraryCount || 3;
    const outLibCount = options.outLibraryCount || 3;
    const confidenceThreshold = options.confidenceThreshold || 0.7;

    return `你是一个专业的标签推荐助手。请分析下面的笔记内容，并输出两类推荐：
- inLibrary: 从“现有标签列表”中选择，数量 ${inLibCount}
- outOfLibrary: 不在现有列表中的新标签建议，数量 ${outLibCount}

笔记内容：
"""
${noteContent}
"""

现有标签列表：
${existingTags.map(tag => `- ${tag}`).join('\n')}

要求：
1. inLibrary 只能从现有列表中选择；outOfLibrary 不能与现有列表重复
2. 每个项提供 { tag, confidence, reason }，confidence 范围 0.0-1.0
3. 优先输出 confidence ≥ ${confidenceThreshold} 的项；按 confidence 从高到低排序
4. 如果高置信条目不足，则用次优项补足数量
5. 仅返回 JSON，不要多余文本

返回 JSON 模板：
{
  "inLibrary": [
    { "tag": "现有标签", "confidence": 0.92, "reason": "理由" }
  ],
  "outOfLibrary": [
    { "tag": "新标签", "confidence": 0.88, "reason": "理由" }
  ]
}`;

  }



  /**
   * 构建相似性分析提示词
   */
  static buildSimilarityAnalysisPrompt(tags, options) {
    const similarityThreshold = options.threshold || 0.8;

    return `作为标签管理专家，请分析以下标签列表，找出语义相似、重复或具有层级关系的标签组。

标签列表：
${tags.map(tag => `- ${tag}`).join('\n')}

请识别以下类型的相似标签组：
1. 同义词或近义词（如："工作"和"职场"）
2. 单复数形式（如："技术"和"技术们"）
3. 中英文混用（如："AI"和"人工智能"）
4. 层级关系（如："编程"和"JavaScript编程"）
5. 拼写变体或缩写（如："ML"和"机器学习"）

要求：
1. 只有相似度高于${similarityThreshold}的标签才归为一组
2. 每组至少包含2个标签
3. 为每组提供相似度分数和合并建议
4. 说明相似的原因和建议的处理方式

请以以下JSON格式返回结果：
{
  "similarGroups": [
    {
      "tags": ["标签1", "标签2", "标签3"],
      "similarity": 0.9,
      "reason": "相似原因",
      "suggestedAction": "merge|hierarchy|keep"
    }
  ]
}`;

  }

  /**
   * 构建标签体系审计提示词
   */
  static buildTagAuditPrompt(tags, tagStats = [], options = {}) {
    const topN = options.topN || 80;
    const trimmedTags = Array.isArray(tags) ? tags : [];
    const statsLines = Array.isArray(tagStats) && tagStats.length > 0
      ? tagStats.slice(0, topN).map(t => `- ${t.name}: ${t.count}`).join('\n')
      : '（无计数，仅基于名称分析）';

    return `你是资深的信息架构师与知识管理顾问。请对以下用户标签体系进行审计分析，参考示例格式输出简洁实用的报告。

标签清单（去重后，最多展示${topN}个）：
${trimmedTags.map(t => `- ${t}`).join('\n')}

热门标签及使用次数（最多 ${topN} 个）：
${statsLines}

请按照以下格式输出JSON结果（参考示例的简洁风格）：

{
  "overview": {
    "totalTags": ${trimmedTags.length},
    "themes": ["主题1", "主题2", "主题3"],
    "notes": ["观察说明1", "观察说明2", "观察说明3"]
  },
  "clusters": [
    {
      "name": "聚类名称",
      "theme": "主题描述",
      "tags": ["标签1", "标签2", "标签3"],
      "rationale": "这些标签的关联性说明"
    }
  ],
  "mergeSuggestions": [
    {
      "tags": ["重复标签1", "重复标签2"],
      "primaryTag": "建议保留的主标签",
      "reason": "合并原因说明"
    }
  ],
  "hierarchySuggestions": [
    {
      "parent": "父标签",
      "children": ["子标签1", "子标签2", "子标签3"],
      "rationale": "层级关系说明"
    }
  ],
  "renameSuggestions": [
    {
      "from": "原标签名",
      "to": "建议新名称",
      "reason": "重命名原因"
    }
  ],
  "pruneSuggestions": [
    {
      "tag": "建议删除的标签",
      "reason": "删除原因（如使用频率极低、主题不明确等）"
    }
  ]
}

要求：
1. 聚类要有明确的主题关联性
2. 合并建议要识别真正的重复和相似标签
3. 层级建议要体现清晰的父子关系
4. 重命名建议要解决中英文混用、命名不一致等问题
5. 剪枝建议要识别低价值、低频使用的标签
6. 说明要简洁明了，避免冗长描述`;
  }


  /**
   * 解析标签体系审计响应
   */
  static parseTagAuditResponse(responseText) {
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('响应中未找到有效的JSON');
      const data = JSON.parse(jsonMatch[0]);

      // 简化的数据校验，保持简洁实用的格式
      const ensureArray = (v) => Array.isArray(v) ? v : [];

      // 标准化为简洁格式
      const standardized = {
        overview: {
          totalTags: data.overview?.totalTags || 0,
          themes: ensureArray(data.overview?.themes),
          notes: ensureArray(data.overview?.notes)
        },
        clusters: ensureArray(data.clusters),
        mergeSuggestions: ensureArray(data.mergeSuggestions),
        hierarchySuggestions: ensureArray(data.hierarchySuggestions),
        renameSuggestions: ensureArray(data.renameSuggestions),
        pruneSuggestions: ensureArray(data.pruneSuggestions),

        // 元数据
        metadata: {
          parsedAt: Date.now(),
          version: '2.1',
          format: 'simplified'
        }
      };

      return standardized;
    } catch (e) {
      console.error('解析标签审计响应失败:', e, responseText);
      return {
        overview: {
          totalTags: 0,
          themes: [],
          notes: ['解析失败，请重试']
        },
        clusters: [],
        mergeSuggestions: [],
        hierarchySuggestions: [],
        renameSuggestions: [],
        pruneSuggestions: [],
        metadata: {
          parsedAt: Date.now(),
          version: '2.1',
          format: 'simplified',
          error: true
        }
      };
    }
  }

  /**
   * 获取 AI 标签体系审计
   */
  static async getTagAuditAnalysis(tags, tagStats = [], options = {}) {
    const config = await StorageManager.getConfig();
    const apiKey = await StorageManager.getApiKey();
    if (!apiKey) throw new Error('请先配置OpenAI API密钥');

    const prompt = this.buildTagAuditPrompt(tags, tagStats, options);
    const response = await this.callChatCompletion(prompt, {
      model: config.model || this.DEFAULT_CONFIG.model,
      maxTokens: options.maxTokens || 4096,
      temperature: options.temperature || 0.25
    });

    return this.parseTagAuditResponse(response);

  }


  /**
   * 增强的服务初始化方法
   */
  static async ensureInitializedRobust() {
    const maxAttempts = 3;
    let lastError = null;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        console.log(`[OpenAI] 初始化尝试 ${attempt + 1}/${maxAttempts}`);

        // 检查当前状态
        const status = await this.getStatus();
        if (status.ready) {
          console.log('[OpenAI] 服务已就绪');
          return;
        }

        // 尝试初始化
        await this.initialize();

        // 验证初始化结果
        const newStatus = await this.getStatus();
        if (newStatus.ready) {
          console.log('[OpenAI] 初始化成功');
          return;
        } else {
          throw new Error('初始化后状态仍未就绪');
        }

      } catch (error) {
        lastError = error;
        console.warn(`[OpenAI] 初始化失败 (尝试 ${attempt + 1}):`, error.message);

        if (attempt < maxAttempts - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
        }
      }
    }

    throw new Error(`服务初始化失败: ${lastError?.message || '未知错误'}`);
  }

  static async callChatCompletion(prompt, options = {}) {
    const config = await StorageManager.getConfig();
    const apiKey = await StorageManager.getApiKey();

    if (!apiKey) {
      throw new Error('API密钥未配置，请在扩展设置中配置OpenAI API密钥');
    }

    if (!config.apiEndpoint && !this.DEFAULT_CONFIG.apiEndpoint) {
      throw new Error('API端点未配置');
    }

    const requestBody = {
      model: options.model || config.model || this.DEFAULT_CONFIG.model,
      messages: [
        {
          role: 'system',
          content: '你是一个专业的笔记标签管理助手，精通中文内容分析和标签推荐。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: options.maxTokens || this.DEFAULT_CONFIG.maxTokens,
      temperature: options.temperature || this.DEFAULT_CONFIG.temperature,
      top_p: 1,
      frequency_penalty: 0,
      presence_penalty: 0
    };

    const response = await this.makeRequest('/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch (parseError) {
        errorData = {};
      }

      const errorMessage = `API调用失败: ${response.status} ${errorData.error?.message || response.statusText}`;
      throw new Error(errorMessage);
    }

    const data = await response.json();

    if (!data.choices || data.choices.length === 0) {
      throw new Error('API返回数据格式错误');
    }

    return data.choices[0].message.content;
  }

  /**
   * 发起HTTP请求
   */
  static async makeRequest(endpoint, options = {}) {
    const config = await StorageManager.getConfig();
    const url = (config.apiEndpoint || this.DEFAULT_CONFIG.apiEndpoint) + endpoint;

    const requestOptions = {
      ...options,
      signal: AbortSignal.timeout(config.timeout || this.DEFAULT_CONFIG.timeout)
    };

    try {
      const response = await fetch(url, requestOptions);
      return response;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('请求超时，请检查网络连接');
      }
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error('网络连接失败，请检查网络设置或API端点');
      }
      throw new Error(`网络请求失败: ${error.message}`);
    }
  }

  /**
   * 增强的标签推荐响应解析
   */
  static parseTagRecommendationsRobust(responseText, existingTags = []) {
    try {
      // 1. 基础验证
      if (!responseText || typeof responseText !== 'string') {
        throw new Error('响应内容为空或格式错误');
      }

      // 2. 清理响应文本，支持多种格式
      let cleanText = responseText.trim();

      // 移除可能的markdown代码块标记
      cleanText = cleanText.replace(/```json\s*|\s*```/g, '');
      cleanText = cleanText.replace(/```\s*|\s*```/g, '');

      // 尝试提取JSON部分
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cleanText = jsonMatch[0];
      }

      console.log('[OpenAI] 清理后的响应文本长度:', cleanText.length);

      // 3. 解析JSON
      let data;
      try {
        data = JSON.parse(cleanText);
      } catch (jsonError) {
        console.warn('[OpenAI] JSON解析失败，尝试修复:', jsonError.message);
        // 尝试修复常见的JSON格式问题
        const fixedText = this.fixCommonJsonIssues(cleanText);
        data = JSON.parse(fixedText);
      }

      // 4. 标准化推荐项
      const stdItem = (item) => {
        if (!item || typeof item !== 'object') return null;

        const tag = (item.tag || item.name || item.label || '').toString().trim();
        if (!tag) return null;

        return {
          tag,
          confidence: Math.max(0, Math.min(1, parseFloat(item.confidence || item.score || item.weight || 0.5))),
          reason: (item.reason || item.description || item.explanation || '').toString().trim()
        };
      };

      // 5. 处理不同的响应格式
      let inLibrary = [];
      let outOfLibrary = [];
      const existingTagsSet = new Set((existingTags || []).map(tag => tag.toString().trim()));

      if (data.inLibrary && data.outOfLibrary) {
        // 格式A：已分类的推荐
        inLibrary = (data.inLibrary || []).map(stdItem).filter(Boolean);
        outOfLibrary = (data.outOfLibrary || []).map(stdItem).filter(Boolean);
      } else if (data.recommendations && Array.isArray(data.recommendations)) {
        // 格式B：未分类的推荐列表
        const allItems = data.recommendations.map(stdItem).filter(Boolean);
        allItems.forEach(item => {
          if (existingTagsSet.has(item.tag)) {
            inLibrary.push(item);
          } else {
            outOfLibrary.push(item);
          }
        });
      } else if (Array.isArray(data)) {
        // 格式C：直接的数组格式
        const allItems = data.map(stdItem).filter(Boolean);
        allItems.forEach(item => {
          if (existingTagsSet.has(item.tag)) {
            inLibrary.push(item);
          } else {
            outOfLibrary.push(item);
          }
        });
      } else {
        throw new Error('无法识别的响应格式');
      }

      // 6. 排序和限制数量
      inLibrary = inLibrary.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
      outOfLibrary = outOfLibrary.sort((a, b) => b.confidence - a.confidence).slice(0, 5);

      console.log(`[OpenAI] 解析成功: 库内${inLibrary.length}个, 库外${outOfLibrary.length}个`);

      return { inLibrary, outOfLibrary };

    } catch (error) {
      console.error('[OpenAI] 增强解析失败:', error, '原始响应:', responseText?.substring(0, 200));
      throw new Error(`响应解析失败: ${error.message}`);
    }
  }

  /**
   * 修复常见的JSON格式问题
   */
  static fixCommonJsonIssues(text) {
    let fixed = text;

    // 修复尾随逗号
    fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

    // 修复单引号
    fixed = fixed.replace(/'/g, '"');

    // 修复未引用的键名
    fixed = fixed.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');

    return fixed;
  }

  /**
   * 生成降级推荐方案
   */
  static generateFallbackRecommendations(noteContent, existingTags = [], options = {}) {
    console.log('[OpenAI] 使用降级推荐方案');

    try {
      // 从笔记内容中提取关键词
      const keywords = this.extractKeywordsFromContent(noteContent);

      // 从现有标签中匹配相关的
      const relevantExistingTags = existingTags
        .filter(tag => keywords.some(keyword =>
          tag.toLowerCase().includes(keyword.toLowerCase()) ||
          keyword.toLowerCase().includes(tag.toLowerCase())
        ))
        .slice(0, 3)
        .map(tag => ({
          tag,
          confidence: 0.6,
          reason: '基于内容关键词匹配'
        }));

      // 生成通用推荐标签
      const commonTags = ['笔记', '思考', '记录', '学习', '工作', '生活']
        .filter(tag => !existingTags.includes(tag))
        .slice(0, 3)
        .map(tag => ({
          tag,
          confidence: 0.4,
          reason: '通用推荐标签'
        }));

      return {
        inLibrary: relevantExistingTags,
        outOfLibrary: commonTags,
        fallback: true
      };

    } catch (error) {
      console.error('[OpenAI] 降级方案也失败了:', error);
      return {
        inLibrary: [],
        outOfLibrary: [
          { tag: '笔记', confidence: 0.5, reason: '默认推荐' },
          { tag: '记录', confidence: 0.4, reason: '默认推荐' },
          { tag: '思考', confidence: 0.3, reason: '默认推荐' }
        ],
        fallback: true
      };
    }
  }

  /**
   * 从内容中提取关键词
   */
  static extractKeywordsFromContent(content) {
    if (!content || typeof content !== 'string') return [];

    // 简单的关键词提取逻辑
    const words = content
      .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length >= 2)
      .slice(0, 10);

    return [...new Set(words)];
  }

  /**
   * 解析标签推荐响应（支持分级：inLibrary/outOfLibrary）
   */
  static parseTagRecommendations(responseText, existingTags = []) {
    const clampConf = (v) => (typeof v === 'number' && !isNaN(v)) ? Math.max(0, Math.min(1, v)) : 0.5;
    const stdItem = (rec) => ({
      tag: (rec && typeof rec.tag === 'string') ? rec.tag.trim() : '',
      confidence: clampConf(rec?.confidence),
      reason: (rec && rec.reason) ? rec.reason : '语义匹配'
    });

    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('响应中未找到有效的JSON格式');
      const data = JSON.parse(jsonMatch[0]);

      // 形态 A：分级返回
      if (Array.isArray(data.inLibrary) || Array.isArray(data.outOfLibrary)) {
        const inLib = Array.isArray(data.inLibrary) ? data.inLibrary.map(stdItem).filter(x => x.tag) : [];
        const outLibRaw = Array.isArray(data.outOfLibrary) ? data.outOfLibrary.map(stdItem).filter(x => x.tag) : [];
        // outOfLibrary 需要去掉现有标签中的重复
        const existingSet = new Set(existingTags || []);
        const outLib = outLibRaw.filter(x => !existingSet.has(x.tag));
        // 排序
        inLib.sort((a,b) => b.confidence - a.confidence);
        outLib.sort((a,b) => b.confidence - a.confidence);
        return { inLibrary: inLib, outOfLibrary: outLib };
      }

      // 形态 B：旧格式（单 recommendations 数组）
      if (!Array.isArray(data.recommendations)) throw new Error('响应格式错误');
      const items = data.recommendations.map(stdItem).filter(x => x.tag).sort((a,b)=>b.confidence-a.confidence);
      const set = new Set(existingTags || []);
      return {
        inLibrary: items.filter(x => set.has(x.tag)),
        outOfLibrary: items.filter(x => !set.has(x.tag))
      };
    } catch (error) {
      console.error('解析推荐响应失败:', error, '原始响应:', responseText);
      // 降级：从文本中抽取若干标签，尽力分桶
      const fallback = this.fallbackParseRecommendations(responseText, existingTags);
      const set = new Set(existingTags || []);
      return {
        inLibrary: fallback.filter(x => set.has(x.tag)).slice(0, 3),
        outOfLibrary: fallback.filter(x => !set.has(x.tag)).slice(0, 3)
      };
    }
  }

  /**
   * 从用户现有标签中智能选择补充推荐
   */
  static selectSupplementaryTags(existingTags, excludeTags, count) {
    if (!existingTags || existingTags.length === 0) {
      return [];
    }

    // 过滤掉已使用的标签
    const availableTags = existingTags.filter(tag =>
      tag && typeof tag === 'string' && !excludeTags.includes(tag)
    );

    if (availableTags.length === 0) {
      return [];
    }

    // 简单策略：优先选择较短的标签（通常是更通用的标签）
    const sortedTags = availableTags.sort((a, b) => {
      // 先按长度排序，短的优先
      if (a.length !== b.length) {
        return a.length - b.length;
      }
      // 长度相同按字母排序
      return a.localeCompare(b);
    });

    const selectedTags = [];
    const commonTags = ['工作', '生活', '学习', '思考', '记录', '笔记', '总结', '计划'];

    // 优先选择常用标签
    for (const commonTag of commonTags) {
      if (selectedTags.length >= count) break;
      if (sortedTags.includes(commonTag)) {
        selectedTags.push({
          tag: commonTag,
          confidence: 0.4, // 给一个较低但合理的置信度
          reason: '常用标签补充'
        });
      }
    }

    // 如果常用标签不足，从其他标签中选择
    for (const tag of sortedTags) {
      if (selectedTags.length >= count) break;
      if (!selectedTags.some(st => st.tag === tag)) {
        selectedTags.push({
          tag: tag,
          confidence: 0.3,
          reason: '用户标签补充'
        });
      }
    }

    return selectedTags.slice(0, count);
  }

  /**
   * 降级解析标签推荐
   */
  static fallbackParseRecommendations(responseText, existingTags = []) {
    const recommendations = [];
    const seenTags = new Set();

    // 使用正则表达式匹配可能的标签模式
    const patterns = [
      // JSON格式中的标签
      /"tag"\s*:\s*["""]([^"""]+)["""].*?"confidence"\s*:\s*(\d+(?:\.\d+)?)/g,
      // 带引号和置信度的标签
      /["""]([^"""]+)["""].*?(\d+(?:\.\d+)?)/g,
      // 列表项格式: - 标签 (置信度)
      /[-*•]\s*([^(\n]+)\s*\(([^)]+)\)/g,
      // 标签: 置信度格式
      /(\w+)\s*[:：]\s*(\d+(?:\.\d+)?)/g,
      // 中文标签匹配
      /[-*•]\s*([\u4e00-\u9fa5]+)\s*(\d+(?:\.\d+)?)?/g
    ];

    for (const pattern of patterns) {
      let match;
      pattern.lastIndex = 0; // 重置正则表达式状态
      while ((match = pattern.exec(responseText)) !== null) {
        const tag = match[1].trim();
        const confidenceStr = match[2] || '0.3';
        const confidence = parseFloat(confidenceStr) || 0.3;

        // 只保留用户现有标签中存在的标签
        if (tag.length > 0 && tag.length < 50 && !seenTags.has(tag) &&
            (existingTags.length === 0 || existingTags.includes(tag))) {
          seenTags.add(tag);
          recommendations.push({
            tag,
            confidence: confidence > 1 ? confidence / 100 : confidence,
            reason: '模式匹配'
          });
        }

        // 限制解析数量避免无限循环
        if (recommendations.length >= 10) break;
      }
    }

    return recommendations
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);
  }

  /**
   * 解析相似性分析响应
   */
  static parseSimilarityAnalysis(responseText) {
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('响应中未找到有效的JSON格式');
      }

      const data = JSON.parse(jsonMatch[0]);

      if (!data.similarGroups || !Array.isArray(data.similarGroups)) {
        throw new Error('响应格式错误：缺少similarGroups数组');
      }

      // 验证和清理相似组结果
      const validGroups = data.similarGroups
        .filter(group =>
          group.tags &&
          Array.isArray(group.tags) &&
          group.tags.length >= 2 &&
          typeof group.similarity === 'number'
        )
        .map(group => ({
          tags: group.tags.map(tag => tag.trim()),
          similarity: Math.max(0, Math.min(1, group.similarity)),
          reason: group.reason || '语义相似',
          suggestedAction: group.suggestedAction || 'merge',
          primaryTag: group.primaryTag || group.tags[0]
        }))
        .sort((a, b) => b.similarity - a.similarity);

      return validGroups;
    } catch (error) {
      console.error('解析相似性分析响应失败:', error, '原始响应:', responseText);
      return [];
    }
  }

  /**
   * 构建“对话式聚类”Prompt（Gemini/兼容 OpenAI Chat 格式）
   */
  static buildChatClusterPrompt(tags, options = {}) {
    const take = Array.isArray(tags) ? tags.slice(0, Math.max(10, Math.min(200, parseInt(options.topN || 80)))) : [];
    const strict = Math.max(70, Math.min(95, parseInt(options.strictness || 82)));
    const strictHint = strict >= 88 ? '更严格（仅合并高度同义/缩写）' : (strict <= 75 ? '更宽松（可合并较近似的概念）' : '中等严格');

    return `你是中文标签治理专家，请将以下标签按“语义同义/缩写/常见变体”聚成小簇。

要求：
- 仅使用给定标签，禁止引入新标签
- 每个簇 2–6 项；若无法找到至少2项，请不要创建该簇
- 同一个标签不能出现在多个簇
- 对中英/缩写/大小写/符号差异进行统一（如：AI=人工智能，JavaScript=JS）
- 输出严格 JSON：{"clusters":[{"center":"...","items":["...","..."],"rationale":"..."}]}
- 严格度：${strict}（${strictHint}）

标签：\n${take.map(t=>`- ${t}`).join('\n')}`;
  }

  /**
   * 安全解析对话式聚类结果
   */
  static parseChatClusters(responseText) {
    try {
      const jsonMatch = responseText && responseText.match && responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('响应中未找到有效的JSON');
      const data = JSON.parse(jsonMatch[0]);
      const seen = new Set();

      const clusters = (Array.isArray(data.clusters) ? data.clusters : [])
        .map(c => ({
          center: (c.center||'').toString().trim(),
          items: Array.from(new Set((Array.isArray(c.items)? c.items: []).map(x => (x||'').toString().trim()))),
          rationale: (c.rationale||'').toString().trim()
        }))
        .filter(c => c.center && c.items.includes(c.center) && c.items.length >= 2)
        .map(c => ({
          center: c.items.slice().sort((a,b)=>a.length-b.length)[0],
          items: c.items
        }))
        .filter(c => {
          // 去重：如果 items 与已有簇高度重叠则丢弃
          const key = c.items.slice().sort().join('|');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

      return clusters;
    } catch (e) {
      console.error('[ChatCluster] parse failed', e?.message, 'raw:', responseText);
      return [];
    }
  }

  /**
   * 使用对话式模型（如 Gemini 2.5 Pro via OpenAI 兼容端点）生成聚类
   */
  static async generateClustersByChat(tags, options = {}) {
    const config = await StorageManager.getConfig();
    const apiKey = await StorageManager.getApiKey();
    if (!apiKey) throw new Error('请先配置OpenAI API密钥');

    const prompt = this.buildChatClusterPrompt(tags, options);
    const response = await this.callChatCompletion(prompt, {
      model: config.model || this.DEFAULT_CONFIG.model,
      maxTokens: 1200,
      temperature: 0.1
    });
    const clusters = this.parseChatClusters(response);
    console.log('[ChatCluster] parsed', { clusters: clusters.length });
    return clusters;
  }


  /**
   * 数组分块工具
   */
  static chunkArray(array, chunkSize) {
    const chunks = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  /**
   * 获取使用统计
   */
  static async getUsageStatistics() {
    const stats = await StorageManager.getUsageStats();
    const today = new Date().toISOString().split('T')[0];

    return {
      today: stats[today] || {},
      total: this.calculateTotalUsage(stats),
      lastWeek: this.calculateWeekUsage(stats)
    };
  }

  /**
   * 计算总使用量
   */
  static calculateTotalUsage(stats) {
    const total = { tag_recommendations: 0, similarity_analysis: 0 };

    Object.values(stats).forEach(dayStats => {
      if (typeof dayStats === 'object' && !dayStats._details) {
        total.tag_recommendations += dayStats.tag_recommendations || 0;
        total.similarity_analysis += dayStats.similarity_analysis || 0;
      }
    });

    return total;
  }

  /**
   * 计算最近一周使用量
   */
  static calculateWeekUsage(stats) {
    const weekTotal = { tag_recommendations: 0, similarity_analysis: 0 };
    const now = new Date();

    for (let i = 0; i < 7; i++) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      const dayStats = stats[dateStr];

      if (dayStats && typeof dayStats === 'object' && !dayStats._details) {
        weekTotal.tag_recommendations += dayStats.tag_recommendations || 0;
        weekTotal.similarity_analysis += dayStats.similarity_analysis || 0;
      }
    }

    return weekTotal;
  }

  /**
   * 估算API成本
   */
  static estimateApiCost(usage) {
    const pricePerToken = 0.0015 / 1000; // 每1000个token的价格
    const avgTokensPerRequest = 800; // 估算每次请求的token数

    const totalRequests = (usage.tag_recommendations || 0) + (usage.similarity_analysis || 0);
    const estimatedTokens = totalRequests * avgTokensPerRequest;
    const estimatedCost = estimatedTokens * pricePerToken;

    return {
      totalRequests,
      estimatedTokens,
      estimatedCostUSD: Math.round(estimatedCost * 100) / 100,
      estimatedCostCNY: Math.round(estimatedCost * 7.2 * 100) / 100 // 假设汇率7.2
    };
  }

  /**
   * AI 嵌入聚类（实验）
   * 输入标签数组，返回 { center, items }[]
   */
  static async clusterTagsWithAI(tags, options = {}) {
    const config = await StorageManager.getConfig();
    const apiKey = await StorageManager.getApiKey();
    if (!apiKey) throw new Error('请先配置OpenAI API密钥');

    const embedEndpoint = (config.apiEndpoint || this.DEFAULT_CONFIG.apiEndpoint) + '/embeddings';

    // 0) 预处理与别名
    const normalize = (s)=> (s||'').toString().toLowerCase().trim()
      .replace(/[，,。!?！？·•・]/g,' ')
      .replace(/[(){}\[\]（）]/g,'') /* eslint-disable-line no-useless-escape */
      .replace(/[-_]/g,' ')
      .replace(/\s+/g,' ');
    const aliasGroups = [ ['ai','人工智能'], ['js','javascript'], ['ml','机器学习'], ['nlp','自然语言处理'] ];
    const aliasMap = new Map();
    for (const g of aliasGroups) { const canon = g[0]; for (const k of g) aliasMap.set(k, canon); }
    const raw = Array.isArray(tags) ? tags.map(t=> (t||'').toString()) : [];
    const norm = raw.map(normalize);

    console.log('[AICluster] start', { count: raw.length, threshold: options.threshold ?? 0.78 });

    // 1) 生成嵌入
    const embedInput = norm;
    const embedResp = await fetch(embedEndpoint, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: options.embedModel || 'text-embedding-3-small', input: embedInput })
    });
    if (!embedResp.ok) {
      const errText = await embedResp.text().catch(()=> '');
      console.error('[AICluster] embeddings failed', embedResp.status, errText);
      throw new Error('嵌入生成失败');
    }
    const embedJson = await embedResp.json();
    const vectors = (embedJson.data || []).map(d => d.embedding);
    if (!vectors.length || !Array.isArray(vectors[0])) {
      console.warn('[AICluster] empty vectors');
      return [];
    }
    console.log('[AICluster] vectors', { n: vectors.length, dim: vectors[0].length });

    // 2) 简单聚类：别名并查集 + 余弦相似度并查集
    const sim = (a, b) => {
      let dot = 0, na = 0, nb = 0;
      for (let i = 0; i < a.length; i++) { const x=a[i], y=b[i]; dot += x*y; na += x*x; nb += y*y; }
      const denom = Math.sqrt(na) * Math.sqrt(nb) || 1;
      return dot / denom;
    };

    const n = vectors.length;
    const parent = Array.from({length:n}, (_,i)=>i);
    const find = (x)=> parent[x]===x ? x : (parent[x]=find(parent[x]));
    const unite = (a,b)=>{ a=find(a); b=find(b); if(a!==b) parent[a]=b; };

    // 先根据别名直接合并
    for (let i=0;i<n;i++) {
      for (let j=i+1;j<n;j++) {
        const ai = aliasMap.get(norm[i]) || norm[i];
        const aj = aliasMap.get(norm[j]) || norm[j];
        if (ai === aj) unite(i,j);
      }
    }

    const threshold = typeof options.threshold === 'number' ? options.threshold : 0.78; // 稍微放宽
    for (let i=0;i<n;i++) {
      for (let j=i+1;j<n;j++) {
        if (find(i) === find(j)) continue;
        if (sim(vectors[i], vectors[j]) >= threshold) unite(i,j);
      }
    }

    // 3) 输出簇（中心 = 最短原始标签）
    const groups = new Map();
    for (let i=0;i<n;i++) {
      const rep = find(i);
      if (!groups.has(rep)) groups.set(rep, []);
      groups.get(rep).push(raw[i]);
    }
    const clusters = Array.from(groups.values())
      .map(items => ({ center: items.slice().sort((a,b)=>a.length-b.length)[0], items: Array.from(new Set(items)) }))
      .filter(c => c.items.length >= (options.minSize || 2))
      .sort((a,b)=> b.items.length - a.items.length);

    // 调试信息：规模分布
    const dist = clusters.reduce((m,c)=> (m[c.items.length]=(m[c.items.length]||0)+1, m), {});
    console.log('[AICluster] result', { clusters: clusters.length, dist });

    return clusters;
  }
}

/**
 * API速率限制器
 */
class APIRateLimiter {
  constructor(maxRequestsPerMinute = 20) {
    this.requests = [];
    this.maxRequests = maxRequestsPerMinute;
  }

  /**
   * 限流的请求执行
   */
  async throttledRequest(requestFn) {
    await this.waitForSlot();
    this.requests.push(Date.now());

    try {
      return await requestFn();
    } catch (error) {
      // 如果是速率限制错误，直接抛出而不是无限重试
      if (error.message.includes('429') || error.message.includes('rate limit')) {
        console.warn('[RateLimiter] API速率限制，直接返回错误避免阻塞');
        throw new Error('API调用过于频繁，请稍后再试');
      }
      throw error;
    }
  }

  /**
   * 等待可用槽位
   */
  async waitForSlot() {
    const now = Date.now();

    // 清理60秒前的请求记录
    this.requests = this.requests.filter(time => now - time < 60000);

    if (this.requests.length >= this.maxRequests) {
      const oldestRequest = this.requests[0];
      const waitTime = 60000 - (now - oldestRequest) + 100; // 额外100ms缓冲

      if (waitTime > 0) {
        // 限制最大等待时间为10秒，避免长时间阻塞Service Worker
        const actualWaitTime = Math.min(waitTime, 10000);
        console.log(`[RateLimiter] API速率限制，等待 ${Math.ceil(actualWaitTime / 1000)} 秒...`);
        
        if (actualWaitTime >= 10000) {
          // 如果需要等待超过10秒，直接抛出错误
          throw new Error('API调用过于频繁，请稍后再试');
        }
        
        await new Promise(resolve => setTimeout(resolve, actualWaitTime));
      }
    }
  }

  /**
   * 获取当前速率状态
   */
  getRateStatus() {
    const now = Date.now();
    this.requests = this.requests.filter(time => now - time < 60000);

    return {
      currentRequests: this.requests.length,
      maxRequests: this.maxRequests,
      available: this.maxRequests - this.requests.length,
      resetTime: this.requests.length > 0 ?
        new Date(this.requests[0] + 60000).toISOString() : null
    };
  }
}

// 延迟初始化到 BackgroundManager.handleStartup/handleInstalled 之后，避免阻塞 onMessage 挂载
console.log('OpenAIService 模块已加载（延迟初始化）');