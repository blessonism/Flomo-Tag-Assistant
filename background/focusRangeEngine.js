/**
 * 焦点范围引擎
 * 负责将数值范围映射到具体的分析模式，并提供相应的用户界面描述
 */

class FocusRangeEngine {
  /**
   * 根据焦点范围值获取对应的分析模式
   * @param {number} rangeValue - 焦点范围值 (0-100)
   * @returns {string} 分析模式: 'focus' | 'balanced' | 'detail'
   */
  static getFocusMode(rangeValue) {
    // 输入验证
    if (typeof rangeValue !== 'number' || isNaN(rangeValue)) {
      console.warn('[FocusRangeEngine] Invalid rangeValue, using default 70:', rangeValue);
      rangeValue = 70;
    }

    // 确保范围在 0-100 之间
    const clampedValue = Math.max(0, Math.min(100, rangeValue));

    // 映射到三种模式
    if (clampedValue <= 30) {
      return 'focus';
    } else if (clampedValue <= 70) {
      return 'balanced';
    } else {
      return 'detail';
    }
  }

  /**
   * 获取焦点模式的用户友好描述
   * @param {number} rangeValue - 焦点范围值 (0-100)
   * @returns {string} 模式描述
   */
  static getModeDescription(rangeValue) {
    const mode = this.getFocusMode(rangeValue);
    
    const descriptions = {
      focus: '聚焦模式 - 专注核心主题，忽略细节',
      balanced: '平衡模式 - 兼顾主题与细节',
      detail: '细节模式 - 深度挖掘所有信息层次'
    };

    return descriptions[mode] || descriptions.balanced;
  }

  /**
   * 获取模式的简短名称
   * @param {number} rangeValue - 焦点范围值 (0-100)
   * @returns {string} 模式简短名称
   */
  static getModeName(rangeValue) {
    const mode = this.getFocusMode(rangeValue);
    
    const names = {
      focus: '聚焦',
      balanced: '平衡',
      detail: '细节'
    };

    return names[mode] || names.balanced;
  }

  /**
   * 获取模式的详细说明
   * @param {number} rangeValue - 焦点范围值 (0-100)
   * @returns {object} 包含模式信息的对象
   */
  static getModeInfo(rangeValue) {
    const mode = this.getFocusMode(rangeValue);
    
    const modeInfoMap = {
      focus: {
        mode: 'focus',
        name: '聚焦',
        description: '专注核心主题，忽略细节',
        range: '0-30%',
        strategy: '只提取最核心、最明显的主题',
        suitable: '长文章、复杂内容、需要抓住核心要点'
      },
      balanced: {
        mode: 'balanced',
        name: '平衡',
        description: '兼顾主题与细节',
        range: '31-70%',
        strategy: '综合考虑主要内容和重要细节',
        suitable: '一般性笔记、中等长度内容'
      },
      detail: {
        mode: 'detail',
        name: '细节',
        description: '深度挖掘所有信息层次',
        range: '71-100%',
        strategy: '连小细节、隐含信息、情感色彩都考虑',
        suitable: '短笔记、重要内容、需要全面标记'
      }
    };

    return modeInfoMap[mode] || modeInfoMap.balanced;
  }

  /**
   * 验证焦点范围值是否有效
   * @param {number} rangeValue - 焦点范围值
   * @returns {boolean} 是否有效
   */
  static isValidRange(rangeValue) {
    return typeof rangeValue === 'number' && 
           !isNaN(rangeValue) && 
           rangeValue >= 0 && 
           rangeValue <= 100;
  }

  /**
   * 获取默认的焦点范围值
   * @returns {number} 默认值 70
   */
  static getDefaultRange() {
    return 70;
  }

  /**
   * 基于内容长度智能推荐焦点范围
   * @param {number} contentLength - 内容字符长度
   * @returns {object} 推荐结果 { range: number, reason: string, confidence: number }
   */
  static getRecommendedRange(contentLength) {
    // 输入验证
    if (typeof contentLength !== 'number' || isNaN(contentLength) || contentLength < 0) {
      console.warn('[FocusRangeEngine] Invalid contentLength, using default:', contentLength);
      return {
        range: this.getDefaultRange(),
        reason: '无法分析内容长度，使用默认设置',
        confidence: 0.5
      };
    }

    // 基于内容长度的推荐逻辑
    if (contentLength > 200) {
      return {
        range: 30,
        reason: '长文本建议使用聚焦模式，专注核心要点',
        confidence: 0.8
      };
    } else if (contentLength >= 50) {
      return {
        range: 50,
        reason: '中等长度文本建议使用平衡模式，兼顾主题与细节',
        confidence: 0.9
      };
    } else {
      return {
        range: 80, // 修改为80，确保在detail模式范围内(71-100)
        reason: '短文本建议使用细节模式，深度挖掘信息',
        confidence: 0.8
      };
    }
  }

