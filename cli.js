#!/usr/bin/env node

import { program } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs';
import path from 'path';

import {
  listProfiles,
  getProfile,
  saveProfile,
  deleteProfile,
  profileExists,
  validateProfile,
  exportConfig,
  importConfig,
  getConfigPath
} from './lib/config-manager.js';

import {
  generateScript,
  removeScript,
  generateScripts,
  scriptExists
} from './lib/script-generator.js';

// ASCII Art logo
const logo = `
    ___      _                 __
   /   |____(_)   _____  _____/ /_
  / /| |___ / / | / / _ \/ ___/ __/
 / ___ | / / /| |/ /  __/ /  / /_
/_/  |_/_/_/ |___/\\___/_/   \\__/

`;

// 辅助函数
function success(msg) {
  console.log(chalk.green('✓'), msg);
}

function warn(msg) {
  console.log(chalk.yellow('⚠'), msg);
}

function error(msg) {
  console.log(chalk.red('✗'), msg);
}

function info(msg) {
  console.log(chalk.blue('ℹ'), msg);
}

// 隐藏敏感信息（显示前8位和后4位）
function maskSensitiveValue(key) {
  if (!key || key.length < 10) return '***';
  return `${key.slice(0, 8)}...${key.slice(-4)}`;
}

// 交互式添加配置
async function interactiveAdd(name) {
  console.log(chalk.yellow('\n请输入配置信息：\n'));

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'description',
      message: '配置描述:',
      default: '自定义配置'
    },
    {
      type: 'list',
      name: 'authType',
      message: '认证方式:',
      choices: ['ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_API_KEY'],
      default: 'ANTHROPIC_AUTH_TOKEN'
    },
    {
      type: 'input',
      name: 'authToken',
      message: '认证令牌:',
      validate: (input) => input.trim() ? true : '认证令牌不能为空',
      when: (answers) => answers.authType === 'ANTHROPIC_AUTH_TOKEN'
    },
    {
      type: 'input',
      name: 'apiKey',
      message: 'API Key:',
      validate: (input) => input.trim() ? true : 'API Key 不能为空',
      when: (answers) => answers.authType === 'ANTHROPIC_API_KEY'
    },
    {
      type: 'input',
      name: 'baseUrl',
      message: 'API 端点 (ANTHROPIC_BASE_URL):',
      default: 'https://api.anthropic.com'
    },
    {
      type: 'input',
      name: 'model',
      message: '模型名称 (ANTHROPIC_MODEL, 可选):'
    }
  ]);

  // 构建环境变量对象
  const env = {
    ANTHROPIC_BASE_URL: answers.baseUrl.trim()
  };

  if (answers.authType === 'ANTHROPIC_AUTH_TOKEN') {
    env.ANTHROPIC_AUTH_TOKEN = answers.authToken.trim();
  } else {
    env.ANTHROPIC_API_KEY = answers.apiKey.trim();
  }

  if (answers.model && answers.model.trim()) {
    env.ANTHROPIC_MODEL = answers.model.trim();
  }

  return {
    description: answers.description,
    env
  };
}

// add 命令
program
  .command('add <name>')
  .description('添加新配置（自动生成启动脚本）')
  .option('-d, --description <desc>', '配置描述')
  .option('-k, --api-key <key>', 'API Key')
  .option('-t, --auth-token <token>', 'Auth Token')
  .option('-u, --base-url <url>', 'API 端点')
  .option('-m, --model <model>', '模型名称')
  .action(async (name, options) => {
    try {
      // 检查配置是否已存在
      if (profileExists(name)) {
        error(`配置 "${name}" 已存在`);
        info(`使用 'claude-switch edit ${name}' 修改配置`);
        return;
      }

      let profile;

      // 如果提供了所有必要参数，直接使用
      if (options.baseUrl && (options.apiKey || options.authToken)) {
        profile = {
          description: options.description || '命令行配置',
          env: {
            ANTHROPIC_BASE_URL: options.baseUrl
          }
        };

        if (options.authToken) {
          profile.env.ANTHROPIC_AUTH_TOKEN = options.authToken;
        } else if (options.apiKey) {
          profile.env.ANTHROPIC_API_KEY = options.apiKey;
        }

        if (options.model) {
          profile.env.ANTHROPIC_MODEL = options.model;
        }
      } else {
        // 否则使用交互式输入
        profile = await interactiveAdd(name);
      }

      // 验证配置
      const validation = validateProfile(profile);
      if (!validation.valid) {
        error('配置验证失败:');
        validation.errors.forEach(err => console.log(chalk.red('  -'), err));
        return;
      }

      // 保存配置
      saveProfile(name, profile);
      success(`配置已保存: ${name}`);

      // 自动生成启动脚本
      const spinner = ora('生成启动脚本...').start();
      try {
        generateScript(name, profile.env);
        spinner.succeed(`启动脚本已生成: claude-${name}`);
        info(chalk.gray(`→ 现在可以直接使用 'claude-${name}' 命令`));
      } catch (err) {
        spinner.fail(`脚本生成失败: ${err.message}`);
      }

    } catch (err) {
      error(err.message);
    }
  });

