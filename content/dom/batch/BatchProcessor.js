/**
 * 批量处理器
 * 负责批量操作的协调和执行
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.BatchProcessor = class BatchProcessor {
  /**
   * 批量为笔记添加标签
   * @param {Element[]} noteElements - 笔记元素数组
   * @param {string[]} tags - 要添加的标签数组
   * @param {object} options - 选项
   * @returns {Promise<object>} 批量操作结果
   */
  static async batchAddTags(noteElements, tags, options = {}) {
    const {
      progressCallback,
      batchSize = 5,
      delayBetweenBatches = 1000,
      continueOnError = true
    } = options;

    const results = {
      success: [],
      failed: [],
      total: noteElements.length,
      processed: 0
    };

    // 分批处理
    for (let i = 0; i < noteElements.length; i += batchSize) {
      const batch = noteElements.slice(i, i + batchSize);
      
      // 并行处理当前批次
      const batchPromises = batch.map(async (noteElement, batchIndex) => {
        const globalIndex = i + batchIndex;
        
        try {
          const result = await window.FlomoDOM.TagEditor.addTagsToNote(noteElement, tags);
          
          const addedCount = (result.added || []).length;
          const skippedCount = (result.skipped || []).length;
          
          if (addedCount > 0 || (addedCount === 0 && skippedCount > 0)) {
            results.success.push({
              index: globalIndex,
              element: noteElement,
              tags: result.added,
              skipped: result.skipped
            });
          } else {
            results.failed.push({
              index: globalIndex,
              element: noteElement,
              error: 'no-tags-processed'
            });
          }
        } catch (error) {
          results.failed.push({
            index: globalIndex,
            element: noteElement,
            error: error.message
          });
          
          if (!continueOnError) {
            throw error;
          }
        }
        
        results.processed++;
        
        // 调用进度回调
        if (progressCallback) {
          progressCallback({
            completed: results.processed,
            total: results.total,
            successCount: results.success.length,
            failedCount: results.failed.length,
            currentBatch: Math.floor(i / batchSize) + 1,
            totalBatches: Math.ceil(noteElements.length / batchSize)
          });
        }
      });

      // 等待当前批次完成
      if (continueOnError) {
        await Promise.allSettled(batchPromises);
      } else {
        await Promise.all(batchPromises);
      }

      // 批次间延迟
      if (i + batchSize < noteElements.length && delayBetweenBatches > 0) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
      }
    }

    return results;
  }

  /**
   * 批量提取笔记数据
   * @param {Element[]} noteElements - 笔记元素数组
   * @param {object} options - 选项
   * @returns {Promise<object[]>} 提取的笔记数据数组
   */
  static async batchExtractNotes(noteElements, options = {}) {
    const {
      progressCallback,
      batchSize = 10,
      includeInvalid = false
    } = options;

    const results = [];
    let processed = 0;

    for (let i = 0; i < noteElements.length; i += batchSize) {
      const batch = noteElements.slice(i, i + batchSize);
      
      const batchResults = batch.map(element => {
        const noteData = window.FlomoDOM.NoteExtractor.extract(element);
        processed++;
        
        if (progressCallback) {
          progressCallback({
            completed: processed,
            total: noteElements.length,
            currentBatch: Math.floor(i / batchSize) + 1,
            totalBatches: Math.ceil(noteElements.length / batchSize)
          });
        }
        
        return noteData;
      });

      if (includeInvalid) {
        results.push(...batchResults);
      } else {
        results.push(...batchResults.filter(note => note !== null));
      }
    }

    return results;
  }

  /**
   * 批量验证笔记元素
   * @param {Element[]} noteElements - 笔记元素数组
   * @param {object} options - 选项
   * @returns {Promise<object>} 验证结果
   */
  static async batchValidateNotes(noteElements, options = {}) {
    const { progressCallback } = options;
    
    const results = {
      valid: [],
      invalid: [],
      total: noteElements.length
    };

    noteElements.forEach((element, index) => {
      const isValid = window.FlomoDOM.NoteExtractor.isValidNote(element);
      
      if (isValid) {
        results.valid.push({ index, element });
      } else {
        results.invalid.push({ index, element });
      }

      if (progressCallback) {
        progressCallback({
          completed: index + 1,
          total: results.total,
          validCount: results.valid.length,
          invalidCount: results.invalid.length
        });
      }
    });

    return results;
  }

  /**
   * 批量操作的通用框架
   * @param {Array} items - 要处理的项目数组
   * @param {Function} processor - 处理函数
   * @param {object} options - 选项
   * @returns {Promise<object>} 处理结果
   */
  static async batchProcess(items, processor, options = {}) {
    const {
      progressCallback,
      batchSize = 5,
      delayBetweenBatches = 500,
      continueOnError = true,
      maxRetries = 2
    } = options;

    const results = {
      success: [],
      failed: [],
      total: items.length,
      processed: 0
    };

    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (item, batchIndex) => {
        const globalIndex = i + batchIndex;
        let lastError = null;
        
        // 重试机制
        for (let retry = 0; retry <= maxRetries; retry++) {
          try {
            const result = await processor(item, globalIndex);
            results.success.push({
              index: globalIndex,
              item,
              result,
              retries: retry
            });
            results.processed++;
            return;
          } catch (error) {
            lastError = error;
            if (retry < maxRetries) {
              // 重试前等待
              await new Promise(resolve => setTimeout(resolve, 200 * (retry + 1)));
            }
          }
        }
        
        // 所有重试都失败了
        results.failed.push({
          index: globalIndex,
          item,
          error: lastError.message,
          retries: maxRetries
        });
        results.processed++;
        
        if (!continueOnError) {
          throw lastError;
        }
      });

      // 处理当前批次
      if (continueOnError) {
        await Promise.allSettled(batchPromises);
      } else {
        await Promise.all(batchPromises);
      }

      // 调用进度回调
      if (progressCallback) {
        progressCallback({
          completed: results.processed,
          total: results.total,
          successCount: results.success.length,
          failedCount: results.failed.length,
          currentBatch: Math.floor(i / batchSize) + 1,
          totalBatches: Math.ceil(items.length / batchSize)
        });
      }

      // 批次间延迟
      if (i + batchSize < items.length && delayBetweenBatches > 0) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
      }
    }

    return results;
  }

  /**
   * 创建进度跟踪器
   * @param {string} taskName - 任务名称
   * @param {number} total - 总数
   * @returns {Function} 进度回调函数
   */
  static createProgressTracker(taskName, total) {
    const startTime = Date.now();
    
    return (progress) => {
      const {
        completed,
        successCount = 0,
        failedCount = 0
      } = progress;
      
      const percentage = Math.round((completed / total) * 100);
      const elapsed = Date.now() - startTime;
      const rate = completed / (elapsed / 1000);
      const eta = completed > 0 ? Math.round((total - completed) / rate) : 0;
      
      console.log(`[${taskName}] ${percentage}% (${completed}/${total}) | 成功: ${successCount} | 失败: ${failedCount} | 预计剩余: ${eta}s`);
    };
  }

  /**
   * 获取批量操作的推荐配置
   * @param {number} totalItems - 总项目数
   * @param {string} operationType - 操作类型
   * @returns {object} 推荐配置
   */
  static getRecommendedConfig(totalItems, operationType = 'default') {
    const configs = {
      'tag-add': {
        batchSize: Math.min(3, Math.max(1, Math.floor(totalItems / 10))),
        delayBetweenBatches: 1500,
        maxRetries: 2
      },
      'extract': {
        batchSize: Math.min(20, Math.max(5, Math.floor(totalItems / 5))),
        delayBetweenBatches: 100,
        maxRetries: 1
      },
      'validate': {
        batchSize: Math.min(50, totalItems),
        delayBetweenBatches: 0,
        maxRetries: 0
      },
      'default': {
        batchSize: Math.min(10, Math.max(2, Math.floor(totalItems / 8))),
        delayBetweenBatches: 500,
        maxRetries: 1
      }
    };

    return configs[operationType] || configs.default;
  }
};
