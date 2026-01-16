# Claude Code 配置切换工具 - 需求设计文档

## 1. 背景与问题

### 1.1 用户痛点

**现状**：
- 你已经通过 npm 全局安装了 Claude Code（`npm install -g @anthropic-ai/claude-code`）
- 只有一个 `claude` 命令，使用单一配置
- 需要在不同场景下切换不同的模型供应商或 API 配置

**遇到的问题**：
1. **手动修改环境变量很麻烦**
   - 每次切换前要 `export ANTHROPIC_API_KEY=xxx`
   - 容易忘记改回去，导致用错配置
   - 无法快速查看当前使用的是哪个配置

2. **多账户/多环境管理混乱**
   - 公司账户、个人账户混在一起
   - 开发环境、生产环境容易搞混
   - 测试不同模型供应商时需要频繁修改

3. **团队协作不友好**
   - 团队成员都需要配置自己的环境
   - 没有统一的配置管理方式
   - 新人上手需要查阅多份文档

### 1.2 解决方案

**核心思路**：
通过创建多个带不同配置的启动命令（如 `claude-prod`、`claude-dev`、`claude-local`），让用户可以一键切换配置，无需手动修改环境变量。

**实现方式**：
- 每个启动命令内部预设了特定的环境变量
- 用户只需要记住不同的命令名即可
- 所有配置集中管理，方便维护和共享

---

## 2. 功能需求

### 2.1 核心功能

#### 功能 1：配置管理

**用户需要**：
- 创建、查看、编辑、删除配置
- 每个配置包含：API Key、API 端点、模型名称等信息

**使用场景**：
```bash
# 添加一个生产环境配置
$ claude-switch add prod
? 配置描述: 生产环境 - Anthropic 官方 API
? API Key: sk-ant-prod-xxx
? API 端点: https://api.anthropic.com
? 模型名称 (留空使用默认):

✓ 配置已保存

# 查看所有配置
$ claude-switch list

配置名称           描述                          环境变量数量
───────────────── ───────────────────────────── ────────────
prod              生产环境 - Anthropic 官方 API  2
dev               开发环境 - 自定义端点          3
local             本地模型 (Ollama)             2

# 查看某个配置的详细信息
$ claude-switch show prod

名称: prod
描述: 生产环境 - Anthropic 官方 API
环境变量:
  ANTHROPIC_API_KEY: sk-ant-prod*** (已隐藏)
  ANTHROPIC_BASE_URL: https://api.anthropic.com
  ANTHROPIC_MODEL: claude-3-5-sonnet-20241022

# 删除配置
$ claude-switch delete test
✓ 配置 'test' 已删除
```

#### 功能 2：自动脚本生成

**设计理念**：
添加配置后自动生成启动脚本，无需手动执行额外命令。用户只需添加配置，立即可用。

**使用场景**：
```bash
# 添加配置后自动生成脚本
$ claude-switch add prod
? 配置描述: 生产环境
? API Key: sk-ant-prod-xxx
? API 端点: https://api.anthropic.com

✓ 配置已保存
✓ 启动脚本已生成: claude-prod
→ 现在可以直接使用 'claude-prod' 命令
```

**可选的独立命令**（高级用户）：
```bash
# 手动重新生成所有脚本（如配置文件损坏时）
$ claude-switch regenerate

# 禁用某个配置的启动脚本（不删除配置）
$ claude-switch disable prod
✓ 已禁用 'claude-prod' 命令
→ 配置已保留，可随时重新启用

# 重新启用
$ claude-switch enable prod
✓ 已重新生成 'claude-prod' 命令
```

删除配置时自动清理启动脚本：
```bash
$ claude-switch delete test
✓ 配置 'test' 已删除
✓ 已清理启动脚本: claude-test
```

#### 功能 3：配置导入导出

**用户需要**：
- 备份当前配置
- 在不同机器间同步配置
- 团队成员共享配置模板

**使用场景**：
```bash
# 导出配置（隐藏敏感信息）
$ claude-switch export my-config.json
✓ 配置已导出到 my-config.json
注意: API Key 已隐藏，请手动填写

# 导入配置
$ claude-switch import team-config.json
✓ 已导入 3 个配置
⚠ 请在导入后设置正确的 API Key

# 团队配置模板示例
{
  "profiles": {
    "team-prod": {
      "description": "团队生产环境",
      "env": {
        "ANTHROPIC_API_KEY": "YOUR_API_KEY_HERE",
        "ANTHROPIC_BASE_URL": "https://api.anthropic.com"
      }
    }
  }
}
```

### 2.2 扩展功能

#### 功能 4：配置验证

**用户需要**：
- 检查配置是否正确
- 测试 API 连接是否正常

