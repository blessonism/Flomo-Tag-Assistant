/**
 * 统计信息收集器
 * 负责收集和分析页面的各种统计数据
 */

// 初始化命名空间
if (!window.FlomoDOM) {
  window.FlomoDOM = {};
}

window.FlomoDOM.StatsCollector = class StatsCollector {
  /**
   * 获取页面统计信息
   * @returns {object} 页面统计数据
   */
  static getPageStats() {
    const notes = window.FlomoDOM.NotesCollector.getAllNotes();
    const tags = window.FlomoDOM.TagExtractor.extractAllUserTags();
    const pageInfo = window.FlomoDOM.PageAdapter.getKeyElements();

    return {
      noteCount: notes.length,
      tagCount: tags.length,
      averageTagsPerNote: notes.length > 0 ?
        Math.round((notes.reduce((sum, note) => sum + note.tags.length, 0) / notes.length) * 100) / 100 : 0,
      totalWords: notes.reduce((sum, note) => sum + note.wordCount, 0),
      averageWordsPerNote: notes.length > 0 ?
        Math.round((notes.reduce((sum, note) => sum + note.wordCount, 0) / notes.length) * 100) / 100 : 0,
      pageType: pageInfo.pageType,
      structureVersion: pageInfo.structureVersion,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 获取详细的笔记统计信息
   * @returns {object} 详细笔记统计
   */
  static getDetailedNoteStats() {
    const notes = window.FlomoDOM.NotesCollector.getAllNotes();
    
    if (notes.length === 0) {
      return {
        total: 0,
        withTags: 0,
        withoutTags: 0,
        wordDistribution: {},
        tagDistribution: {},
        timeDistribution: {}
      };
    }

    const stats = {
      total: notes.length,
      withTags: 0,
      withoutTags: 0,
      wordDistribution: {
        short: 0,    // < 50 words
        medium: 0,   // 50-200 words
        long: 0      // > 200 words
      },
      tagDistribution: {
        none: 0,     // 0 tags
        few: 0,      // 1-3 tags
        many: 0      // > 3 tags
      },
      timeDistribution: {
        today: 0,
        thisWeek: 0,
        thisMonth: 0,
        older: 0,
        unknown: 0
      }
    };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thisWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    notes.forEach(note => {
      // 标签统计
      const tagCount = note.tags ? note.tags.length : 0;
      if (tagCount === 0) {
        stats.withoutTags++;
        stats.tagDistribution.none++;
      } else {
        stats.withTags++;
        if (tagCount <= 3) {
          stats.tagDistribution.few++;
        } else {
          stats.tagDistribution.many++;
        }
      }

      // 字数统计
      const wordCount = note.wordCount || 0;
      if (wordCount < 50) {
        stats.wordDistribution.short++;
      } else if (wordCount <= 200) {
        stats.wordDistribution.medium++;
      } else {
        stats.wordDistribution.long++;
      }

      // 时间统计
      if (note.createdAt) {
        const noteDate = new Date(note.createdAt);
        if (noteDate >= today) {
          stats.timeDistribution.today++;
        } else if (noteDate >= thisWeek) {
          stats.timeDistribution.thisWeek++;
        } else if (noteDate >= thisMonth) {
          stats.timeDistribution.thisMonth++;
        } else {
          stats.timeDistribution.older++;
        }
      } else {
        stats.timeDistribution.unknown++;
      }
    });

    return stats;
  }

  /**
   * 获取标签使用统计
   * @returns {object} 标签统计信息
   */
  static getTagUsageStats() {
    const tagsWithCount = window.FlomoDOM.TagExtractor.extractAllUserTagsWithCount();
    const allTags = window.FlomoDOM.TagExtractor.extractAllUserTags();
    
    if (tagsWithCount.length === 0) {
      return {
        total: 0,
        withCount: 0,
        totalUsage: 0,
        averageUsage: 0,
        distribution: {},
        topTags: [],
        unusedTags: []
      };
    }

    const totalUsage = tagsWithCount.reduce((sum, tag) => sum + tag.count, 0);
    const averageUsage = totalUsage / tagsWithCount.length;

    const distribution = {
      unused: 0,      // count = 0
      rare: 0,        // count 1-5
      common: 0,      // count 6-20
      frequent: 0     // count > 20
    };

    tagsWithCount.forEach(tag => {
      if (tag.count === 0) {
        distribution.unused++;
      } else if (tag.count <= 5) {
        distribution.rare++;
      } else if (tag.count <= 20) {
        distribution.common++;
      } else {
        distribution.frequent++;
      }
    });

    return {
      total: allTags.length,
      withCount: tagsWithCount.length,
      totalUsage,
      averageUsage: Math.round(averageUsage * 100) / 100,
      distribution,
      topTags: tagsWithCount.slice(0, 10),
      unusedTags: tagsWithCount.filter(tag => tag.count === 0).map(tag => tag.name)
    };
  }

  /**
   * 获取页面元素统计
   * @returns {object} 页面元素统计
   */
  static getElementStats() {
    const keyElements = window.FlomoDOM.PageAdapter.getKeyElements();
    
    return {
      hasNotes: keyElements.hasNotes,
      hasTagList: keyElements.hasTagList,
      noteElements: window.FlomoDOM.SelectorManager.findGlobalElements('note').length,
      tagElements: window.FlomoDOM.SelectorManager.findGlobalElements('tag').length,
      selectedNotes: window.FlomoDOM.NotesCollector.getSelectedNotes().length,
      editingElements: document.querySelectorAll('[contenteditable="true"], .editing, .ProseMirror:focus').length,
      pageStructure: {
        type: keyElements.pageType,
        version: keyElements.structureVersion,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight
        }
      }
    };
  }

  /**
   * 执行完整的提取测试
   * @returns {object} 测试结果
   */
  static runExtractionTest() {
    console.log('=== DOM提取测试 ===');

    const startTime = Date.now();

    // 测试笔记提取
    const notes = window.FlomoDOM.NotesCollector.getAllNotes();
    console.log('提取到的笔记数量:', notes.length);
    if (notes.length > 0) {
      console.log('第一条笔记示例:', notes[0]);
    }

    // 测试标签提取
    const tags = window.FlomoDOM.TagExtractor.extractAllUserTags();
    console.log('提取到的标签数量:', tags.length);
    console.log('标签列表:', tags.slice(0, 10)); // 显示前10个标签

    // 测试带计数的标签提取
    const tagsWithCount = window.FlomoDOM.TagExtractor.extractAllUserTagsWithCount();
    console.log('带计数的标签:', tagsWithCount.slice(0, 5)); // 显示前5个

    // 测试页面元素检测
    const keyElements = window.FlomoDOM.PageAdapter.getKeyElements();
    console.log('关键元素检测:', keyElements);

    const endTime = Date.now();
    const duration = endTime - startTime;

    const result = {
      notes: notes.length,
      tags: tags.length,
      tagsWithCount: tagsWithCount.length,
      keyElements,
      testDuration: duration,
      timestamp: new Date().toISOString()
    };

    console.log('=== 测试完成 ===', `耗时: ${duration}ms`);
    return result;
  }

  /**
   * 获取性能统计
   * @returns {object} 性能统计信息
   */
  static getPerformanceStats() {
    const startTime = performance.now();
    
    // 执行各种操作并测量时间
    const measurements = {};
    
    // 测量笔记提取性能
    const noteStart = performance.now();
    const notes = window.FlomoDOM.NotesCollector.getAllNotes();
    measurements.noteExtraction = performance.now() - noteStart;
    
    // 测量标签提取性能
    const tagStart = performance.now();
    const tags = window.FlomoDOM.TagExtractor.extractAllUserTags();
    measurements.tagExtraction = performance.now() - tagStart;
    
    // 测量选择器查找性能
    const selectorStart = performance.now();
    const noteElements = window.FlomoDOM.SelectorManager.findGlobalElements('note');
    measurements.selectorQuery = performance.now() - selectorStart;
    
    const totalTime = performance.now() - startTime;
    
    return {
      totalTime: Math.round(totalTime * 100) / 100,
      measurements: Object.fromEntries(
        Object.entries(measurements).map(([key, value]) => [key, Math.round(value * 100) / 100])
      ),
      itemsProcessed: {
        notes: notes.length,
        tags: tags.length,
        elements: noteElements.length
      },
      averageTimePerItem: {
        noteExtraction: notes.length > 0 ? Math.round((measurements.noteExtraction / notes.length) * 100) / 100 : 0,
        tagExtraction: tags.length > 0 ? Math.round((measurements.tagExtraction / tags.length) * 100) / 100 : 0
      }
    };
  }

  /**
   * 生成统计报告
   * @returns {object} 完整的统计报告
   */
  static generateReport() {
    return {
      pageStats: this.getPageStats(),
      noteStats: this.getDetailedNoteStats(),
      tagStats: this.getTagUsageStats(),
      elementStats: this.getElementStats(),
      performanceStats: this.getPerformanceStats(),
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * 导出统计数据为JSON
   * @returns {string} JSON格式的统计数据
   */
  static exportStats() {
    const report = this.generateReport();
    return JSON.stringify(report, null, 2);
  }

  /**
   * 比较两次统计的差异
   * @param {object} previousStats - 之前的统计数据
   * @param {object} currentStats - 当前的统计数据
   * @returns {object} 差异报告
   */
  static compareStats(previousStats, currentStats) {
    if (!previousStats || !currentStats) {
      return { error: '缺少比较数据' };
    }

    return {
      noteCountChange: currentStats.noteCount - previousStats.noteCount,
      tagCountChange: currentStats.tagCount - previousStats.tagCount,
      wordCountChange: currentStats.totalWords - previousStats.totalWords,
      averageTagsChange: Math.round((currentStats.averageTagsPerNote - previousStats.averageTagsPerNote) * 100) / 100,
      timeDifference: new Date(currentStats.timestamp) - new Date(previousStats.timestamp)
    };
  }
};