  /**
   * 基于内容特征进行高级推荐分析
   * @param {string} content - 完整的内容文本
   * @returns {object} 详细推荐结果
   */
  static getAdvancedRecommendation(content) {
    if (typeof content !== 'string') {
      return {
        range: 80, // 使用80作为无效输入的默认值，保持与短文本推荐一致
        reason: '无法分析内容，使用默认设置',
        confidence: 0.5,
        analysis: {
          contentLength: 0,
          hasComplexStructure: false,
          hasDetailedDescription: false,
          hasListStructure: false,
          hasQuestions: false,
          baseRecommendation: this.getDefaultRange(),
          adjustments: []
        }
      };
    }

    const contentLength = content.length;
    const baseRecommendation = this.getRecommendedRange(contentLength);

    // 内容结构分析
    const hasComplexStructure = /[。！？].*[。！？]/.test(content); // 多句子
    const hasDetailedDescription = /[，、；：]/.test(content); // 详细描述
    const hasListStructure = /[1-9]\.|[一二三四五六七八九十]、|[-*•]/.test(content); // 列表结构
    const hasQuestions = /[？?]/.test(content); // 包含问题

    let adjustedRange = baseRecommendation.range;
    let adjustmentReasons = [];
    let confidence = baseRecommendation.confidence;

    // 根据内容特征调整推荐
    if (hasComplexStructure && contentLength > 100) {
      adjustedRange = Math.max(20, adjustedRange - 10);
      adjustmentReasons.push('检测到复杂结构，建议更聚焦');
      confidence = Math.min(0.95, confidence + 0.15); // 增加更多置信度
    }

    if (hasListStructure) {
      adjustedRange = Math.min(80, adjustedRange + 10);
      adjustmentReasons.push('检测到列表结构，建议提取更多细节');
      confidence = Math.min(0.95, confidence + 0.05);
    }

    if (hasQuestions && contentLength < 100) {
      adjustedRange = Math.min(90, adjustedRange + 15);
      adjustmentReasons.push('检测到问题内容，建议深度分析');
      confidence = Math.min(0.95, confidence + 0.1);
    }

    if (!hasDetailedDescription && contentLength < 50) {
      adjustedRange = Math.min(85, adjustedRange + 10);
      adjustmentReasons.push('简短内容建议细节模式');
    }

    // 构建最终推荐结果
    const finalReason = adjustmentReasons.length > 0
      ? `${baseRecommendation.reason}。${adjustmentReasons.join('，')}`
      : baseRecommendation.reason;

    return {
      range: Math.round(adjustedRange),
      reason: finalReason,
      confidence: Math.round(confidence * 100) / 100,
      analysis: {
        contentLength,
        hasComplexStructure,
        hasDetailedDescription,
        hasListStructure,
        hasQuestions,
        baseRecommendation: baseRecommendation.range,
        adjustments: adjustmentReasons
      }
    };
  }

  /**
   * 生成焦点模式对应的AI分析指令
   * @param {number} rangeValue - 焦点范围值 (0-100)
   * @returns {string} 对应模式的prompt指令
   */
  static generateFocusInstruction(rangeValue) {
    const mode = this.getFocusMode(rangeValue);

    const instructions = {
      focus: `分析策略：专注于内容的核心主题和要点，忽略具体细节和例子。
- inLibrary选择：优先选择用户常用的、概括性强的标签
- outOfLibrary生成：创建高度概括的、主题性的新标签
- 标签特征：抽象层次高，覆盖面广，避免过于具体`,

      balanced: `分析策略：平衡主题与细节，综合考虑主要内容和重要细节。
- inLibrary选择：在通用性和特异性之间平衡匹配
- outOfLibrary生成：生成中等粒度的描述性标签
- 标签特征：主题标签与细节标签并重`,

      detail: `分析策略：深度挖掘内容的所有信息层次，包括细节、隐含含义、情感色彩。
- inLibrary选择：可以选择低频但精确匹配的特定标签
- outOfLibrary生成：创建多维度、细粒度的具体标签
- 标签特征：多层次，多角度，包含细节和隐含信息`
    };

    return instructions[mode] || instructions.balanced;
  }

