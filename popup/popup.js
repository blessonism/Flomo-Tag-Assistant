// Popup 脚本
document.addEventListener('DOMContentLoaded', function() {
  const statusDiv = document.getElementById('status');
  const openFlomoBtn = document.getElementById('openFlomo');
  const openOptionsBtn = document.getElementById('openOptions');

  // 检查当前标签页是否是 flomo
  chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
    const currentTab = tabs[0];
    if (currentTab.url && (currentTab.url.includes('flomoapp.com'))) {
      statusDiv.className = 'status active';
      statusDiv.textContent = '✅ 扩展已在当前页面激活';
    } else {
      statusDiv.className = 'status inactive';
      statusDiv.textContent = '请先访问 flomoapp.com 使用扩展功能';
    }
  });

  // 打开 Flomo
  openFlomoBtn.addEventListener('click', function() {
    chrome.tabs.create({url: 'https://flomoapp.com'});
    window.close();
  });

  // 打开设置页面
  openOptionsBtn.addEventListener('click', function() {
    chrome.runtime.openOptionsPage();
    window.close();
  });
});