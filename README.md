# dsh-ai-feed-reminder

一个通用的 DeepSeek Harness Host-only 插件：按一份**全局工作区名单**，给名单里的每个工作区各读自己的「给 AI 的待办」（feed）和**自己的工作区提示文件**，做成一条**可撤回的运行时提醒**，放进正在进行或之后新建的会话里，让模型在下一轮自然看到。

它只做提醒注入：**不注册工具、不拦截工具调用、不发网络请求、不执行命令、不写业务数据、不调用 `followup`/`steer`，也不唤醒空闲会话。** 安装包本身也不设定时器；只有模型本来就要组装下一步时，下面的文本回调才会被宿主调用。v1.2.1 起带一个官方设置页；v1.3.0 起设置页支持**多个工作区**，每个工作区单独指定 feed 来源、提示文件、优先级和开关。

本包针对 `0.3.0-rc.x` 宿主编写，`engines.dsh` 为 `^0.3.0-rc.2`（2026-12-18 实测宿主 `0.3.0-rc.4`）。

## 全局名单（唯一激活依据）

默认读：

```text
~/.dsh/ai-feed-reminder.json
```

即本机 `C:\Users\you\.dsh\ai-feed-reminder.json`。多工作区示例（每个工作区一份 feed 或提示文件，可留空）：

```json
{
  "global": {
    "enabled": true,
    "pollInterval": 300,
    "feedMethod": "mtime",
    "maxItems": 30,
    "maxChars": 6000,
    "maxTextChars": 4000,
    "maxFeedBytes": 1048576
  },
  "workspaces": [
    {
      "name": "示例工作区 · 提醒",
      "path": "D:\\work\\demo-workspace",
      "enabled": true,
      "inject": true,
      "priority": "high",
      "title": "工作区监督台",
      "feeds": ["workspace/workbench/ai-feed.json"],
      "prompt": {
        "path": "workspace/prompts/notes.md",
        "title": "核对建议的写法",
        "mode": "auto"
      }
    },
    {
      "name": "文档示例",
      "path": "D:\\work\\docs-workspace",
      "feeds": ["workspace/feeds/docs-feed.json"],
      "prompt": "D:\\notes\\writing-guide.md"
    }
  ]
}
```

位置覆盖（优先级从高到低）：

1. 环境变量 `DSH_AI_FEED_REMINDER_CONFIG`，值是名单 JSON 的绝对路径（测试用这个，推荐绝对路径）。
2. 插件行 config 的可选项 `allowlistFile`。
3. 默认 `~/.dsh/ai-feed-reminder.json`（`os.homedir() + .dsh`）。

### 名单 JSON 的规则

- 顶层必须是对象，含 `workspaces` 数组；`workspaces` 缺失、为空、类型不对，或文件不存在/读不出/坏 JSON，都等于**没有任何工作区被允许**（安全默认）。
- 兼容旧配置：**顶层直接写一个工作区**（`{ "path": "D:\\work\\demo-workspace", "feeds": [...], "title": ... }`，没有 `workspaces` 键）也能读，等同只有一项的名单；v1.x 的 `{ "workspaces": [ { "path", "feeds", "title", "enabled" } ] }` 照旧可用，缺的字段按默认值补齐。
- `workspaces` 每项可以是对象，也可以直接是绝对路径字符串 `"D:\\work\\demo-workspace"`；字符串简写等价于 `{ "path": "D:\\work\\demo-workspace" }`。
- `path` 必填，必须是绝对路径；相对路径项被忽略。
- 路径匹配使用 `path.resolve` 归一化后的**目录前缀**：cwd 等于工作区根或在其子目录中才算命中，必须有目录边界。`D:\work\demo-workspace2` 不会误匹配 `D:\work\demo-workspace`。Windows 上盘符和目录名按实际大小写不敏感的比较规则匹配。
- 多个条目都命中时，**最长（最具体）的路径前缀胜出**。若更具体的条目 `enabled: false`，它构成明确的子目录排除项，不会回退去用更宽的上层条目。两个条目长度相同（归一化后只有同一目录）时，`priority` 决定用哪一个。
- **不再使用工作区里的 `.dsh/wb-reminder.json` 作为开关。** 那个局部文件即使还在、内容还是 `enabled: true`，也不会让工作区获得提醒；本插件不读它，也不会改或删它。

### 工作区字段（每项都可以只写自己需要的）