// list 命令
program
  .command('list')
  .description('列出所有配置')
  .action(() => {
    const profiles = listProfiles();

    if (profiles.length === 0) {
      warn('暂无配置');
      info('使用 ' + chalk.cyan('claude-switch add <name>') + ' 添加配置');
      return;
    }

    console.log(chalk.yellow('\n可用配置：\n'));
    console.log(chalk.gray('配置名称'.padEnd(25)) + chalk.gray('描述'.padEnd(35)) + chalk.gray('环境变量数量'));
    console.log(chalk.gray('─'.repeat(65)));

    profiles.forEach(p => {
      const scriptIndicator = scriptExists(p.name)
        ? chalk.green('✓')
        : chalk.red('✗');

      console.log(
        chalk.cyan(p.name.padEnd(25)) +
        (p.description || '').padEnd(35) +
        chalk.gray(p.envCount.toString()) +
        '  ' +
        scriptIndicator
      );
    });

    console.log();
    info(`配置文件位置: ${getConfigPath()}`);
  });

// show 命令
program
  .command('show <name>')
  .description('查看配置详情')
  .action((name) => {
    const profile = getProfile(name);

    if (!profile) {
      error(`配置 "${name}" 不存在`);
      return;
    }

    console.log(chalk.yellow(`\n配置详情: ${name}\n`));
    console.log(chalk.gray('描述:'), profile.description || '无');

    if (profile.env) {
      console.log(chalk.gray('\n环境变量:'));
      Object.entries(profile.env).forEach(([key, value]) => {
        // 隐藏敏感信息
        const displayValue = (key === 'ANTHROPIC_API_KEY' || key === 'ANTHROPIC_AUTH_TOKEN')
          ? maskSensitiveValue(value)
          : value;
        console.log(`  ${chalk.gray(key)}: ${chalk.cyan(displayValue)}`);
      });
    }

    const hasScript = scriptExists(name);
    console.log(chalk.gray('\n启动脚本:'), hasScript ? chalk.green('✓ 已生成') : chalk.red('✗ 未生成'));

    if (hasScript) {
      console.log(chalk.gray('  命令:'), chalk.cyan(`claude-${name}`));
    }

    console.log();
  });

// delete 命令
program
  .command('delete <name>')
  .description('删除配置（自动清理启动脚本）')
  .action(async (name) => {
    if (!profileExists(name)) {
      error(`配置 "${name}" 不存在`);
      return;
    }

    // 确认删除
    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: `确定要删除配置 "${name}" 吗？`,
        default: false
      }
    ]);

    if (!confirm) {
      info('已取消');
      return;
    }

    try {
      // 删除配置
      deleteProfile(name);
      success(`配置 "${name}" 已删除`);

      // 自动清理启动脚本
      if (removeScript(name)) {
        success(`已清理启动脚本: claude-${name}`);
      }
    } catch (err) {
      error(err.message);
    }
  });