**使用场景**：
```bash
$ claude-switch validate prod

✓ 配置格式正确
✓ API Key 格式有效
⚠ 正在测试 API 连接...
✓ API 连接正常，模型可用: claude-3-5-sonnet-20241022
```

#### 功能 5：配置切换历史

**用户需要**：
- 查看最近使用的配置
- 快速切换到上一个配置

**使用场景**：
```bash
$ claude-switch history

最近使用的配置:
  1. prod (2分钟前)
  2. dev (1小时前)
  3. local (昨天)

$ claude-switch use prod
✓ 已切换到 prod 配置
提示: 使用 'claude-prod' 命令启动
```

### 2.3 非功能需求

#### 安全性
- API Key 不以明文形式显示
- 配置文件权限设置为用户只读
- 支持加密存储敏感信息（可选）

#### 易用性
- 命令行提示清晰友好
- 支持交互式配置向导
- 提供详细的帮助信息

#### 兼容性
- 支持 Windows（主要）
- 支持 Linux/macOS
- 兼容不同版本的 Claude Code

#### 可维护性
- 配置文件使用 JSON 格式，易于编辑
- 提供配置验证和错误提示
- 支持配置版本管理

---

## 3. 用户故事

### 故事 1：开发者需要在生产和测试环境间切换

**角色**：软件开发工程师
**场景**：
- 工作时使用公司的测试账户和测试环境
- 个人项目使用自己的 Anthropic 官方账户
- 经常需要在两个环境间切换

**使用前**：
```bash
# 每次切换都要手动设置环境变量
export ANTHROPIC_API_KEY=sk-ant-test-xxx
export ANTHROPIC_BASE_URL=https://test.company.com

# 使用完后要记住改回来
export ANTHROPIC_API_KEY=sk-ant-personal-xxx
export ANTHROPIC_BASE_URL=https://api.anthropic.com
```

**使用后**：
```bash
# 工作模式
claude-work "帮我写测试用例"

# 个人模式
claude-personal "规划一下我的旅行"
```

### 故事 2：尝试不同的模型供应商

**角色**：AI 爱好者
**场景**：
- 想测试 Anthropic 官方模型
- 想尝试使用 OpenAI 兼容的端点
- 想在本地运行开源模型

**使用前**：
- 需要记住不同供应商的配置
- 频繁修改代码或环境变量
- 容易配置错误

**使用后**：
```bash
# 官方 Anthropic
claude-anthropic "写一首诗"

# 通过代理使用
claude-proxy "翻译这段文本"

# 本地 Ollama
claude-local "总结这篇文章"
```

### 故事 3：团队统一配置管理

**角色**：团队负责人
**场景**：
- 团队有 10 个成员
- 需要统一使用公司的代理端点
- 新人加入需要配置环境

**使用前**：
- 编写详细的配置文档
- 每个人手动配置，容易出错
- 配置更新后需要通知所有人

**使用后**：
```bash
# 团队负责人维护配置模板
{
  "team-shared": {
    "description": "团队共享配置",
    "env": {
      "ANTHROPIC_API_KEY": "YOUR_KEY",
      "ANTHROPIC_BASE_URL": "https://company.proxy.com"
    }
  }
}

# 新成员导入配置
$ claude-switch import team-config.json
✓ 已导入配置并自动生成启动脚本
$ claude-team-shared "开始工作"
```

---

## 4. 典型使用流程

### 流程 1：首次使用

```bash
# 1. 安装工具
npm install -g claude-switcher

# 2. 添加第一个配置（自动生成启动脚本）
claude-switch add default
? 配置描述: 默认配置
? API Key: sk-ant-xxx
? API 端点: https://api.anthropic.com

✓ 配置已保存
✓ 启动脚本已生成: claude-default

# 3. 立即可用
claude-default "你好"
```

### 流程 2：添加新配置

```bash
# 添加配置（自动生成脚本，立即可用）
claude-switch add prod \
  --description "生产环境" \
  --api-key sk-ant-prod-xxx \
  --base-url https://api.anthropic.com \
  --model claude-3-5-sonnet-20241022

✓ 配置已保存
✓ 启动脚本已生成: claude-prod
→ 现在可以使用 'claude-prod' 命令

# 立即使用
claude-prod "帮我写代码"
```

### 流程 3：批量添加配置

```bash
# 交互式添加多个配置
claude-switch add dev
claude-switch add local
claude-switch add test

# 或从配置文件导入（自动为所有配置生成脚本）
claude-switch import my-configs.json
✓ 已导入 3 个配置
✓ 已生成启动脚本: claude-dev, claude-local, claude-test
```

### 流程 4：日常使用

```bash
# 查看可用配置
claude-switch list

# 使用不同配置
claude-prod "生产环境的问题"
claude-dev "开发环境的问题"

# 查看配置详情
claude-switch show prod
```

