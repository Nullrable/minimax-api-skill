/**
 * MiniMax API Skill for OpenClaw
 * 使用 MiniMax API 进行文本生成和代码编写
 * 兼容 Anthropic API 格式
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// 配置
const DEFAULT_MODEL = 'MiniMax-M2.1';
const DEFAULT_MAX_TOKENS = 4096;
const DEFAULT_TEMPERATURE = 1.0;
const BASE_URL = process.env.MINIMAX_BASE_URL || 'https://api.minimax.io/anthropic';
const API_KEY = process.env.MINIMAX_API_KEY || '';

/**
 * 调用 MiniMax API
 */
function callMiniMaxAPI(options) {
  return new Promise((resolve, reject) => {
    const {
      model = DEFAULT_MODEL,
      messages,
      max_tokens = DEFAULT_MAX_TOKENS,
      temperature = DEFAULT_TEMPERATURE,
      stream = false,
      system = ''
    } = options;

    const url = new URL(BASE_URL + '/v1/messages');
    
    const requestBody = {
      model: model,
      max_tokens: max_tokens,
      temperature: temperature,
      stream: stream,
      messages: messages
    };

    // 添加系统提示词
    if (system) {
      requestBody.system = system;
    }

    const postData = JSON.stringify(requestBody);

    const reqOptions = {
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Length': Buffer.byteLength(postData),
        'anthropic-version': '2023-06-01'
      },
      timeout: 60000
    };

    const req = (url.protocol === 'https:' ? https : http).request(reqOptions, (res) => {
      if (stream) {
        // 流式输出处理
        handleStreamResponse(res, resolve, reject);
      } else {
        // 普通响应处理
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            resolve(result);
          } catch (e) {
            reject(new Error('解析响应失败: ' + data));
          }
        });
      }
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('请求超时'));
    });

    req.write(postData);
    req.end();
  });
}

/**
 * 处理流式响应
 */
function handleStreamResponse(res, resolve, reject) {
  let reasoningBuffer = '';
  let textBuffer = '';

  res.on('data', (chunk) => {
    const lines = chunk.toString().split('\n');
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data === '[DONE]') {
          console.log('\n');
          resolve({
            reasoning: reasoningBuffer,
            text: textBuffer,
            done: true
          });
          return;
        }
        try {
          const parsed = JSON.parse(data);
          processStreamChunk(parsed, (reasoning, text) => {
            if (reasoning) {
              reasoningBuffer += reasoning;
              process.stdout.write(reasoning);
            }
            if (text) {
              textBuffer += text;
              process.stdout.write(text);
            }
          });
        } catch (e) {
          // 忽略解析错误
        }
      }
    }
  });

  res.on('end', () => {
    resolve({
      reasoning: reasoningBuffer,
      text: textBuffer,
      done: true
    });
  });
}

/**
 * 处理流式数据块
 */
function processStreamChunk(chunk, callback) {
  if (chunk.type === 'content_block_delta') {
    const delta = chunk.delta;
    if (delta.type === 'thinking_delta') {
      callback(delta.thinking, null);
    } else if (delta.type === 'text_delta') {
      callback(null, delta.text);
    }
  }
}

/**
 * 解析用户输入
 */
function parseArgs(args) {
  const options = {
    model: DEFAULT_MODEL,
    prompt: '',
    system: '',
    stream: false,
    max_tokens: DEFAULT_MAX_TOKENS,
    temperature: DEFAULT_TEMPERATURE
  };

  for (let i = 2; i < args.length; i++) {
    const arg = args[i];
    const next = args[i + 1];

    if (arg === '--model' && next) {
      options.model = next;
      i++;
    } else if (arg === '--prompt' && next) {
      options.prompt = next;
      i++;
    } else if (arg === '--system' && next) {
      options.system = next;
      i++;
    } else if (arg === '--stream') {
      options.stream = true;
    } else if (arg === '--max_tokens' && next) {
      options.max_tokens = parseInt(next);
      i++;
    } else if (arg === '--temperature' && next) {
      options.temperature = parseFloat(next);
      i++;
    } else if (arg === '--help' || arg === '-h') {
      showHelp();
      process.exit(0);
    } else if (arg.startsWith('-')) {
      console.log(`未知参数: ${arg}`);
    } else {
      // 当作 prompt 处理
      options.prompt = arg;
    }
  }

  return options;
}

