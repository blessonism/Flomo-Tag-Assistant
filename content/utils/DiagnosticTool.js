/**
 * 诊断工具 - 用于调试扩展通信问题
 */

class DiagnosticTool {
  /**
   * 运行完整的诊断检查
   */
  static async runFullDiagnostic() {
    console.log('=== FlomoScript 扩展诊断开始 ===');
    
    const results = {
      timestamp: new Date().toISOString(),
      environment: this.checkEnvironment(),
      communication: await this.checkCommunication(),
      storage: await this.checkStorage(),
      permissions: await this.checkPermissions()
    };
    
    console.log('=== 诊断结果 ===', results);
    console.log('=== 诊断完成 ===');
    
    return results;
  }

  /**
   * 检查环境
   */
  static checkEnvironment() {
    return {
      url: window.location.href,
      userAgent: navigator.userAgent,
      chromeRuntime: typeof chrome !== 'undefined' && !!chrome.runtime,
      runtimeId: chrome.runtime?.id || 'N/A',
      messageManager: typeof MessageManager !== 'undefined',
      flomoExtensionState: typeof FlomoExtensionState !== 'undefined',
      pageType: window.FlomoExtensionState?.pageType || 'unknown'
    };
  }

  /**
   * 检查通信
   */
  static async checkCommunication() {
    const results = {
      ping: null,
      getUserTags: null,
      getTagLibrary: null,
      serviceWorkerStatus: null
    };

    // 检查Service Worker状态
    try {
      if (chrome.runtime.getContexts) {
        const contexts = await chrome.runtime.getContexts({
          contextTypes: ['SERVICE_WORKER']
        });
        results.serviceWorkerStatus = {
          count: contexts.length,
          active: contexts.length > 0
        };
      } else {
        results.serviceWorkerStatus = 'API不可用';
      }
    } catch (error) {
      results.serviceWorkerStatus = `错误: ${error.message}`;
    }

    // 测试PING
    try {
      const startTime = Date.now();
      const response = await MessageManager.sendMessage('PING', {}, { timeoutMs: 5000 });
      results.ping = {
        success: true,
        response,
        duration: Date.now() - startTime
      };
    } catch (error) {
      results.ping = {
        success: false,
        error: error.message
      };
    }

    // 测试GET_USER_TAGS
    try {
      const startTime = Date.now();
      const response = await MessageManager.sendMessage('GET_USER_TAGS', {}, { timeoutMs: 5000 });
      results.getUserTags = {
        success: true,
        response: Array.isArray(response) ? `数组，长度: ${response.length}` : typeof response,
        duration: Date.now() - startTime
      };
    } catch (error) {
      results.getUserTags = {
        success: false,
        error: error.message
      };
    }

    // 测试GET_TAG_LIBRARY
    try {
      const startTime = Date.now();
      const response = await MessageManager.sendMessage('GET_TAG_LIBRARY', {}, { timeoutMs: 5000 });
      results.getTagLibrary = {
        success: true,
        response: response ? `对象，标签数: ${response.tags?.length || 0}` : 'null',
        duration: Date.now() - startTime
      };
    } catch (error) {
      results.getTagLibrary = {
        success: false,
        error: error.message
      };
    }

    return results;
  }

  /**
   * 检查存储
   */
  static async checkStorage() {
    const results = {
      storageAPI: null,
      userTags: null,
      tagLibrary: null
    };

    // 检查存储API
    try {
      results.storageAPI = typeof chrome !== 'undefined' && !!chrome.storage;
    } catch (error) {
      results.storageAPI = `错误: ${error.message}`;
    }

    if (results.storageAPI) {
      // 检查用户标签
      try {
        const result = await chrome.storage.local.get(['flomo_user_tags']);
        const userTags = result.flomo_user_tags;
        results.userTags = {
          exists: !!userTags,
          type: typeof userTags,
          tags: userTags?.tags ? `数组，长度: ${userTags.tags.length}` : 'N/A'
        };
      } catch (error) {
        results.userTags = `错误: ${error.message}`;
      }

      // 检查新标签库
      try {
        const result = await chrome.storage.local.get(['flomo_tag_library_v2']);
        const tagLibrary = result.flomo_tag_library_v2;
        results.tagLibrary = {
          exists: !!tagLibrary,
          type: typeof tagLibrary,
          tags: tagLibrary?.tags ? `数组，长度: ${tagLibrary.tags.length}` : 'N/A'
        };
      } catch (error) {
        results.tagLibrary = `错误: ${error.message}`;
      }
    }

    return results;
  }

  /**
   * 检查权限
   */
  static async checkPermissions() {
    const results = {
      storage: null,
      activeTab: null,
      scripting: null
    };

    try {
      if (chrome.permissions) {
        const permissions = await chrome.permissions.getAll();
        results.storage = permissions.permissions.includes('storage');
        results.activeTab = permissions.permissions.includes('activeTab');
        results.scripting = permissions.permissions.includes('scripting');
      } else {
        results = 'permissions API不可用';
      }
    } catch (error) {
      results = `错误: ${error.message}`;
    }

    return results;
  }

  /**
   * 生成诊断报告
   */
  static generateReport(results) {
    let report = '# FlomoScript 扩展诊断报告\n\n';
    
    report += `**时间**: ${results.timestamp}\n`;
    report += `**页面**: ${results.environment.url}\n\n`;
    
    report += '## 环境检查\n';
    report += `- Chrome Runtime: ${results.environment.chromeRuntime ? '✅' : '❌'}\n`;
    report += `- Runtime ID: ${results.environment.runtimeId}\n`;
    report += `- MessageManager: ${results.environment.messageManager ? '✅' : '❌'}\n`;
    report += `- 页面类型: ${results.environment.pageType}\n\n`;
    
    report += '## 通信检查\n';
    report += `- Service Worker: ${results.communication.serviceWorkerStatus?.active ? '✅ 活跃' : '❌ 休眠'}\n`;
    report += `- PING测试: ${results.communication.ping?.success ? '✅' : '❌'} (${results.communication.ping?.duration || 'N/A'}ms)\n`;
    report += `- 用户标签API: ${results.communication.getUserTags?.success ? '✅' : '❌'}\n`;
    report += `- 标签库API: ${results.communication.getTagLibrary?.success ? '✅' : '❌'}\n\n`;
    
    report += '## 存储检查\n';
    report += `- 存储API: ${results.storage.storageAPI ? '✅' : '❌'}\n`;
    report += `- 用户标签: ${results.storage.userTags?.exists ? '✅' : '❌'}\n`;
    report += `- 新标签库: ${results.storage.tagLibrary?.exists ? '✅' : '❌'}\n\n`;
    
    if (results.communication.ping?.success === false) {
      report += '## 建议解决方案\n';
      report += '1. 刷新页面重新加载扩展\n';
      report += '2. 禁用并重新启用扩展\n';
      report += '3. 重启浏览器\n';
      report += '4. 检查扩展是否有更新\n';
    }
    
    return report;
  }
}

// 暴露到全局
window.FlomoScript = window.FlomoScript || {};
window.FlomoScript.DiagnosticTool = DiagnosticTool;

// 添加快捷调试命令
window.debugFlomoScript = async () => {
  const results = await DiagnosticTool.runFullDiagnostic();
  const report = DiagnosticTool.generateReport(results);
  console.log(report);
  return results;
};

console.log('DiagnosticTool 已加载，使用 debugFlomoScript() 运行诊断');