// edit 命令
program
  .command('edit <name>')
  .description('编辑配置（自动更新启动脚本）')
  .action(async (name) => {
    const profile = getProfile(name);

    if (!profile) {
      error(`配置 "${name}" 不存在`);
      return;
    }

    // 检测当前使用的认证方式
    const hasAuthToken = profile.env.ANTHROPIC_AUTH_TOKEN;
    const hasApiKey = profile.env.ANTHROPIC_API_KEY;
    const currentAuthType = hasAuthToken ? 'ANTHROPIC_AUTH_TOKEN' : 'ANTHROPIC_API_KEY';

    console.log(chalk.yellow(`\n编辑配置: ${name}\n`));

    const currentValue = hasAuthToken
      ? profile.env.ANTHROPIC_AUTH_TOKEN
      : profile.env.ANTHROPIC_API_KEY;

    info('当前认证方式: ' + chalk.cyan(currentAuthType));
    info('当前值: ' + chalk.gray(maskSensitiveValue(currentValue || '未设置')));

    const answers = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'changeAuthType',
        message: '是否更改认证方式?',
        default: false
      },
      {
        type: 'list',
        name: 'authType',
        message: '选择认证方式:',
        choices: ['ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_API_KEY'],
        default: currentAuthType,
        when: (answers) => answers.changeAuthType
      },
      {
        type: 'input',
        name: 'authToken',
        message: '新的认证令牌:',
        default: hasAuthToken ? profile.env.ANTHROPIC_AUTH_TOKEN : '',
        when: (answers) => {
          const type = answers.changeAuthType ? answers.authType : currentAuthType;
          return type === 'ANTHROPIC_AUTH_TOKEN';
        },
        validate: (input) => input.trim() ? true : '认证令牌不能为空'
      },
      {
        type: 'input',
        name: 'apiKey',
        message: '新的 API Key:',
        default: hasApiKey ? profile.env.ANTHROPIC_API_KEY : '',
        when: (answers) => {
          const type = answers.changeAuthType ? answers.authType : currentAuthType;
          return type === 'ANTHROPIC_API_KEY';
        },
        validate: (input) => input.trim() ? true : 'API Key 不能为空'
      },
      {
        type: 'input',
        name: 'baseUrl',
        message: '新的 API 端点:',
        default: profile.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'
      },
      {
        type: 'input',
        name: 'model',
        message: '模型名称:',
        default: profile.env.ANTHROPIC_MODEL || ''
      }
    ]);

    // 确定最终使用的认证方式
    const finalAuthType = answers.changeAuthType ? answers.authType : currentAuthType;

    // 更新配置
    profile.env.ANTHROPIC_BASE_URL = answers.baseUrl.trim();

    if (finalAuthType === 'ANTHROPIC_AUTH_TOKEN') {
      profile.env.ANTHROPIC_AUTH_TOKEN = answers.authToken.trim();
      delete profile.env.ANTHROPIC_API_KEY;
    } else {
      profile.env.ANTHROPIC_API_KEY = answers.apiKey.trim();
      delete profile.env.ANTHROPIC_AUTH_TOKEN;
    }

    if (answers.model.trim()) {
      profile.env.ANTHROPIC_MODEL = answers.model.trim();
    } else {
      delete profile.env.ANTHROPIC_MODEL;
    }

    // 保存配置
    saveProfile(name, profile);
    success(`配置已更新: ${name}`);

    // 自动重新生成启动脚本
    try {
      removeScript(name);
      generateScript(name, profile.env);
      success(`启动脚本已更新: claude-${name}`);
    } catch (err) {
      error(`脚本更新失败: ${err.message}`);
    }
  });

// disable 命令
program
  .command('disable <name>')
  .description('禁用启动脚本（保留配置）')
  .action((name) => {
    if (!profileExists(name)) {
      error(`配置 "${name}" 不存在`);
      return;
    }

    if (!scriptExists(name)) {
      warn(`启动脚本 "claude-${name}" 不存在`);
      return;
    }

    if (removeScript(name)) {
      success(`已禁用 'claude-${name}' 命令`);
      info(chalk.gray('→ 配置已保留，随时可用 \'claude-switch enable ' + name + '\' 重新启用'));
    }
  });

// enable 命令
program
  .command('enable <name>')
  .description('重新启用启动脚本')
  .action((name) => {
    const profile = getProfile(name);

    if (!profile) {
      error(`配置 "${name}" 不存在`);
      return;
    }

    if (scriptExists(name)) {
      warn(`启动脚本 "claude-${name}" 已存在`);
      return;
    }

    try {
      generateScript(name, profile.env);
      success(`已重新生成 'claude-${name}' 命令`);
    } catch (err) {
      error(`脚本生成失败: ${err.message}`);
    }
  });