/**
 * 显示帮助信息
 */
function showHelp() {
  console.log(`
MiniMax API Skill

用法: node index.js [选项]

选项:
  --model <名称>        模型名称 (默认: MiniMax-M2.1)
  --prompt <文本>       用户输入 (必填)
  --system <文本>       系统提示词
  --stream              启用流式输出
  --max_tokens <数量>   最大输出 tokens (默认: 4096)
  --temperature <值>    温度 (0.0, 1.0] (默认: 1.0)
  --help, -h            显示帮助信息

示例:
  node index.js --model "MiniMax-M2.1" --prompt "你好"
  node index.js --model "MiniMax-M2.1-lightning" --prompt "解释机器学习" --stream
  node index.js --system "你是一个专业程序员" --prompt "写一个快速排序"

环境变量:
  MINIMAX_API_KEY      API Key
  MINIMAX_BASE_URL     API 地址 (默认: https://api.minimax.io/anthropic)
`);
}

/**
 * 主函数
 */
async function main() {
  const args = process.argv;
  const options = parseArgs(args);

  // 检查必要参数
  if (!options.prompt) {
    console.error('错误: 必须提供 --prompt 参数');
    console.log('使用 --help 查看帮助');
    process.exit(1);
  }

  // 检查 API Key
  if (!API_KEY) {
    console.error('错误: 未配置 MINIMAX_API_KEY');
    console.log('请设置环境变量: export MINIMAX_API_KEY=your_key');
    process.exit(1);
  }

  // 构建消息
  const messages = [{
    role: 'user',
    content: [{ type: 'text', text: options.prompt }]
  }];

  console.log(`使用模型: ${options.model}`);
  console.log('---');

  try {
    const result = await callMiniMaxAPI({
      model: options.model,
      messages: messages,
      system: options.system,
      max_tokens: options.max_tokens,
      temperature: options.temperature,
      stream: options.stream
    });

    if (!options.stream) {
      // 非流式输出
      if (result.content) {
        for (const block of result.content) {
          if (block.type === 'text') {
            console.log(block.text);
          } else if (block.type === 'thinking') {
            console.log('\n[思考过程]\n' + block.thinking + '\n');
          }
        }
      }
    }

    console.log('---');
    console.log(`完成! (${result.usage?.output_tokens || '?'} tokens)`);

  } catch (error) {
    console.error('错误:', error.message);
    process.exit(1);
  }
}

// 导出为 OpenClaw Skill
module.exports = {
  name: 'minimax-api',
  description: '使用 MiniMax API 进行文本生成和代码编写',
  version: '1.0.0',

  init(config) {
    if (config.minimax_api_key) {
      process.env.MINIMAX_API_KEY = config.minimax_api_key;
    }
    if (config.minimax_base_url) {
      process.env.MINIMAX_BASE_URL = config.minimax_base_url;
    }
  },

  /**
   * 文本生成
   */
  async generate(prompt, options = {}) {
    const messages = [{
      role: 'user',
      content: [{ type: 'text', text: prompt }]
    }];

    const result = await callMiniMaxAPI({
      model: options.model || DEFAULT_MODEL,
      messages: messages,
      system: options.system || '',
      max_tokens: options.max_tokens || DEFAULT_MAX_TOKENS,
      temperature: options.temperature || DEFAULT_TEMPERATURE,
      stream: options.stream || false
    });

    // 提取文本
    let text = '';
    if (result.content) {
      for (const block of result.content) {
        if (block.type === 'text') {
          text += block.text;
        } else if (block.type === 'thinking') {
          text += '\n[思考]' + block.thinking;
        }
      }
    }

    return {
      success: true,
      text: text,
      model: options.model || DEFAULT_MODEL,
      usage: result.usage
    };
  },

  /**
   * 代码生成
   */
  async generateCode(task, language = 'python') {
    const prompt = `用 ${language} 语言完成以下任务:\n${task}`;
    return await this.generate(prompt, {
      system: `你是一个专业的 ${language} 程序员，只输出代码，不要解释。`
    });
  }
};

// 如果直接运行
if (require.main === module) {
  main();
}
