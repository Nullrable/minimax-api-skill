# MiniMax API Skill

使用 MiniMax API 进行文本生成、代码编写、推理等任务。

## 模型列表

| 模型 | 说明 | 特点 |
|------|------|------|
| `MiniMax-M2.1` | 强大的多语言编程能力 | ~60 tps |
| `MiniMax-M2.1-lightning` | 更快更敏捷 | ~100 tps |
| `MiniMax-M2` | 智能体能力、高级推理 | Agentic |

## 环境配置

```bash
# 设置 MiniMax API Key
export MINIMAX_API_KEY=your_api_key_here

# 或者在 OpenClaw 中配置
openclaw config set minimax_api_key YOUR_API_KEY
```

## 使用方式

### 方式 1：命令行调用

```bash
# 文本生成
node index.js --model "MiniMax-M2.1" --prompt "你好，请介绍一下自己"

# 系统提示词
node index.js --model "MiniMax-M2.1" --system "你是一个专业的程序员" --prompt "用 Python 写一个快速排序"

# 流式输出
node index.js --model "MiniMax-M2.1-lightning" --prompt "解释什么是机器学习" --stream
```

### 方式 2：在 OpenClaw 中使用

发送消息：
- "用 MiniMax 生成一段代码"
- "调用 MiniMax 回答问题"
- "使用 MiniMax-M2.1 模型"

## 参数说明

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `--model` | string | 否 | 模型名称，默认 MiniMax-M2.1 |
| `--prompt` | string | 是 | 用户输入 |
| `--system` | string | 否 | 系统提示词 |
| `--stream` | boolean | 否 | 启用流式输出 |
| `--max_tokens` | number | 否 | 最大输出 tokens，默认 4096 |
| `--temperature` | number | 否 | 温度 (0.0, 1.0]，默认 1.0 |

## API 格式

MiniMax API 兼容 Anthropic API 格式：

```
Base URL: https://api.minimax.io/anthropic
Auth: Bearer ${MINIMAX_API_KEY}
```

## 注意事项

- ⚠️ MiniMax API **不支持图片输入**（type="image"）
- ⚠️ 不支持文档输入（type="document"）
- ✅ 支持文本、工具调用、推理内容
