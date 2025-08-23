/**
 * 置信度滑块组件
 * 负责置信度设置的交互式滑块控件
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.ConfidenceSlider = class ConfidenceSlider {
  /**
   * 创建置信度滑块
   * @param {HTMLElement} container - 容器元素
   * @param {Object} options - 配置选项
   * @returns {Object} 滑块实例
   */
  static create(container, options = {}) {
    const {
      min = 0,
      max = 100,
      value = 70,
      step = 1,
      showHistogram = true,
      showAnalytics = true,
      onChange = null
    } = options;

    const sliderId = `confidence-slider-${Date.now()}`;
    const template = this.getTemplate(sliderId, { min, max, value, step, showHistogram, showAnalytics });
    
    container.innerHTML = template;
    
    const instance = {
      container,
      sliderId,
      value,
      min,
      max,
      step,
      onChange,
      elements: this.getElements(container, sliderId)
    };

    this.setupEventListeners(instance);
    this.updateSlider(instance);

    return instance;
  }

  /**
   * 获取模板
   * @param {string} sliderId - 滑块ID
   * @param {Object} config - 配置
   * @returns {string} HTML模板
   */
  static getTemplate(sliderId, config) {
    const { min, max, value, step, showHistogram, showAnalytics } = config;

    return `
      <div class="confidence-controls">
        <div class="confidence-slider-container">
          <label for="${sliderId}">
            置信度阈值: <span class="confidence-value">${value}</span>%
          </label>
          <div class="confidence-slider-wrapper">
            <input type="range" 
                   id="${sliderId}" 
                   class="confidence-slider"
                   min="${min}" 
                   max="${max}" 
                   value="${value}" 
                   step="${step}">
            <div class="confidence-fill"></div>
            <div class="confidence-markers">
              <span class="marker" data-value="0">0%</span>
              <span class="marker" data-value="25">25%</span>
              <span class="marker" data-value="50">50%</span>
              <span class="marker" data-value="75">75%</span>
              <span class="marker" data-value="100">100%</span>
            </div>
          </div>
          <div class="confidence-presets">
            <button class="preset-btn" data-value="50">宽松</button>
            <button class="preset-btn" data-value="70">推荐</button>
            <button class="preset-btn" data-value="85">严格</button>
          </div>
        </div>
        
        ${showAnalytics ? `
        <div class="confidence-analytics">
          <div class="confidence-toggle">
            <label class="flomo-toggle">
              <input type="checkbox" class="simple-mode-toggle">
              <span>简化模式</span>
            </label>
          </div>
          
          <div class="confidence-details">
            ${showHistogram ? `
            <div class="confidence-histogram">
              <div class="histogram-title">置信度分布</div>
              <div class="histogram-bars" id="histogram-${sliderId}">
                <!-- 直方图将动态生成 -->
              </div>
            </div>
            ` : ''}
            
            <div class="confidence-stats">
              <div class="stat-item">
                <span class="stat-label">当前阈值:</span>
                <span class="stat-value current-threshold">${value}%</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">预计筛选:</span>
                <span class="stat-value filtered-count">--</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">建议值:</span>
                <span class="stat-value suggested-value">70%</span>
              </div>
            </div>
            
            <div class="confidence-actions">
              <button class="flomo-button secondary reset-btn">重置为建议值</button>
              <button class="flomo-button secondary auto-btn">自动优化</button>
            </div>
          </div>
        </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * 获取DOM元素
   * @param {HTMLElement} container - 容器
   * @param {string} sliderId - 滑块ID
   * @returns {Object} 元素对象
   */
  static getElements(container, sliderId) {
    return {
      slider: container.querySelector(`#${sliderId}`),
      valueDisplay: container.querySelector('.confidence-value'),
      fill: container.querySelector('.confidence-fill'),
      presetBtns: container.querySelectorAll('.preset-btn'),
      simpleToggle: container.querySelector('.simple-mode-toggle'),
      details: container.querySelector('.confidence-details'),
      histogram: container.querySelector(`#histogram-${sliderId}`),
      currentThreshold: container.querySelector('.current-threshold'),
      filteredCount: container.querySelector('.filtered-count'),
      suggestedValue: container.querySelector('.suggested-value'),
      resetBtn: container.querySelector('.reset-btn'),
      autoBtn: container.querySelector('.auto-btn')
    };
  }

  /**
   * 设置事件监听器
   * @param {Object} instance - 滑块实例
   */
  static setupEventListeners(instance) {
    const { elements, onChange } = instance;

    // 滑块变化 - 优化版本
    if (elements.slider) {
      elements.slider.addEventListener('input', () => {
        const newValue = parseInt(elements.slider.value);
        if (newValue !== instance.value) {
          instance.value = newValue;
          this.updateSliderImmediate(instance);

          if (onChange) {
            onChange(instance.value);
          }
        }
      });
    }

    // 预设按钮
    elements.presetBtns?.forEach(btn => {
      btn.addEventListener('click', () => {
        const value = parseInt(btn.dataset.value);
        this.setValue(instance, value);
      });
    });

    // 简化模式切换
    if (elements.simpleToggle && elements.details) {
      elements.simpleToggle.addEventListener('change', (e) => {
        elements.details.style.display = e.target.checked ? 'none' : 'block';
      });
    }

    // 重置按钮
    if (elements.resetBtn) {
      elements.resetBtn.addEventListener('click', () => {
        const suggestedValue = this.getSuggestedValue(instance);
        this.setValue(instance, suggestedValue);
      });
    }

    // 自动优化按钮
    if (elements.autoBtn) {
      elements.autoBtn.addEventListener('click', () => {
        this.autoOptimize(instance);
      });
    }
  }

  /**
   * 立即更新滑块显示（无延迟版本）
   * @param {Object} instance - 滑块实例
   */
  static updateSliderImmediate(instance) {
    const { elements, value, min, max } = instance;
    const percentage = ((value - min) / (max - min)) * 100;

    // 立即更新关键视觉元素
    if (elements.valueDisplay) {
      elements.valueDisplay.textContent = value;
    }

    if (elements.fill) {
      elements.fill.style.width = `${percentage}%`;
    }

    if (elements.currentThreshold) {
      elements.currentThreshold.textContent = `${value}%`;
    }

    // 延迟更新非关键元素
    this._deferredUpdate(instance);
  }

  /**
   * 更新滑块显示（兼容性版本）
   * @param {Object} instance - 滑块实例
   */
  static updateSlider(instance) {
    this.updateSliderImmediate(instance);
  }

  /**
   * 延迟更新非关键元素
   * @param {Object} instance - 滑块实例
   */
  static _deferredUpdate(instance) {
    if (this._updateTimeout) {
      clearTimeout(this._updateTimeout);
    }

    this._updateTimeout = setTimeout(() => {
      const { elements, value } = instance;

      // 更新预设按钮状态
      elements.presetBtns?.forEach(btn => {
        const btnValue = parseInt(btn.dataset.value);
        btn.classList.toggle('active', btnValue === value);
      });

      // 更新筛选计数（如果有数据的话）
      this.updateFilteredCount(instance);
    }, 50); // 50ms延迟，平衡性能和用户体验
  }

  /**
   * 设置滑块值
   * @param {Object} instance - 滑块实例
   * @param {number} value - 新值
   */
  static setValue(instance, value) {
    const clampedValue = Math.max(instance.min, Math.min(instance.max, value));
    
    instance.value = clampedValue;
    if (instance.elements.slider) {
      instance.elements.slider.value = clampedValue;
    }
    
    this.updateSlider(instance);
    
    if (instance.onChange) {
      instance.onChange(clampedValue);
    }
  }

  /**
   * 获取滑块值
   * @param {Object} instance - 滑块实例
   * @returns {number} 当前值
   */
  static getValue(instance) {
    return instance.value;
  }

  /**
   * 更新直方图
   * @param {Object} instance - 滑块实例
   * @param {Array} data - 置信度数据
   */
  static updateHistogram(instance, data) {
    if (!instance.elements.histogram || !Array.isArray(data)) return;

    // 创建直方图数据
    const bins = this.createHistogramBins(data, 10);
    const maxCount = Math.max(...bins.map(bin => bin.count));

    const barsHtml = bins.map((bin, index) => {
      const height = maxCount > 0 ? (bin.count / maxCount) * 100 : 0;
      const isHighlighted = bin.min <= instance.value && instance.value < bin.max;
      
      return `
        <div class="histogram-bar ${isHighlighted ? 'highlighted' : ''}" 
             style="height: ${height}%"
             title="${bin.min}-${bin.max}%: ${bin.count} 项">
        </div>
      `;
    }).join('');

    instance.elements.histogram.innerHTML = barsHtml;
  }

  /**
   * 创建直方图分箱
   * @param {Array} data - 数据数组
   * @param {number} binCount - 分箱数量
   * @returns {Array} 分箱数据
   */
  static createHistogramBins(data, binCount) {
    const bins = [];
    const binSize = 100 / binCount;

    for (let i = 0; i < binCount; i++) {
      const min = i * binSize;
      const max = (i + 1) * binSize;
      const count = data.filter(value => value >= min && value < max).length;
      
      bins.push({ min, max, count });
    }

    return bins;
  }

  /**
   * 更新筛选计数
   * @param {Object} instance - 滑块实例
   */
  static updateFilteredCount(instance) {
    if (!instance.elements.filteredCount) return;

    // 这里可以根据实际的推荐数据计算筛选后的数量
    // 暂时使用模拟数据
    const threshold = instance.value / 100;
    const mockTotal = 50;
    const mockFiltered = Math.round(mockTotal * (1 - threshold + 0.3));
    
    instance.elements.filteredCount.textContent = `${mockFiltered}/${mockTotal}`;
  }

  /**
   * 获取建议值
   * @param {Object} instance - 滑块实例
   * @returns {number} 建议值
   */
  static getSuggestedValue(instance) {
    // 这里可以根据实际数据计算最优阈值
    // 暂时返回默认建议值
    return 70;
  }

  /**
   * 自动优化阈值
   * @param {Object} instance - 滑块实例
   */
  static autoOptimize(instance) {
    // 这里可以实现自动优化算法
    // 暂时使用简单的启发式方法
    const optimizedValue = this.calculateOptimalThreshold(instance);
    this.setValue(instance, optimizedValue);
    
    window.FlomoUI?.Toast?.info(`已自动优化为 ${optimizedValue}%`);
  }

  /**
   * 计算最优阈值
   * @param {Object} instance - 滑块实例
   * @returns {number} 最优阈值
   */
  static calculateOptimalThreshold(instance) {
    // 简化的优化算法
    // 实际应用中可以基于推荐质量、用户反馈等因素
    return 75;
  }

  /**
   * 销毁滑块实例
   * @param {Object} instance - 滑块实例
   */
  static destroy(instance) {
    if (instance.container) {
      instance.container.innerHTML = '';
    }
  }

  /**
   * 设置数据源
   * @param {Object} instance - 滑块实例
   * @param {Array} confidenceData - 置信度数据
   */
  static setData(instance, confidenceData) {
    if (Array.isArray(confidenceData)) {
      this.updateHistogram(instance, confidenceData);
      
      // 更新建议值
      const suggested = this.calculateSuggestedValue(confidenceData);
      if (instance.elements.suggestedValue) {
        instance.elements.suggestedValue.textContent = `${suggested}%`;
      }
    }
  }

  /**
   * 基于数据计算建议值
   * @param {Array} data - 置信度数据
   * @returns {number} 建议阈值
   */
  static calculateSuggestedValue(data) {
    if (!Array.isArray(data) || data.length === 0) return 70;

    // 使用中位数作为建议值
    const sorted = [...data].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 === 0 
      ? (sorted[mid - 1] + sorted[mid]) / 2 
      : sorted[mid];

    return Math.round(median);
  }
};