| 字段 | 说明 |
| --- | --- |
| `name` | 显示名（设置页列表用）。缺省用 `title`。 |
| `path` | 必填，工作区根目录绝对路径。相对路径的 feed / 提示文件都从这里开始找。 |
| `enabled` | 可选，默认 `true`；只有显式 `false` 才停用这一项。 |
| `inject` | 可选，默认 `true`；`false` 表示保留配置但不把提醒放进会话。 |
| `priority` | 可选，`high` / `normal`（默认）/ `low`。目前用在「同一目录有两条配置时选哪条」与设置页显示；**它不会改变「最深路径胜出」这条规则**，一个会话只会命中一个工作区。 |
| `title` | 提醒里的小标题，默认 `工作区监督台`。 |
| `feeds` | feed 来源列表，默认 `["workspace/workbench/ai-feed.json"]`。相对工作区根 / 绝对路径 / `~` 都可以（见「feed 路径」））。空数组表示这个工作区不用 feed。 |
| `prompt` | **这个工作区自己的提示文件**，可空。字符串 `"workspace/prompts/notes.md"` 或对象 `{ "path", "title", "mode" }`；键名也接受 `promptFile`。 |
| `promptFile` | `prompt` 的别名。 |

### feed 路径 / 提示文件路径

三类写法都行，按配置里显式写出的路径读取：

1. 绝对路径，例如 `D:\reports\ai-feed.json`、`D:\notes\how.md`，可放在任意位置，不必在工作区内；
2. 相对工作区根的路径，例如 `workspace/workbench/ai-feed.json`；
3. `~` 与 `~/…`、`~\…`，按 DSH 进程的 home 目录展开。

任意路径是**配置里显式授权**读取该文件，不等于插件可以浏览文件系统。

## 每工作区提示文件

- 这个工作区的 **feed 条目**和**提示文件内容**拼进同一条 `【工作区提醒】`：feed 在前，提示文件排在后面，用自己的小标题（`prompt.title`，缺省用工作区 `title`）。
- 提示文件和 feed 用同一套读法：`dsh-ai-feed/v1` 按条目渲染，其它文本整段带入（同样脱敏、同样受 `maxTextChars` 限制）。`mode` 可强制 `structured` / `text`。
- **缺文件、空文件、超大文件都只是跳过并记日志**，不会让整条提醒失败，也不影响 feed 和其它工作区。日志默认走 `ctx.logger.warn`，同一条消息只记一次；宿主没有 logger（如 headless CLI）时写一行到 stderr。
- **长 feed 不会把提示文件挤掉**：字数/条数超限时先丢 feed 条目，提示文件块保留，末尾仍写明「另有 N 条未显示」。

## 全局设置（`global`）

```json
{
  "enabled": true,
  "pollInterval": 300,
  "feedMethod": "mtime",
  "maxItems": 30,
  "maxChars": 6000,
  "maxTextChars": 4000,
  "maxFeedBytes": 1048576
}
```

- `enabled: false` 是**总开关**：关掉后所有工作区都不注册上下文、不注入任何提醒；配置保留。
- `pollInterval`（秒，1–86400，默认 300）与 `feedMethod`（`mtime` 默认 / `poll` / `both`）**只是记下来给设置页用**。本插件不设定时器：每次模型要组装提示时才检查一次，文件按 `mtimeMs + size` 缓存，没变就不重读。
- `maxItems`（1–200，默认 30）、`maxChars`（200–100000，默认 6000）、`maxTextChars`（200–100000，默认 4000）、`maxFeedBytes`（1024–16777216，默认 1 MiB）是可选覆盖项；不写就用插件 config 的值 / 内置默认值。
- 无效数值在运行时被忽略（回落默认）；在设置页里会报错并阻止保存。

## 设置页（v1.3.0 多工作区版）

入口：在 DSH 里打开 **设置 → AI 工作区提醒**（官方 `settings.section` 侧栏栏目；也在 **插件 → dsh-ai-feed-reminder → 页面** 的 bundle 配置区出现）。使用 `settings.section`、`settings.section.icon`、`plugins.bundle.config` 三个官方客户端 slot；用 `webServer` 可选服务提供一个本机 JSON 接口，通过 `webserver/index-inject` 注入带一次性 token 的地址，不读取其它插件 DOM，不改 profile 的 `cordis.patch.yml`。

页面结构：

