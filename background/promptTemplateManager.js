/**
 * Prompt模板管理器
 * 负责管理不同焦点模式的prompt模板，并组装完整的AI分析指令
 */

class PromptTemplateManager {
  /**
   * 基础prompt模板
   */
  static BASE_TEMPLATE = `你是一个专业的标签推荐助手。请分析下面的笔记内容，并输出两类推荐：
- inLibrary: 从"现有标签列表"中选择，数量 {inLibraryCount}
- outOfLibrary: 不在现有列表中的新标签建议，数量 {outLibraryCount}

{focusInstruction}

笔记内容：
"""
{noteContent}
"""

现有标签列表：
{existingTags}

要求：
1. inLibrary 只能从现有列表中选择；outOfLibrary 不能与现有列表重复
2. 每个项提供 { tag, confidence, reason }，confidence 范围 0.0-1.0
3. 优先输出 confidence ≥ {confidenceThreshold} 的项；按 confidence 从高到低排序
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

  /**
   * 构建完整的prompt
   * @param {object} options - 构建选项
   * @param {string} options.noteContent - 笔记内容
   * @param {Array} options.existingTags - 现有标签列表
   * @param {string} options.focusInstruction - 焦点指令
   * @param {number} options.inLibraryCount - inLibrary标签数量
   * @param {number} options.outLibraryCount - outOfLibrary标签数量
   * @param {number} options.confidenceThreshold - 置信度阈值
   * @returns {string} 完整的prompt
   */
  static buildPrompt(options) {
    const {
      noteContent = '',
      existingTags = [],
      focusInstruction = '',
      inLibraryCount = 3,
      outLibraryCount = 3,
      confidenceThreshold = 0.7
    } = options;

    // 验证必要参数
    if (!noteContent.trim()) {
      throw new Error('noteContent is required');
    }

    // 格式化现有标签列表
    const formattedTags = existingTags.length > 0 
      ? existingTags.map(tag => `- ${tag}`).join('\n')
      : '- (暂无现有标签)';

    // 替换模板变量
    return this.BASE_TEMPLATE
      .replace('{inLibraryCount}', inLibraryCount)
      .replace('{outLibraryCount}', outLibraryCount)
      .replace('{focusInstruction}', focusInstruction)
      .replace('{noteContent}', noteContent)
      .replace('{existingTags}', formattedTags)
      .replace('{confidenceThreshold}', confidenceThreshold);
  }

  /**
   * 构建带焦点范围的prompt（集成FocusRangeEngine）
   * @param {object} options - 构建选项
   * @param {string} options.noteContent - 笔记内容
   * @param {Array} options.existingTags - 现有标签列表
   * @param {number} options.focusRange - 焦点范围值 (0-100)
   * @param {number} options.inLibraryCount - inLibrary标签数量
   * @param {number} options.outLibraryCount - outOfLibrary标签数量
   * @param {number} options.confidenceThreshold - 置信度阈值
   * @returns {string} 完整的prompt
   */
  static buildFocusPrompt(options) {
    const { focusRange = 70, ...otherOptions } = options;

    // 动态导入FocusRangeEngine（避免循环依赖）
    const FocusRangeEngine = this.getFocusRangeEngine();
    
    // 生成焦点指令
    const focusInstruction = FocusRangeEngine.generateFocusInstruction(focusRange);
    
    // 获取焦点配置并调整置信度阈值
    const focusConfig = FocusRangeEngine.getFocusConfig(focusRange);
    const adjustedThreshold = Math.max(0.3, Math.min(0.9, 
      (otherOptions.confidenceThreshold || 0.7) + focusConfig.confidence_adjustment
    ));

    return this.buildPrompt({
      ...otherOptions,
      focusInstruction,
      confidenceThreshold: adjustedThreshold
    });
  }

  /**
   * 获取FocusRangeEngine实例（处理模块依赖）
   * @returns {object} FocusRangeEngine类
   */
  static getFocusRangeEngine() {
    // 在浏览器环境中
    if (typeof window !== 'undefined' && window.FocusRangeEngine) {
      return window.FocusRangeEngine;
    }
    
    // 在Node.js环境中
    if (typeof require !== 'undefined') {
      try {
        return require('./focusRangeEngine.js');
      } catch (error) {
        console.warn('[PromptTemplateManager] Failed to load FocusRangeEngine:', error.message);
      }
    }
    
    // 降级处理：返回基本的焦点指令生成器
    return {
      generateFocusInstruction: () => '分析策略：平衡主题与细节，综合考虑主要内容和重要细节。',
      getFocusConfig: () => ({ confidence_adjustment: 0 })
    };
  }

  /**
   * 验证prompt构建选项
   * @param {object} options - 构建选项
   * @returns {object} 验证结果 { valid: boolean, errors: Array }
   */
  static validateOptions(options) {
    const errors = [];
    
    if (!options) {
      errors.push('Options object is required');
      return { valid: false, errors };
    }

    if (!options.noteContent || typeof options.noteContent !== 'string') {
      errors.push('noteContent must be a non-empty string');
    }

    if (options.existingTags && !Array.isArray(options.existingTags)) {
      errors.push('existingTags must be an array');
    }

    if (options.inLibraryCount && (typeof options.inLibraryCount !== 'number' || options.inLibraryCount < 1)) {
      errors.push('inLibraryCount must be a positive number');
    }

    if (options.outLibraryCount && (typeof options.outLibraryCount !== 'number' || options.outLibraryCount < 1)) {
      errors.push('outLibraryCount must be a positive number');
    }

    if (options.confidenceThreshold && (typeof options.confidenceThreshold !== 'number' || 
        options.confidenceThreshold < 0 || options.confidenceThreshold > 1)) {
      errors.push('confidenceThreshold must be a number between 0 and 1');
    }

    if (options.focusRange && (typeof options.focusRange !== 'number' || 
        options.focusRange < 0 || options.focusRange > 100)) {
      errors.push('focusRange must be a number between 0 and 100');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * 获取模板统计信息
   * @returns {object} 模板统计
   */
  static getTemplateStats() {
    return {
      baseTemplateLength: this.BASE_TEMPLATE.length,
      variableCount: (this.BASE_TEMPLATE.match(/{[^}]+}/g) || []).length,
      variables: (this.BASE_TEMPLATE.match(/{[^}]+}/g) || []).map(v => v.slice(1, -1))
    };
  }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PromptTemplateManager;
} else if (typeof window !== 'undefined') {
  window.PromptTemplateManager = PromptTemplateManager;
}
