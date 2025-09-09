/**
 * 焦点范围系统配置管理
 * 提供焦点范围系统的配置常量、用户设置管理和历史记录功能
 */

class FocusRangeConfig {
  /**
   * 焦点模式配置常量
   */
  static FOCUS_MODES = {
    FOCUS: {
      name: 'focus',
      range: [0, 30],
      label: '聚焦模式',
      description: '专注核心主题',
      emoji: '🎯',
      color: '#FFC107',
      backgroundColor: 'rgba(255, 193, 7, 0.1)',
      textColor: '#856404'
    },
    BALANCED: {
      name: 'balanced',
      range: [31, 70],
      label: '平衡模式',
      description: '兼顾主题与细节',
      emoji: '⚖️',
      color: '#007BFF',
      backgroundColor: 'rgba(0, 123, 255, 0.1)',
      textColor: '#004085'
    },
    DETAIL: {
      name: 'detail',
      range: [71, 100],
      label: '细节模式',
      description: '深度挖掘信息',
      emoji: '🔍',
      color: '#28A745',
      backgroundColor: 'rgba(40, 167, 69, 0.1)',
      textColor: '#155724'
    }
  };

  /**
   * 默认配置
   */
  static DEFAULTS = {
    focusRange: 70,
    confidenceThreshold: 0.7,
    enableSmartRecommendation: true,
    enableHistoryTracking: true,
    maxHistoryEntries: 50,
    autoSaveSettings: true,
    showModeIndicator: true,
    showRangeGuide: true
  };

  /**
   * 存储键名
   */
  static STORAGE_KEYS = {
    USER_SETTINGS: 'flomo-focus-range-settings',
    HISTORY: 'flomo-focus-range-history',
    LAST_RANGE: 'flomo-last-focus-range',
    MIGRATION_FLAG: 'flomo-focus-range-migrated'
  };

  /**
   * 当前用户设置（缓存）
   */
  static _userSettings = null;

  /**
   * 历史记录（缓存）
   */
  static _history = null;

  /**
   * 获取用户设置
   * @returns {object} 用户设置对象
   */
  static getUserSettings() {
    if (this._userSettings === null) {
      this._userSettings = this.loadUserSettings();
    }
    return { ...this._userSettings };
  }

