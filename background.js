// AI 划词解释助手 - 后台 Service Worker
// 负责处理 API 请求（避免 CORS 问题）

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'explain') {
    handleExplain(request)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // 保持消息通道打开以支持异步返回
  }
});

async function handleExplain(request) {
  const { text, apiConfig } = request;
  const { apiType, apiKey, modelName, systemPrompt } = apiConfig;

  if (!apiKey) {
    return { success: false, error: '请先在插件设置页中配置 API Key' };
  }

  if (apiType === 'deepseek') {
    return callDeepSeek(text, apiKey, modelName, systemPrompt);
  } else if (apiType === 'gemini') {
    return callGemini(text, apiKey, modelName, systemPrompt);
  } else {
    return { success: false, error: `不支持的 API 类型: ${apiType}` };
  }
}

async function callDeepSeek(text, apiKey, modelName, systemPrompt) {
  const model = modelName || 'deepseek-chat';
  const prompt = systemPrompt || '你是一个有用的AI助手。请用中文清晰简洁地解释用户选中的文本内容。如果包含技术概念，请提供详细的解释和示例。';

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: `请解释以下文本：\n\n${text}` }
      ],
      max_tokens: 1024,
      temperature: 0.7
    })
  });

  if (!response.ok) {
    const errData = await response.text();
    throw new Error(`DeepSeek API 错误 (${response.status}): ${errData}`);
  }

  const data = await response.json();
  return { success: true, data: data.choices[0].message.content };
}

async function callGemini(text, apiKey, modelName, systemPrompt) {
  const model = modelName || 'gemini-2.0-flash';
  const prompt = systemPrompt || '你是一个有用的AI助手。请用中文清晰简洁地解释用户选中的文本内容。如果包含技术概念，请提供详细的解释和示例。';

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: prompt }]
        },
        contents: [
          {
            parts: [{ text: `请解释以下文本：\n\n${text}` }]
          }
        ],
        generationConfig: {
          maxOutputTokens: 1024,
          temperature: 0.7
        }
      })
    }
  );

  if (!response.ok) {
    const errData = await response.text();
    throw new Error(`Gemini API 错误 (${response.status}): ${errData}`);
  }

  const data = await response.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) {
    throw new Error('Gemini 返回了空结果');
  }
  return { success: true, data: content };
}
