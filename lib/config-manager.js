const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

// 配置目录和文件路径
const CONFIG_DIR = path.join(os.homedir(), '.claude-switch');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

/**
 * 确保配置目录存在
 */
function ensureConfigDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

/**
 * 读取配置文件
 */
function readConfig() {
  ensureConfigDir();

  if (!fs.existsSync(CONFIG_FILE)) {
    // 返回默认配置
    return {
      version: '1.0',
      profiles: {}
    };
  }

  try {
    const content = fs.readFileSync(CONFIG_FILE, 'utf-8');
    const config = JSON.parse(content);
    // 确保有 profiles 字段
    if (!config.profiles) {
      config.profiles = {};
    }
    return config;
  } catch (error) {
    throw new Error(`配置文件读取失败: ${error.message}`);
  }
}

/**
 * 写入配置文件
 */
function writeConfig(config) {
  ensureConfigDir();

  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    return true;
  } catch (error) {
    throw new Error(`配置文件写入失败: ${error.message}`);
  }
}

/**
 * 列出所有配置
 */
function listProfiles() {
  const config = readConfig();
  const profiles = config.profiles || {};

  return Object.entries(profiles).map(([name, profile]) => ({
    name,
    description: profile.description || '',
    envCount: Object.keys(profile.env || {}).length
  }));
}

/**
 * 获取指定配置
 */
function getProfile(name) {
  const config = readConfig();
  return config.profiles?.[name] || null;
}

/**
 * 保存配置（新增或更新）
 */
function saveProfile(name, profile) {
  const config = readConfig();
  config.profiles = config.profiles || {};
  config.profiles[name] = profile;
  writeConfig(config);
  return true;
}

/**
 * 删除配置
 */
function deleteProfile(name) {
  const config = readConfig();

  if (!config.profiles?.[name]) {
    throw new Error(`配置 "${name}" 不存在`);
  }

  delete config.profiles[name];
  writeConfig(config);
  return true;
}

/**
 * 检查配置是否存在
 */
function profileExists(name) {
  const config = readConfig();
  return name in (config.profiles || {});
}

/**
 * 获取 Claude 安装目录
 */
function getClaudeInstallDir() {
  try {
    // 使用系统命令查找 claude 命令位置
    const command = process.platform === 'win32' ? 'where claude' : 'which claude';
    const result = execSync(command, { encoding: 'utf-8' }).trim();

    if (!result) {
      throw new Error('命令未找到');
    }

    // 获取第一行（第一个匹配的路径）
    const claudePath = result.split('\n')[0].trim();

    // 获取脚本所在的目录
    const installDir = path.dirname(claudePath);

    return installDir;
  } catch (error) {
    // 如果系统命令失败，尝试手动查找
    const possibleDirs = [];

    if (process.platform === 'win32') {
      // Windows 的常见 npm 全局路径
      possibleDirs.push(
        process.env.APPDATA ? path.join(process.env.APPDATA, 'npm') : null,
        path.join(os.homedir(), 'AppData', 'Roaming', 'npm')
      );
    } else {
      // Unix 的常见路径
      possibleDirs.push(
        '/usr/local/bin',
        '/usr/bin',
        path.join(os.homedir(), '.npm-global', 'bin')
      );
    }

    // 过滤掉 null 值
    const validDirs = possibleDirs.filter(Boolean);

    // 检查每个可能的目录
    for (const dir of validDirs) {
      const scriptName = process.platform === 'win32' ? 'claude.cmd' : 'claude';
      const scriptPath = path.join(dir, scriptName);

      if (fs.existsSync(scriptPath)) {
        return dir;
      }
    }

    // 如果都找不到，抛出错误
    throw new Error(
      '未找到 Claude Code 安装。\n' +
      '请先运行: npm install -g @anthropic-ai/claude-code\n\n' +
      `系统命令错误: ${error.message}\n\n` +
      '尝试查找的路径:\n' +
      validDirs.map(d => `  - ${d}`).join('\n')
    );
  }
}

/**
 * 验证配置格式
 */
function validateProfile(profile) {
  const errors = [];

  if (!profile.env || typeof profile.env !== 'object') {
    errors.push('env 字段必须是一个对象');
  } else {
    // 检查必要的环境变量（支持 API_KEY 或 AUTH_TOKEN）
    const hasApiKey = profile.env.ANTHROPIC_API_KEY;
    const hasAuthToken = profile.env.ANTHROPIC_AUTH_TOKEN;

    if (!hasApiKey && !hasAuthToken) {
      errors.push('缺少 ANTHROPIC_API_KEY 或 ANTHROPIC_AUTH_TOKEN');
    }
    if (!profile.env.ANTHROPIC_BASE_URL) {
      errors.push('缺少 ANTHROPIC_BASE_URL');
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 导出配置（隐藏敏感信息）
 */
function exportConfig(hideSensitive = true) {
  const config = readConfig();
  const exported = { ...config };

  if (hideSensitive && exported.profiles) {
    for (const name in exported.profiles) {
      const profile = exported.profiles[name];
      if (profile.env) {
        if (profile.env.ANTHROPIC_API_KEY) {
          profile.env.ANTHROPIC_API_KEY = 'YOUR_API_KEY_HERE';
        }
        if (profile.env.ANTHROPIC_AUTH_TOKEN) {
          profile.env.ANTHROPIC_AUTH_TOKEN = 'YOUR_AUTH_TOKEN_HERE';
        }
      }
    }
  }

  return exported;
}

/**
 * 导入配置
 */
function importConfig(importedConfig, merge = false) {
  const currentConfig = merge ? readConfig() : { version: '1.0', profiles: {} };

  if (!importedConfig.profiles) {
    throw new Error('导入的配置格式错误：缺少 profiles 字段');
  }

  // 合并配置
  for (const name in importedConfig.profiles) {
    currentConfig.profiles[name] = importedConfig.profiles[name];
  }

  writeConfig(currentConfig);

  // 返回导入的配置名称列表
  return Object.keys(importedConfig.profiles);
}

/**
 * 获取配置文件路径
 */
function getConfigPath() {
  return CONFIG_FILE;
}

module.exports = {
  CONFIG_DIR,
  CONFIG_FILE,
  readConfig,
  writeConfig,
  listProfiles,
  getProfile,
  saveProfile,
  deleteProfile,
  profileExists,
  getClaudeInstallDir,
  validateProfile,
  exportConfig,
  importConfig,
  getConfigPath
};
