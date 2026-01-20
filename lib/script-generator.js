import fs from 'fs';
import path from 'path';
import os from 'os';
import { getClaudeInstallDir } from './config-manager.js';

/**
 * Windows 启动脚本模板
 */
function getWindowsTemplate(profileName, envVars) {
  const envSetters = Object.entries(envVars)
    .map(([key, value]) => `SET ${key}=${value}`)
    .join('\r\n');

  return `@ECHO off\r\nSETLOCAL\r\n\r\n${envSetters}\r\n\r\nREM 调用 claude 命令并传递所有参数\r\nCALL claude %*\r\n\r\nENDLOCAL\r\n`;
}

/**
 * Unix 启动脚本模板
 */
function getUnixTemplate(profileName, envVars) {
  const envSetters = Object.entries(envVars)
    .map(([key, value]) => `export "${key}=${value}"`)
    .join('\n');

  return `#!/bin/bash\n\n${envSetters}\n\n# 调用 claude 命令并传递所有参数\nclaude "$@"\n`;
}

/**
 * 生成启动脚本内容
 */
function generateScriptContent(profileName, envVars) {
  if (process.platform === 'win32') {
    return getWindowsTemplate(profileName, envVars);
  } else {
    return getUnixTemplate(profileName, envVars);
  }
}

/**
 * 获取换行符
 */
function getLineEnding() {
  return process.platform === 'win32' ? '\r\n' : '\n';
}

/**
 * 获取启动脚本文件名
 */
function getScriptFileName(profileName) {
  if (process.platform === 'win32') {
    return `claude-${profileName}.cmd`;
  } else {
    return `claude-${profileName}`;
  }
}

/**
 * 生成启动脚本
 */
function generateScript(profileName, envVars) {
  const installDir = getClaudeInstallDir();
  const scriptFileName = getScriptFileName(profileName);
  const scriptPath = path.join(installDir, scriptFileName);

  // 生成脚本内容
  const content = generateScriptContent(profileName, envVars);

  // 写入脚本文件
  fs.writeFileSync(scriptPath, content, { encoding: 'utf-8' });

  // Unix 系统需要设置可执行权限
  if (process.platform !== 'win32') {
    fs.chmodSync(scriptPath, '755');
  }

  return scriptPath;
}

/**
 * 删除启动脚本
 */
function removeScript(profileName) {
  const installDir = getClaudeInstallDir();
  const scriptFileName = getScriptFileName(profileName);
  const scriptPath = path.join(installDir, scriptFileName);

  if (fs.existsSync(scriptPath)) {
    fs.unlinkSync(scriptPath);
    return true;
  }

  return false;
}

/**
 * 为多个配置生成启动脚本
 */
function generateScripts(profiles) {
  const results = [];

  for (const [name, profile] of Object.entries(profiles)) {
    try {
      const scriptPath = generateScript(name, profile.env || {});
      results.push({ name, success: true, path: scriptPath });
    } catch (error) {
      results.push({ name, success: false, error: error.message });
    }
  }

  return results;
}

/**
 * 检查启动脚本是否存在
 */
function scriptExists(profileName) {
  try {
    const installDir = getClaudeInstallDir();
    const scriptFileName = getScriptFileName(profileName);
    const scriptPath = path.join(installDir, scriptFileName);
    return fs.existsSync(scriptPath);
  } catch {
    return false;
  }
}

export {
  generateScript,
  removeScript,
  generateScripts,
  scriptExists,
  getScriptFileName,
  generateScriptContent
};