- **全局设置卡片**：总开关、检查间隔（秒）、什么时候去读文件、每轮最多说几条 / 提醒总字数上限 / 单个文件最大字节 / 纯文本每份最多字数（留空 = 用默认值）。
- **工作区列表**：每张卡片显示名称、根目录、状态徽标（会提醒 / 已停用 / 不注入 / 总开关关着）、优先级、feed 来源与提示文件路径及预览（「N 条 / 首条标题」或具体错误）。卡片上有启停开关、**编辑**、**删除**（删除先弹确认）。
- **添加 / 编辑工作区**弹窗：名称、根目录（绝对路径）、feed 列表（可多条，各自可选读法）、提示文件路径 + 小标题 + 读法、优先级、提醒小标题、启用、注入。
- **工具条**：＋ 添加工作区、重新读一遍（有未保存修改时先确认）。
- **保存**：先在内存校验（含每条 feed 与提示文件的路径/可读性、`dsh-ai-feed/v1` 结构、`global` 数值范围），通过后写同目录临时文件、`fsync`、原子 `rename` 覆盖目标；校验失败**不写文件**。另有**先检查一遍**（只校验 + 刷新预览，不落盘）。
- 校验失败的原因集中在页面顶部（每行一条），不阻塞其它工作区；禁用项跳过文件检查。

保存后的名单按 `mtimeMs + size` 缓存，下一次模型提示组装读到新名单。已有会话若创建时不在名单里，不会因设置页新增该工作区而自动注册上下文（页面底部也写明这个限制）；需要新建会话或重载插件。设置页与配置接口全部包在容错分支里，Web 服务缺失时设置 API 不挂载，**提醒注册照旧工作**。

### 动态变化

- 名单按 `mtimeMs + size` 缓存；文件变化才重读。缺失/坏 JSON/超长（超过 256 KiB）都按空名单处理。
- 新 agent 创建时（`agent/created`，以及插件激活时对 `agents.list()` 的回填）按当时的名单判定。名单里没有的工作区**完全不注册上下文**。
- 已获准的 agent 每次 `text()` 被宿主评估时都会重新检查 cwd 和名单：名单改成空、把该工作区移除、置 `enabled: false` / `inject: false`、把 `global.enabled` 设为 `false`、移动 cwd、改 feeds/title/prompt，下一次提示组装就会得到空串或新文字。移除后重新加回，同一已注册 agent 会再次看到提醒。
- 如果某个 agent 在创建时不在名单里，后来才被加入名单，它不会自动获得已注册的文本回调；需要新建 agent/会话或重载插件才生效。本插件不为了扫描这个变化而加定时器或用 `followup` 唤醒会话。

## Feed 格式

**提示文件可以是任意文本/JSON 文件。** 外部工作台生成的 `dsh-ai-feed/v1` JSON 会自动按条目渲染；其它文件（`.md` / `.txt` / 任意结构 `.json` / `.yaml` 等）整段当提醒。

### 格式自动识别（`mode: auto`，默认）

- 文件是合法 JSON 且顶层 `schema === "dsh-ai-feed/v1"` 且 `items` 是数组：按结构化条目渲染，标题用工作区设置的 `title`（缺省「工作区监督台」）。
- 否则任何可读文本文件都按**纯文本整段**注入：文件内容（先脱敏）原样放进 `【工作区提醒】`，小标题用该条 feed 的 `title`，没有则用工作区 `title`，再没有则用文件名。多个文件按文件分组拼到同一段提醒里。
- 空文件、超过字节上限（默认 1 MiB）、不可读文件会跳过并记日志，不影响其它 feed。

### 结构化模式（`dsh-ai-feed/v1`）

```json
{
  "schema": "dsh-ai-feed/v1",
  "generated_at": "2026-12-17T00:00:00.000Z",
  "workspace": "...",
  "items": [
    {
      "id": "item-1",
      "severity": "error",
      "title": "示例待办事项",
      "detail": "示例任务返回非零退出码",
      "suggested_action": "重试示例任务并查看日志"
    }
  ]
}
```

- `items` 中每个对象取 `title`、`detail`、`suggested_action`、`severity`。三者都为空的项忽略；`severity` 仅识别 `error` / `warning` / `info`，显示 `[错误]` / `[警告]` / `[提示]`。
- 文本转成单行（连续空白压成一个空格），控制字符变空格。
- 插件不使用 `generated_at`、`workspace`、`id`、`kind`、`source` 渲染。

