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
    timeout: 120000 // 🔧 增加到120秒，为AI审计提供更多时间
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
        recommendations = this.parseTagRecommendationsRobust(response, existingTags, options);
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
    try {
      // 获取焦点范围参数，支持向后兼容
      const focusRange = options.focusRange || (options.confidenceThreshold * 100) || 70;

      // 计算动态标签数量
      const dynamicCounts = this.calculateDynamicTagCounts(focusRange, noteContent);

      // 构建prompt选项
      const promptOptions = {
        noteContent,
        existingTags,
        focusRange,
        inLibraryCount: options.inLibraryCount || dynamicCounts.inLibrary,    // 动态数量
        outLibraryCount: options.outLibraryCount || dynamicCounts.outLibrary, // 动态数量
        confidenceThreshold: options.confidenceThreshold || 0.7
      };

      // 尝试使用新的PromptTemplateManager
      if (this.isPromptTemplateManagerAvailable()) {
        console.log('[OpenAI] 使用焦点范围系统构建prompt，焦点范围:', focusRange);
        const PromptTemplateManager = this.getPromptTemplateManager();
        return PromptTemplateManager.buildFocusPrompt(promptOptions);
      } else {
        // 降级到原有逻辑
        console.warn('[OpenAI] PromptTemplateManager不可用，使用原有prompt逻辑');
        return this.buildLegacyPrompt(noteContent, existingTags, options);
      }
    } catch (error) {
      console.error('[OpenAI] 构建prompt失败，降级到原有逻辑:', error.message);
      return this.buildLegacyPrompt(noteContent, existingTags, options);
    }
  }

  /**
   * 计算动态标签数量
   * @param {number} focusRange - 焦点范围 (0-100)
   * @param {string} noteContent - 笔记内容
   * @returns {object} 动态标签数量配置
   */
  static calculateDynamicTagCounts(focusRange, noteContent) {
    // 基础计算
    const baseInLibrary = 2;
    const baseOutLibrary = 1;

    // 内容复杂度分析
    const contentComplexity = this.analyzeContentComplexity(noteContent);

    let inLibrary = baseInLibrary;
    let outLibrary = baseOutLibrary;

    // 根据焦点范围调整
    if (focusRange <= 30) {
      // 聚焦模式：减少标签数量，提高精准度
      inLibrary = Math.max(1, baseInLibrary - 1);
      outLibrary = Math.max(1, baseOutLibrary);
    } else if (focusRange <= 70) {
      // 平衡模式：保持基础数量
      inLibrary = baseInLibrary;
      outLibrary = baseOutLibrary;
    } else {
      // 细节模式：增加标签数量，提高覆盖度
      inLibrary = Math.min(4, baseInLibrary + 1);
      outLibrary = Math.min(3, baseOutLibrary + 1);
    }

    // 根据内容复杂度微调
    if (contentComplexity > 0.7) {
      inLibrary = Math.min(4, inLibrary + 1);
      outLibrary = Math.min(3, outLibrary + 1);
    }

    return {
      inLibrary,
      outLibrary,
      total: inLibrary + outLibrary
    };
  }

  /**
   * 内容复杂度分析
   * @param {string} content - 内容文本
   * @returns {number} 复杂度评分 (0-1)
   */
  static analyzeContentComplexity(content) {
    if (!content || typeof content !== 'string') return 0;

    const factors = {
      length: Math.min(1, content.length / 500),           // 长度因子
      sentences: Math.min(1, (content.match(/[。！？]/g) || []).length / 10), // 句子数量
      keywords: Math.min(1, this.extractKeywords(content).length / 20),       // 关键词密度
      structure: this.analyzeStructuralComplexity(content) // 结构复杂度
    };

    return (factors.length * 0.3 + factors.sentences * 0.3 +
            factors.keywords * 0.2 + factors.structure * 0.2);
  }

  /**
   * 结构复杂度分析
   * @param {string} content - 内容文本
   * @returns {number} 结构复杂度 (0-1)
   */
  static analyzeStructuralComplexity(content) {
    const patterns = {
      lists: /[1-9]\.|[一二三四五六七八九十]、|[-*•]/g,
      quotes: /[""'']/g,
      punctuation: /[，、；：]/g,
      questions: /[？?]/g
    };

    let complexity = 0;
    Object.values(patterns).forEach(pattern => {
      const matches = content.match(pattern);
      if (matches) complexity += Math.min(0.25, matches.length / 10);
    });

    return Math.min(1, complexity);
  }

  /**
   * 提取关键词（简化版本）
   * @param {string} content - 内容文本
   * @returns {Array} 关键词数组
   */
  static extractKeywords(content) {
    if (!content || typeof content !== 'string') return [];

    // 简化的关键词提取：去除常见停用词，提取2-4字的词汇
    const stopWords = ['的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这'];
    const words = content.match(/[\u4e00-\u9fa5]{2,4}/g) || [];

    return words.filter(word => !stopWords.includes(word)).slice(0, 20);
  }

  /**
   * 原有的prompt构建逻辑（降级使用）- 集成动态标签数量
   */
  static buildLegacyPrompt(noteContent, existingTags, options) {
    // 计算动态标签数量（即使在降级模式下也要支持）
    const focusRange = options.focusRange || (options.confidenceThreshold * 100) || 70;
    const dynamicCounts = this.calculateDynamicTagCounts(focusRange, noteContent);

    const inLibCount = options.inLibraryCount || dynamicCounts.inLibrary;
    const outLibCount = options.outLibraryCount || dynamicCounts.outLibrary;
    const confidenceThreshold = options.confidenceThreshold || 0.7;

    console.log(`[OpenAI] 降级模式使用动态标签数量 - 焦点范围: ${focusRange}%, 库内: ${inLibCount}, 库外: ${outLibCount}`);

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
   * 检查PromptTemplateManager是否可用
   */
  static isPromptTemplateManagerAvailable() {
    try {
      const PromptTemplateManager = this.getPromptTemplateManager();
      return !!(PromptTemplateManager && typeof PromptTemplateManager.buildFocusPrompt === 'function');
    } catch (error) {
      return false;
    }
  }

  /**
   * 获取PromptTemplateManager实例
   */
  static getPromptTemplateManager() {
    // 在浏览器环境中
    if (typeof window !== 'undefined' && window.PromptTemplateManager) {
      return window.PromptTemplateManager;
    }

    // 在Node.js环境中
    if (typeof require !== 'undefined') {
      try {
        return require('./promptTemplateManager.js');
      } catch (error) {
        console.warn('[OpenAI] Failed to load PromptTemplateManager:', error.message);
        return null;
      }
    }

    return null;
  }

  /**
   * 构建重复标签检测提示词（重构版）
   */
  static buildSimilarityAnalysisPrompt(tags, options) {
    const threshold = options.threshold || 0.8;
    const maxGroups = Math.min(20, Math.floor(tags.length / 2)); // 限制输出组数

    return `你是专业的标签重复检测专家。请分析以下标签列表，识别所有重复和相似的标签组。

## 标签列表（共${tags.length}个）
${tags.map((tag, i) => `${i+1}. ${tag}`).join('\n')}

## 检测标准
请严格按照以下标准识别重复标签：

### 1. 完全重复（优先级：最高）
- 字面完全相同的标签
- 大小写差异（如："AI" vs "ai"）
- 符号差异（如："web-dev" vs "web_dev"）

### 2. 语义重复（优先级：高）
- 中英文混用（如："人工智能" vs "AI"）
- 同义词（如："工作" vs "职场"）
- 缩写形式（如："JavaScript" vs "JS"）

### 3. 拼写变体（优先级：中）
- 拼写错误或变体（如："Javascript" vs "JavaScript"）
- 单复数差异（如："技术" vs "技术们"）

## 输出要求
- 只输出相似度≥${threshold}的标签组
- 最多输出${maxGroups}个重复组
- 每组必须包含2-5个标签
- 按重复严重程度排序

## JSON格式（严格遵守）
{
  "duplicateGroups": [
    {
      "tags": ["重复标签1", "重复标签2"],
      "primaryTag": "建议保留的主标签",
      "duplicateType": "exact|semantic|variant",
      "confidence": 0.95,
      "reason": "具体重复原因",
      "action": "立即合并|建议合并|人工审核"
    }
  ],
  "summary": {
    "totalChecked": ${tags.length},
    "duplicateGroupsFound": 0,
    "duplicateTagsCount": 0
  }
}`;

  }

  /**
   * 🔧 构建全局分析提示词
   */
  static buildGlobalAnalysisPrompt(tags, tagStats = [], options = {}) {
    const topN = options.topN || 100;
    const trimmedTags = Array.isArray(tags) ? tags.slice(0, topN) : [];
    const hasStats = Array.isArray(tagStats) && tagStats.length > 0;
    const statsLines = hasStats
      ? tagStats.slice(0, topN).map(t => `- ${t.name}: ${t.count}次`).join('\n')
      : '（无使用统计数据）';

    // 计算基础指标
    const totalTags = trimmedTags.length;
    const avgTagLength = totalTags > 0 ? (trimmedTags.reduce((sum, tag) => sum + tag.length, 0) / totalTags).toFixed(1) : 0;
    const totalUsage = hasStats ? tagStats.reduce((sum, t) => sum + (t.count || 0), 0) : 0;

    return `你是专业的标签体系分析专家。请对用户的完整标签库进行一次性全局分析，识别所有相似标签聚类、重复标签组，并提供健康度评估。

## 标签库概况
- 总标签数：${totalTags}
- 平均标签长度：${avgTagLength}字符
- 总使用次数：${totalUsage}次

## 完整标签清单
${trimmedTags.map((t, i) => `${i+1}. ${t}`).join('\n')}

## 使用频率统计
${statsLines}

## 分析任务
请进行以下全局分析：

### 1. 语义相似标签聚类分析
**重点：基于语义含义而非字符相似性**
- 识别在**含义、概念、主题**上相似的标签组
- 每组包含2-5个在**语义层面**相关的标签
- 分析标签的**实际用途和表达意图**
- 避免仅基于字符相似性进行聚类

### 2. 重复标签检测
找出完全重复、拼写变体、中英文混用的重复标签。

### 3. 健康度评估
评估标签体系的整体质量（0-100分）。

### 4. 合并建议 - **必须提供**
为相似标签提供具体的合并方案，至少3-5个建议。

### 5. 重命名建议 - **必须提供**
识别需要重命名的标签，至少3-5个建议。

### 6. 剪枝建议 - **必须提供**
识别可以删除的低价值标签，至少2-3个建议。

## 输出格式
请严格按照以下JSON格式返回：

\`\`\`json
{
  "clusters": [
    {
      "center": "主标签名",
      "items": ["标签1", "标签2", "标签3"],
      "similarity": 0.85,
      "confidence": 0.9,
      "reason": "基于语义含义的相似性原因说明（避免使用'字符相似'等表面描述）",
      "type": "semantic|spelling|mixed"
    }
  ],
  "duplicateGroups": [
    {
      "tags": ["重复标签1", "重复标签2"],
      "type": "exact|fuzzy|variant",
      "confidence": 0.95,
      "primaryTag": "建议保留的主标签",
      "reason": "重复原因说明"
    }
  ],
  "healthScore": 75,
  "healthAnalysis": {
    "strengths": ["优势1", "优势2"],
    "weaknesses": ["问题1", "问题2"],
    "recommendations": ["建议1", "建议2"]
  },
  "mergeSuggestions": [
    {
      "tags": ["学习", "learn"],
      "primaryTag": "学习",
      "reason": "中英文表达相同概念",
      "benefit": "统一使用中文，提高一致性",
      "confidence": 0.9
    }
  ],
  "renameSuggestions": [
    {
      "originalTag": "learn",
      "suggestedTag": "学习",
      "reason": "统一使用中文标签",
      "confidence": 0.9
    }
  ],
  "pruningSuggestions": [
    {
      "tag": #anlin！",
      "reason": "标签表达不规范且无实际语义价值",
      "alternative": "摘录",
      "confidence": 0.8
    }
  ],
  "hierarchySuggestions": [
    {
      "parent": "句子",
      "children": ["句子/爱情", "句子/安慰", "句子/礼貌"],
      "rationale": "这些标签形成了清晰的层级关系，可以更好地组织内容",
      "confidence": 0.9
    }
  ],
  "statistics": {
    "totalTags": ${totalTags},
    "clustersFound": 0,
    "duplicatesFound": 0,
    "cleanTags": 0
  }
}
\`\`\`

请确保：
1. **语义优先**：聚类基于标签的含义和用途，而非字符相似性
2. **原因具体**：reason字段要说明具体的语义关联，如"都表示学习方法"、"都是技术工具类标签"
3. 相似度和置信度为0-1之间的数值
4. 健康度评分为0-100的整数
5. 所有标签名称与输入完全一致
6. **避免表面化**：不要使用"字符相似"、"长度相近"等描述
7. **必须提供建议**：
   - mergeSuggestions 至少3个建议
   - renameSuggestions 至少3个建议
   - pruningSuggestions 至少2个建议
   - hierarchySuggestions 至少2个建议（识别父子层级关系）`;
  }

  /**
   * 构建标签体系审计提示词
   */
  static buildTagAuditPrompt(tags, tagStats = [], options = {}) {
    const topN = options.topN || 80;
    const trimmedTags = Array.isArray(tags) ? tags : [];
    const statsLines = Array.isArray(tagStats) && tagStats.length > 0
      ? tagStats.slice(0, topN).map(t => `- ${t.name}: ${t.count}次`).join('\n')
      : '（无使用统计数据）';

    // 计算基础健康度指标
    const totalTags = trimmedTags.length;
    const avgTagLength = totalTags > 0 ? (trimmedTags.reduce((sum, tag) => sum + tag.length, 0) / totalTags).toFixed(1) : 0;
    const hasStats = Array.isArray(tagStats) && tagStats.length > 0;
    const totalUsage = hasStats ? tagStats.reduce((sum, t) => sum + (t.count || 0), 0) : 0;

    return `你是专业的标签体系分析师。请对用户的标签库进行深度健康度分析，重点识别重复标签和提供合并建议。

## 标签库概况
- 总标签数：${totalTags}
- 平均标签长度：${avgTagLength}字符
- 总使用次数：${totalUsage}次

## 标签清单
${trimmedTags.slice(0, topN).map((t, i) => `${i+1}. ${t}`).join('\n')}

## 使用频率统计
${statsLines}

## 分析要求
请从以下维度进行全面深度分析：

1. **重复标签检测**：识别语义相同、拼写相近、中英文混用的重复标签
2. **健康度评估**：评估标签体系的整体质量和可维护性
3. **合并建议**：为相似标签提供具体的合并方案
4. **重命名建议**：识别需要重命名的标签（命名不规范、过于模糊等）
5. **剪枝建议**：识别可以删除的低价值标签（使用频率极低、过于具体等）
6. **聚类分析**：将相关标签进行主题聚类，识别标签体系的主要类别

## 重要提醒
**必须积极提供建议**：即使标签体系看起来相对健康，也要努力寻找改进机会：
- **合并建议**：寻找语义相似、层次重叠、功能相近的标签，至少提供3-5个合并建议
- **重命名建议**：寻找中英文混用、命名不规范、可以更准确表达的标签，至少提供3-5个重命名建议
- **剪枝建议**：寻找使用频率低、价值有限、可被替代的标签，至少提供2-3个剪枝建议

## 输出格式（严格JSON）
{
  "healthScore": 85,
  "healthAnalysis": {
    "strengths": ["优势1", "优势2"],
    "weaknesses": ["问题1", "问题2"],
    "recommendations": ["建议1", "建议2"]
  },
  "duplicateGroups": [
    {
      "type": "exact|similar|variant",
      "tags": ["重复标签1", "重复标签2"],
      "primaryTag": "建议保留的主标签",
      "reason": "重复原因（如：完全相同、语义相似、中英文混用等）",
      "confidence": 0.95,
      "mergeAction": "立即合并|建议合并|人工审核"
    }
  ],
  "mergeSuggestions": [
    {
      "tags": ["学习", "learn"],
      "primaryTag": "学习",
      "reason": "中英文表达相同概念",
      "benefit": "统一使用中文，提高一致性",
      "confidence": 0.9
    },
    {
      "tags": ["工作", "工作/党支部"],
      "primaryTag": "工作",
      "reason": "层次关系，子标签可合并到父标签",
      "benefit": "简化标签层次，减少冗余",
      "confidence": 0.8
    }
  ],
  "renameSuggestions": [
    {
      "originalTag": "learn",
      "suggestedTag": "学习",
      "reason": "统一使用中文标签，提高一致性",
      "confidence": 0.9
    },
    {
      "originalTag": "tools",
      "suggestedTag": "工具",
      "reason": "统一使用中文标签，便于理解",
      "confidence": 0.8
    }
  ],
  "pruningSuggestions": [
    {
      "tag": "#anlin！",
      "reason": "标签表达不规范且无实际语义价值",
      "alternative": "摘录",
      "confidence": 0.8
    },
    {
      "tag": "buildinpublic",
      "reason": "英文标签且概念模糊，可被更明确的标签替代",
      "alternative": "项目分享",
      "confidence": 0.7
    }
  ],
  "hierarchySuggestions": [
    {
      "parent": "句子",
      "children": ["句子/爱情", "句子/安慰", "句子/礼貌"],
      "rationale": "这些标签形成了清晰的层级关系，可以更好地组织内容",
      "confidence": 0.9
    },
    {
      "parent": "工作",
      "children": ["工作/会议", "工作/项目"],
      "rationale": "工作相关标签可以形成层级结构，便于分类管理",
      "confidence": 0.8
    }
  ],
  "clusters": [
    {
      "name": "聚类主题名称",
      "tags": ["标签1", "标签2", "标签3"],
      "theme": "主题描述",
      "rationale": "聚类理由"
    }
  ],
  "qualityIssues": [
    {
      "issue": "问题类型",
      "tags": ["相关标签"],
      "description": "问题描述",
      "suggestion": "改进建议"
    }
  ]
}

## 分析标准

### 重复标签识别标准：
1. **完全重复**：字面完全相同（如："AI" vs "AI"）
2. **语义重复**：含义相同但表达不同（如："人工智能" vs "AI"）
3. **拼写变体**：拼写差异（如："Javascript" vs "JavaScript"）
4. **格式差异**：大小写、符号差异（如："web-dev" vs "Web Dev"）

### 健康度评分标准：
- 90-100分：优秀，标签体系清晰规范
- 80-89分：良好，有少量优化空间
- 70-79分：一般，存在明显重复和混乱
- 60-69分：较差，需要大量整理
- 60分以下：混乱，急需重构

### 合并建议优先级：
- **立即合并**：完全重复或明显错误
- **建议合并**：语义相似，合并后更清晰
- **人工审核**：需要用户判断的边界情况

## 最终要求
**必须提供具体建议**：
- mergeSuggestions 至少3个建议
- renameSuggestions 至少3个建议
- pruningSuggestions 至少2个建议
- hierarchySuggestions 至少2个建议（识别父子层级关系）
- 即使标签体系看起来健康，也要积极寻找改进机会
- 所有建议都必须具体、可执行、有明确理由

请严格按照JSON格式输出，确保所有建议都是具体可执行的。`;
  }


  /**
   * 解析标签体系审计响应（重构版）
   */
  static parseTagAuditResponse(responseText) {
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('响应中未找到有效的JSON');
      const data = JSON.parse(jsonMatch[0]);

      // 🔧 调试原始AI响应数据
      console.log('[OpenAI] 原始AI响应数据:', data);
      console.log('[OpenAI] AI响应包含的字段:', Object.keys(data));

      // 验证新的响应格式
      const result = {
        healthScore: Math.max(0, Math.min(100, parseInt(data.healthScore) || 0)),
        healthAnalysis: {
          strengths: Array.isArray(data.healthAnalysis?.strengths) ? data.healthAnalysis.strengths : [],
          weaknesses: Array.isArray(data.healthAnalysis?.weaknesses) ? data.healthAnalysis.weaknesses : [],
          recommendations: Array.isArray(data.healthAnalysis?.recommendations) ? data.healthAnalysis.recommendations : []
        },
        duplicateGroups: Array.isArray(data.duplicateGroups) ? data.duplicateGroups.map(group => ({
          type: group.type || 'similar',
          tags: Array.isArray(group.tags) ? group.tags : [],
          primaryTag: group.primaryTag || (group.tags && group.tags[0]) || '',
          reason: group.reason || '未知原因',
          confidence: Math.max(0, Math.min(1, parseFloat(group.confidence) || 0.5)),
          mergeAction: group.mergeAction || '人工审核'
        })) : [],
        // 🔧 新增的分析模块
        mergeSuggestions: Array.isArray(data.mergeSuggestions) ? data.mergeSuggestions.map(merge => ({
          tags: Array.isArray(merge.tags) ? merge.tags : [],
          primaryTag: merge.primaryTag || '',
          reason: merge.reason || '',
          benefit: merge.benefit || '',
          confidence: Math.max(0, Math.min(1, parseFloat(merge.confidence) || 0.5))
        })) : [],
        renameSuggestions: Array.isArray(data.renameSuggestions) ? data.renameSuggestions.map(rename => ({
          originalTag: rename.originalTag || '',
          suggestedTag: rename.suggestedTag || '',
          reason: rename.reason || '',
          confidence: Math.max(0, Math.min(1, parseFloat(rename.confidence) || 0.5))
        })) : [],
        pruningSuggestions: Array.isArray(data.pruningSuggestions) ? data.pruningSuggestions.map(prune => ({
          tag: prune.tag || '',
          reason: prune.reason || '',
          alternative: prune.alternative || '',
          confidence: Math.max(0, Math.min(1, parseFloat(prune.confidence) || 0.5))
        })) : [],
        hierarchySuggestions: Array.isArray(data.hierarchySuggestions) ? data.hierarchySuggestions.map(hierarchy => ({
          parent: hierarchy.parent || '',
          children: Array.isArray(hierarchy.children) ? hierarchy.children : [],
          rationale: hierarchy.rationale || '',
          confidence: Math.max(0, Math.min(1, parseFloat(hierarchy.confidence) || 0.5))
        })) : [],
        clusters: Array.isArray(data.clusters) ? data.clusters.map(cluster => ({
          name: cluster.name || '',
          tags: Array.isArray(cluster.tags) ? cluster.tags : [],
          theme: cluster.theme || '',
          rationale: cluster.rationale || ''
        })) : [],
        qualityIssues: Array.isArray(data.qualityIssues) ? data.qualityIssues.map(issue => ({
          issue: issue.issue || '未知问题',
          tags: Array.isArray(issue.tags) ? issue.tags : [],
          description: issue.description || '',
          suggestion: issue.suggestion || ''
        })) : []
      };

      console.log('[OpenAI] 解析审计响应成功:', {
        healthScore: result.healthScore,
        duplicateGroupsCount: result.duplicateGroups.length,
        mergeSuggestionsCount: result.mergeSuggestions.length,
        renameSuggestionsCount: result.renameSuggestions.length,
        pruningSuggestionsCount: result.pruningSuggestions.length,
        hierarchySuggestionsCount: result.hierarchySuggestions.length,
        clustersCount: result.clusters.length,
        qualityIssuesCount: result.qualityIssues.length
      });

      // 🔧 详细调试新模块数据
      console.log('[OpenAI] 合并建议详情:', result.mergeSuggestions);
      console.log('[OpenAI] 重命名建议详情:', result.renameSuggestions);
      console.log('[OpenAI] 剪枝建议详情:', result.pruningSuggestions);
      console.log('[OpenAI] 层次建议详情:', result.hierarchySuggestions);

      return result;
    } catch (error) {
      console.error('[OpenAI] 解析标签审计响应失败:', error);
      console.error('[OpenAI] 原始响应:', responseText);

      // 提供降级响应
      return {
        healthScore: 50,
        healthAnalysis: {
          strengths: [],
          weaknesses: ['AI分析失败，无法获取详细分析'],
          recommendations: ['请检查网络连接和API配置']
        },
        duplicateGroups: [],
        // 🔧 新增字段的降级响应
        mergeSuggestions: [],
        renameSuggestions: [],
        pruningSuggestions: [],
        hierarchySuggestions: [],
        clusters: [],
        qualityIssues: [{
          issue: 'AI分析失败',
          tags: [],
          description: `解析错误: ${error.message}`,
          suggestion: '请重试或检查API配置'
        }]
      };
    }
  }

  /**
   * 🔧 解析全局分析响应
   */
  static parseGlobalAnalysisResponse(responseText, originalTags) {
    try {
      console.log('[OpenAI] 开始解析全局分析响应...');

      // 清理响应文本
      let cleanedResponse = responseText.trim();
      cleanedResponse = cleanedResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      cleanedResponse = cleanedResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');

      const parsed = JSON.parse(cleanedResponse);

      // 🔧 标准化聚类结果
      const clusters = Array.isArray(parsed.clusters) ? parsed.clusters.map(cluster => ({
        center: cluster.center || (cluster.items && cluster.items[0]) || '',
        items: Array.isArray(cluster.items) ? cluster.items : [],
        similarity: Math.max(0, Math.min(1, parseFloat(cluster.similarity) || 0.8)),
        confidence: Math.max(0, Math.min(1, parseFloat(cluster.confidence) || 0.8)),
        reason: cluster.reason || '基于语义含义的相关性分析',
        type: cluster.type || 'semantic'
      })).filter(cluster => cluster.items.length >= 2) : [];

      // 🔧 标准化重复组结果
      const duplicateGroups = Array.isArray(parsed.duplicateGroups) ? parsed.duplicateGroups.map(group => ({
        tags: Array.isArray(group.tags) ? group.tags : [],
        type: group.type || 'fuzzy',
        confidence: Math.max(0, Math.min(1, parseFloat(group.confidence) || 0.9)),
        primaryTag: group.primaryTag || (group.tags && group.tags[0]) || '',
        reason: group.reason || '重复标签'
      })).filter(group => group.tags.length >= 2) : [];

      // 🔧 健康度分析
      const healthScore = Math.max(0, Math.min(100, parseInt(parsed.healthScore) || 75));
      const healthAnalysis = {
        strengths: Array.isArray(parsed.healthAnalysis?.strengths) ? parsed.healthAnalysis.strengths : [],
        weaknesses: Array.isArray(parsed.healthAnalysis?.weaknesses) ? parsed.healthAnalysis.weaknesses : [],
        recommendations: Array.isArray(parsed.healthAnalysis?.recommendations) ? parsed.healthAnalysis.recommendations : []
      };

      // 🔧 统计信息
      const statistics = {
        totalTags: originalTags.length,
        clustersFound: clusters.length,
        duplicatesFound: duplicateGroups.length,
        cleanTags: originalTags.length - duplicateGroups.reduce((sum, group) => sum + group.tags.length - 1, 0)
      };

      // 🔧 新增字段解析
      const mergeSuggestions = Array.isArray(parsed.mergeSuggestions) ? parsed.mergeSuggestions.map(merge => ({
        tags: Array.isArray(merge.tags) ? merge.tags : [],
        primaryTag: merge.primaryTag || '',
        reason: merge.reason || '',
        benefit: merge.benefit || '',
        confidence: Math.max(0, Math.min(1, parseFloat(merge.confidence) || 0.5))
      })) : [];

      const renameSuggestions = Array.isArray(parsed.renameSuggestions) ? parsed.renameSuggestions.map(rename => ({
        originalTag: rename.originalTag || '',
        suggestedTag: rename.suggestedTag || '',
        reason: rename.reason || '',
        confidence: Math.max(0, Math.min(1, parseFloat(rename.confidence) || 0.5))
      })) : [];

      const pruningSuggestions = Array.isArray(parsed.pruningSuggestions) ? parsed.pruningSuggestions.map(prune => ({
        tag: prune.tag || '',
        reason: prune.reason || '',
        alternative: prune.alternative || '',
        confidence: Math.max(0, Math.min(1, parseFloat(prune.confidence) || 0.5))
      })) : [];

      const hierarchySuggestions = Array.isArray(parsed.hierarchySuggestions) ? parsed.hierarchySuggestions.map(hierarchy => ({
        parent: hierarchy.parent || '',
        children: Array.isArray(hierarchy.children) ? hierarchy.children : [],
        rationale: hierarchy.rationale || '',
        confidence: Math.max(0, Math.min(1, parseFloat(hierarchy.confidence) || 0.5))
      })) : [];

      const result = {
        clusters,
        duplicateGroups,
        healthScore,
        healthAnalysis,
        statistics,
        // 🔧 新增字段
        mergeSuggestions,
        renameSuggestions,
        pruningSuggestions,
        hierarchySuggestions,
        source: 'global_ai_analysis'
      };

      console.log('[OpenAI] 全局分析解析成功:', {
        clustersFound: clusters.length,
        duplicatesFound: duplicateGroups.length,
        mergeSuggestionsFound: mergeSuggestions.length,
        renameSuggestionsFound: renameSuggestions.length,
        pruningSuggestionsFound: pruningSuggestions.length,
        hierarchySuggestionsFound: hierarchySuggestions.length,
        healthScore
      });

      // 🔧 调试：输出解析后的四类建议详情
      console.log('=== 解析后建议详情 DEBUG START ===');
      console.log('mergeSuggestions:', mergeSuggestions);
      console.log('renameSuggestions:', renameSuggestions);
      console.log('pruningSuggestions:', pruningSuggestions);
      console.log('hierarchySuggestions:', hierarchySuggestions);
      console.log('=== 解析后建议详情 DEBUG END ===');

      return result;
    } catch (error) {
      console.error('[OpenAI] 解析全局分析响应失败:', error);
      console.error('[OpenAI] 原始响应:', responseText);

      // 🔧 降级响应
      return {
        clusters: [],
        duplicateGroups: [],
        healthScore: 50,
        healthAnalysis: {
          strengths: [],
          weaknesses: ['AI全局分析失败'],
          recommendations: ['请检查网络连接和API配置，或尝试减少标签数量']
        },
        statistics: {
          totalTags: originalTags.length,
          clustersFound: 0,
          duplicatesFound: 0,
          cleanTags: originalTags.length
        },
        // 🔧 新增字段的降级响应
        mergeSuggestions: [],
        renameSuggestions: [],
        pruningSuggestions: [],
        hierarchySuggestions: [],
        source: 'fallback',
        error: error.message
      };
    }
  }

  /**
   * 🔧 全局标签分析（重构版）- 一次性完成所有分析
   */
  static async analyzeTagSystemGlobally(tags, tagStats = [], options = {}) {
    const config = await StorageManager.getConfig();
    const apiKey = await StorageManager.getApiKey();
    if (!apiKey) throw new Error('请先配置OpenAI API密钥');

    console.log('[OpenAI] 开始全局标签分析:', {
      tagsCount: tags.length,
      hasStats: Array.isArray(tagStats) && tagStats.length > 0,
      options
    });

    // 🔧 智能分批处理大标签库
    const maxTagsPerBatch = options.maxTagsPerBatch || 150;
    if (tags.length > maxTagsPerBatch) {
      return await this.analyzeLargeTagSystemInBatches(tags, tagStats, options);
    }

    const prompt = this.buildGlobalAnalysisPrompt(tags, tagStats, options);

    // 🔧 调试：输出完整提示词到控制台
    console.log('=== AI分析提示词 DEBUG START ===');
    console.log(prompt);
    console.log('=== AI分析提示词 DEBUG END ===');

    const response = await this.callChatCompletion(prompt, {
      model: config.model || this.DEFAULT_CONFIG.model,
      maxTokens: options.maxTokens || 6000,
      temperature: options.temperature || 0.2
    });

    // 🔧 调试：输出AI响应到控制台
    console.log('=== AI响应 DEBUG START ===');
    console.log(response);
    console.log('=== AI响应 DEBUG END ===');

    return this.parseGlobalAnalysisResponse(response, tags);
  }

  /**
   * 🔧 大标签库分批分析
   */
  static async analyzeLargeTagSystemInBatches(tags, tagStats = [], options = {}) {
    const maxTagsPerBatch = options.maxTagsPerBatch || 150;
    const batches = this.chunkArray(tags, maxTagsPerBatch);

    console.log(`[OpenAI] 大标签库分批分析: ${tags.length}个标签分为${batches.length}批`);

    const allClusters = [];
    const allDuplicateGroups = [];
    const allMergeSuggestions = [];
    const allRenameSuggestions = [];
    const allPruningSuggestions = [];
    const allHierarchySuggestions = [];
    let totalHealthScore = 0;
    const allHealthAnalysis = {
      strengths: [],
      weaknesses: [],
      recommendations: []
    };

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const batchStats = Array.isArray(tagStats) ?
        tagStats.filter(stat => batch.includes(stat.name)) : [];

      console.log(`[OpenAI] 处理第${i + 1}/${batches.length}批: ${batch.length}个标签`);

      try {
        const batchResult = await this.analyzeTagSystemGlobally(batch, batchStats, {
          ...options,
          maxTagsPerBatch: Infinity // 防止递归分批
        });

        allClusters.push(...batchResult.clusters);
        allDuplicateGroups.push(...batchResult.duplicateGroups);
        allMergeSuggestions.push(...(batchResult.mergeSuggestions || []));
        allRenameSuggestions.push(...(batchResult.renameSuggestions || []));
        allPruningSuggestions.push(...(batchResult.pruningSuggestions || []));
        allHierarchySuggestions.push(...(batchResult.hierarchySuggestions || []));
        totalHealthScore += batchResult.healthScore;

        allHealthAnalysis.strengths.push(...batchResult.healthAnalysis.strengths);
        allHealthAnalysis.weaknesses.push(...batchResult.healthAnalysis.weaknesses);
        allHealthAnalysis.recommendations.push(...batchResult.healthAnalysis.recommendations);

        // 添加延迟避免API限制
        if (i < batches.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        console.error(`[OpenAI] 第${i + 1}批分析失败:`, error);
      }
    }

    // 🔧 合并和去重结果
    const avgHealthScore = Math.round(totalHealthScore / batches.length);
    const mergedResult = {
      clusters: this.mergeClusters(allClusters),
      duplicateGroups: this.mergeDuplicateGroups(allDuplicateGroups),
      mergeSuggestions: allMergeSuggestions,
      renameSuggestions: allRenameSuggestions,
      pruningSuggestions: allPruningSuggestions,
      hierarchySuggestions: allHierarchySuggestions,
      healthScore: avgHealthScore,
      healthAnalysis: {
        strengths: [...new Set(allHealthAnalysis.strengths)],
        weaknesses: [...new Set(allHealthAnalysis.weaknesses)],
        recommendations: [...new Set(allHealthAnalysis.recommendations)]
      },
      statistics: {
        totalTags: tags.length,
        clustersFound: allClusters.length,
        duplicatesFound: allDuplicateGroups.length,
        cleanTags: tags.length - allDuplicateGroups.reduce((sum, group) => sum + group.tags.length - 1, 0)
      },
      source: 'batched_global_analysis',
      batchCount: batches.length
    };

    console.log('[OpenAI] 分批分析完成:', {
      totalBatches: batches.length,
      clustersFound: mergedResult.clusters.length,
      duplicatesFound: mergedResult.duplicateGroups.length,
      mergeSuggestionsFound: mergedResult.mergeSuggestions.length,
      renameSuggestionsFound: mergedResult.renameSuggestions.length,
      pruningSuggestionsFound: mergedResult.pruningSuggestions.length,
      hierarchySuggestionsFound: mergedResult.hierarchySuggestions.length,
      avgHealthScore
    });

    return mergedResult;
  }

  /**
   * 🔧 合并聚类结果
   */
  static mergeClusters(clusters) {
    // 简单去重，避免跨批次重复
    const seen = new Set();
    return clusters.filter(cluster => {
      const key = cluster.items.sort().join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * 🔧 合并重复组结果
   */
  static mergeDuplicateGroups(groups) {
    // 简单去重，避免跨批次重复
    const seen = new Set();
    return groups.filter(group => {
      const key = group.tags.sort().join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // 聚类详细分析报告方法已删除

  // 聚类详细分析提示词方法已删除

  // 聚类详细分析响应解析方法已删除

  /**
   * 获取 AI 标签体系审计（重构版）
   */
  static async getTagAuditAnalysis(tags, tagStats = [], options = {}) {
    const config = await StorageManager.getConfig();
    const apiKey = await StorageManager.getApiKey();
    if (!apiKey) throw new Error('请先配置OpenAI API密钥');

    console.log('[OpenAI] 开始标签健康度分析:', {
      tagsCount: tags.length,
      hasStats: Array.isArray(tagStats) && tagStats.length > 0,
      options
    });

    const prompt = this.buildTagAuditPrompt(tags, tagStats, options);
    const response = await this.callChatCompletion(prompt, {
      model: config.model || this.DEFAULT_CONFIG.model,
      maxTokens: options.maxTokens || 4096,
      temperature: options.temperature || 0.25
    });

    const result = this.parseTagAuditResponse(response);

    console.log('[OpenAI] 标签健康度分析完成:', {
      healthScore: result.healthScore,
      duplicateGroups: result.duplicateGroups?.length || 0,
      qualityIssues: result.qualityIssues?.length || 0
    });

    return result;
  }

  /**
   * 专门的重复标签检测API
   */
  static async detectDuplicateTags(tags, options = {}) {
    const config = await StorageManager.getConfig();
    const apiKey = await StorageManager.getApiKey();
    if (!apiKey) throw new Error('请先配置OpenAI API密钥');

    console.log('[OpenAI] 开始重复标签检测:', {
      tagsCount: tags.length,
      threshold: options.threshold || 0.8
    });

    const prompt = this.buildDuplicateDetectionPrompt(tags, options);
    const response = await this.callChatCompletion(prompt, {
      model: config.model || this.DEFAULT_CONFIG.model,
      maxTokens: options.maxTokens || 3000,
      temperature: 0.1 // 更低温度确保一致性
    });

    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('响应中未找到有效的JSON');
      const data = JSON.parse(jsonMatch[0]);

      const result = {
        duplicateGroups: Array.isArray(data.duplicateGroups) ? data.duplicateGroups : [],
        healthScore: Math.max(0, Math.min(100, parseInt(data.healthScore) || 75)),
        summary: data.summary || {
          totalTags: tags.length,
          duplicateGroups: 0,
          duplicateTags: 0,
          cleanTags: tags.length
        }
      };

      console.log('[OpenAI] 重复标签检测完成:', result.summary);
      return result;
    } catch (error) {
      console.error('[OpenAI] 解析重复检测响应失败:', error);
      return {
        duplicateGroups: [],
        healthScore: 50,
        summary: {
          totalTags: tags.length,
          duplicateGroups: 0,
          duplicateTags: 0,
          cleanTags: tags.length,
          error: error.message
        }
      };
    }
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
  static parseTagRecommendationsRobust(responseText, existingTags = [], options = {}) {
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

      // 6. 排序和限制数量（动态 topN）
      const focusRange = (typeof options === 'object' && options) ? (options.focusRange || 70) : 70;
      const dynamicCounts = this.calculateDynamicTagCounts(focusRange, '');
      inLibrary = inLibrary.sort((a, b) => b.confidence - a.confidence).slice(0, dynamicCounts.inLibrary);
      outOfLibrary = outOfLibrary.sort((a, b) => b.confidence - a.confidence).slice(0, dynamicCounts.outLibrary);

      console.log(`[OpenAI] 解析成功(动态数量): 库内${inLibrary.length}个, 库外${outOfLibrary.length}个 (range=${focusRange})`);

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

      // 按焦点范围计算动态数量
      const focusRange = options.focusRange || 70;
      const dynamicCounts = this.calculateDynamicTagCounts(focusRange, noteContent);

      // 从现有标签中匹配相关的（动态数量）
      const relevantExistingTags = existingTags
        .filter(tag => keywords.some(keyword =>
          tag.toLowerCase().includes(keyword.toLowerCase()) ||
          keyword.toLowerCase().includes(tag.toLowerCase())
        ))
        .slice(0, dynamicCounts.inLibrary)
        .map(tag => ({
          tag,
          confidence: 0.6,
          reason: '基于内容关键词匹配'
        }));

      // 生成通用推荐标签（动态数量）
      const commonTags = ['笔记', '思考', '记录', '学习', '工作', '生活']
        .filter(tag => !existingTags.includes(tag))
        .slice(0, dynamicCounts.outLibrary)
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
  static parseTagRecommendations(responseText, existingTags = [], options = {}) {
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

      // 根据焦点范围动态确定数量（若无法获取则使用默认70）
      const focusRange = (typeof options === 'object' && options) ? (options.focusRange || 70) : 70;
      const dynamicCounts = this.calculateDynamicTagCounts(focusRange, '');

      return {
        inLibrary: fallback.filter(x => set.has(x.tag)).slice(0, dynamicCounts.inLibrary),
        outOfLibrary: fallback.filter(x => !set.has(x.tag)).slice(0, dynamicCounts.outLibrary)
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
   * 构建专门的重复标签检测Prompt
   */
  static buildDuplicateDetectionPrompt(tags, options = {}) {
    const take = Array.isArray(tags) ? tags.slice(0, Math.max(10, Math.min(200, parseInt(options.topN || 80)))) : [];
    const threshold = options.threshold || 0.8;

    return `你是专业的标签重复检测专家。请分析以下标签列表，识别所有重复和相似的标签。

## 标签列表（共${take.length}个）
${take.map((t, i) => `${i+1}. ${t}`).join('\n')}

## 检测任务
专注于识别以下类型的重复标签：

### 1. 完全重复（优先级：最高）
- 字面完全相同：如 "AI" 和 "AI"
- 大小写差异：如 "JavaScript" 和 "javascript"
- 符号差异：如 "web-dev" 和 "web_dev"

### 2. 语义重复（优先级：高）
- 中英文对应：如 "人工智能" 和 "AI"
- 同义词：如 "工作" 和 "职场"
- 缩写形式：如 "JavaScript" 和 "JS"

### 3. 拼写变体（优先级：中）
- 拼写错误：如 "Javascript" 和 "JavaScript"
- 格式变体：如 "前端开发" 和 "前端-开发"

## 输出要求
- 只输出确信度≥${threshold}的重复组
- 每组包含2-5个重复标签
- 选择最规范的标签作为主标签

## JSON格式（严格遵守）
{
  "duplicateGroups": [
    {
      "primaryTag": "建议保留的主标签",
      "duplicates": ["重复标签1", "重复标签2"],
      "type": "exact|semantic|variant",
      "confidence": 0.95,
      "reason": "具体重复原因",
      "action": "立即合并|建议合并|人工审核"
    }
  ],
  "healthScore": 85,
  "summary": {
    "totalTags": ${take.length},
    "duplicateGroups": 0,
    "duplicateTags": 0,
    "cleanTags": 0
  }
}`;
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

// 导出类
if (typeof module !== 'undefined' && module.exports) {
  module.exports = OpenAIService;
} else if (typeof window !== 'undefined') {
  window.OpenAIService = OpenAIService;
}