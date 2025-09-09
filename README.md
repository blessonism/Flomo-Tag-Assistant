# Flomo智能标签管理器

一个强大的Chrome浏览器扩展，为flomo笔记应用提供AI驱动的智能标签管理功能。

## ✨ 核心功能

### 🤖 智能标签推荐
- 基于OpenAI GPT模型分析笔记内容
- 从现有标签中智能推荐最相关的标签
- 显示推荐置信度和推荐理由
- 支持批量分析多条笔记

### 🔄 冗余标签整合
- 自动识别语义相似的标签
- 检测拼写变体和格式差异
- 发现标签的层级关系
- 提供智能合并建议

### ⚡ 批量标签操作
- 多选笔记进行批量标签添加
- 实时进度显示和状态反馈
- 支持操作撤销和错误恢复
- 智能操作时间预估

## 🚀 快速开始

### 安装要求
- Chrome浏览器 91+
- OpenAI API 密钥
- flomo 账号

### 安装步骤

1. **下载扩展**
   ```bash
   git clone https://github.com/your-username/flomo-tag-manager.git
   cd flomo-tag-manager
   ```

2. **安装依赖**
   ```bash
   npm install
   ```

3. **构建扩展**
   ```bash
   npm run build
   ```

4. **加载到Chrome**
   - 打开 Chrome 扩展管理页面 (`chrome://extensions/`)
   - 启用"开发者模式"
   - 点击"加载已解压的扩展程序"
   - 选择项目目录

5. **配置API密钥**
   - 点击扩展图标
   - 进入设置页面
   - 输入您的OpenAI API密钥

## 📖 使用指南

### 基本使用流程

1. **访问flomo网站**
   - 登录到 https://flomoapp.com
   - 扩展会自动激活并显示工具按钮

2. **智能标签推荐**
   - 选择要分析的笔记（通过复选框）
   - 点击扩展面板中的"获取智能推荐"
   - 查看AI推荐的标签和置信度
   - 点击标签直接应用到笔记

3. **标签整理**
   - 切换到"标签整理"标签页
   - 点击"分析标签"扫描所有标签
   - 查看重复和相似标签的分组
   - 选择合并建议并确认操作

4. **批量操作**
   - 切换到"批量操作"标签页
   - 选择多条需要添加标签的笔记
   - 输入要添加的标签（用空格分隔）
   - 点击"批量添加标签"并确认

### 高级功能

#### 缓存机制
- 自动缓存分析结果，减少API调用
- 智能缓存过期和清理
- 可手动清除缓存

#### 错误处理
- 详细的错误分类和用户友好提示
- 自动重试机制
- 完整的错误日志记录

#### 性能优化
- API调用频率限制
- 批量处理优化
- 响应式界面设计

## ⚙️ 配置选项

### API设置
- **OpenAI API密钥**: 用于调用GPT模型
- **API端点**: 自定义API服务器地址
- **模型选择**: gpt-4o, gpt-4.1, gemini-2.5-pro
- **请求频率**: 每分钟API调用限制

### 缓存设置
- **缓存过期时间**: 1-168小时
- **自动清理**: 定期清理过期缓存
- **缓存大小限制**: 避免占用过多存储空间

### 推荐设置
- **置信度阈值**: 推荐标签的最低置信度
- **相似度阈值**: 标签相似性判断标准
- **批量大小限制**: 批量操作的最大笔记数量

## 🔧 开发指南

### 项目结构
```
flomo-tag-manager/
├── manifest.json           # 扩展配置文件
├── background/             # 后台脚本
│   ├── main.js            # 主入口和消息路由
│   ├── openaiService.js   # OpenAI API集成
│   ├── tagAnalyzer.js     # 标签分析算法
│   ├── cacheManager.js    # 缓存管理
│   ├── batchProcessor.js  # 批量操作处理
│   ├── storageManager.js  # 存储管理
│   └── errorHandler.js    # 错误处理
├── content/               # 内容脚本
│   ├── main.js           # 主入口和页面检测
│   ├── domManager.js     # DOM操作管理
│   ├── uiInjector.js     # UI组件注入
│   └── styles.css        # 样式文件
├── popup/                # 弹窗界面
├── options/              # 设置页面
├── assets/               # 图标和资源
└── tests/                # 测试文件
```

