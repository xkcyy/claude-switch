# Claude Code 配置切换工具 - 设计文档

## 1. 项目概述

### 1.1 目标
构建一个 Claude Code 多配置切换工具，允许用户通过简单的命令在不同模型供应商和 API 配置之间快速切换。

### 1.2 核心价值
- **快速切换**：一键切换不同的 Claude 配置，无需手动修改环境变量
- **配置隔离**：每个配置独立管理，避免 API Key 混淆
- **跨平台支持**：优先支持 Windows，同时兼容 Linux/macOS
- **集中管理**：所有配置统一存储在用户目录下

## 2. 系统架构

### 2.1 整体架构图

```
┌─────────────────────────────────────────────────────────┐
│                      用户层                              │
│  claude-prod    claude-dev    claude-local    claude     │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│                  启动脚本层                              │
│  claude-prod.cmd  claude-dev.sh  (动态生成)             │
│         ↓           ↓                                    │
│  加载配置 → 设置环境变量 → 调用 claude 命令              │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│                  配管理层                                │
│  ~/.claude-switch/config.json (集中配置存储)             │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│                  CLI 工具层                              │
│  claude-switch add    - 添加配置                         │
│  claude-switch list   - 列出配置                         │
│  claude-switch delete - 删除配置                         │
│  claude-switch generate - 生成启动脚本                   │
└─────────────────────────────────────────────────────────┘
```

### 2.2 目录结构

```
claude-switcher/
├── package.json              # 项目配置
├── README.md                 # 使用文档
├── DESIGN.md                 # 设计文档（本文件）
├── cli.js                    # CLI 入口
├── lib/
│   ├── config-manager.js     # 配置管理模块
│   ├── script-generator.js   # 启动脚本生成器
│   └── utils.js              # 工具函数
├── templates/
│   ├── windows.cmd           # Windows 启动脚本模板
│   └── unix.sh               # Unix 启动脚本模板
├── config.template.json      # 配置文件示例
└── schema.json               # 配置文件 JSON Schema
```

## 3. 数据模型设计

### 3.1 配置文件结构

**位置**: `~/.claude-switch/config.json`

```json
{
  "version": "1.0",
  "profiles": {
    "配置名称": {
      "description": "配置描述",
      "env": {
        "环境变量名": "环境变量值",
        "ANTHROPIC_API_KEY": "sk-ant-xxx",
        "ANTHROPIC_BASE_URL": "https://api.anthropic.com",
        "ANTHROPIC_MODEL": "claude-3-5-sonnet-20241022"
      },
      "claudeOptions": {
        "maxTokens": 200000,
        "temperature": 0.7
      }
    }
  }
}
```

### 3.2 配置字段说明

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `version` | string | 是 | 配置文件版本 |
| `profiles` | object | 是 | 配置集合 |
| `profiles.{name}` | object | 是 | 具体配置 |
| `profiles.{name}.description` | string | 否 | 配置描述 |
| `profiles.{name}.env` | object | 是 | 环境变量 |
| `profiles.{name}.claudeOptions` | object | 否 | Claude 特定选项 |

### 3.3 常用环境变量

| 变量名 | 说明 | 示例值 |
|--------|------|--------|
| `ANTHROPIC_API_KEY` | API 密钥 | `sk-ant-xxx` |
| `ANTHROPIC_BASE_URL` | API 端点 | `https://api.anthropic.com` |
| `ANTHROPIC_MODEL` | 默认模型 | `claude-3-5-sonnet-20241022` |

## 4. 核心功能设计

### 4.1 配置管理 (config-manager.js)

#### 4.1.1 功能列表

```javascript
// 读取配置
readConfig(): Config

// 写入配置
writeConfig(config: Config): boolean

// 列出所有配置
listProfiles(): ProfileInfo[]

// 获取指定配置
getProfile(name: string): Profile | null

// 保存配置（新增或更新）
saveProfile(name: string, profile: Profile): boolean

// 删除配置
deleteProfile(name: string): boolean

// 获取 Claude 安装目录
getClaudeInstallDir(): string

// 验证配置
validateProfile(profile: Profile): ValidationResult
```

#### 4.1.2 配置存储位置

- **Windows**: `C:\Users\{用户名}\.claude-switch\config.json`
- **Unix**: `~/.claude-switch/config.json`

### 4.2 启动脚本生成 (script-generator.js)

#### 4.2.1 Windows 脚本模板

```batch
@ECHO off
SETLOCAL

REM 加载配置
SET "ANTHROPIC_API_KEY={apiKey}"
SET "ANTHROPIC_BASE_URL={baseUrl}"
SET "ANTHROPIC_MODEL={model}"

REM 调用 claude 命令
CALL claude %*

ENDLOCAL
```

**生成位置**: `C:\Users\{用户名}\AppData\Roaming\npm\claude-{profile}.cmd`

#### 4.2.2 Unix 脚本模板

```bash
#!/bin/bash

# 加载配置
export ANTHROPIC_API_KEY="{apiKey}"
export ANTHROPIC_BASE_URL="{baseUrl}"
export ANTHROPIC_MODEL="{model}"

# 调用 claude 命令
claude "$@"
```

**生成位置**: `/usr/local/bin/claude-{profile}` (或 npm 全局安装目录)

#### 4.2.3 生成逻辑

1. 读取指定配置的环境变量
2. 替换模板中的占位符
3. 将脚本写入 Claude 安装目录
4. 设置可执行权限（Unix）

### 4.3 CLI 命令设计

#### 4.3.1 命令列表

