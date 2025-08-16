/**
 * 错误处理器
 * 处理各种错误情况，提供用户友好的错误信息
 */

class ErrorHandler {

  /**
   * 处理并分类错误
   */
  static handleError(error, context = '', additionalInfo = {}) {
    const errorInfo = this.classifyError(error);
    const sanitizedError = this.sanitizeError(error);
    
    // 记录错误（不包含敏感信息）
    this.logError(sanitizedError, context, additionalInfo);
    
    // 记录错误统计
    this.recordErrorStats(errorInfo.type, context);
    
    return {
      type: errorInfo.type,
      message: errorInfo.message,
      suggestions: errorInfo.suggestions,
      canRetry: errorInfo.canRetry,
      retryDelay: errorInfo.retryDelay,
      originalError: sanitizedError
    };
  }

  /**
   * 分类错误类型
   */
  static classifyError(error) {
    const errorMessage = (error.message || '').toLowerCase();
    const errorStack = (error.stack || '').toLowerCase();
    
    // API认证错误
    if (errorMessage.includes('401') || 
        errorMessage.includes('unauthorized') ||
        errorMessage.includes('invalid api key') ||
        errorMessage.includes('authentication')) {
      return {
        type: this.ERROR_TYPES.AUTHENTICATION_ERROR,
        ...this.ERROR_MESSAGES.auth_error,
        canRetry: false,
        retryDelay: 0
      };
    }

    // API速率限制
    if (errorMessage.includes('429') || 
        errorMessage.includes('rate limit') ||
        errorMessage.includes('too many requests')) {
      return {
        type: this.ERROR_TYPES.RATE_LIMIT_ERROR,
        ...this.ERROR_MESSAGES.rate_limit_error,
        canRetry: true,
        retryDelay: 60000 // 60秒后重试
      };
    }

    // 网络错误
    if (errorMessage.includes('network') ||
        errorMessage.includes('fetch') ||
        errorMessage.includes('timeout') ||
        errorMessage.includes('aborted') ||
        error.name === 'AbortError') {
      return {
        type: this.ERROR_TYPES.NETWORK_ERROR,
        ...this.ERROR_MESSAGES.network_error,
        canRetry: true,
        retryDelay: 5000 // 5秒后重试
      };
    }

    // API调用错误
    if (errorMessage.includes('api') ||
        errorMessage.includes('500') ||
        errorMessage.includes('502') ||
        errorMessage.includes('503')) {
      return {
        type: this.ERROR_TYPES.API_ERROR,
        ...this.ERROR_MESSAGES.api_error,
        canRetry: true,
        retryDelay: 10000 // 10秒后重试
      };
    }

    // DOM操作错误
    if (errorMessage.includes('element') ||
        errorMessage.includes('dom') ||
        errorMessage.includes('querySelector') ||
        errorMessage.includes('not found')) {
      return {
        type: this.ERROR_TYPES.DOM_ERROR,
        ...this.ERROR_MESSAGES.dom_error,
        canRetry: true,
        retryDelay: 2000 // 2秒后重试
      };
    }

    // 数据解析错误
    if (errorMessage.includes('parse') ||
        errorMessage.includes('json') ||
        errorMessage.includes('format') ||
        error.name === 'SyntaxError') {
      return {
        type: this.ERROR_TYPES.PARSING_ERROR,
        ...this.ERROR_MESSAGES.parsing_error,
        canRetry: true,
        retryDelay: 1000 // 1秒后重试
      };
    }

    // 存储错误
    if (errorMessage.includes('storage') ||
        errorMessage.includes('quota') ||
        errorStack.includes('chrome.storage')) {
      return {
        type: this.ERROR_TYPES.STORAGE_ERROR,
        ...this.ERROR_MESSAGES.storage_error,
        canRetry: true,
        retryDelay: 1000
      };
    }

    // 验证错误
    if (errorMessage.includes('validation') ||
        errorMessage.includes('invalid') ||
        errorMessage.includes('required')) {
      return {
        type: this.ERROR_TYPES.VALIDATION_ERROR,
        ...this.ERROR_MESSAGES.validation_error,
        canRetry: false,
        retryDelay: 0
      };
    }

    // 默认未知错误
    return {
      type: this.ERROR_TYPES.UNKNOWN_ERROR,
      ...this.ERROR_MESSAGES.unknown_error,
      canRetry: true,
      retryDelay: 5000
    };
  }

  /**
   * 清理敏感信息
   */
  static sanitizeError(error) {
    const sanitized = {
      name: error.name,
      message: this.sanitizeMessage(error.message || ''),
      stack: error.stack ? '[REDACTED]' : undefined,
      timestamp: Date.now()
    };

    // 保留一些有用的非敏感属性
    if (error.status) sanitized.status = error.status;
    if (error.code) sanitized.code = error.code;
    
    return sanitized;
  }

