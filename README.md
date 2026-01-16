# Claude Code 配置切换工具

[![npm version](https://badge.fury.io/js/claude-switcher.svg)](https://www.npmjs.com/package/claude-switcher)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

快速在不同模型供应商和 API 配置间切换的工具。

## 功能特点

- **一键切换**：添加配置后自动生成启动脚本，立即可用
- **集中管理**：所有配置统一存储在 `~/.claude-switch/config.json`
- **跨平台支持**：支持 Windows、Linux、macOS
- **安全可靠**：API Key 自动隐藏显示，支持配置导入导出
- **简单易用**：交互式配置向导，清晰的命令行提示

## 安装

### 方式 1：从 GitHub 直接安装（推荐）

```bash
npm install -g https://github.com/xkcyy/claude-switcher.git
```

### 方式 2：克隆后本地安装

```bash
git clone https://github.com/xkcyy/claude-switcher.git
cd claude-switcher
npm install -g .
```

**前置要求**：需要先安装 [Claude Code](https://github.com/anthropics/claude-code)

```bash
npm install -g @anthropic-ai/claude-code
```

## 快速开始

### 1. 添加配置（交互式）

```bash
$ claude-switch add prod

请输入配置信息：

? 配置描述: 生产环境
? API Key (ANTHROPIC_API_KEY): sk-ant-xxx
? API 端点 (ANTHROPIC_BASE_URL): https://api.anthropic.com
? 模型名称 (ANTHROPIC_MODEL, 可选): claude-3-5-sonnet-20241022

✓ 配置已保存: prod
✓ 启动脚本已生成: claude-prod
→ 现在可以直接使用 'claude-prod' 命令
```

### 2. 立即使用

```bash
# 使用生产环境配置
claude-prod "帮我写一个排序算法"

# 使用开发环境配置
claude-dev "这段代码有什么问题"
```

### 3. 查看配置

```bash
$ claude-switch list

可用配置：

配置名称                   描述                                环境变量数量
───────────────────────── ─────────────────────────────────── ────────────
prod                      生产环境                            3
dev                       开发环境                            2
local                     本地模型 (Ollama)                   2
```

## 常用命令

### 添加配置

**交互式添加**：
```bash
claude-switch add <配置名>
```

**命令行参数添加**：
```bash
claude-switch add prod \
  --description "生产环境" \
  --api-key sk-ant-xxx \
  --base-url https://api.anthropic.com \
  --model claude-3-5-sonnet-20241022
```

### 查看配置

```bash
# 列出所有配置
claude-switch list

# 查看配置详情
claude-switch show prod
```

### 编辑配置

```bash
claude-switch edit prod
```

编辑后自动更新启动脚本。

### 删除配置

```bash
claude-switch delete prod
```

删除后自动清理启动脚本。

### 禁用/启用配置

```bash
# 禁用启动脚本（保留配置）
claude-switch disable prod

# 重新启用
claude-switch enable prod
```

### 重新生成脚本

```bash
claude-switch regenerate
```

### 配置导入导出

```bash
# 导出配置（API Key 已隐藏）
claude-switch export backup.json

# 导入配置（自动生成启动脚本）
claude-switch import backup.json

# 合并导入（不覆盖现有配置）
claude-switch import team-config.json --merge
```

### 验证配置

```bash
# 验证所有配置
claude-switch validate

# 验证指定配置
claude-switch validate prod
```

## 配置文件格式

配置文件位置：`~/.claude-switch/config.json`

```json
{
  "version": "1.0",
  "profiles": {
    "配置名": {
      "description": "配置描述",
      "env": {
        "ANTHROPIC_API_KEY": "your-api-key",
        "ANTHROPIC_BASE_URL": "https://api.anthropic.com",
        "ANTHROPIC_MODEL": "claude-3-5-sonnet-20241022"
      }
    }
  }
}
```

## 使用场景

### 场景 1：多账户切换

```bash
# 个人账户
claude-personal "私人问题"

# 工作账户
claude-work "工作相关"
```

### 场景 2：开发/生产环境

```bash
# 开发环境（测试 Key）
claude-dev "开发测试"

# 生产环境（正式 Key）
claude-prod "生产环境"
```

### 场景 3：不同模型供应商

```bash
# Anthropic 官方
claude-anthropic "使用官方模型"

# 本地 Ollama
claude-local "使用本地模型"

# 自定义代理
claude-proxy "使用代理接口"
```

### 场景 4：团队协作

```bash
# 导出团队配置模板
claude-switch export team-config.json

# 团队成员导入
claude-switch import team-config.json
```

## 生成的启动脚本

添加配置后，工具会自动在 Claude 安装目录生成启动脚本：

**Windows**：
```
C:\Users\{用户名}\AppData\Roaming\npm\claude-{配置名}.cmd
```

**Unix**：
```
/usr/local/bin/claude-{配置名}
```

启动脚本示例（Windows）：
```batch
@ECHO off
SETLOCAL

SET "ANTHROPIC_API_KEY=sk-ant-xxx"
SET "ANTHROPIC_BASE_URL=https://api.anthropic.com"
SET "ANTHROPIC_MODEL=claude-3-5-sonnet-20241022"

CALL claude %*

ENDLOCAL
```

## 常见问题

### 1. 找不到 Claude Code 安装

```
✗ 未找到 Claude Code 安装。
请先运行: npm install -g @anthropic-ai/claude-code
```

**解决方法**：先全局安装 Claude Code。

### 2. 启动脚本无法执行（Unix）

```bash
chmod +x /usr/local/bin/claude-xxx
```

工具会自动设置权限，如果仍有问题，手动设置权限。

### 3. 配置文件位置

- **Windows**: `C:\Users\{用户名}\.claude-switch\config.json`
- **Unix**: `~/.claude-switch/config.json`

### 4. API Key 安全性

- 配置文件权限设置为用户只读
- 查看配置时自动隐藏 API Key
- 导出配置时默认隐藏 API Key

## 开发

### 项目结构

```
claude-switcher/
├── cli.js                    # CLI 入口
├── lib/
│   ├── config-manager.js     # 配置管理
│   └── script-generator.js   # 脚本生成器
├── config.example.json       # 配置示例
├── README.md                 # 使用文档
├── REQUIREMENTS.md           # 需求文档
└── DESIGN.md                 # 设计文档
```

### 本地测试

```bash
# 克隆项目
git clone <repository>

# 安装依赖
npm install

# 测试命令
node cli.js list
```

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

## 相关链接

- [Claude Code](https://github.com/anthropics/claude-code)
- [Anthropic API 文档](https://docs.anthropic.com/)
