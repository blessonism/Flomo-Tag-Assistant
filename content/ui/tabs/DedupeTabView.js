/**
 * 标签整理Tab视图
 * 负责标签去重、相似性分析和合并功能的UI和逻辑
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.DedupeTabView = class DedupeTabView {
  static isInitialized = false;

  /**
   * 初始化标签整理Tab
   * @param {HTMLElement} container - Tab容器元素
   */
  static initialize(container) {
    if (this.isInitialized) return;

    container.innerHTML = this.getTemplate();
    this.setupEventListeners(container);
    this.isInitialized = true;
    
    console.log('标签整理Tab已初始化');
  }

  /**
   * 获取模板
   * @returns {string} HTML模板
   */
  static getTemplate() {
    return `
      <div class="flomo-section">
        <div class="flomo-section-header">
          <h3>🔍 标签分析</h3>
          <div class="flomo-section-actions">
            <button class="flomo-button" id="flomo-analyze-tags">开始分析</button>
          </div>
        </div>
        
        <div class="analyze-kpis" id="flomo-tag-health-kpis" style="display: none;">
          <div class="analyze-kpi">
            <div class="kpi-label">重复/相似簇</div>
            <div id="tag-health-clusters" class="kpi-value">--</div>
          </div>
          <div class="analyze-kpi">
            <div class="kpi-label">孤立标签</div>
            <div id="tag-health-isolated" class="kpi-value">--</div>
          </div>
          <div class="analyze-kpi">
            <div class="kpi-label">健康度</div>
            <div id="tag-health-score" class="kpi-value">--</div>
          </div>
        </div>
      </div>

      <div class="flomo-section">
        <div class="flomo-section-header">
          <h3>📊 分析结果</h3>
          <div class="flomo-section-actions">
            <button class="flomo-button secondary" id="flomo-export-analysis" style="display: none;">
              导出结果
            </button>
          </div>
        </div>
        
        <div id="flomo-duplicate-tags-container" class="flomo-analysis-container">
          <div class="flomo-empty-state">
            <p>点击"开始分析"来检测重复和相似的标签</p>
          </div>
        </div>
      </div>

      <div class="flomo-section" id="flomo-governance-section" style="display: none;">
        <div class="flomo-section-header">
          <h3>⚙️ 治理队列</h3>
          <div class="flomo-section-actions">
            <button class="flomo-button secondary" id="governance-queue-clear">清空队列</button>
            <button class="flomo-button secondary" id="governance-queue-preview">预览</button>
            <button class="flomo-button" id="governance-queue-apply">执行合并</button>
          </div>
        </div>
        
        <div id="governance-queue-bar" class="governance-queue-bar">
          <span id="governance-queue-count">队列中有 0 个待处理项</span>
        </div>
      </div>
    `;
  }

  /**
   * 设置事件监听器
   * @param {HTMLElement} container - 容器元素
   */
  static setupEventListeners(container) {
    // 开始分析按钮
    const analyzeBtn = container.querySelector('#flomo-analyze-tags');
    analyzeBtn?.addEventListener('click', () => {
      this.handleAnalyzeTags();
    });

    // 导出分析结果按钮
    const exportBtn = container.querySelector('#flomo-export-analysis');
    exportBtn?.addEventListener('click', () => {
      this.handleExportAnalysis();
    });

    // 治理队列相关按钮
    const clearQueueBtn = container.querySelector('#governance-queue-clear');
    clearQueueBtn?.addEventListener('click', () => {
      this.handleClearQueue();
    });

    const previewQueueBtn = container.querySelector('#governance-queue-preview');
    previewQueueBtn?.addEventListener('click', () => {
      this.handlePreviewQueue();
    });

    const applyQueueBtn = container.querySelector('#governance-queue-apply');
    applyQueueBtn?.addEventListener('click', () => {
      this.handleApplyQueue();
    });
  }

  /**
   * 处理标签分析
   */
  static async handleAnalyzeTags() {
    try {
      console.log('[DedupeTab] 开始标签分析');
      
      // 显示进度
      window.FlomoUI?.ProgressIndicator?.show('分析标签...', '构建标签集合');

      // 获取标签数据
      let tags = [];
      try {
        // 优先从用户标签库获取
        const response = await chrome.runtime.sendMessage({ type: 'GET_USER_TAGS' });
        if (Array.isArray(response) && response.length) {
          tags = response;
        }
      } catch (e) {
        console.warn('获取用户标签库失败，使用页面标签:', e);
      }

      // 如果没有用户标签库，从页面提取
      if (!tags.length) {
        tags = window.FlomoDOM?.TagExtractor?.extractAllUserTags() || [];
      }

      if (!tags.length) {
        window.FlomoUI?.ProgressIndicator?.hide();
        window.FlomoUI?.Toast?.warning('未找到任何标签');
        return;
      }

      window.FlomoUI?.ProgressIndicator?.update(30, '分析标签...', `标签数: ${tags.length}`);

      // 获取配置
      let config = {};
      try {
        const configResponse = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
        config = configResponse || {};
      } catch (e) {
        console.warn('获取配置失败:', e);
      }

      let clusters = [];
      let healthInfo = null;

      // 如果启用AI聚类，优先使用AI分析
      if (config.enableAIAssistedClustering) {
        try {
          const strictness = Math.max(70, Math.min(95, parseInt(config.aiClusterStrictness || 82)));
          console.log('[DedupeTab] 使用AI聚类, strictness=', strictness);
          
          const aiResponse = await chrome.runtime.sendMessage({
            type: 'ANALYZE_TAGS_AI',
            data: {
              tags,
              options: { topN: 120, strictness }
            }
          });

          if (aiResponse.success && Array.isArray(aiResponse.data?.clusters)) {
            clusters = aiResponse.data.clusters;
            healthInfo = aiResponse.data.health;
            console.log('[DedupeTab] AI聚类完成, clusters=', clusters.length);
          }
        } catch (e) {
          console.warn('[DedupeTab] AI聚类失败，使用本地分析:', e);
        }
      }

      // 本地分析作为备选
      if (!clusters.length) {
        try {
          const localResponse = await chrome.runtime.sendMessage({
            type: 'ANALYZE_TAGS_V2',
            data: {
              tags,
              options: { topN: 120, threshold: 0.65 }
            }
          });

          if (localResponse.success) {
            clusters = localResponse.data?.clusters || [];
            healthInfo = localResponse.data?.health;
            console.log('[DedupeTab] 本地分析完成, clusters=', clusters.length);
          }
        } catch (e) {
          console.warn('[DedupeTab] 本地分析失败:', e);
        }
      }

      // 如果仍然没有结果，使用模拟数据
      if (!clusters.length) {
        clusters = this.generateMockClusters(tags.slice(0, 60));
        console.log('[DedupeTab] 使用模拟数据, clusters=', clusters.length);
      }

      window.FlomoUI?.ProgressIndicator?.hide();

      // 显示结果
      this.displayAnalysisResults(clusters, healthInfo);
      this.showHealthKPIs(healthInfo, clusters);
      this.showGovernanceSection();

    } catch (error) {
      console.error('[DedupeTab] 分析失败:', error);
      window.FlomoUI?.ProgressIndicator?.showError('分析失败', error.message, 3000);
    }
  }

  /**
   * 显示分析结果
   * @param {Array} clusters - 聚类结果
   * @param {Object} healthInfo - 健康度信息
   */
  static displayAnalysisResults(clusters, healthInfo) {
    const container = document.querySelector('#flomo-duplicate-tags-container');
    if (!container) return;

    if (!clusters.length) {
      container.innerHTML = '<div class="flomo-empty-state"><p>未发现重复或相似的标签</p></div>';
      return;
    }

    const clustersHtml = clusters.map((cluster, index) => `
      <div class="govern-cluster" data-center="${cluster.center}">
        <div class="cluster-head">
          <div class="cluster-title">
            簇 #${index + 1} · ${cluster.center} · ${cluster.items.length} 项
          </div>
          <div class="cluster-actions">
            <button class="govern-enqueue-merge flomo-button secondary btn-compact" 
                    data-center="${cluster.center}" 
                    ${cluster.items.length > 1 ? '' : 'disabled title="仅一个标签，无法合并"'}>
              建议合并
            </button>
          </div>
        </div>
        <div class="cluster-tags">
          ${cluster.items.map(tag => `<span class="cluster-tag">${tag}</span>`).join('')}
        </div>
      </div>
    `).join('');

    container.innerHTML = `<div class="analyze-grid">${clustersHtml}</div>`;

    // 绑定合并按钮事件
    container.querySelectorAll('.govern-enqueue-merge').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.handleEnqueueMerge(e.currentTarget);
      });
    });

    // 显示导出按钮
    const exportBtn = document.querySelector('#flomo-export-analysis');
    if (exportBtn) {
      exportBtn.style.display = 'inline-block';
    }
  }

  /**
   * 显示健康度KPI
   * @param {Object} healthInfo - 健康度信息
   * @param {Array} clusters - 聚类结果
   */
  static showHealthKPIs(healthInfo, clusters) {
    const kpisContainer = document.querySelector('#flomo-tag-health-kpis');
    if (!kpisContainer) return;

    kpisContainer.style.display = 'flex';

    // 更新KPI数值
    const clustersEl = document.querySelector('#tag-health-clusters');
    const isolatedEl = document.querySelector('#tag-health-isolated');
    const scoreEl = document.querySelector('#tag-health-score');

    if (clustersEl) {
      clustersEl.textContent = clusters.length;
    }

    if (healthInfo) {
      if (isolatedEl) {
        isolatedEl.textContent = healthInfo.isolatedCount || '--';
      }
      if (scoreEl) {
        const score = healthInfo.score || 0;
        scoreEl.textContent = `${Math.round(score * 100)}%`;
        scoreEl.className = `kpi-value ${score > 0.8 ? 'good' : score > 0.6 ? 'medium' : 'poor'}`;
      }
    }
  }

  /**
   * 显示治理队列区域
   */
  static showGovernanceSection() {
    const section = document.querySelector('#flomo-governance-section');
    if (section) {
      section.style.display = 'block';
    }
    this.updateQueueCount();
  }

  /**
   * 处理加入合并队列
   * @param {HTMLElement} button - 按钮元素
   */
  static async handleEnqueueMerge(button) {
    try {
      const center = button.getAttribute('data-center');
      const clusterEl = button.closest('.govern-cluster');
      const tagElements = clusterEl.querySelectorAll('.cluster-tag');
      const tags = Array.from(tagElements).map(el => el.textContent).filter(Boolean);
      const others = tags.filter(t => t !== center);

      if (!others.length) {
        window.FlomoUI?.Toast?.warning('该簇没有可合并项');
        return;
      }

      const confirmed = confirm(`确认将 ${others.join('、')} 合并为 "${center}" 吗？`);
      if (!confirmed) return;

      // 加入治理队列
      await chrome.runtime.sendMessage({
        type: 'QUEUE_ENQUEUE',
        data: {
          action: 'merge',
          data: {
            tagGroups: [{ tags, primaryTag: center }],
            mergeStrategy: 'keep_most_used'
          }
        }
      });

      window.FlomoUI?.Toast?.success('已加入合并队列');
      this.updateQueueCount();

      // 禁用按钮
      button.disabled = true;
      button.textContent = '已加入队列';

    } catch (error) {
      console.error('加入队列失败:', error);
      window.FlomoUI?.Toast?.error('加入队列失败: ' + error.message);
    }
  }

  /**
   * 更新队列计数
   */
  static async updateQueueCount() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'QUEUE_GET' });
      const count = response.success ? (response.data?.length || 0) : 0;
      
      const countEl = document.querySelector('#governance-queue-count');
      if (countEl) {
        countEl.textContent = `队列中有 ${count} 个待处理项`;
      }

      // 更新按钮状态
      const previewBtn = document.querySelector('#governance-queue-preview');
      const applyBtn = document.querySelector('#governance-queue-apply');
      
      if (previewBtn) previewBtn.disabled = count === 0;
      if (applyBtn) applyBtn.disabled = count === 0;

    } catch (error) {
      console.warn('获取队列状态失败:', error);
    }
  }

  /**
   * 处理清空队列
   */
  static async handleClearQueue() {
    try {
      const confirmed = confirm('确认清空治理队列吗？');
      if (!confirmed) return;

      await chrome.runtime.sendMessage({ type: 'QUEUE_CLEAR' });
      window.FlomoUI?.Toast?.success('队列已清空');
      this.updateQueueCount();

      // 重新启用所有合并按钮
      document.querySelectorAll('.govern-enqueue-merge[disabled]').forEach(btn => {
        btn.disabled = false;
        btn.textContent = '建议合并';
      });

    } catch (error) {
      console.error('清空队列失败:', error);
      window.FlomoUI?.Toast?.error('清空队列失败: ' + error.message);
    }
  }

  /**
   * 处理预览队列
   */
  static async handlePreviewQueue() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'QUEUE_PREVIEW' });
      if (response.success) {
        const preview = response.data;
        alert(`预览结果:\n${JSON.stringify(preview, null, 2)}`);
      }
    } catch (error) {
      console.error('预览队列失败:', error);
      window.FlomoUI?.Toast?.error('预览队列失败: ' + error.message);
    }
  }

  /**
   * 处理执行队列
   */
  static async handleApplyQueue() {
    try {
      const confirmed = confirm('确认执行队列中的所有合并操作吗？此操作不可撤销。');
      if (!confirmed) return;

      window.FlomoUI?.ProgressIndicator?.show('执行合并操作...', '正在处理队列中的项目');

      const response = await chrome.runtime.sendMessage({ type: 'QUEUE_APPLY' });
      
      window.FlomoUI?.ProgressIndicator?.hide();

      if (response.success) {
        window.FlomoUI?.Toast?.success('合并操作执行完成');
        this.updateQueueCount();
      } else {
        throw new Error(response.error || '执行失败');
      }

    } catch (error) {
      console.error('执行队列失败:', error);
      window.FlomoUI?.ProgressIndicator?.showError('执行失败', error.message, 3000);
    }
  }

  /**
   * 处理导出分析结果
   */
  static handleExportAnalysis() {
    try {
      const clusters = this.getCurrentClusters();
      const data = {
        timestamp: new Date().toISOString(),
        clusters,
        summary: {
          totalClusters: clusters.length,
          totalTags: clusters.reduce((sum, cluster) => sum + cluster.items.length, 0)
        }
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `flomo-tag-analysis-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      window.FlomoUI?.Toast?.success('分析结果已导出');

    } catch (error) {
      console.error('导出失败:', error);
      window.FlomoUI?.Toast?.error('导出失败: ' + error.message);
    }
  }

  /**
   * 获取当前聚类结果
   * @returns {Array} 聚类数组
   */
  static getCurrentClusters() {
    const clusterElements = document.querySelectorAll('.govern-cluster');
    return Array.from(clusterElements).map(el => {
      const center = el.dataset.center;
      const tagElements = el.querySelectorAll('.cluster-tag');
      const items = Array.from(tagElements).map(tag => tag.textContent);
      return { center, items };
    });
  }

  /**
   * 生成模拟聚类数据
   * @param {Array} tags - 标签数组
   * @returns {Array} 模拟聚类结果
   */
  static generateMockClusters(tags) {
    // 简单的模拟聚类逻辑
    const clusters = [];
    const used = new Set();

    for (let i = 0; i < tags.length && clusters.length < 10; i++) {
      const tag = tags[i];
      if (used.has(tag)) continue;

      const similar = tags.filter(t => 
        !used.has(t) && 
        t !== tag && 
        (t.includes(tag) || tag.includes(t) || this.calculateSimilarity(tag, t) > 0.6)
      );

      if (similar.length > 0) {
        const items = [tag, ...similar.slice(0, 5)];
        items.forEach(item => used.add(item));
        clusters.push({
          center: tag,
          items
        });
      }
    }

    return clusters;
  }

  /**
   * 计算字符串相似度
   * @param {string} str1 - 字符串1
   * @param {string} str2 - 字符串2
   * @returns {number} 相似度 (0-1)
   */
  static calculateSimilarity(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.length === 0) return 1.0;
    
    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  /**
   * 计算编辑距离
   * @param {string} str1 - 字符串1
   * @param {string} str2 - 字符串2
   * @returns {number} 编辑距离
   */
  static levenshteinDistance(str1, str2) {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }
};
