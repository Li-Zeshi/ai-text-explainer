// ============================================
// AI 划词解释助手 - 设置页面脚本
// ============================================
(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  const apiType = $('apiType');
  const apiKey = $('apiKey');
  const modelName = $('modelName');
  const systemPrompt = $('systemPrompt');
  const saveBtn = $('saveBtn');
  const testBtn = $('testBtn');
  const statusEl = $('status');

  // ---- 加载已保存的配置 ----
  chrome.storage.sync.get(
    ['apiType', 'apiKey', 'modelName', 'systemPrompt'],
    function (config) {
      if (chrome.runtime.lastError) return;
      if (config.apiType) apiType.value = config.apiType;
      if (config.apiKey) apiKey.value = config.apiKey;
      if (config.modelName) modelName.value = config.modelName;
      if (config.systemPrompt) systemPrompt.value = config.systemPrompt;
    }
  );

  // ---- 切换 API 类型时更新模型占位符 ----
  function updatePlaceholder() {
    const hints = {
      deepseek: 'deepseek-chat',
      gemini: 'gemini-2.0-flash'
    };
    modelName.placeholder = hints[apiType.value] || '留空使用默认';
  }
  apiType.addEventListener('change', updatePlaceholder);
  updatePlaceholder();

  // ---- 保存设置 ----
  saveBtn.addEventListener('click', function () {
    const key = apiKey.value.trim();
    if (!key) {
      showStatus('请输入 API Key', 'error');
      return;
    }

    const config = {
      apiType: apiType.value,
      apiKey: key,
      modelName: modelName.value.trim(),
      systemPrompt: systemPrompt.value.trim()
    };

    saveBtn.disabled = true;
    saveBtn.textContent = '保存中...';

    chrome.storage.sync.set(config, function () {
      saveBtn.disabled = false;
      saveBtn.textContent = '保存设置';
      if (chrome.runtime.lastError) {
        showStatus('保存失败: ' + chrome.runtime.lastError.message, 'error');
      } else {
        showStatus('✅ 设置已保存成功！', 'success');
      }
    });
  });

  // ---- 测试连接 ----
  testBtn.addEventListener('click', async function () {
    const key = apiKey.value.trim();
    if (!key) {
      showStatus('请先输入 API Key', 'error');
      return;
    }

    testBtn.disabled = true;
    testBtn.textContent = '测试中...';
    showStatus('正在测试连接...', 'success');

    try {
      const result = await chrome.runtime.sendMessage({
        action: 'explain',
        text: '请回复"连接成功"四个字以确认 API 正常工作。',
        apiConfig: {
          apiType: apiType.value,
          apiKey: key,
          modelName: modelName.value.trim() || '',
          systemPrompt: '你只需回复"连接成功"四个字，不要回复其他内容。'
        }
      });

      if (result.success) {
        showStatus('✅ 连接成功！API 回复：' + result.data.slice(0, 100), 'success');
      } else {
        showStatus('❌ 连接失败：' + result.error, 'error');
      }
    } catch (err) {
      showStatus('❌ 请求异常：' + err.message, 'error');
    }

    testBtn.disabled = false;
    testBtn.textContent = '测试连接';
  });

  // ---- 显示状态消息 ----
  function showStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'status ' + type;
    statusEl.style.display = 'block';

    // 成功消息 8 秒后自动隐藏
    if (type === 'success') {
      clearTimeout(window._statusTimer);
      window._statusTimer = setTimeout(function () {
        statusEl.style.display = 'none';
      }, 8000);
    }
  }
})();