```bash
# 添加配置
claude-switch add <name> [options]
  --description <desc>  # 配置描述
  --api-key <key>       # API Key
  --base-url <url>      # API 端点
  --model <model>       # 模型名称

# 列出配置
claude-switch list

# 删除配置
claude-switch delete <name>

# 查看配置详情
claude-switch show <name>

# 生成启动脚本
claude-switch generate [name]
  --all  # 为所有配置生成启动脚本

# 编辑配置
claude-switch edit <name>

# 验证配置
claude-switch validate [name]
```

#### 4.3.2 交互式配置向导

```
$ claude-switch add myconfig

? 配置描述: 我的自定义配置
? API Key: sk-ant-xxx
? API 端点: https://api.anthropic.com
? 模型名称 (可选): claude-3-5-sonnet-20241022

✓ 配置已保存
✓ 启动脚本已生成: claude-myconfig

现在可以使用 'claude-myconfig' 命令启动 Claude
```

## 5. 使用场景

### 5.1 场景一：多模型供应商切换

```bash
# Anthropic 官方 API
claude-official

# Azure OpenAI
claude-azure

# 本地模型
claude-local

# 第三方代理
claude-proxy
```

### 5.2 场景二：环境隔离

```bash
# 开发环境（使用测试 Key）
claude-dev

# 生产环境（使用正式 Key）
claude-prod

# 实验环境（测试新模型）
claude-exp
```

### 5.3 场景三：团队协作

团队成员共享配置文件模板，各自填写自己的 API Key：
```bash
# 团队配置模板
claude-team
```

## 6. 技术实现要点

### 6.1 跨平台处理

| 问题 | Windows | Unix |
|------|---------|------|
| 路径分隔符 | `\` | `/` |
| 环境变量设置 | `SET` | `export` |
| 脚本扩展名 | `.cmd` | 无扩展名 |
| 可执行权限 | 不需要 | `chmod +x` |
| 配置目录 | `C:\Users\{user}\.claude-switch` | `~/.claude-switch` |

### 6.2 安全考虑

1. **API Key 保护**
   - 配置文件权限设置为用户只读
   - 不在日志中输出完整的 API Key
   - 支持 `.env` 文件的加密存储（可选）

2. **输入验证**
   - 验证 API Key 格式
   - 验证 URL 格式
   - 防止命令注入

### 6.3 错误处理

| 错误类型 | 处理方式 |
|----------|----------|
| 配置文件不存在 | 创建默认配置 |
| 配置文件损坏 | 提示用户并备份旧文件 |
| Claude 未安装 | 提示安装方法 |
| 启动脚本生成失败 | 显示详细错误信息 |
| 配置名称冲突 | 提示用户覆盖或取消 |

## 7. 依赖选择

```json
{
  "dependencies": {
    "commander": "^11.1.0",      // CLI 框架
    "inquirer": "^9.2.12",       // 交互式命令行
    "chalk": "^5.3.0",           // 终端颜色输出
    "ora": "^7.0.1",             // 加载动画
    "jsonschema": "^1.4.1"       // 配置验证
  }
}
```

## 8. 开发计划

### 阶段一：核心功能
- [ ] 配置管理模块
- [ ] 启动脚本生成器（Windows 优先）
- [ ] 基础 CLI 命令（add/list/delete/generate）

### 阶段二：增强功能
- [ ] Unix 平台支持
- [ ] 交互式配置向导
- [ ] 配置验证和错误提示
- [ ] 配置导入/导出

### 阶段三：优化和文档
- [ ] 性能优化
- [ ] 完善文档和示例
- [ ] 单元测试
- [ ] 发布到 npm

## 9. 示例配置

### 9.1 Anthropic 官方配置

```json
{
  "anthropic": {
    "description": "Anthropic 官方 API",
    "env": {
      "ANTHROPIC_API_KEY": "sk-ant-api03-xxx",
      "ANTHROPIC_BASE_URL": "https://api.anthropic.com"
    }
  }
}
```

### 9.2 自定义端点配置

```json
{
  "custom": {
    "description": "使用自定义代理端点",
    "env": {
      "ANTHROPIC_API_KEY": "custom-key",
      "ANTHROPIC_BASE_URL": "https://my-proxy.com/v1",
      "ANTHROPIC_MODEL": "claude-3-5-sonnet-20241022"
    }
  }
}
```

### 9.3 本地模型配置

```json
{
  "local": {
    "description": "本地 Ollama 模型",
    "env": {
      "ANTHROPIC_API_KEY": "local-key",
      "ANTHROPIC_BASE_URL": "http://localhost:11434/v1",
      "ANTHROPIC_MODEL": "claude"
    }
  }
}
```

## 10. 测试计划

### 10.1 单元测试
- 配置读写测试
- 脚本生成测试
- 路径处理测试

### 10.2 集成测试
- 完整添加配置流程
- 启动脚本执行测试
- 跨平台兼容性测试

### 10.3 手动测试清单
- [ ] Windows 上添加配置并生成脚本
- [ ] 使用生成的脚本启动 Claude
- [ ] 切换不同配置验证环境变量
- [ ] 删除配置并清理脚本
- [ ] Linux/macOS 重复上述测试

## 11. 发布和维护

### 11.1 npm 发布
```bash
npm publish
```

### 11.2 安装使用
```bash
npm install -g claude-switcher
claude-switch --help
```

### 11.3 版本管理
- 遵循语义化版本（SemVer）
- 记录 CHANGELOG
- 保持向后兼容