// regenerate 命令
program
  .command('regenerate')
  .description('重新生成所有启动脚本')
  .action(() => {
    import('./lib/config-manager.js').then(({ readConfig }) => {
      const config = readConfig();
      const profiles = config.profiles || {};

      if (Object.keys(profiles).length === 0) {
        warn('暂无配置');
        return;
      }

      const spinner = ora('正在重新生成启动脚本...').start();
      const results = generateScripts(profiles);

      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;

      if (failCount === 0) {
        spinner.succeed(`已重新生成 ${successCount} 个启动脚本`);
      } else {
        spinner.warn(`已生成 ${successCount} 个脚本，${failCount} 个失败`);
        results.filter(r => !r.success).forEach(r => {
          console.log(chalk.red(`  - ${r.name}: ${r.error}`));
        });
      }
    });
  });

// export 命令
program
  .command('export <file>')
  .description('导出配置到文件')
  .action((file) => {
    try {
      const config = exportConfig(true);
      const filePath = path.resolve(file);

      fs.writeFileSync(filePath, JSON.stringify(config, null, 2), 'utf-8');
      success(`配置已导出到: ${filePath}`);

      if (Object.keys(config.profiles || {}).length > 0) {
        warn('注意: API Key 已隐藏，请手动填写');
      }
    } catch (err) {
      error(`导出失败: ${err.message}`);
    }
  });

// import 命令
program
  .command('import <file>')
  .description('从文件导入配置（自动生成启动脚本）')
  .option('-m, --merge', '合并到现有配置（默认覆盖）')
  .action(async (file, options) => {
    try {
      const filePath = path.resolve(file);

      if (!fs.existsSync(filePath)) {
        error(`文件不存在: ${filePath}`);
        return;
      }

      const content = fs.readFileSync(filePath, 'utf-8');
      const importedConfig = JSON.parse(content);

      // 导入配置
      const importedNames = importConfig(importedConfig, options.merge);
      success(`已导入 ${importedNames.length} 个配置`);

      // 自动为所有导入的配置生成启动脚本
      const spinner = ora('生成启动脚本...').start();
      const results = generateScripts(
        Object.fromEntries(
          importedNames.map(name => [name, importedConfig.profiles[name]])
        )
      );

      const successCount = results.filter(r => r.success).length;
      spinner.succeed(`已生成 ${successCount} 个启动脚本`);

      if (importedNames.length > 0) {
        info(chalk.gray(`→ 可用命令: ${importedNames.map(n => 'claude-' + n).join(', ')}`));
      }

      warn('请设置正确的 API Key');
    } catch (err) {
      error(`导入失败: ${err.message}`);
    }
  });

// validate 命令
program
  .command('validate [name]')
  .description('验证配置')
  .action((name) => {
    if (name) {
      // 验证单个配置
      const profile = getProfile(name);
      if (!profile) {
        error(`配置 "${name}" 不存在`);
        return;
      }

      const validation = validateProfile(profile);
      if (validation.valid) {
        success(`配置 "${name}" 格式正确`);
      } else {
        error(`配置 "${name}" 验证失败:`);
        validation.errors.forEach(err => console.log(chalk.red('  -'), err));
      }
    } else {
      // 验证所有配置
      const profiles = listProfiles();
      let hasError = false;

      profiles.forEach(p => {
        const profile = getProfile(p.name);
        const validation = validateProfile(profile);

        if (validation.valid) {
          success(`${p.name}: ${chalk.green('格式正确')}`);
        } else {
          hasError = true;
          error(`${p.name}: ${validation.errors.join(', ')}`);
        }
      });

      if (!hasError) {
        console.log();
        success('所有配置验证通过');
      }
    }
  });

// 配置程序
program
  .name('claude-switch')
  .description('Claude Code 多配置切换工具')
  .version('1.0.0');

// 显示 logo
console.log(logo);

// 解析命令行参数
program.parse(process.argv);

// 如果没有参数，显示帮助
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
