// Options page script
document.addEventListener('DOMContentLoaded', function() {
  const statusDiv = document.getElementById('status');
  const saveBtn = document.getElementById('saveBtn');
  const testBtn = document.getElementById('testBtn');
  
  // 表单元素
  const apiKeyInput = document.getElementById('apiKey');
  const apiBaseUrlInput = document.getElementById('apiBaseUrl');
  const enableAIAssistedClustering = document.getElementById('enableAIAssistedClustering');
  const aiClusterStrictness = document.getElementById('aiClusterStrictness');
  const modelTypeSelect = document.getElementById('modelType');
  const presetModelSelect = document.getElementById('presetModel');
  const customModelInput = document.getElementById('customModel');
  const presetModelGroup = document.getElementById('presetModelGroup');
  const customModelGroup = document.getElementById('customModelGroup');
  const maxTagsSelect = document.getElementById('maxTags');
  const similarityThresholdSelect = document.getElementById('similarityThreshold');
  const autoExitAfterInsertSelect = document.getElementById('autoExitAfterInsert');
  const tagInsertModeSelect = document.getElementById('tagInsertMode');
  const selectionLeftGutterPxInput = document.getElementById('selectionLeftGutterPx');
  const selectionLeftGutterPxRange = document.getElementById('selectionLeftGutterPxRange');
  const selectionLeftGutterPxText = document.getElementById('selectionLeftGutterPxText');
  const gutterLeftArea = document.getElementById('gutterLeftArea');
  const gutterPreview = document.getElementById('gutterPreview');

  // 加载保存的设置
  loadSettings();

  // 监听模型类型切换
  modelTypeSelect.addEventListener('change', function() {
    const isCustom = modelTypeSelect.value === 'custom';
    if (isCustom) {
      presetModelGroup.style.display = 'none';
      customModelGroup.style.display = 'block';
    } else {
      presetModelGroup.style.display = 'block';
      customModelGroup.style.display = 'none';
    }
  });

  // 保存设置
  saveBtn.addEventListener('click', async function() {
    // 获取模型名称
    let modelName;
    if (modelTypeSelect.value === 'custom') {
      modelName = customModelInput.value.trim();
      if (!modelName) {
        showStatus('请输入自定义模型名称', 'error');
        return;
      }
    } else {
      modelName = presetModelSelect.value;
    }

    const apiKey = apiKeyInput.value.trim();
    const settings = {
      apiEndpoint: apiBaseUrlInput.value || 'https://api.openai.com/v1',
      model: modelName,
      modelType: modelTypeSelect.value,
      presetModel: presetModelSelect.value,
      customModel: customModelInput.value,
      maxTags: parseInt(maxTagsSelect.value),
      similarityThreshold: parseFloat(similarityThresholdSelect.value),
      // 新增：标签插入方式
      tagInsertMode: tagInsertModeSelect.value || 'same_line',
      // 实验：AI 聚类
      enableAIAssistedClustering: !!enableAIAssistedClustering.checked,
      aiClusterStrictness: Math.max(70, Math.min(95, parseInt(aiClusterStrictness.value || '82'))),
      // 添加必要的配置字段（使用默认值）
      maxRequestsPerMinute: 20,
      cacheExpirationHours: 24,
      autoSuggestEnabled: true,
      batchSizeLimit: 50,
      confidenceThreshold: 0.7,
      enableAnalytics: false,
      // 新增：插入后是否自动退出编辑
      autoExitAfterInsert: autoExitAfterInsertSelect.value === 'true'
      ,selectionLeftGutterPx: Math.max(24, parseInt(selectionLeftGutterPxInput.value || (selectionLeftGutterPxRange && selectionLeftGutterPxRange.value) || '200'))
    };

    // 验证必填字段
    if (!apiKey) {
      showStatus('请输入 API 密钥', 'error');
      return;
    }

    try {
      // 使用background script存储API密钥和配置
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({
          type: 'SAVE_CONFIG',
          data: {
            config: settings,
            apiKey: apiKey
          }
        }, resolve);
      });

      if (response && response.success) {
        showStatus('设置已保存', 'success');
      } else {
        showStatus('保存失败: ' + (response?.error || '未知错误'), 'error');
      }
    } catch (error) {
      showStatus('保存失败: ' + error.message, 'error');
    }
  });

  // 测试连接
  testBtn.addEventListener('click', function() {
    const apiKey = apiKeyInput.value;
    const apiBaseUrl = apiBaseUrlInput.value || 'https://api.openai.com/v1';
    
    // 获取当前选择的模型
    let modelName;
    if (modelTypeSelect.value === 'custom') {
      modelName = customModelInput.value.trim();
    } else {
      modelName = presetModelSelect.value;
    }

    if (!apiKey) {
      showStatus('请先输入 API 密钥', 'error');
      return;
    }

    testBtn.disabled = true;
    testBtn.textContent = '测试中...';
    showStatus('正在测试连接...', 'info');

    // 发送测试请求到 background script
    chrome.runtime.sendMessage({
      type: 'TEST_API_CONNECTION',
      data: {
        apiEndpoint: apiBaseUrl,
        apiKey: apiKey,
        model: modelName
      }
    }, function(response) {
      testBtn.disabled = false;
      testBtn.textContent = '测试连接';

      if (chrome.runtime.lastError) {
        showStatus('测试失败: ' + chrome.runtime.lastError.message, 'error');
        return;
      }

      if (response && response.success) {
        const details = response.data.details;
        let message = '连接测试成功！';
        if (details) {
          message += `\n发现 ${details.modelsCount} 个可用模型`;
          if (details.testedModel && details.modelExists) {
            message += `\n模型 "${details.testedModel}" 可用`;
          } else if (details.testedModel && !details.modelExists) {
            message += `\n警告: 模型 "${details.testedModel}" 不存在`;
          }
        }
        showStatus(message, 'success');
      } else {
        const errorMsg = response?.data?.error || response?.error || '未知错误';
        showStatus('连接测试失败: ' + errorMsg, 'error');
      }
    });
  });

  // 加载设置
  async function loadSettings() {
    try {
      // 从background script获取完整配置
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({
          type: 'GET_CONFIG'
        }, resolve);
      });

      if (!response || !response.success) {
        console.error('获取配置失败:', response?.error);
        return;
      }

      const result = response.data;
      
      // 获取API密钥
      const apiKeyResponse = await new Promise((resolve) => {
        chrome.runtime.sendMessage({
          type: 'GET_API_KEY'
        }, resolve);
      });

      if (apiKeyResponse && apiKeyResponse.success && apiKeyResponse.data) {
        apiKeyInput.value = apiKeyResponse.data;
      }

      if (result.apiEndpoint) {
        apiBaseUrlInput.value = result.apiEndpoint;
      }
      
      // 加载模型设置
      const modelType = result.modelType || 'preset';
      modelTypeSelect.value = modelType;
      
      if (modelType === 'custom') {
        presetModelGroup.style.display = 'none';
        customModelGroup.style.display = 'block';
        if (result.customModel) {
          customModelInput.value = result.customModel;
        }
      } else {
        presetModelGroup.style.display = 'block';
        customModelGroup.style.display = 'none';
        if (result.presetModel) {
          presetModelSelect.value = result.presetModel;
        } else if (result.model) {
          // 兼容旧版本设置
          presetModelSelect.value = result.model;
        }
      }
      
      if (result.maxTags) {
        maxTagsSelect.value = result.maxTags.toString();
      }
      if (result.similarityThreshold) {
        similarityThresholdSelect.value = result.similarityThreshold.toString();
      }
      if (result.tagInsertMode) {
        tagInsertModeSelect.value = result.tagInsertMode;
      }
      autoExitAfterInsertSelect.value = (result.autoExitAfterInsert ? 'true' : 'false');
      // 左侧选择区域宽度
      const gutterPx = Math.max(24, parseInt(result.selectionLeftGutterPx || 200));
      selectionLeftGutterPxInput.value = String(gutterPx);
      if (selectionLeftGutterPxRange) selectionLeftGutterPxRange.value = String(gutterPx);
      updateGutterPreview(gutterPx);
      applyDynamicMaxFromPreview();

      // 实验：AI 聚类
      enableAIAssistedClustering.checked = !!result.enableAIAssistedClustering;
      aiClusterStrictness.value = String(Math.round(Math.max(70, Math.min(95, parseInt(result.aiClusterStrictness || 82)))));
    } catch (error) {
      console.error('加载设置失败:', error);
    }
  }

  // 预览更新逻辑
  function updateGutterPreview(px) {
    const val = Math.max(24, parseInt(px || 200));
    if (gutterLeftArea) gutterLeftArea.style.width = val + 'px';
    if (selectionLeftGutterPxText) selectionLeftGutterPxText.textContent = val + ' px';
  }

  // 计算预览容器宽度作为最大值
  function getPreviewMax() {
    if (!gutterPreview) return 200;
    const w = Math.round(gutterPreview.clientWidth || 525);
    return Math.max(24, w);
  }

  // 根据预览宽度应用动态最大值，并在需要时收敛当前值
  function applyDynamicMaxFromPreview() {
    const max = getPreviewMax();
    if (selectionLeftGutterPxRange) selectionLeftGutterPxRange.max = String(max);
    if (selectionLeftGutterPxInput) selectionLeftGutterPxInput.max = String(max);

    const current = parseInt(selectionLeftGutterPxInput.value || '200') || 200;
    const clamped = Math.min(Math.max(24, current), max);
    selectionLeftGutterPxInput.value = String(clamped);
    if (selectionLeftGutterPxRange) selectionLeftGutterPxRange.value = String(clamped);
    updateGutterPreview(clamped);
  }

  if (selectionLeftGutterPxRange) {
    selectionLeftGutterPxRange.addEventListener('input', (e) => {
      const max = getPreviewMax();
      const val = Math.min(max, Math.max(24, parseInt(e.target.value || '200') || 200));
      e.target.max = String(max);
      selectionLeftGutterPxInput.max = String(max);
      selectionLeftGutterPxInput.value = String(val);
      selectionLeftGutterPxRange.value = String(val);
      updateGutterPreview(val);
    });
  }
  if (selectionLeftGutterPxInput) {
    selectionLeftGutterPxInput.addEventListener('input', (e) => {
      const max = getPreviewMax();
      let val = parseInt(e.target.value || '200');
      if (isNaN(val)) val = 200;
      val = Math.min(max, Math.max(24, val));
      e.target.value = String(val);
      if (selectionLeftGutterPxRange) {
        selectionLeftGutterPxRange.max = String(max);
        selectionLeftGutterPxRange.value = String(val);
      }
      updateGutterPreview(val);
    });
  }

  // 窗口尺寸变化时，重新计算最大值
  window.addEventListener('resize', () => {
    applyDynamicMaxFromPreview();
  });

  // 显示状态消息
  function showStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = 'status ' + type;
    statusDiv.style.display = 'block';

    // 3秒后隐藏
    setTimeout(function() {
      statusDiv.style.display = 'none';
    }, 3000);
  }
});