  /**
   * 获取焦点模式的配置信息
   * @param {number} rangeValue - 焦点范围值 (0-100)
   * @returns {object} 模式配置对象
   */
  static getFocusConfig(rangeValue) {
    const mode = this.getFocusMode(rangeValue);

    const configs = {
      focus: {
        mode: 'focus',
        priority: 'core_themes',
        detail_level: 'low',
        abstraction: 'high',
        tag_count_preference: 'fewer',
        confidence_adjustment: -0.1
      },
      balanced: {
        mode: 'balanced',
        priority: 'balanced',
        detail_level: 'medium',
        abstraction: 'medium',
        tag_count_preference: 'standard',
        confidence_adjustment: 0
      },
      detail: {
        mode: 'detail',
        priority: 'comprehensive',
        detail_level: 'high',
        abstraction: 'low',
        tag_count_preference: 'more',
        confidence_adjustment: 0.1
      }
    };

    return configs[mode] || configs.balanced;
  }
  /**
   * 计算预期标签数量（与前端保持一致）
   * @param {number} focusRange - 焦点范围值 (0-100)
   * @param {object} contentAnalysis - 内容分析结果（可选）
   * @returns {number} 预期标签数量
   */
  static calculateExpectedTagCount(focusRange, contentAnalysis = {}) {
    // 基础数量（与前端一致）
    const baseCount = 3;

    let expectedCount = baseCount;

    // 根据焦点范围调整
    if (focusRange <= 30) {
      expectedCount = Math.max(2, baseCount - 1); // 聚焦模式：2-3个
    } else if (focusRange <= 70) {
      expectedCount = baseCount; // 平衡模式：3个
    } else {
      expectedCount = Math.min(6, baseCount + 2); // 细节模式：4-6个
    }

    // 根据内容特征微调
    if (contentAnalysis.complexity > 0.7) {
      expectedCount = Math.min(6, expectedCount + 1);
    }

    if (contentAnalysis.length > 200) {
      expectedCount = Math.max(2, expectedCount - 1); // 长文本适当减少
    }

    return expectedCount;
  }

  /**
   * 验证预期与实际的匹配度
   * @param {number} expectedCount - 预期标签数量
   * @param {Array} actualTags - 实际生成的标签数组
   * @returns {object} 验证结果
   */
  static validateTagCountAccuracy(expectedCount, actualTags) {
    const actualCount = actualTags.length;
    const deviation = Math.abs(actualCount - expectedCount);
    const accuracy = Math.max(0, 1 - deviation / expectedCount);

    return {
      expected: expectedCount,
      actual: actualCount,
      deviation: deviation,
      accuracy: accuracy,
      isAccurate: deviation <= 1 // 允许±1的误差
    };
  }

  /**
   * 基于历史准确性的自适应调整
   * @param {number} focusRange - 焦点范围
   * @param {object} contentAnalysis - 内容分析
   * @param {number} historicalAccuracy - 历史准确性 (0-1)
   * @returns {object} 调整后的标签数量配置
   */
  static getAdaptiveTagCounts(focusRange, contentAnalysis, historicalAccuracy) {
    const baseCounts = this.calculateDynamicTagCounts(focusRange, contentAnalysis);

    // 如果历史准确性较低，进行调整
    if (historicalAccuracy < 0.8) {
      // 根据历史偏差模式调整
      const adjustmentFactor = this.calculateAdjustmentFactor(historicalAccuracy);

      return {
        inLibrary: Math.round(baseCounts.inLibrary * adjustmentFactor),
        outLibrary: Math.round(baseCounts.outLibrary * adjustmentFactor),
        total: Math.round(baseCounts.total * adjustmentFactor)
      };
    }

    return baseCounts;
  }

  /**
   * 计算调整因子
   * @param {number} accuracy - 准确性 (0-1)
   * @returns {number} 调整因子
   */
  static calculateAdjustmentFactor(accuracy) {
    // 准确性越低，调整幅度越大
    const deviation = 1 - accuracy;
    return 1 + (deviation * 0.5); // 最大调整50%
  }

  /**
   * 计算动态标签数量（与OpenAI服务保持一致）
   * @param {number} focusRange - 焦点范围
   * @param {object} contentAnalysis - 内容分析
   * @returns {object} 动态标签数量配置
   */
  static calculateDynamicTagCounts(focusRange, contentAnalysis) {
    const baseInLibrary = 2;
    const baseOutLibrary = 1;

    let inLibrary = baseInLibrary;
    let outLibrary = baseOutLibrary;

    // 根据焦点范围调整
    if (focusRange <= 30) {
      inLibrary = Math.max(1, baseInLibrary - 1);
      outLibrary = Math.max(1, baseOutLibrary);
    } else if (focusRange <= 70) {
      inLibrary = baseInLibrary;
      outLibrary = baseOutLibrary;
    } else {
      inLibrary = Math.min(4, baseInLibrary + 1);
      outLibrary = Math.min(3, baseOutLibrary + 1);
    }

    // 根据内容复杂度微调
    if (contentAnalysis.complexity > 0.7) {
      inLibrary = Math.min(4, inLibrary + 1);
      outLibrary = Math.min(3, outLibrary + 1);
    }

    return {
      inLibrary,
      outLibrary,
      total: inLibrary + outLibrary
    };
  }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FocusRangeEngine;
} else if (typeof window !== 'undefined') {
  window.FocusRangeEngine = FocusRangeEngine;
}