### 纯文本模式（任意文件）

- 每个文件最多 `maxTextChars`（默认 4000）个 UTF-16 代码单元，超过截断并加「…已截断」。
- 注入前对整段文本做与结构化模式相同的脱敏（`[已隐去敏感信息]`）。
- 换行保留（按文件分组）；不改写原意。

### 单条 feed / 提示文件配置

`feeds[]` 与 `prompt` 每项都可以是字符串路径，也可以是对象：

```json
{
  "path": "D:\\notes\\example.md",
  "title": "示例笔记",
  "mode": "auto"
}
```

- `path`：任意路径（绝对 / 相对工作区 / `~`）。
- `title`：可选，纯文本提醒的小标题；缺省用工作区 title，再缺省用文件名。
- `mode`：可选，`auto`（默认，自动识别）、`structured`（强制 ai-feed 结构化，非该格式跳过）、`text`（强制整段纯文本）。

### 长度与脱敏

- 结构化条目默认最多 30 项（`maxItems`），整段最长 6000（`maxChars`）；纯文本每文件最多 4000（`maxTextChars`）。
- 脱敏是 best-effort：覆盖常见 token / 私钥 / 密码赋值等，不是通用秘密扫描器；feed 产出方仍应避免把密钥写进文件。

## 注入什么

满足条件时，插件在该 agent 自己的 scope 上通过 `systemPrompt.context()` 注册一个名为 `dsh-ai-feed-reminder:workspace-feed` 的动态上下文（`interpolate: false`，默认 order `1000`）。宿主把它作为 user-role 的 runtime-context 快照；没有模型可见的 system-prompt 段落被改写。

一个工作区有一份 feed 文件和一个提示文件时（2 项：1 条 feed 条目 + 1 个提示文件块），注入文本形如：

```text
【工作区提醒】有 2 件需要处理：

〔示例工作区〕
1. [警告] 示例待办事项
   详情：示例工作区待办详情
   建议：示例工作区建议
2. 〔示例写法〕
示例提示文件内容：先核对事实，再给结论；涉及费用或删除的操作先征得用户确认。

请查看以上提醒；能直接处理的按建议处理，涉及付费、删除或对外发送等操作先征得用户确认。
```

边界行为：

- **名单外零注册**：cwd 不在任何启用名单项下，或名单为空/缺失/损坏，或 `global.enabled: false` 时，不调用 `systemPrompt.context()`，该 agent 不产生任何提醒文本。即使那个工作区自己放了 `.dsh/wb-reminder.json`（旧的局部开关），也不会激活。
- **没有事项不注入**：所有 feed 都缺失、为空文件或超过字节上限（且没有提示文件内容）时，`text()` 返回空串；非 schema 文本会作为纯文本提醒注入，不再被当作「无效」跳过。
- **按 mtime 缓存**：每个 feed / 提示文件的 `mtimeMs` 和 `size` 相同就直接复用上次解析结果；变化了才重读。同一内容会得到完全相同的字符串，宿主只在文本内容变化时追加一条上下文更新。缓存只在内存里，不落盘。
- **文件缺失或坏掉不会抛错**：统计、读文件、JSON 解析全都在容错分支里；坏文件就是没有可显示的事项，跳过原因会记日志（每条只记一次）。
- **限制长度**：默认最多显示 30 项（`maxItems`），整段最长 6000 个 UTF-16 代码单元（`maxChars`）。超限时显示前面的项，并追加「另有 N 条未显示（提醒内容已截断）。」；提示文件块优先保留，先丢 feed 条目；极端情况下直接截断再加「（已截断）」。总数仍显示在标题里，不会假装只存在已显示的那些。
- **敏感串过滤**：注入前对标题、详情、建议和 workspace 标题做一次 best-effort 遮盖，替换为 `[已隐去敏感信息]`。当前覆盖 `sk-...`、`sk_live_...`、GitHub/Slack/AWS/Google token、JWT、`Bearer ...`、URL 内嵌密码、常见 `api_key` / `token` / `password` / `authorization` 赋值（含 JSON 引号写法），以及「密钥/密码/口令/令牌」标签。**这是针对明显凭据格式的防线，不是通用秘密扫描器**：自定义格式或普通业务文本里的敏感内容仍可能漏过，feed 产出方仍应避免把密钥写进报告。

