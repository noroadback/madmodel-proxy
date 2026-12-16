# madmodel-proxy

将[清华大学 MadModel 服务](https://madmodel.cs.tsinghua.edu.cn/)接入支持 OpenAI Chat Completions、Anthropic Messages 或 OpenAI Responses 的客户端，并自动续期登录凭据。需要清华大学统一认证账号。

支持 Windows、macOS 和 Linux。推荐 [Node.js 24 LTS](https://nodejs.org/)，最低 18.14；无需 `npm install`。

[快速开始](#快速开始) · [模型配置](#模型配置) · [快速模式](#快速模式) · [日常使用](#日常使用) · [常见问题](#常见问题) · [更新](#更新) · [高级配置](#高级配置)

## 快速开始

安装 Node.js 后，在终端执行：

```sh
git clone https://github.com/noroadback/madmodel-proxy.git
cd madmodel-proxy
npm run login
npm start
```

按提示完成统一认证，必要时完成二次认证。首次启动选择网络方式：校园网内选直连，校外或不确定时选 WebVPN。选择会保存，日常只需 `npm start`。

使用 Chat Completions 时，在客户端填写以下配置。

| 配置项 | 值 |
|---|---|
| API 类型 | OpenAI Chat Completions |
| Base URL | `http://127.0.0.1:8080/v1` |
| API Key | 默认可填 `local`；开启鉴权后填写配置的密钥 |
| 模型 | 获取列表后选择，或手填下方的模型 ID |

使用 Claude Code 或 Codex 时，请按[多协议端点](#多协议端点claude-code--codex)配置客户端。

<details>
<summary>没有 Git，或使用 Windows</summary>

- **没有 Git**。在仓库页面选择 **Code → Download ZIP**，解压后在项目目录打开终端，从 `npm run login` 开始。
- **Windows 登录**。建议使用 PowerShell 或 CMD；无法确认密码隐藏的 Git Bash 终端会提示更换终端。
- **Windows 启动**。登录后可双击 `start.cmd`，或运行 `create-shortcut.cmd` 创建桌面快捷方式。

</details>

## 模型配置

优先在客户端获取模型列表。手动配置时请填写第一列的模型 ID，即使响应中的 `model` 不同也无需改名。下表中的响应名来自 2026-12-16 校园网直连实测。

| 客户端填写的模型 ID | Chat Completions 输入 | 响应中的 `model` |
|---|---|---|
| `GLM-5.3-Flash` | 文字、图片 | `GLM-5.3-Flash` |
| `DeepSeek-V4.1-Flash` | 文字、图片 | `deepseek-v4.1-flash-1214` |
| `qwen3.8-27b` | 文字、图片、视频 | `qwen3.8` |

**DeepSeek 已升级到 1214 版。** 据[校方公告](https://madmodel.cs.tsinghua.edu.cn/)，2026 年 12 月 14 日的升级改进了代码、推理和长程任务的表现与效率。原有 `DeepSeek-V4.1-Flash` 配置可以继续使用。

三个模型均支持工具调用。图片和视频需要客户端支持，请通过 `/v1/chat/completions` 发送。

- **GLM** 可显式设置 `reasoning_effort` 为 `low`、`high` 或 `max`。默认由上游决定档位。开启[快速模式](#快速模式)后，未指定推理偏好的请求使用 `low`。实测直接发送 `none` 后仍有推理用量，代理会忽略该值，目前没有验证过的关闭思考方式。
- **DeepSeek V4.1 和 Qwen** 默认开启思考，可用 `reasoning_effort: "none"` 关闭。DeepSeek 的 `usage.prompt_tokens_details` 可能包含 `image_tokens` 和 `cached_tokens`，也可能为 `null`。Qwen 的输入用量只提供 `prompt_tokens`。

**仍在使用 R1 的用户请切换模型。** 2026-12-15 学校网页已不再列出 `DeepSeek-R1-W8A8`，校内直连返回“模型不存在”。代理保留旧配置的普通聊天兼容规则。

学校可能调整模型名称和能力，代理会在凭据有效后自动探测。默认配置下也可打开[本机模型列表](http://127.0.0.1:8080/v1/models)。修改端口后请同步修改地址，开启鉴权后请通过客户端获取。

<details>
<summary>上下文与输出预算</summary>

流式与非流式请求共用以下代理预算，单位为 token。2026-12-16 上游报错确认了 DeepSeek 和 Qwen 的共享窗口。GLM 使用代理的保守默认值，上游实际长度上限尚未确认。

| 模型 | 上下文预算 | 输出预算上限 |
|---|---:|---:|
| GLM 5.3 Flash | 131,072 | 65,536 |
| DeepSeek V4.1 | 1,048,576 | 1,048,576 |
| Qwen | 262,144 | 262,000 |

输入与输出共享上下文。代理发送请求前先检查剩余空间，必要时下调过大的输出预算。实际用量以上游返回的 `usage` 为准。

代理启动时不再加载词表。预算充足时，短消息、长对话和图片请求都可以跳过完整分词。接近窗口上限或开启预算调试时，代理才会在后台线程分词。首次加载词表需要额外等待，本机[离线实测](docs/PERFORMANCE.md#按需分词)约 0.2 秒。

本地计数超时或触发资源限制时，由上游校验。图片估值不会单独触发本地拒绝。表中预算不保证实际生成长度。计量规则、上游限制与实测记录见[预算说明](docs/TOKEN-BUDGET.md)。

</details>

## 快速模式

想更早看到正文，请先在客户端启用流式输出。简单问答和补全可以再开启快速模式。它默认关闭，启动代理前在 PowerShell 中执行以下命令。

```powershell
$env:PROXY_FAST_MODE = "1"
npm start
```

macOS 和 Linux 可运行 `PROXY_FAST_MODE=1 npm start`。关闭时将变量设为 `0` 并重启。三个端点都尊重客户端明确指定的思考开关和档位。未指定时，快速模式关闭 DeepSeek 和 Qwen 的思考，GLM 使用 `low`。复杂推理可能受影响，可针对单次请求[指定推理参数](#多协议端点claude-code--codex)。

2026-12-16 校园网单路流式实测，每个设置测 3 次，表中取中位数。首段正文从客户端发出请求开始计时。TPS 包含推理 token。

| 模型 | 快速模式对应档位 | 默认首段正文 | 快速档首段正文 | 默认 TPS | 快速档 TPS |
|---|---|---:|---:|---:|---:|
| DeepSeek V4.1 | `none` | 1.176 秒 | 0.231 秒 | 55.1 | 84.6 |
| Qwen | `none` | 10.567 秒 | 0.646 秒 | 45.7 | 43.9 |
| GLM 5.3 Flash | `low` | 1.608 秒 | 0.165 秒 | 132.5 | 134.1 |

测试任务是列出 60 个整数。Qwen 默认组有 2 次用完 512 token 仍未列完，表中保留这两次。模型分词、推理量和上游负载都会影响结果。详见[性能实测](docs/PERFORMANCE.md)。

即使不开启快速模式，声明工具但直接回答的流式请求也会更早交付正文。这组请求从代理收到正文到本机客户端读到正文的额外等待中位数由 254.9 毫秒降到 0.7 毫秒。

## 日常使用

保持运行窗口开启，按 Ctrl+C 停止。自动续期成功后无需重启；学校要求重新认证时，再运行 `npm run login`。

以下命令在项目目录的另一个终端中执行：

| 操作 | 命令 |
|---|---|
| 查看状态 | `npm run status` |
| 重新登录或更新密码 | `npm run login` |
| 手动续期一次 | `npm run once` |
| 清除本机凭据（先停止服务） | `node refresh-token.js logout` |

日志记录上游返回的有效 token 用量，有明细时附加图片和缓存计数；这些明细已包含在输入总量中，不重复累计。工具参数重试成功时，客户端收到的 `usage` 属于最终尝试，代理累计包含两次尝试的有效用量。最终失败或缺少用量时，累计可能少于实际消耗；未返回的用量保持未知，累计值在代理重启后归零。

首字从请求进入代理算起，直到收到首个有效输出。输出速度按首次有效输出至上游结束的时间计算，排除首字等待；数值受网络分块和缓冲影响，表示代理观察到的上游输出速度。首字等待小于 5 s 为绿，5 s 至不足 10 s 为黄，10 s 及以上为红。重定向默认输出纯文本，可用 `NO_COLOR=1` 或 `FORCE_COLOR=0` 关闭颜色。计时细节见下方排障参数。

凭据默认保存在 `~/.madmodel-proxy/`，与项目目录分开；`logout` 不撤销学校侧会话。服务默认仅监听本机且不校验 API Key，同机能访问端口的程序和用户均可调用。开启鉴权或供其他设备访问，见[局域网部署](docs/DEPLOY-LAN.md)；存储方式与数据流向见[安全说明](SECURITY.md)。

### 多协议端点（Claude Code / Codex）

上游只提供 OpenAI Chat Completions。代理内置协议转换，同一端口可接入三类客户端。

| 客户端 | 端点 | 协议 | 配置要点 |
|---|---|---|---|
| OpenAI 兼容客户端 | `POST /v1/chat/completions` | Chat Completions | 无需额外配置 |
| Claude Code | `POST /v1/messages` | Anthropic Messages | `ANTHROPIC_BASE_URL` 设为代理根地址，`ANTHROPIC_AUTH_TOKEN` 填 API Key |
| Codex | `POST /v1/responses` | OpenAI Responses | `model_providers.*.base_url` 设为 `/v1`，`wire_api = "responses"` |

三个端点共用凭据续期、上下文预算预检、思考字段归一和工具参数重试。支持流式与非流式、工具调用，用量与错误体按客户端协议返回。

| 端点 | 推理参数示例 |
|---|---|
| Chat Completions | `{"reasoning_effort":"high"}` |
| Messages | `{"thinking":{"type":"adaptive"},"output_config":{"effort":"high"}}` |
| Responses | `{"reasoning":{"effort":"high"}}` |

代理按[所选模型](#模型配置)处理推理参数。Messages 的 `thinking.type` 支持 `enabled`、`adaptive` 和 `disabled`，`disabled` 优先于 `output_config.effort`。Responses 的 `tool_choice` 支持 `auto`、`required`、`none` 和指定函数，例如 `{"type":"function","name":"get_weather"}`。

**Messages 和 Responses 只转换文本与工具调用，图片等非文本内容会被丢弃。** 需要读图时请使用 Chat Completions。两个转换端点都不显示思考内容，推理 token 仍计入输出用量。

### 校内 / 校外切换

在运行窗口输入 `campus` 切到校园网直连，输入 `offcampus` 切到 WebVPN，回车生效。切换会重启服务并保存选择，未完成的请求需重试。

Windows 也可运行 `.\start.cmd campus` / `.\start.cmd offcampus`。服务已运行时，这两个命令只保存选择，下次启动生效。

### 并发与限流

以下数据来自 2026-10-29 的单账号校园网直连测试。上游策略可能调整，详见[并发实测记录](docs/CONCURRENCY.md)。

| 模型 | 当时实测上限（路） | 建议客户端并发 |
|---|---:|---:|
| `DeepSeek-V4.1-Flash` | 3 | 1–2 |
| `qwen3.8-27b` | 4 | 2–3 |

`GLM-5.3-Flash` 的并发上限尚未实测，建议从单路请求开始。

同一账号在其他会话、客户端或网页中的未完成请求也应计入。收到并发 429 后，等待已有请求结束再重试；持续失败时逐步延长重试间隔。代理不会对此类错误自动排队或重试。

本地另有 64 路并发上限和默认 256 MiB 的请求体总量保护，超限同样返回 429；这些限制用于保护本机资源，不代表上游额度。

## 常见问题

| 现象 | 处理方式 |
|---|---|
| 连接被拒绝 | 运行 `npm run status`，确认代理已启动，客户端端口一致 |
| 端口被占用 | 检查是否已有代理运行；换端口时设置 `PROXY_PORT`，并同步修改客户端地址 |
| API Key 缺失或无效 | 开启鉴权后需填写服务端配置的密钥 |
| token 过期或 401 | 确认 watch 在运行，等待自动续期；持续失败时运行 `npm run login` |
| 模型不存在 | 重启代理并重新获取模型列表，更新客户端选择 |
| 无法添加图片或模型看不到图片 | 使用 Chat Completions，并在客户端开启对应模型的图片输入选项 |
| “服务器繁忙”或 429 | 降低并发并稍后重试；持续失败时用短对话和默认参数验证，见[并发与限流](#并发与限流) |
| 400，上下文超限 | 缩短对话、减少历史图片或降低输出上限 |
| 413 | 减少图片或缩短对话；本地请求体默认上限为 64 MiB，上游另有限制，具体见报错 |
| 很久才看到正文 | 开启流式输出，检查客户端推理档位。简单任务可用[快速模式](#快速模式)，长对话可对照[分段计时](docs/DIAGNOSTICS.md#请求计时) |
| 502、504 或回复中断 | 尝试缩短对话或切换网络；校外请使用 `offcampus` |
| `network-error` / `fetch failed` | 查看同条日志的失败阶段与底层错误码，含义见下方排障参数 |
| `stream-invalid-tool-call` | 丢弃失败调用后重试；结合 JSON 错误类别、结束原因与参数转发一致性排查 |
| 工具未执行 | 使用支持工具的模型，确认客户端提供并允许调用工具，检查是否等待执行确认 |

## 更新

先停止服务，提交或备份自己修改的项目文件，再执行 `git pull` 并重新启动。升级后在客户端重新获取模型列表。

ZIP 用户请解压到新目录，并重新创建桌面快捷方式。同一系统账户下通常可沿用默认凭据；自定义状态目录需继续使用原路径。版本检查只提示，不会自动更新文件。

## 高级配置

环境变量在启动前设置，修改后重启生效。以更换端口为例，客户端地址也需改为 `http://127.0.0.1:8081/v1`。

<details>
<summary>修改端口示例</summary>

PowerShell：

```powershell
$env:PROXY_PORT = "8081"
npm start
```

macOS / Linux：

```sh
PROXY_PORT=8081 npm start
```

</details>

| 变量 | 默认值 | 用途 |
|---|---|---|
| `PROXY_PORT` | `8080` | 本地端口 |
| `PROXY_UPSTREAM` | 按网络选择 | 完整上游 Chat Completions URL |
| `PROXY_BIND_HOST` | `127.0.0.1` | 监听地址；非回环地址必须配置密钥 |
| `PROXY_API_KEYS` | 未设置 | 逗号分隔的访问密钥 |
| `PROXY_BODY_LIMIT_MB` | `64` | 请求体上限，单位 MiB，包含图片数据 |
| `PROXY_BODY_BUDGET_MB` | `256` | 上传和处理中请求体的总量预算，单位 MiB，至少为单请求上限 |
| `PROXY_FAST_MODE` | 关闭 | `1` 启用[快速模式](#快速模式)，仅在客户端未指定推理偏好时生效 |
| `PROXY_NO_UPDATE_CHECK` | 未设置 | `1` 关闭启动时的版本检查 |
| `MADMODEL_STATE_DIR` | `~/.madmodel-proxy/` | 凭据与状态目录 |

`PROXY_UPSTREAM` 会接收对话和 Bearer token，仅配置可信服务。该变量在启动时优先于网络选择；运行窗口中的 `campus` / `offcampus` 可覆盖当前地址，下次启动仍以环境变量为准。

请求体总量按原始 JSON 字节计量，额度保留到请求处理结束，容量不足时返回 429。解析、转发和分词另有内存开销，该预算不代表进程内存上限。

<details>
<summary>超时、续期与排障参数</summary>

时间参数单位为毫秒，有效范围为 1～2147483647 的整数；非法值会在启动时报错。长对话冷启动可能数分钟后才出首字，实际等待还受客户端与上游连接限制。

| 变量 | 默认值 | 用途 |
|---|---|---|
| `PROXY_HEADER_MS` | `300000` | 等待上游响应头 |
| `PROXY_IDLE_MS` | `300000` | 等待上游数据，包含首帧等待 |
| `PROXY_STREAM_TOTAL_MS` | `1200000` | 收到响应头后的上游响应总时限；最终回复交付另受同值限制 |
| `PROXY_NONSTREAM_TOTAL_MS` | `600000` | 非流式聚合总超时，工具参数重试不重置计时 |
| `PROXY_TOOL_STREAM` | `incremental` | 工具参数实时转发；`buffered` 在完整校验后交付工具参数 |
| `PROXY_TOOL_RETRY` | 开启 | `0` 关闭仅剩 `{` 和 JSON 空白的工具参数单次重试及流式 SSE 首段暂存 |
| `PROXY_STRIP_TOOLS_FOR` | `DeepSeek-R1-W8A8` | 将匹配模型按普通聊天处理；显式空字符串关闭 |
| `PROXY_RETRY_WAIT_MS` | `30000` | WebVPN 登录重定向后等待新凭据 |
| `PROXY_REFRESH_AHEAD_MS` | `1800000` | 到期前多久开始续期 |
| `PROXY_NO_TOKEN_WAIT_MS` | `60000` | 无可用 token 且未配置凭据时的检查间隔 |
| `PROXY_MAX_SLEEP_MS` | `3600000` | 续期调度单次等待上限 |
| `PROXY_KEEPALIVE_MS` | `1500000` | WebVPN 保活间隔 |
| `PROXY_DEBUG_BUDGET` | 未设置 | `1` 对所有请求尝试完整分词，显示预算明细和输出上限调整 |
| `PROXY_DIAGNOSTICS` | 未设置 | `1` 开启详细计时、原始参数对照和有限的失败取证记录 |
| `DUMP_FAILED` | 未设置 | `1` 保存部分上游失败请求 |

`DUMP_FAILED` 会将完整对话保存到状态目录的 `last-failed-request.json`，排障后请关闭并删除文件。

**日志计时**。首字取首个非空思考、正文、工具名称或参数，角色、心跳和用量帧不计入。输出速度为上游 `completion_tokens ÷（收到 [DONE] 的时间 − 首次有效输出时间）`，思考 token 不重复相加，最终校验和缓冲发送不计入分母。非流式聚合和工具参数完整缓冲也使用这段上游时间；日志中的总耗时仍包含整个请求。

重试后的首字仍从原始客户端请求进入代理算起，直到最终尝试的首次有效输出；输出速度只计算最终尝试。上游返回完整 JSON 备用响应时，没有增量观察点，首字和输出速度均显示 `—`。

用量和首字有效且时间差大于零时显示速度，输出 token 为零时显示 `0.0 tok/s`；缺少用量或首字时显示 `单次输出 —`，零时间差显示 `单次输出 —（时长为0）`。短间隔可能产生较大数值，网络分块、缓冲和客户端背压都会影响结果；上游未发送思考增量时，计时也不覆盖此前的思考生成。

**阶段计时**。仅在设置 `PROXY_DIAGNOSTICS=1` 并重启后，成功日志附加阶段计时和上游响应 ID，用于排查延迟及对齐客户端记录。字段含义见[请求计时](docs/DIAGNOSTICS.md#请求计时)。

**网络诊断**。`request` 包含连接、上传和等待响应头，`response-body` 表示读取上游响应，`delivery` 表示向客户端交付。失败请求可开启故障取证查看提交状态。日志中的请求体大小不代表已上传字节数；HTTP 200 后仍可能发生流内错误，需同时查看错误码。

**工具诊断**。校验失败会记录 JSON 错误类别与位置、工具名称、参数字符数、片段数和上游结束原因。`length` 表示上游以长度限制收尾，需结合参数错误判断。实时模式下，“参数转发=一致”表示代理接收的参数与交给 HTTP 写入层的参数相同，不证明客户端已收到。触发工具参数重试时记录 `tool-arguments-retry`，最终成功日志标记 `工具参数重试=1`。新增诊断不保存参数正文、凭据或底层异常中的 URL。

**故障取证**。设置 `PROXY_DIAGNOSTICS=1` 并重启，可在内存中独立对照原始上游参数与代理聚合结果，并记录请求体提交、响应和交付阶段。失败尝试保存到 token 所在目录的 `failure-diagnostics.jsonl`，工具参数重试成功后仍保留首次失败记录。最多保留两份约 1 MiB，不保存参数正文、哈希、凭据或 URL。开启方法和结果含义见[故障取证](docs/DIAGNOSTICS.md)。

</details>

<details>
<summary>接口兼容说明</summary>

- **请求参数**。`max_completion_tokens` 转为 `max_tokens`。思考开启或模型没有已知关闭开关时，低于 512 的显式输出预算会提升到 512。仅保留单个候选回复，不传递 `logprobs` / `top_logprobs`。
- **R1 兼容规则**。旧版 R1 后端处理 `assistant.tool_calls` 历史时曾报错。代理默认移除 R1 的工具声明、选择参数和 assistant 的 `tool_calls` / `function_call`，保留消息正文、顺序、已有工具结果及其关联字段。即使指定函数或设置 `tool_choice: required`，匹配的请求也按普通聊天处理。
- **普通聊天模型规则**。`PROXY_STRIP_TOOLS_FOR` 为逗号分隔的规则列表，默认仅匹配 `DeepSeek-R1-W8A8`，显式空字符串关闭。精确名称和 `*` 通配不区分大小写；正则使用 `/regex/flags`，例如 `DeepSeek-*-W8A8,/R[0-9]{1,2}/i`，内部逗号不分隔规则。无效正则在启动时报错，不匹配的模型保留工具字段。
- **思考字段**。原生 `chat_template_kwargs` 优先于顶层思考参数。Qwen 的 `reasoning` 统一为 `reasoning_content`。
- **Qwen 缓存隔离**。`qwen3.8-27b` 每次上游请求使用新的 `cache_salt`，以缓解长对话多语言乱码。凭据重试也会更换，客户端提供的盐值会被替换。隔离缓存可能增加首字等待时间，其他模型的盐值原样转发。
- **响应交付**。常规请求向上游使用 SSE，非流式客户端由代理聚合；兼容上游返回完整 JSON 备用响应。默认实时转发流式正文、思考和原生工具参数。`finish_reason`、用量及 `[DONE]` 在上游正常结束、工具参数通过校验后交付。合法调用若标记为 `stop`，修正为 `tool_calls`；`length` 等其他结束原因保留。实时模式下，仅以 `[DONE]` 结束的合法工具调用补发 `tool_calls`。
- **流式首段暂存**。启用工具参数重试且请求声明 function 工具时，流式 SSE 中可提前交付的首段最多暂存 250 ms、8192 字节或 32 帧。从首个暂存数据帧起计时。可交付的非空白正文或 `{` 和 JSON 空白以外的参数字符一到，就按原顺序释放首段。只有思考、空白或孤立参数前缀时，仍在任一上限到达时释放。非流式聚合与 JSON 备用响应没有这项首段暂存。
- **工具参数重试**。默认开启，可用 `PROXY_TOOL_RETRY=0` 关闭重试及首段暂存。仅当上游完整结束、明确以 `stop` 或 `tool_calls` 收尾且尚未发送响应头时，才可能按原请求重新生成一次；流式 SSE 还要求首段暂存尚未释放。所有调用须对应请求中唯一声明的 function 工具，字段、ID 与结束状态无冲突；至少一个参数仅为 `{` 和 JSON 空白，其余参数均为合法 JSON 对象。流式、非流式和 JSON 备用响应采用相同的参数判定，每个客户端请求最多一次，认证重试不重置次数，非流式总时间预算也不因工具参数重试重置。客户端只收到最终尝试；代理不拼接或补全 JSON，不添加提示或执行工具。缺少 `[DONE]` 的 SSE、`length`、网络错误、字段错误以及带键名或键值的残缺参数均不触发重试。重试可能增加一次上游请求和 token 消耗，不能保证消除所有参数错误。
- **错误处理**。上游明确报告的上下文超限返回 400 和 `context_length_exceeded`。已开始发送 SSE 后，断流、超时或工具参数无效会以 `event: error` 和 OpenAI `error` 对象报错，不发送成功结束标记或 `[DONE]`。客户端需丢弃失败调用，不能执行工具或将失败参数带入后续对话。
- **编码完整性**。请求体、SSE 和成功的 JSON 响应遇到非法 UTF-8 时明确报错，避免静默替换字符改变正文或工具参数。请求 JSON 语法错误只报告类别与位置，不回显正文。
- **完整缓冲兼容模式**。设置 `PROXY_TOOL_STREAM=buffered` 并重启代理，可在完整校验后才交付工具参数，适用于需要完整校验后才接收工具参数的客户端。工具参数的完整缓冲不受 250 ms 限制，可提前交付的非空白正文立即释放首段，思考仍可能短暂等待；长参数仍可能触发客户端空闲超时。客户端仍须处理错误终态。实时模式会交付部分参数，代理无法撤回客户端已接收的数据。

</details>

## 更多

[更新记录](CHANGELOG.md) · [安全说明](SECURITY.md) · [贡献指南](CONTRIBUTING.md) · [MIT 许可证](LICENSE) · [第三方声明](THIRD-PARTY-NOTICES.md)

本项目为非官方客户端，学校服务或认证流程变化可能影响使用。
