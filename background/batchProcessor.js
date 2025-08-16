/**
 * 批量处理器
 * 处理批量标签操作和进度管理
 */

class BatchProcessor {

  /**
   * 批量添加标签到笔记
   */
  static async addTagsToNotes(noteIds, tags, options = {}) {
    const operationId = ++this.operationId;
    
    try {
      console.log(`开始批量操作 ${operationId}: 为 ${noteIds.length} 条笔记添加 ${tags.length} 个标签`);
      
      const operation = {
        id: operationId,
        type: 'add_tags',
        startTime: Date.now(),
        totalNotes: noteIds.length,
        totalTags: tags.length,
        processed: 0,
        succeeded: 0,
        failed: 0,
        results: [],
        status: 'running'
      };

      this.activeOperations.set(operationId, operation);

      // 通知开始
      await this.notifyProgress(operationId, {
        stage: 'starting',
        message: '准备批量操作...',
        progress: 0
      });

      const results = [];
      const batchSize = options.batchSize || 5; // 每批处理5个笔记
      const delay = options.delay || 500; // 每个操作间隔500ms

      // 分批处理避免过载
      for (let i = 0; i < noteIds.length; i += batchSize) {
        const batch = noteIds.slice(i, i + batchSize);
        
        await this.notifyProgress(operationId, {
          stage: 'processing',
          message: `处理第 ${Math.floor(i / batchSize) + 1} 批笔记...`,
          progress: Math.round((i / noteIds.length) * 100)
        });

        const batchResults = await Promise.allSettled(
          batch.map(noteId => this.addTagsToSingleNote(noteId, tags, options))
        );

        batchResults.forEach((result, index) => {
          const noteId = batch[index];
          operation.processed++;
          
          if (result.status === 'fulfilled') {
            operation.succeeded++;
            results.push({
              noteId,
              status: 'success',
              addedTags: result.value.addedTags,
              skippedTags: result.value.skippedTags
            });
          } else {
            operation.failed++;
            results.push({
              noteId,
              status: 'failed',
              error: result.reason.message
            });
          }
        });

        // 添加延迟避免操作过快
        if (i + batchSize < noteIds.length) {
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }

      operation.status = 'completed';
      operation.endTime = Date.now();
      operation.results = results;

      await this.notifyProgress(operationId, {
        stage: 'completed',
        message: `批量操作完成: 成功 ${operation.succeeded}，失败 ${operation.failed}`,
        progress: 100
      });

      // 记录统计
      await StorageManager.recordUsage('batch_add_tags', {
        operationId,
        totalNotes: noteIds.length,
        totalTags: tags.length,
        succeeded: operation.succeeded,
        failed: operation.failed,
        duration: operation.endTime - operation.startTime
      });

      console.log(`批量操作 ${operationId} 完成:`, operation);
      return operation;

    } catch (error) {
      const operation = this.activeOperations.get(operationId);
      if (operation) {
        operation.status = 'error';
        operation.error = error.message;
      }

      await this.notifyProgress(operationId, {
        stage: 'error',
        message: `批量操作失败: ${error.message}`,
        progress: 0
      });

      throw ErrorHandler.handleError(error, 'addTagsToNotes');
    } finally {
      // 清理完成的操作（延迟清理，允许获取结果）
      setTimeout(() => {
        this.activeOperations.delete(operationId);
      }, 60000); // 1分钟后清理
    }
  }

  /**
   * 为单个笔记添加标签
   */
  static async addTagsToSingleNote(noteId, tags, options = {}) {
    try {
      // 这里需要与content script通信来执行DOM操作
      const result = await this.sendToContentScript('ADD_TAGS_TO_NOTE', {
        noteId,
        tags,
        options
      });

      if (!result.success) {
        throw new Error(result.error || '添加标签失败');
      }

      return {
        addedTags: result.addedTags || [],
        skippedTags: result.skippedTags || []
      };
    } catch (error) {
      throw new Error(`为笔记 ${noteId} 添加标签失败: ${error.message}`);
    }
  }

  /**
   * 发送消息到content script
   */
  static async sendToContentScript(type, data) {
    try {
      // 获取当前活动标签页
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tabs.length === 0) {
        throw new Error('未找到活动标签页');
      }

      const tab = tabs[0];
      
      // 检查是否为flomo页面
      if (!tab.url.includes('flomoapp.com')) {
        throw new Error('当前页面不是flomo网站');
      }

      // 发送消息到content script
      const response = await chrome.tabs.sendMessage(tab.id, {
        type,
        data,
        timestamp: Date.now()
      });

      if (!response) {
        throw new Error('Content script未响应');
      }

      return response;
    } catch (error) {
      throw new Error(`与页面通信失败: ${error.message}`);
    }
  }