## 插件配置

`cordis.patch.yml` 里已经插入默认行：

```yaml
- insert:
    - id: dsh-ai-feed-reminder
      name: dsh-ai-feed-reminder
      config: {}
```

需要调整时，可在 profile 的 `cordis.patch.yml` 覆盖该行（配置是整块替换）：

```yaml
- id: dsh-ai-feed-reminder
  name: dsh-ai-feed-reminder
  config:
    allowlistFile: "C:/Users/you/.dsh/ai-feed-reminder.json"  # 可选，环境变量优先
    maxChars: 6000                 # 200..100000
    maxItems: 30                   # 1..200
    maxTextChars: 4000             # 200..100000
    maxFeedBytes: 1048576          # 1024..16777216
    order: 1000                    # 运行时上下文排序位置
```

无效数值会回落到默认值。`allowlistFile` 只指定全局名单 JSON 的位置，不是某个工作区的 feed 路径；不配置时用 `~/.dsh/ai-feed-reminder.json`。名单里的 `global.maxItems` 等若写了，会覆盖这里的对应数字（`order` 只在插件 config 里）。**工作区局部 `.dsh/wb-reminder.json` 不再是配置入口**。

## 安装与生效

这是一个普通 bundle 包，靠 `package.json` 的 `dsh.bundle.patch` 指向本包自己的 `cordis.patch.yml`。安装到 profile 时需要：

1. 包在 profile 的 `node_modules/dsh-ai-feed-reminder` 里可解析；
2. profile 的 `package.json` 有对应依赖；
3. `dsh.profile.bundles` 含 `dsh-ai-feed-reminder`（或者由宿主插件管理器以等效方式启用）。

推荐由 DSH 的 Plugins > Add plugin 或 `plugin_manager` 的 `install_bundle` 完成安装。安装器/当前宿主什么时候重新组合配置由 DSH 决定：**插件本身不会重启宿主、不会主动加载自己，也不会调用 `agent.followup()` / `steer()` 去唤醒会话。** 若当前进程尚未加载本插件，需要重启 DSH（或由宿主完成一次 profile 重组）之后才会生效；何时重启由用户/协调者决定。实测一些 DSH 宿主会检测 profile 变化并 HMR 热加载本插件，但这不是插件保证的行为；没有 HMR 时仍需重启。桌面版 DSH 没有常驻刷新按钮：**关掉整个 DSH 窗口再重新打开**即可。

插件激活时会先回填 `agents.list()` 里已经存在的 agent，再监听之后的 `agent/created`，并在 `agent/disposed` 或插件卸载时回收 scope。已有 agent 的回填只安装上下文注册，不会主动向会话投递消息。

## 明确限制

- **只提醒，不执行**：不消费、不修改、不“完成”任何 feed 条目，也不保存处理状态。待办是否处理由拿到提醒的模型/用户决定。
- **非实时唤醒**：提醒只在下一次提示组装时进入模型上下文。空闲会话不会因此变忙；模型不再发请求时，工作台更新也不会自己触发一轮对话。
- **不执行命令**：`feed` 只能是文件路径（绝对 / 相对工作区 / `~`）。UI 原型里的「命令输出」这一轮没有实现——插件不会 shell 出去跑任何程序；需要命令产出的内容请先由工作台写进文件。
- **提醒数据不做持久化**：插件不为提醒另建数据库；宿主负责把 runtime-context 快照记入会话日志。插件重启后缓存重建。名单文件例外——它由设置页显式原子保存到 `~/.dsh/ai-feed-reminder.json`，不是运行期自动写入。
- **任意文本/JSON**：任何可读文本文件都能当提醒；只有 `dsh-ai-feed/v1` 会按条目渲染，其它整段注入；不支持一个 feed 里嵌套多份文档。
- **一个会话只命中一个工作区**：按「最深路径前缀胜出」选一条配置；`priority` 只在同一目录有两条配置时决定用哪条，不会把多个工作区拼在一起。
- **新建时判定**：名单外已有的 agent 不会因名单后来加入而自动注册上下文；名单内已有 agent 的文本会按名单改动重算。之后改 cwd 也仅对已注册 agent 重算，不会凭空给未注册 agent 新增上下文。
- 旧 `.dsh/wb-reminder.json` 不再作为开关，文件保留或删除由工作区所有者决定；本插件不读它。