### 流程 5：配置维护

```bash
# 编辑配置（自动重新生成脚本）
claude-switch edit dev
? 新的 API Key: sk-ant-new-xxx
✓ 配置已更新
✓ 启动脚本已更新: claude-dev

# 删除配置（自动清理脚本）
claude-switch delete old-config
✓ 配置已删除
✓ 已清理启动脚本: claude-old-config

# 临时禁用某个配置（保留配置但删除命令）
claude-switch disable dev
✓ 已禁用 'claude-dev' 命令
→ 配置已保留，随时可用 'claude-switch enable dev' 重新启用

# 导出配置备份
claude-switch export backup.json

# 在新机器上导入（自动生成所有脚本）
claude-switch import backup.json
✓ 已导入 5 个配置
✓ 已生成启动脚本: claude-prod, claude-dev, claude-local...
```

---

## 5. 配置场景示例

### 场景 1：多 Anthropic 账户

```json
{
  "profiles": {
    "personal": {
      "description": "个人 Anthropic 账户",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-personal-xxx",
        "ANTHROPIC_BASE_URL": "https://api.anthropic.com"
      }
    },
    "company": {
      "description": "公司 Anthropic 账户",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-company-xxx",
        "ANTHROPIC_BASE_URL": "https://api.anthropic.com"
      }
    }
  }
}
```

使用：
```bash
claude-personal "私人问题"
claude-company "工作相关"
```

### 场景 2：不同模型供应商

```json
{
  "profiles": {
    "anthropic": {
      "description": "Anthropic 官方",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-xxx",
        "ANTHROPIC_BASE_URL": "https://api.anthropic.com"
      }
    },
    "openai-proxy": {
      "description": "通过 OpenAI 兼容接口",
      "env": {
        "ANTHROPIC_API_KEY": "openai-key",
        "ANTHROPIC_BASE_URL": "https://openai-proxy.com/v1"
      }
    },
    "local-ollama": {
      "description": "本地 Ollama",
      "env": {
        "ANTHROPIC_API_KEY": "local",
        "ANTHROPIC_BASE_URL": "http://localhost:11434/v1"
      }
    }
  }
}
```

使用：
```bash
claude-anthropic "使用官方模型"
claude-openai-proxy "使用代理接口"
claude-local-ollama "使用本地模型"
```

### 场景 3：开发/生产/测试环境

```json
{
  "profiles": {
    "dev": {
      "description": "开发环境 - 测试 Key",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-test-xxx",
        "ANTHROPIC_BASE_URL": "https://test.api.com"
      }
    },
    "staging": {
      "description": "预发布环境",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-staging-xxx",
        "ANTHROPIC_BASE_URL": "https://staging.api.com"
      }
    },
    "prod": {
      "description": "生产环境 - 正式 Key",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-prod-xxx",
        "ANTHROPIC_BASE_URL": "https://api.anthropic.com"
      }
    }
  }
}
```

使用：
```bash
claude-dev "开发测试"
claude-staging "预发布验证"
claude-prod "生产环境"
```

### 场景 4：不同模型配置

```json
{
  "profiles": {
    "fast": {
      "description": "快速响应 - Haiku 模型",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-xxx",
        "ANTHROPIC_MODEL": "claude-3-5-haiku-20241022"
      }
    },
    "balanced": {
      "description": "平衡模式 - Sonnet 模型",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-xxx",
        "ANTHROPIC_MODEL": "claude-3-5-sonnet-20241022"
      }
    },
    "powerful": {
      "description": "最强性能 - Opus 模型",
      "env": {
        "ANTHROPIC_API_KEY": "sk-ant-xxx",
        "ANTHROPIC_MODEL": "claude-3-5-opus-20241022"
      }
    }
  }
}
```

使用：
```bash
claude-fast "简单问题"
claude-balanced "一般任务"
claude-powerful "复杂推理"
```

---

## 6. 用户体验设计

### 6.1 命名约定

**推荐命名方式**：
- `default` - 默认配置
- `prod` / `production` - 生产环境
- `dev` / `development` - 开发环境
- `test` - 测试环境
- `local` - 本地模型
- `personal` - 个人账户
- `work` / `company` - 工作账户
- `fast` / `balanced` / `powerful` - 性能等级

**生成的命令名**：
- 配置 `prod` → 命令 `claude-prod`
- 配置 `dev` → 命令 `claude-dev`
- 配置 `local-ollama` → 命令 `claude-local-ollama`

### 6.2 提示信息设计

**成功提示**：
```
✓ 配置已保存
✓ 启动脚本已生成: claude-prod
✓ API 连接测试通过
```

**警告提示**：
```
⚠ 配置 'prod' 已存在，是否覆盖？[y/N]
⚠ API Key 将被隐藏显示
⚠ 未设置模型名称，将使用默认值
```