  /**
   * 通知进度更新
   */
  static async notifyProgress(operationId, progressInfo) {
    try {
      // 更新操作状态
      const operation = this.activeOperations.get(operationId);
      if (operation) {
        operation.lastUpdate = Date.now();
        operation.currentStage = progressInfo.stage;
        operation.currentMessage = progressInfo.message;
        operation.progress = progressInfo.progress;
      }

      // 发送进度更新到content script
      await this.sendToContentScript('BATCH_PROGRESS_UPDATE', {
        operationId,
        ...progressInfo
      });
    } catch (error) {
      console.warn('发送进度通知失败:', error);
    }
  }

  /**
   * 获取操作状态
   */
  static getOperationStatus(operationId) {
    const operation = this.activeOperations.get(operationId);
    
    if (!operation) {
      return {
        status: 'not_found',
        message: '操作不存在或已完成'
      };
    }

    return {
      id: operation.id,
      type: operation.type,
      status: operation.status,
      progress: operation.progress || 0,
      currentStage: operation.currentStage,
      currentMessage: operation.currentMessage,
      totalNotes: operation.totalNotes,
      processed: operation.processed,
      succeeded: operation.succeeded,
      failed: operation.failed,
      startTime: operation.startTime,
      lastUpdate: operation.lastUpdate,
      duration: operation.endTime ? 
        operation.endTime - operation.startTime : 
        Date.now() - operation.startTime
    };
  }

  /**
   * 取消批量操作
   */
  static cancelOperation(operationId) {
    const operation = this.activeOperations.get(operationId);
    
    if (!operation) {
      return false;
    }

    if (operation.status === 'running') {
      operation.status = 'cancelled';
      operation.endTime = Date.now();
      
      this.notifyProgress(operationId, {
        stage: 'cancelled',
        message: '操作已取消',
        progress: operation.progress || 0
      });

      return true;
    }

    return false;
  }

  /**
   * 获取所有活动操作
   */
  static getActiveOperations() {
    const operations = [];
    
    this.activeOperations.forEach((operation, id) => {
      operations.push(this.getOperationStatus(id));
    });

    return operations;
  }

  /**
   * 批量验证标签
   */
  static async validateTags(tags, existingTags) {
    const validation = {
      valid: [],
      invalid: [],
      suggestions: []
    };

    for (const tag of tags) {
      const trimmed = tag.trim();
      
      if (!trimmed) {
        validation.invalid.push({
          tag,
          reason: '标签不能为空'
        });
        continue;
      }

      if (trimmed.length > 50) {
        validation.invalid.push({
          tag,
          reason: '标签长度不能超过50个字符'
        });
        continue;
      }

      // 检查是否已存在
      const exists = existingTags.some(existing => 
        existing.toLowerCase() === trimmed.toLowerCase()
      );

      if (exists) {
        validation.suggestions.push({
          tag,
          suggestion: '标签已存在',
          action: 'skip'
        });
      } else {
        validation.valid.push(trimmed);
      }
    }

    return validation;
  }