  /**
   * 从存储加载用户设置
   * @returns {object} 用户设置对象
   */
  static loadUserSettings() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEYS.USER_SETTINGS);
      const settings = stored ? JSON.parse(stored) : {};
      
      // 合并默认设置
      return { ...this.DEFAULTS, ...settings };
    } catch (error) {
      console.warn('[FocusRangeConfig] 加载用户设置失败:', error);
      return { ...this.DEFAULTS };
    }
  }

  /**
   * 保存用户设置
   * @param {object} settings - 要保存的设置
   * @returns {boolean} 是否保存成功
   */
  static saveUserSettings(settings) {
    try {
      const currentSettings = this.getUserSettings();
      const newSettings = { ...currentSettings, ...settings };
      
      localStorage.setItem(this.STORAGE_KEYS.USER_SETTINGS, JSON.stringify(newSettings));
      this._userSettings = newSettings;
      
      console.log('[FocusRangeConfig] 用户设置已保存:', newSettings);
      return true;
    } catch (error) {
      console.error('[FocusRangeConfig] 保存用户设置失败:', error);
      return false;
    }
  }

  /**
   * 更新单个设置项
   * @param {string} key - 设置键名
   * @param {any} value - 设置值
   * @returns {boolean} 是否更新成功
   */
  static updateSetting(key, value) {
    const settings = this.getUserSettings();
    settings[key] = value;
    return this.saveUserSettings(settings);
  }

  /**
   * 获取焦点范围历史记录
   * @returns {Array} 历史记录数组
   */
  static getHistory() {
    if (this._history === null) {
      this._history = this.loadHistory();
    }
    return [...this._history];
  }

  /**
   * 从存储加载历史记录
   * @returns {Array} 历史记录数组
   */
  static loadHistory() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEYS.HISTORY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.warn('[FocusRangeConfig] 加载历史记录失败:', error);
      return [];
    }
  }

  /**
   * 添加焦点范围到历史记录
   * @param {number} focusRange - 焦点范围值
   * @param {object} context - 上下文信息
   */
  static addToHistory(focusRange, context = {}) {
    try {
      const settings = this.getUserSettings();
      if (!settings.enableHistoryTracking) {
        return;
      }

      const history = this.getHistory();
      const entry = {
        focusRange,
        timestamp: Date.now(),
        mode: this.getFocusMode(focusRange),
        ...context
      };

      // 避免重复记录相同的值
      const lastEntry = history[history.length - 1];
      if (lastEntry && lastEntry.focusRange === focusRange) {
        return;
      }

      history.push(entry);

      // 限制历史记录数量
      const maxEntries = settings.maxHistoryEntries || this.DEFAULTS.maxHistoryEntries;
      if (history.length > maxEntries) {
        history.splice(0, history.length - maxEntries);
      }

      localStorage.setItem(this.STORAGE_KEYS.HISTORY, JSON.stringify(history));
      localStorage.setItem(this.STORAGE_KEYS.LAST_RANGE, String(focusRange));
      this._history = history;

      console.log('[FocusRangeConfig] 焦点范围已添加到历史:', entry);
    } catch (error) {
      console.error('[FocusRangeConfig] 添加历史记录失败:', error);
    }
  }

  /**
   * 获取历史平均焦点范围
   * @param {number} recentCount - 考虑的最近记录数量
   * @returns {number} 平均焦点范围
   */
  static getHistoryAverage(recentCount = 10) {
    const history = this.getHistory();
    if (history.length === 0) {
      return this.DEFAULTS.focusRange;
    }

    const recentEntries = history.slice(-recentCount);
    const sum = recentEntries.reduce((total, entry) => total + entry.focusRange, 0);
    return Math.round(sum / recentEntries.length);
  }

  /**
   * 获取最后使用的焦点范围
   * @returns {number} 最后使用的焦点范围
   */
  static getLastFocusRange() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEYS.LAST_RANGE);
      return stored ? parseInt(stored) : this.DEFAULTS.focusRange;
    } catch (error) {
      console.warn('[FocusRangeConfig] 获取最后焦点范围失败:', error);
      return this.DEFAULTS.focusRange;
    }
  }

  /**
   * 根据焦点范围值获取模式信息
   * @param {number} focusRange - 焦点范围值
   * @returns {object} 模式信息
   */
  static getFocusMode(focusRange) {
    for (const mode of Object.values(this.FOCUS_MODES)) {
      if (focusRange >= mode.range[0] && focusRange <= mode.range[1]) {
        return mode;
      }
    }
    return this.FOCUS_MODES.BALANCED; // 默认返回平衡模式
  }

  /**
   * 获取模式描述文本
   * @param {number} focusRange - 焦点范围值
   * @returns {string} 模式描述
   */
  static getModeDescription(focusRange) {
    const mode = this.getFocusMode(focusRange);
    return `${mode.label} - ${mode.description}`;
  }

  /**
   * 重置所有设置到默认值
   * @returns {boolean} 是否重置成功
   */
  static resetToDefaults() {
    try {
      localStorage.removeItem(this.STORAGE_KEYS.USER_SETTINGS);
      this._userSettings = null;
      console.log('[FocusRangeConfig] 设置已重置到默认值');
      return true;
    } catch (error) {
      console.error('[FocusRangeConfig] 重置设置失败:', error);
      return false;
    }
  }

  /**
   * 清除历史记录
   * @returns {boolean} 是否清除成功
   */
  static clearHistory() {
    try {
      localStorage.removeItem(this.STORAGE_KEYS.HISTORY);
      localStorage.removeItem(this.STORAGE_KEYS.LAST_RANGE);
      this._history = null;
      console.log('[FocusRangeConfig] 历史记录已清除');
      return true;
    } catch (error) {
      console.error('[FocusRangeConfig] 清除历史记录失败:', error);
      return false;
    }
  }

  /**
   * 导出配置和历史数据
   * @returns {object} 导出的数据
   */
  static exportData() {
    return {
      settings: this.getUserSettings(),
      history: this.getHistory(),
      lastRange: this.getLastFocusRange(),
      exportTime: Date.now(),
      version: '1.0'
    };
  }

  /**
   * 导入配置和历史数据
   * @param {object} data - 要导入的数据
   * @returns {boolean} 是否导入成功
   */
  static importData(data) {
    try {
      if (data.settings) {
        this.saveUserSettings(data.settings);
      }
      
      if (data.history && Array.isArray(data.history)) {
        localStorage.setItem(this.STORAGE_KEYS.HISTORY, JSON.stringify(data.history));
        this._history = null; // 清除缓存
      }
      
      if (data.lastRange) {
        localStorage.setItem(this.STORAGE_KEYS.LAST_RANGE, String(data.lastRange));
      }
      
      console.log('[FocusRangeConfig] 数据导入成功');
      return true;
    } catch (error) {
      console.error('[FocusRangeConfig] 数据导入失败:', error);
      return false;
    }
  }
}

// 导出配置类
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FocusRangeConfig;
} else if (typeof window !== 'undefined') {
  window.FocusRangeConfig = FocusRangeConfig;
}

console.log('[FocusRangeConfig] 配置管理系统已加载');