### 开发命令
```bash
# 安装依赖
npm install

# 开发模式（自动重载）
npm run dev

# 代码检查
npm run lint

# 修复代码格式
npm run lint:fix

# 运行测试
npm test

# 运行测试并监听变化
npm run test:watch

# 构建生产版本
npm run build

# 打包扩展
npm run package
```

### 技术栈
- **框架**: Manifest V3 Chrome Extension
- **语言**: 原生JavaScript (ES2021)
- **API**: OpenAI GPT-3.5/4
- **存储**: Chrome Storage API
- **测试**: Jest
- **工具**: ESLint, Prettier

### 核心架构

#### Background Service Worker
- 处理API调用和数据分析
- 管理缓存和存储
- 错误处理和重试机制

#### Content Script
- DOM操作和页面交互
- UI组件注入
- 用户事件处理

#### 消息通信
- Background ↔ Content Script 双向通信
- 事件驱动的异步处理
- 错误传播和状态同步

## 🧪 测试

### 运行测试
```bash
# 运行所有测试
npm test

# 运行特定测试文件
npm test tagAnalyzer.test.js

# 运行测试并生成覆盖率报告
npm test -- --coverage

# 监听模式运行测试
npm run test:watch
```

### 测试覆盖率
- 核心算法测试覆盖率 > 90%
- API集成测试覆盖关键路径
- DOM操作模拟测试
- 错误场景完整测试

## 🔒 安全与隐私

### 数据安全
- API密钥本地加密存储
- 笔记内容不持久化
- 所有通信使用HTTPS
- 敏感信息自动清理

### 隐私保护
- 遵循最小权限原则
- 用户完全控制数据
- 可随时清除所有数据
- 不收集用户行为数据

### API使用
- 用户自带API密钥（BYOAPI）
- 不存储或代理API调用
- 透明的使用统计
- 可配置的调用限制

## 🐛 故障排除

### 常见问题

#### 扩展无法加载
- 检查Chrome版本是否支持Manifest V3
- 确认已启用开发者模式
- 查看扩展控制台错误信息

#### API调用失败
- 验证OpenAI API密钥有效性
- 检查网络连接
- 确认API配额未超限

#### 标签推荐不准确
- 调整置信度阈值设置
- 检查笔记内容质量
- 确认现有标签数量充足

#### 页面操作失败
- 确认在flomo网站使用
- 刷新页面重试
- 检查页面DOM结构变化

### 调试模式
```bash
# 启用调试日志
npm run dev -- --debug

# 查看详细错误信息
chrome://extensions/ -> 扩展详情 -> 检查视图
```

## 📈 性能优化

### API调用优化
- 智能缓存减少重复调用
- 批量处理降低请求频率
- 异步处理避免阻塞

### 内存管理
- 定期清理过期数据
- 限制缓存大小
- 避免内存泄漏

### 用户体验
- 响应式界面设计
- 实时进度反馈
- 优雅的错误处理

## 🔄 更新日志

### v1.0.0 (2024-01-XX)
- ✨ 首次发布
- 🤖 智能标签推荐功能
- 🔄 冗余标签整合
- ⚡ 批量标签操作
- 🛡️ 完整的错误处理
- 📱 响应式UI设计

## 🤝 贡献指南

### 参与贡献
1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/amazing-feature`)
3. 提交更改 (`git commit -m 'Add amazing feature'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 开启Pull Request

### 代码规范
- 遵循ESLint配置
- 使用Prettier格式化
- 编写单元测试
- 更新相关文档

### Bug报告
- 使用GitHub Issues
- 提供详细的重现步骤
- 包含错误信息和截图
- 说明环境信息

## 📄 许可证

本项目基于 MIT 许可证开源 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 💬 支持与反馈

- **GitHub Issues**: [项目问题追踪](https://github.com/your-username/flomo-tag-manager/issues)
- **文档**: [在线文档](https://your-username.github.io/flomo-tag-manager/)
- **邮箱**: support@your-domain.com

## 🙏 致谢

- [OpenAI](https://openai.com/) - 提供强大的GPT模型
- [flomo](https://flomoapp.com/) - 优秀的笔记应用
- Chrome Extensions 社区 - 技术支持和灵感

---

**让标签管理变得智能、简单、高效！** 🚀