  /**
   * 估算批量操作时间
   */
  static estimateOperationTime(noteCount, tagCount, options = {}) {
    const avgTimePerNote = 2000; // 每个笔记平均2秒
    const tagMultiplier = Math.min(tagCount * 0.2, 2); // 标签数量影响，最多2倍
    const batchDelay = (options.delay || 500) * Math.ceil(noteCount / (options.batchSize || 5));
    
    const estimatedMs = noteCount * avgTimePerNote * tagMultiplier + batchDelay;
    
    return {
      milliseconds: estimatedMs,
      seconds: Math.round(estimatedMs / 1000),
      minutes: Math.round(estimatedMs / 60000),
      formatted: this.formatDuration(estimatedMs)
    };
  }

  /**
   * 格式化持续时间
   */
  static formatDuration(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}小时${minutes % 60}分钟`;
    } else if (minutes > 0) {
      return `${minutes}分钟${seconds % 60}秒`;
    } else {
      return `${seconds}秒`;
    }
  }

  /**
   * 生成批量操作报告
   */
  static generateOperationReport(operation) {
    if (!operation || !operation.results) {
      return null;
    }

    const report = {
      operationId: operation.id,
      summary: {
        totalNotes: operation.totalNotes,
        totalTags: operation.totalTags,
        succeeded: operation.succeeded,
        failed: operation.failed,
        successRate: Math.round((operation.succeeded / operation.totalNotes) * 100),
        duration: operation.endTime - operation.startTime
      },
      statistics: {
        avgTimePerNote: Math.round((operation.endTime - operation.startTime) / operation.totalNotes),
        tagStatistics: this.analyzeTagStatistics(operation.results),
        errorAnalysis: this.analyzeErrors(operation.results)
      },
      recommendations: []
    };

    // 生成建议
    if (report.summary.successRate < 80) {
      report.recommendations.push({
        type: 'performance',
        message: '成功率较低，建议检查网络连接和页面状态'
      });
    }

    if (report.statistics.avgTimePerNote > 5000) {
      report.recommendations.push({
        type: 'optimization',
        message: '操作较慢，建议减少批量大小或增加延迟'
      });
    }

    return report;
  }

  /**
   * 分析标签统计
   */
  static analyzeTagStatistics(results) {
    const stats = {
      totalTagsAdded: 0,
      totalTagsSkipped: 0,
      averageTagsPerNote: 0
    };

    const successfulResults = results.filter(r => r.status === 'success');
    
    successfulResults.forEach(result => {
      if (result.addedTags) {
        stats.totalTagsAdded += result.addedTags.length;
      }
      if (result.skippedTags) {
        stats.totalTagsSkipped += result.skippedTags.length;
      }
    });

    if (successfulResults.length > 0) {
      stats.averageTagsPerNote = Math.round(stats.totalTagsAdded / successfulResults.length * 10) / 10;
    }

    return stats;
  }

  /**
   * 分析错误
   */
  static analyzeErrors(results) {
    const errors = {};
    
    results
      .filter(r => r.status === 'failed')
      .forEach(result => {
        const error = result.error || 'Unknown error';
        errors[error] = (errors[error] || 0) + 1;
      });

    return Object.entries(errors)
      .map(([error, count]) => ({ error, count }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * 清理旧操作记录
   */
  static cleanupOldOperations() {
    const now = Date.now();
    const maxAge = 60 * 60 * 1000; // 1小时
    
    let cleaned = 0;
    
    this.activeOperations.forEach((operation, id) => {
      const age = now - (operation.lastUpdate || operation.startTime);
      
      if (age > maxAge && operation.status !== 'running') {
        this.activeOperations.delete(id);
        cleaned++;
      }
    });

    if (cleaned > 0) {
      console.log(`清理了 ${cleaned} 个旧的批量操作记录`);
    }
  }
}

// 初始化静态属性
BatchProcessor.activeOperations = new Map();
BatchProcessor.operationId = 0;

// 定期清理旧操作记录
setInterval(() => {
  BatchProcessor.cleanupOldOperations();
}, 30 * 60 * 1000); // 每30分钟清理一次

console.log('BatchProcessor 已加载');