  /**
   * 清理错误消息中的敏感信息
   */
  static sanitizeMessage(message) {
    return message
      // 移除API密钥
      .replace(/sk-[a-zA-Z0-9]{48}/g, '[API_KEY_REDACTED]')
      .replace(/Bearer\s+[a-zA-Z0-9-_=]+/g, 'Bearer [TOKEN_REDACTED]')
      // 移除用户内容
      .replace(/["""]([^"""]{20,})["""]/g, '"[USER_CONTENT_REDACTED]"')
      // 移除文件路径
      .replace(/[A-Za-z]:\\[^\\s]+/g, '[FILE_PATH_REDACTED]')
      .replace(/\/[^\\s]+\/[^\\s]+/g, '[FILE_PATH_REDACTED]')
      // 保留前100个字符
      .substring(0, 200);
  }

  /**
   * 记录错误日志
   */
  static logError(error, context, additionalInfo) {
    const logEntry = {
      error,
      context,
      additionalInfo: this.sanitizeAdditionalInfo(additionalInfo),
      timestamp: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Service Worker',
      url: typeof window !== 'undefined' ? (window.location?.href || 'content-script') : 'background-service-worker'
    };

    console.error('[Flomo扩展错误]', logEntry);
    
    // 异步保存到存储（不阻塞主流程）
    this.saveErrorLog(logEntry).catch(console.warn);
  }

  /**
   * 清理附加信息
   */
  static sanitizeAdditionalInfo(info) {
    if (!info || typeof info !== 'object') {
      return {};
    }

    const sanitized = {};
    
    Object.keys(info).forEach(key => {
      const value = info[key];
      
      if (typeof value === 'string') {
        sanitized[key] = this.sanitizeMessage(value);
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        sanitized[key] = value;
      } else if (key === 'pageType' || key === 'operation' || key === 'component') {
        sanitized[key] = value;
      } else {
        sanitized[key] = '[REDACTED]';
      }
    });

    return sanitized;
  }

  /**
   * 保存错误日志
   */
  static async saveErrorLog(logEntry) {
    try {
      const logs = await this.getErrorLogs();
      logs.push(logEntry);
      
      // 只保留最近50条日志
      const recentLogs = logs.slice(-50);
      
      await StorageManager.storeCache('error_logs', recentLogs, 168); // 保存7天
    } catch (error) {
      console.warn('保存错误日志失败:', error);
    }
  }

  /**
   * 获取错误日志
   */
  static async getErrorLogs() {
    try {
      return await StorageManager.getCacheItem('error_logs') || [];
    } catch {
      return [];
    }
  }

  /**
   * 记录错误统计
   */
  static async recordErrorStats(errorType, context) {
    try {
      await StorageManager.recordUsage('errors', {
        type: errorType,
        context: context,
        timestamp: Date.now()
      });
    } catch (error) {
      console.warn('记录错误统计失败:', error);
    }
  }

  /**
   * 获取错误统计
   */
  static async getErrorStatistics() {
    try {
      const logs = await this.getErrorLogs();
      const stats = {
        total: logs.length,
        byType: {},
        byContext: {},
        recentTrends: this.analyzeErrorTrends(logs)
      };

      logs.forEach(log => {
        const errorType = log.error.name || 'Unknown';
        const context = log.context || 'Unknown';
        
        stats.byType[errorType] = (stats.byType[errorType] || 0) + 1;
        stats.byContext[context] = (stats.byContext[context] || 0) + 1;
      });

      return stats;
    } catch (error) {
      console.error('获取错误统计失败:', error);
      return { total: 0, byType: {}, byContext: {}, recentTrends: [] };
    }
  }

  /**
   * 分析错误趋势
   */
  static analyzeErrorTrends(logs) {
    const trends = [];
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;

    // 按小时统计最近24小时的错误
    for (let i = 0; i < 24; i++) {
      const hourStart = now - (i + 1) * oneHour;
      const hourEnd = now - i * oneHour;
      
      const errorsInHour = logs.filter(log => {
        const logTime = new Date(log.timestamp).getTime();
        return logTime >= hourStart && logTime < hourEnd;
      });

      trends.unshift({
        hour: new Date(hourEnd).getHours(),
        count: errorsInHour.length,
        types: this.countErrorTypes(errorsInHour)
      });
    }

    return trends;
  }

  /**
   * 统计错误类型
   */
  static countErrorTypes(logs) {
    const types = {};
    logs.forEach(log => {
      const type = log.error.name || 'Unknown';
      types[type] = (types[type] || 0) + 1;
    });
    return types;
  }

  /**
   * 重试机制装饰器
   */
  static withRetry(asyncFunction, maxRetries = 3, baseDelay = 1000) {
    return async function(...args) {
      let lastError;
      
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          return await asyncFunction.apply(this, args);
        } catch (error) {
          lastError = error;
          
          const errorInfo = ErrorHandler.classifyError(error);
          
          if (!errorInfo.canRetry || attempt >= maxRetries) {
            throw error;
          }

          const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), 30000);
          console.warn(`操作失败，${delay}ms后重试 (${attempt}/${maxRetries}):`, error.message);
          
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
      
      throw lastError;
    };
  }

  /**
   * 创建用户友好的错误报告
   */
  static createUserErrorReport(error, context) {
    const errorInfo = this.handleError(error, context);
    
    return {
      title: errorInfo.message,
      details: `错误类型: ${errorInfo.type}\n上下文: ${context}`,
      suggestions: errorInfo.suggestions,
      canRetry: errorInfo.canRetry,
      retryDelay: errorInfo.retryDelay,
      timestamp: new Date().toLocaleString(),
      reportId: this.generateReportId()
    };
  }

  /**
   * 生成错误报告ID
   */
  static generateReportId() {
    return 'ERR_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5);
  }

  /**
   * 清理旧的错误日志
   */
  static async cleanupOldLogs() {
    try {
      const logs = await this.getErrorLogs();
      const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      
      const recentLogs = logs.filter(log => {
        const logTime = new Date(log.timestamp).getTime();
        return logTime > oneWeekAgo;
      });

      if (recentLogs.length !== logs.length) {
        await StorageManager.storeCache('error_logs', recentLogs, 168);
        console.log(`清理了 ${logs.length - recentLogs.length} 条旧错误日志`);
      }
    } catch (error) {
      console.warn('清理错误日志失败:', error);
    }
  }

  /**
   * 检查系统健康状态
   */
  static async checkSystemHealth() {
    const health = {
      status: 'healthy',
      checks: {},
      issues: [],
      recommendations: []
    };

    try {
      // 检查API配置
      const apiKey = await StorageManager.getApiKey();
      health.checks.apiKey = !!apiKey;
      if (!apiKey) {
        health.issues.push('API密钥未配置');
        health.recommendations.push('在设置页面配置OpenAI API密钥');
      }

      // 检查存储空间
      const storageInfo = await StorageManager.getStorageInfo();
      health.checks.storage = storageInfo && storageInfo.usagePercentage < 90;
      if (storageInfo && storageInfo.usagePercentage > 90) {
        health.issues.push('存储空间不足');
        health.recommendations.push('清理缓存或增加存储空间');
      }

      // 检查错误率
      const errorStats = await this.getErrorStatistics();
      const recentErrors = errorStats.recentTrends.slice(-6).reduce((sum, trend) => sum + trend.count, 0);
      health.checks.errorRate = recentErrors < 10;
      if (recentErrors >= 10) {
        health.issues.push('错误率较高');
        health.recommendations.push('检查网络连接和API配置');
      }

      // 确定整体健康状态
      if (health.issues.length > 0) {
        health.status = health.issues.length > 2 ? 'critical' : 'warning';
      }

    } catch (error) {
      health.status = 'error';
      health.issues.push('无法检查系统状态');
      console.error('系统健康检查失败:', error);
    }

    return health;
  }
}

// 错误类型定义
ErrorHandler.ERROR_TYPES = {
  API_ERROR: 'api_error',
  NETWORK_ERROR: 'network_error',
  AUTHENTICATION_ERROR: 'auth_error',
  RATE_LIMIT_ERROR: 'rate_limit_error',
  PARSING_ERROR: 'parsing_error',
  DOM_ERROR: 'dom_error',
  STORAGE_ERROR: 'storage_error',
  VALIDATION_ERROR: 'validation_error',
  UNKNOWN_ERROR: 'unknown_error'
};

// 错误消息定义
ErrorHandler.ERROR_MESSAGES = {
  // API错误
  'api_error': {
    title: 'API调用失败',
    message: '无法连接到OpenAI服务，请检查网络连接和API配置',
    suggestions: ['检查网络连接', '验证API密钥', '稍后重试']
  },
  'auth_error': {
    title: '认证失败',
    message: 'API密钥无效或已过期',
    suggestions: ['检查API密钥格式', '确认密钥未过期', '重新配置API密钥']
  },
  'rate_limit_error': {
    title: '请求频率限制',
    message: 'API调用过于频繁，请稍后再试',
    suggestions: ['等待一分钟后重试', '降低使用频率', '升级API计划']
  },
  'network_error': {
    title: '网络连接错误',
    message: '无法连接到服务器，请检查网络连接',
    suggestions: ['检查网络连接', '禁用VPN或代理', '稍后重试']
  },
  // DOM错误
  'dom_error': {
    title: '页面操作失败',
    message: '无法在页面中找到目标元素',
    suggestions: ['刷新页面后重试', '确认在flomo网站中使用', '联系技术支持']
  },
  // 数据错误
  'parsing_error': {
    title: '数据解析失败',
    message: '服务器返回的数据格式异常',
    suggestions: ['重新尝试操作', '清除缓存', '联系技术支持']
  },
  'storage_error': {
    title: '存储错误',
    message: '无法保存或读取数据',
    suggestions: ['清理浏览器存储空间', '重启浏览器', '重新安装扩展']
  },
  'validation_error': {
    title: '输入验证失败',
    message: '提供的数据格式不正确',
    suggestions: ['检查输入格式', '确认数据完整性', '重新输入']
  },
  'unknown_error': {
    title: '未知错误',
    message: '发生了意外错误',
    suggestions: ['刷新页面重试', '重启浏览器', '联系技术支持']
  }
};

// 定期清理旧日志
setInterval(() => {
  ErrorHandler.cleanupOldLogs().catch(console.warn);
}, 24 * 60 * 60 * 1000); // 每24小时清理一次

console.log('ErrorHandler 已加载');