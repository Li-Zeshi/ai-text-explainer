# AI 划词解释助手 🎯

> 选中文本 → 一键 AI 解释，告别频繁滚动看上下文的烦恼

一款轻量级 Chrome 浏览器插件（Manifest V3），专为解决在 ChatGPT、Gemini、DeepSeek 等大模型对话场景中的痛点而设计：**当 AI 回复中包含不理解的内容时，选中它立即获得解释，无需滚动页面寻找上下文。**

## 功能特点

✨ **即选即用** — 鼠标选中文字，自动弹出悬浮图标  
🚀 **一键解释** — 点击图标，AI 秒回解释（支持 DeepSeek / Gemini）  
🎨 **精美弹窗** — 干净现代的 UI，不破坏原网页布局  
📝 **Markdown 渲染** — 支持代码块、加粗、列表等排版  
🔒 **隐私安全** — API Key 仅存储在本地浏览器，不上传任何第三方  
🧩 **轻量纯粹** — 纯原生 JS + CSS，无任何外部依赖，体积极小

## 快速开始

### 1. 加载插件

1. 打开 Chrome 地址栏输入 `chrome://extensions`
2. 右上角开启 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择本项目文件夹

### 2. 配置 API

进入插件设置页，选择并配置你的 AI 服务：

**DeepSeek**（推荐，价格便宜）
- 前往 [platform.deepseek.com](https://platform.deepseek.com/) 注册获取 API Key
- 模型默认 `deepseek-chat`

**Google Gemini**（有免费额度）
- 前往 [aistudio.google.com](https://aistudio.google.com/apikey) 获取免费 API Key
- 模型默认 `gemini-2.0-flash`

### 3. 使用

1. 打开任意网页（ChatGPT、Gemini、DeepSeek 等）
2. 选中一段 AI 回复中不理解的文字
3. 点击出现的紫色浮标图标
4. 查看 AI 解释，点击弹窗外或按 `ESC` 关闭

## 项目结构

```
ai-explainer-extension/
├── manifest.json       # 插件清单 (Manifest V3)
├── content.js          # 内容脚本：选中检测 + 浮标 + 弹窗
├── background.js       # 后台 Service Worker：API 请求代理
├── options.html        # 设置页面
├── options.js          # 设置页面逻辑
├── styles.css          # 样式参考（内嵌于 content.js）
└── icons/              # 插件图标
```

## 技术栈

- **Manifest V3** — 最新 Chrome 扩展标准
- **Shadow DOM** — 样式隔离，不污染原网页
- **原生 JavaScript** — 零依赖，代码简洁易懂，适合二次开发

## 开发指南

代码结构极其简单，核心逻辑集中在 `content.js`：

- `content.js` — 完整的交互流程：选中检测 → 浮标显示 → 弹窗 → AI 请求
- `background.js` — API 请求代理（避免 CORS 问题）
- `options.html/js` — 用户配置页

如需修改系统提示词或添加新 API 服务商，编辑 `background.js` 中的 `callDeepSeek` / `callGemini` 函数即可。

## License

MIT
