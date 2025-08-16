/**
 * Debug API连接测试
 * 这个脚本可以在浏览器控制台中运行来调试API连接问题
 */

async function debugApiTest() {
  console.log('=== API连接测试调试 ===');
  
  // 测试不同的API端点和密钥
  const testCases = [
    {
      name: '正确的OpenAI API',
      apiEndpoint: 'https://api.openai.com/v1',
      apiKey: 'sk-test123456789', // 这是一个无效的密钥
      model: 'gpt-4o'
    },
    {
      name: '错误的API端点',
      apiEndpoint: 'https://invalid-api-endpoint.com/v1',
      apiKey: 'sk-test123456789',
      model: 'gpt-4o'
    },
    {
      name: '空密钥',
      apiEndpoint: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o'
    }
  ];
  
  for (const testCase of testCases) {
    console.log(`\n--- 测试: ${testCase.name} ---`);
    console.log('API端点:', testCase.apiEndpoint);
    console.log('API密钥:', testCase.apiKey ? `${testCase.apiKey.substring(0, 10)}...` : '空');
    console.log('模型:', testCase.model);
    
    try {
      const result = await testApiConnection(testCase.apiEndpoint, testCase.apiKey, testCase.model);
      console.log('✅ 测试结果:', result);
    } catch (error) {
      console.log('❌ 测试失败:', error.message);
    }
  }
}

async function testApiConnection(apiEndpoint, apiKey, model) {
  if (!apiEndpoint || !apiKey) {
    throw new Error('API端点和密钥不能为空');
  }

  // 构建测试URL
  const testUrl = apiEndpoint.endsWith('/') ? 
    apiEndpoint + 'models' : 
    apiEndpoint + '/models';

  console.log('请求URL:', testUrl);
  console.log('请求头:', {
    'Authorization': `Bearer ${apiKey.substring(0, 10)}...`,
    'Content-Type': 'application/json'
  });

  // 发送测试请求
  const response = await fetch(testUrl, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    signal: AbortSignal.timeout(10000) // 10秒超时
  });

  console.log('响应状态:', response.status, response.statusText);
  console.log('响应头:', Object.fromEntries(response.headers.entries()));

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.log('错误响应数据:', errorData);
    throw new Error(`HTTP ${response.status}: ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();
  console.log('成功响应数据:', data);
  
  // 检查是否有可用模型
  const availableModels = data.data || [];
  const modelExists = model ? 
    availableModels.some(m => m.id === model) : 
    availableModels.length > 0;

  return {
    connected: true,
    modelsCount: availableModels.length,
    modelExists,
    testedModel: model,
    endpoint: apiEndpoint,
    latency: response.headers.get('X-Response-Time') || 'N/A'
  };
}

// 运行测试
debugApiTest().catch(console.error);

console.log('调试脚本已加载，运行 debugApiTest() 来开始测试');