**错误提示**：
```
✗ 配置文件格式错误
✗ 无法连接到 API 端点
✗ Claude Code 未安装，请先运行: npm install -g @anthropic-ai/claude-code
```

**信息提示**：
```
ℹ 配置文件位置: C:\Users\username\.claude-switch\config.json
ℹ 当前共有 3 个配置
ℹ 使用 'claude-prod help' 查看更多帮助
```

### 6.3 帮助文档

```bash
$ claude-switch --help

Claude Code 配置切换工具 v1.0.0

用法: claude-switch [命令] [选项]

命令:
  add <name>       添加新配置
  list             列出所有配置
  show <name>      查看配置详情
  delete <name>    删除配置
  generate [name]  生成启动脚本
  validate [name]  验证配置
  export <file>    导出配置
  import <file>    导入配置
  edit <name>      编辑配置
  help [command]   显示帮助信息

选项:
  --all            为所有配置生成脚本
  --api-key        API Key
  --base-url       API 端点
  --model          模型名称
  --description    配置描述

示例:
  claude-switch add prod --api-key sk-ant-xxx
  claude-switch generate --all
  claude-prod "你好"

更多帮助: https://github.com/your-repo/claude-switcher
```

---

## 7. 边界情况处理

### 7.1 配置冲突

**情况**：添加已存在的配置名
```bash
$ claude-switch add prod
✗ 错误: 配置 'prod' 已存在
提示: 使用 'claude-switch edit prod' 修改配置
      或使用 '--force' 选项覆盖
```

### 7.2 Claude 未安装

**情况**：用户没有安装 Claude Code
```bash
$ claude-switch generate
✗ 错误: 未找到 Claude Code 安装
请先运行: npm install -g @anthropic-ai/claude-code
```

### 7.3 API Key 无效

**情况**：配置了错误的 API Key
```bash
$ claude-switch validate prod
✗ API Key 验证失败: 401 Unauthorized
请检查:
  1. API Key 是否正确
  2. 账户是否有余额
  3. API 端点是否正确
```

### 7.4 网络连接问题

**情况**：无法连接到 API 端点
```bash
$ claude-switch validate prod
⚠ 无法连接到 API 端点: https://api.anthropic.com
请检查:
  1. 网络连接是否正常
  2. 是否需要配置代理
  3. API 端点 URL 是否正确
```

### 7.5 配置文件损坏

**情况**：配置文件格式错误
```bash
$ claude-switch list
✗ 配置文件格式错误: Unexpected token } in JSON at position 42
已自动备份到: .claude-switch/config.json.backup
请手动修复或删除配置文件
```

---

## 8. 成功标准

### 8.1 功能完整性

- [x] 可以添加、查看、编辑、删除配置
- [x] 可以生成启动脚本
- [x] 生成的脚本可以正常使用
- [x] 支持配置导入导出

### 8.2 用户体验

- [x] 命令行提示清晰易懂
- [x] 错误信息准确有用
- [x] 新用户可以在 5 分钟内完成首次配置
- [x] 日常使用无需查看文档

### 8.3 稳定性

- [x] 配置文件损坏时有恢复机制
- [x] 异常情况有友好的错误提示
- [x] 不会因为网络问题导致配置丢失

### 8.4 兼容性

- [x] 支持 Windows 10/11
- [x] 支持 Linux/macOS
- [x] 兼容不同版本的 Claude Code

---

## 9. 未来扩展

### 9.1 可能的增强功能

1. **配置加密**：使用密码加密敏感配置
2. **配置同步**：通过云端同步配置到多台设备
3. **GUI 工具**：提供图形化配置界面
4. **配置模板市场**：分享常用配置模板
5. **使用统计**：记录不同配置的使用频率
6. **智能推荐**：根据使用场景推荐合适的配置

### 9.2 社区功能

1. **团队共享配置库**：团队可以维护公共配置
2. **配置评分和评论**：帮助用户选择最佳配置
3. **自动更新配置**：某些配置可以自动更新

---

## 10. 总结

这个工具的核心价值在于：

1. **简化操作**：从手动设置环境变量 → 一条命令切换
2. **降低错误**：避免用错 API Key 或端点
3. **提高效率**：快速在不同配置间切换
4. **便于管理**：集中管理所有配置
5. **方便共享**：团队成员可以共享配置模板

**目标用户**：
- 需要在多个 Claude 账户间切换的用户
- 需要使用不同模型供应商的开发者
- 需要区分开发/生产环境的团队
- AI 爱好者和实验者

**使用场景**：
- 个人多账户管理
- 团队协作配置
- 模型供应商切换
- 环境隔离（开发/测试/生产）
- 本地模型测试
