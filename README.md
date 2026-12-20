# 黑猪ai提醒（`dsh-blackpig-ai-feed-reminder`）

> **免责声明（请先看）**
>
> 这是我这个爱好者给自己做的小工具，并非官方插件。提醒可能漏报、误报，重要的事请自己核实，别只靠它。使用前请备份配置，别把密码、密钥等敏感信息放进提醒文件。是否使用由你决定，使用风险由你自行承担。

`黑猪ai提醒` 是一个通用的 DeepSeek Harness（DSH）Host-only 提醒插件：按一份**全局工作区名单**，给名单里的每个工作区读取它自己的「给 AI 的待办」（feed）和可选的**工作区提示文件**，在下一次自然组装提示词时，作为一条**只读、可撤回的运行时上下文**带给模型。它不注册工具、不拦截工具调用、不发网络请求、不执行命令、不写业务数据、不调用 `followup`/`steer`，也不唤醒空闲会话。

本包的主要能力：

- **多工作区名单**：一份 `~/.dsh/ai-feed-reminder.json` 管所有工作区；每个工作区可单独配置 feed 来源、提示文件、标题、优先级、启停和注入开关。
- **每个工作区可选提醒范围**：`sessionScope: "all"`（默认，兼容旧名单）覆盖该工作区所有普通会话；`sessionScope: "selected"` 只提醒 `sessionIds` 里精确列出的会话，可多选。空选择或未知范围不会放宽到全部会话。
- **动态重新判定**：开关关闭时创建的会话、后来才加入名单的工作区、后来才勾选或取消勾选的会话，都在该会话**下一次自然组装**时按最新名单重新判断，不需要新建会话或重载插件；也不会补发或唤醒。
- **设置页**：DSH 设置里的 **黑猪ai提醒** 页面可以新增、编辑、启停、删除工作区，按工作区读取可选会话（显示标题 + 短 ID），支持搜索和手动完整会话 ID 兜底。
- **只读上下文**：不读会话正文；会话列表只使用宿主 `sessionQuery` 的会话头和折叠标题元数据。明显凭据会被遮盖，文本受大小上限约束。

本包版本号为 `1.3.1`。npm 上同一个版本号发布后不可重发、不可覆盖，所以每次发版都先升 `version`，再新建 annotated tag 和 GitHub Release，最后 `npm publish`。包针对 `0.3.0-rc.x` 宿主编写，`engines.dsh` 为 `^0.3.0-rc.2`（2026-12-18 实测宿主 `0.3.0-rc.4`）。

仓库目标地址（由原仓库 `tianmingtianming/dsh-ai-feed-reminder` 更名保留历史，目标名精确为 `tianmingtianming/dsh-blackpig-ai-feed-reminder`）：

```text
https://github.com/tianmingtianming/dsh-blackpig-ai-feed-reminder
```

## 更名与旧包兼容

- **显示名**：全中文「黑猪ai提醒」；用于设置页、插件页标题、`locale` 与仓库说明。
- **新包名**：`dsh-blackpig-ai-feed-reminder`。profile 的 `dependencies`、`dsh.profile.bundles` 和 `node_modules` 目录都使用新包名。
- **保留旧运行标识**：Cordis 插件条目 `id` 与导出插件名仍是 `dsh-ai-feed-reminder`；运行时上下文名仍是 `dsh-ai-feed-reminder:workspace-feed`；设置接口路由 `dsh-ai-feed-reminder/settings`、token 请求头、页面注入的全局变量名都保持原样。这样升级后仍是同一个插件实例，不会在 Cordis 里多注册一份。
- **旧配置路径与字段不变**：默认名单仍是 `~/.dsh/ai-feed-reminder.json`（不是新包名的新文件）；环境变量仍是 `DSH_AI_FEED_REMINDER_CONFIG`；插件配置键仍是 `allowlistFile`。旧名单缺少 `sessionScope` 时按 `"all"` 处理，不会丢配置，也不会另起空名单。
- **禁止并行安装两份**：不要把旧包 `dsh-ai-feed-reminder` 和新包 `dsh-blackpig-ai-feed-reminder` 同时留在 profile 的依赖和 bundle 列表里。否则旧、新两份插件都会注册同一个上下文名，可能重复注入或注册冲突。升级时必须先移除旧包，再安装新包，并核对三处（`dependencies`、`bundles`、`node_modules`）只有新包。

## 全局名单（唯一激活依据）

默认读取：

```text
~/.dsh/ai-feed-reminder.json
```

即本机 `C:\Users\you\.dsh\ai-feed-reminder.json`。多工作区示例（第二个工作区演示「仅指定会话」）：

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
      "name": "只提醒某个会话的示例",
      "path": "D:\\work\\docs-workspace",
      "feeds": ["workspace/feeds/docs-feed.json"],
      "prompt": "D:\\notes\\writing-guide.md",
      "sessionScope": "selected",
      "sessionIds": ["session-0123abcd-0000-0000-0000-000000000000"]
    }
  ]
}
```

位置覆盖（优先级从高到低）：

1. 环境变量 `DSH_AI_FEED_REMINDER_CONFIG`，值是名单 JSON 的绝对路径。
2. 插件行 config 的可选项 `allowlistFile`。
3. 默认 `~/.dsh/ai-feed-reminder.json`（`os.homedir() + .dsh`）。

更名不会改变上述路径或变量名。设置页只读取名单，不会在打开或重载时自动改写文件；只有明确点「保存」并通过校验才会原子写回原路径。

### 名单 JSON 的规则

- 顶层必须是对象，含 `workspaces` 数组；`workspaces` 缺失、为空、类型不对，或文件不存在/读不出/坏 JSON，都等于**没有任何工作区被允许**（安全默认）。
- 兼容旧配置：**顶层直接写一个工作区**（`{ "path": "D:\\work\\demo-workspace", "feeds": [...], "title": ... }`，没有 `workspaces` 键）也能读，等同只有一项的名单；v1.x 的 `{ "workspaces": [ { "path", "feeds", "title", "enabled" } ] }` 照旧可用，缺的字段按默认值补齐。
- `workspaces` 每项可以是对象，也可以直接是绝对路径字符串 `"D:\\work\\demo-workspace"`；字符串简写等价于 `{ "path": "D:\\work\\demo-workspace" }`，会话范围默认 `all`。
- `path` 必填，必须是绝对路径；相对路径项被忽略。
- 路径匹配使用 `path.resolve` 归一化后的**目录前缀**：cwd 等于工作区根或在其子目录中才算命中，必须有目录边界。`D:\work\demo-workspace2` 不会误匹配 `D:\work\demo-workspace`。Windows 上盘符和目录名按实际大小写不敏感的比较规则匹配。
- 多个条目都命中时，**最长（最具体）的路径前缀胜出**。若更具体的条目 `enabled: false`，它构成明确的子目录排除项，不会回退去用更宽的上层条目。两个条目长度相同（归一化后只有同一目录）时，`priority` 决定用哪一个。
- **不再使用工作区里的 `.dsh/wb-reminder.json` 作为开关。** 那个局部文件即使还在、内容还是 `enabled: true`，也不会让工作区获得提醒；本插件不读它，也不会改或删它。

### 工作区字段（每项都可以只写自己需要的）

| 字段 | 说明 |
| --- | --- |
| `name` | 显示名（设置页列表用）。缺省用 `title`。 |
| `path` | 必填，工作区根目录绝对路径。相对路径的 feed / 提示文件都从这里开始找。 |
| `enabled` | 可选，默认 `true`；只有显式 `false` 才停用这一项。优先于会话勾选。 |
| `inject` | 可选，默认 `true`；`false` 表示保留配置但不把提醒放进会话。优先于会话勾选。 |
| `priority` | 可选，`high` / `normal`（默认）/ `low`。目前用在「同一目录有两条配置时选哪条」与设置页显示；**它不会改变「最深路径胜出」这条规则**，一个会话只会命中一个工作区。 |
| `title` | 提醒里的小标题，默认 `工作区监督台`。 |
| `feeds` | feed 来源列表，默认 `["workspace/workbench/ai-feed.json"]`。相对工作区根 / 绝对路径 / `~` 都可以（见「feed 路径」）。空数组表示这个工作区不用 feed。 |
| `prompt` | **这个工作区自己的提示文件**，可空。字符串 `"workspace/prompts/notes.md"` 或对象 `{ "path", "title", "mode" }`；键名也接受 `promptFile`。 |
| `promptFile` | `prompt` 的别名。 |
| `sessionScope` | 可选，`all`（默认，旧名单缺省即按它处理）或 `selected`（仅指定会话）。其他未知值一律按 `selected` 的失败关闭方式处理，绝不当作 `all`。 |
| `sessionIds` | `sessionScope: "selected"` 时要提醒的会话 ID 列表（字符串，精确匹配，可多个）。空数组、非数组或只写了不存在的 ID 都**不会匹配任何会话**，不会放宽到全部会话。 |

### 会话范围与动态生效

- **工作区 + 会话双匹配**：先按工作区路径选中最具体的一条，再检查这条的 `enabled` / `inject`、全局开关和会话范围；两个条件都通过才注入，不会拿同一路径的另一条配置或更宽的上层条目兜底。
- **全局开关和分区开关优先**：`global.enabled: false` 时所有会话静默；某工作区 `enabled: false` 或 `inject: false` 时即使它的会话在 `sessionIds` 里也不发。
- **仅指定会话**：只按宿主 `SessionHeader.id` 完整字符串精确匹配。设置页勾选、搜索、手动输入都只是编辑这个完整 ID；未知 ID、空选择、拼写错误不会匹配任何会话。设置页显示的「短 ID」只用于辨认，不参与匹配。
- **子代理不串发**：`origin: "subagent"` 或 `delegationDepth > 0` 的子代理会话永不注入，即使它在同一工作区、`all` 模式，甚至其 ID 被手动写进 `sessionIds`。`all` 指该工作区下所有普通用户会话。
- **动态重新判定**：插件只注册一个根作用域的 `systemPrompt.context()` 动态提供者；每次宿主自然组装提示词时，它重新读取当前名单和当前会话头，并重新判断全局开关、工作区开关、会话范围及 feed/提示文件。关闭时创建的会话、后加名单的会话、后被勾选/取消勾选的会话都在下一次自然组装生效，无需重启、重载或新会话。
- **不唤醒、不补历史**：插件不设定时器、不主动向会话发消息、不调用 `followup`/`steer`；空闲会话不会因此启动。下一次真正要请求模型时，最新的上下文快照里最多只有本插件的一条提醒；宿主可能把以往轮次的快照当作历史消息保留，那是历史，不会再次激活或重复注册。取消后下一次快照不再包含提醒。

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

- `enabled: false` 是**总开关**：关掉后所有工作区、所有会话都不注入任何提醒；配置保留。再次打开后，同一个会话在下一次自然组装即可恢复收到最新提醒，不需要新建会话。
- `pollInterval`（秒，1–86400，默认 300）与 `feedMethod`（`mtime` 默认 / `poll` / `both`）**只是记下来给设置页用**。本插件不设定时器：每次模型要组装提示时才检查一次，文件按 `mtimeMs + size` 缓存，没变就不重读。
- `maxItems`（1–200，默认 30）、`maxChars`（200–100000，默认 6000）、`maxTextChars`（200–100000，默认 4000）、`maxFeedBytes`（1024–16777216，默认 1 MiB）是可选覆盖项；不写就用插件 config 的值 / 内置默认值。
- 无效数值在运行时被忽略（回落默认）；在设置页里会报错并阻止保存。

## 设置页（黑猪ai提醒）

入口：在 DSH 里打开 **设置 → 黑猪ai提醒**（官方 `settings.section` 侧栏栏目；也在 **插件 → dsh-blackpig-ai-feed-reminder → 页面** 的 bundle 配置区出现）。使用 `settings.section`、`settings.section.icon`、`plugins.bundle.config` 三个官方客户端 slot；用 `webServer` 可选服务提供一个本机 JSON 接口，通过 `webserver/index-inject` 注入带一次性 token 的地址，不读取其它插件 DOM，不改 profile 的 `cordis.patch.yml`。`plugins.bundle.config` 的键跟随新包名。

页面结构：

- **全局设置卡片**：总开关、检查间隔（秒）、什么时候去读文件、每轮最多说几条 / 提醒总字数上限 / 单个文件最大字节 / 纯文本每份最多字数（留空 = 用默认值）。
- **工作区列表**：每张卡片显示名称、根目录、状态徽标（会提醒 / 已停用 / 不注入 / 总开关关着）、优先级、提醒范围徽标（全部会话 / 仅指定 N 个会话 / 仅指定 0 个会话（不提醒））、feed 来源与提示文件路径及预览。卡片上有启停开关、**编辑**、**删除**（删除先弹确认）。
- **添加 / 编辑工作区**弹窗：名称、根目录（绝对路径）、feed 列表（可多条，各自可选读法）、提示文件路径 + 小标题 + 读法、优先级、提醒小标题、**提醒范围**、启用、注入。
- **提醒范围控件**：
  - 单选「全部会话（默认，和旧名单一样）」或「仅指定会话」。
  - 选「仅指定会话」后，按当前工作区路径列出可勾选会话，每行显示**宿主会话标题 + 短 ID**（例如 `项目讨论 · 发布检查` + `1a2b3c4d`，只是示意）；可搜索标题或短 ID，可多选、取消勾选。
  - 「清空已选会话」一键清空；已选 0 个时明确提示这个工作区不会给任何会话发提醒。
  - 「手动填写完整会话 ID」输入框 + 「添加完整会话 ID」按钮，用于列表不可用或会话不在列表时的精确兜底。已选但不在当前列表的 ID 会显示为可移除的标记；填错不会放宽到全部会话。
  - 列表数据只来自宿主 `sessionQuery.listSessions()` 的会话头（ID、cwd、origin、delegationDepth、createdAt）和 `readTitleSnapshots()` 的折叠标题；**不调用 `readSession`、`listEvents`、`readSurface` 等正文读取接口**。
- **工具条**：＋ 添加工作区、重新读一遍（有未保存修改时先确认）。
- **保存**：先在内存校验（含每条 feed 与提示文件的路径/可读性、`dsh-ai-feed/v1` 结构、`global` 数值范围、会话范围归一化），通过后写同目录临时文件、`fsync`、原子 `rename` 覆盖目标；校验失败**不写文件**。另有**先检查一遍**（只校验 + 刷新预览，不落盘）。
- 校验失败的原因集中在页面顶部（每行一条），不阻塞其它工作区；禁用项跳过文件检查。选了「仅指定会话」但未选任何会话会给出警告，允许保存但运行时不会发提醒。

保存后的名单按 `mtimeMs + size` 缓存，下一次模型提示组装就会读到新名单并重新判断所有会话。设置页与配置接口全部包在容错分支里，Web 服务或 `sessionQuery` 缺失时设置 API 对应能力降级（会话列表显示不可用，仍可手动填写完整 ID），**提醒注册照旧工作**。

### 动态变化

- 名单按 `mtimeMs + size` 缓存；文件变化才重读。缺失/坏 JSON/超长（超过 256 KiB）都按空名单处理。
- 插件激活时只注册**一个**根作用域上下文提供者，不按 `agent/created` 为每个 agent 单独注册，也不在名单为空时跳过注册。每次自然组装时由提供者按当前会话重新判断。
- 已获准的会话每次 `text()` 被宿主评估时都会重新检查 cwd、会话头和名单：名单改成空、移除该工作区、置 `enabled: false` / `inject: false`、把 `global.enabled` 设为 `false`、移动 cwd、改 feeds/title/prompt、把该会话取消勾选或把范围改回全部，下一次提示组装就会得到空串或新文字。移除后重新加回，同一已注册会话会再次看到提醒。
- 创建时未获准、后来才加入名单或后来才被勾选的会话，因为根提供者本来就对所有会话可见，也会在下一次自然组装直接生效，不需要新建会话或重载插件。
- 插件不为扫描变化而加定时器，不用 `followup`/`steer` 唤醒空闲会话；不会补历史轮次。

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

满足条件时，插件通过一个根作用域的 `systemPrompt.context()` 动态提供者，以原运行时名称 `dsh-ai-feed-reminder:workspace-feed`（`interpolate: false`，默认 order `1000`）贡献文本；对不允许的会话/全局关闭时返回空串，宿主不会把它并入当前快照。宿主把它作为 user-role 的 runtime-context 快照；没有模型可见的 system-prompt 段落被改写。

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

- **名单外不注入**：cwd 不在任何启用名单项下、名单为空/缺失/损坏、`global.enabled: false`、工作区禁用或不注入、会话不在所选列表、或子代理会话时，提供者返回空串，该会话不产生任何提醒文本。即使那个工作区自己放了 `.dsh/wb-reminder.json`（旧的局部开关），也不会激活。
- **没有事项不注入**：所有 feed 都缺失、为空文件或超过字节上限（且没有提示文件内容）时，`text()` 返回空串；非 schema 文本会作为纯文本提醒注入，不再被当作「无效」跳过。
- **按 mtime 缓存**：每个 feed / 提示文件的 `mtimeMs` 和 `size` 相同就直接复用上次解析结果；变化了才重读。同一内容会得到完全相同的字符串，宿主只在文本内容变化时追加一条上下文更新。缓存只在内存里，不落盘。
- **文件缺失或坏掉不会抛错**：统计、读文件、JSON 解析全都在容错分支里；坏文件就是没有可显示的事项，跳过原因会记日志（每条只记一次）。
- **限制长度**：默认最多显示 30 项（`maxItems`），整段最长 6000 个 UTF-16 代码单元（`maxChars`）。超限时显示前面的项，并追加「另有 N 条未显示（提醒内容已截断）。」；提示文件块优先保留，先丢 feed 条目；极端情况下直接截断再加「（已截断）」。总数仍显示在标题里，不会假装只存在已显示的那些。
- **敏感串过滤**：注入前对标题、详情、建议和 workspace 标题做一次 best-effort 遮盖，替换为 `[已隐去敏感信息]`。当前覆盖 `sk-...`、`sk_live_...`、GitHub/Slack/AWS/Google token、JWT、`Bearer ...`、URL 内嵌密码、常见 `api_key` / `token` / `password` / `authorization` 赋值（含 JSON 引号写法），以及「密钥/密码/口令/令牌」标签。**这是针对明显凭据格式的防线，不是通用秘密扫描器**：自定义格式或普通业务文本里的敏感内容仍可能漏过，feed 产出方仍应避免把密钥写进报告。

## 插件配置

`cordis.patch.yml` 里已经插入默认行（注意 `id` 保留旧 Cordis 条目身份，`name` 是新包模块名）：

```yaml
- insert:
    - id: dsh-ai-feed-reminder
      name: dsh-blackpig-ai-feed-reminder
      config: {}
```

需要调整时，可在 profile 的 `cordis.patch.yml` 覆盖该 `id` 的行（配置是整块替换）：

```yaml
- id: dsh-ai-feed-reminder
  name: dsh-blackpig-ai-feed-reminder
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

1. 包在 profile 的 `node_modules/dsh-blackpig-ai-feed-reminder` 里可解析；
2. profile 的 `package.json` 的 `dependencies` 有 `dsh-blackpig-ai-feed-reminder`；
3. `dsh.profile.bundles` 含 `dsh-blackpig-ai-feed-reminder`（或者由宿主插件管理器以等效方式启用）。

推荐由 DSH 的 Plugins > Add plugin 或 `plugin_manager` 的 `install_bundle` 完成安装。主安装源是 npm：

```text
dsh plugin --profile desktop add dsh-blackpig-ai-feed-reminder
```

版本发布后 24 小时内，包管理器可能还选不到最新版；这时显式写版本号，例如 `dsh plugin --profile desktop add dsh-blackpig-ai-feed-reminder@1.3.1`（更多参数按宿主 `dsh plugin --help`）。包的 npm 页面是 `https://www.npmjs.com/package/dsh-blackpig-ai-feed-reminder`。

也可以直接从 GitHub Release 的 tgz 安装：本版 Release 页面为 `https://github.com/tianmingtianming/dsh-blackpig-ai-feed-reminder/releases/tag/v1.3.1`，本版资产为 `https://github.com/tianmingtianming/dsh-blackpig-ai-feed-reminder/releases/download/v1.3.1/dsh-blackpig-ai-feed-reminder-1.3.1.tgz`。无论从 npm 还是从 Release 安装，都只替换已安装的包目录，不会改动 `~/.dsh/ai-feed-reminder.json` 名单，也不会改动名单里引用的 feed 或提示文件。

安装器/当前宿主什么时候重新组合配置由 DSH 决定：**插件本身不会重启宿主、不会主动加载自己，也不会调用 `agent.followup()` / `steer()` 去唤醒会话。** 若当前进程尚未加载本插件，需要重启 DSH（或由宿主完成一次 profile 重组）之后才会生效；何时重启由用户/协调者决定。桌面版 DSH 没有常驻刷新按钮：**关掉整个 DSH 窗口再重新打开**即可。

### 从旧包升级（重要）

旧包名 `dsh-ai-feed-reminder` 和新包名 `dsh-blackpig-ai-feed-reminder` 不能同时安装。推荐按下面的顺序在**备份后**升级，整个过程不要改写旧名单文件：

1. **先备份并核验**：profile 的 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`node_modules\.modules.yaml`、`node_modules\dsh-ai-feed-reminder\`（逐文件哈希），以及当前生效的名单文件 `~/.dsh/ai-feed-reminder.json`（或 `DSH_AI_FEED_REMINDER_CONFIG` / `allowlistFile` 指向的文件）和名单里每个工作区的 feed/提示文件。动态数据（feed、带 `.tags` 的看板文件、会话存储等）在升级前后都可能被其他进程更新，备份必须是**升级前即时读取并核对 mtime/大小/哈希的副本**，不能拿较旧的备份去覆盖并发更新后的文件。
2. **移除旧包**：通过 DSH 插件管理器卸载旧包，或命令行 `dsh plugin --profile desktop remove dsh-ai-feed-reminder`。确认 `dependencies` 不再有旧名、`dsh.profile.bundles` 不再有旧名、`node_modules\dsh-ai-feed-reminder` 已移除。
3. **安装新包**：用新仓库 Release 的 tgz URL 执行 `dsh plugin --profile desktop add <URL>` 或插件管理器安装。确认 `dependencies`、`bundles`、`node_modules` 三处只有新包 `dsh-blackpig-ai-feed-reminder`，落盘文件与 tgz 解包逐文件一致。安装后 `dsh.profile.bundles` 条数应与升级前相同（只是旧名替换为新名），其它插件不动。
4. **核对旧 ID 兼容**：profile 的 `cordis.patch.yml` 不应新增另一条旧插件行；运行时只有一条 Cordis 条目 `id: dsh-ai-feed-reminder` 指向新包模块。启动或重载后确认插件只加载一份、没有重复注入。设置页仍是原来的全局名单路径，旧名单的字段和 `[]` 里的值不变，设置页读回后**不要点保存**就能看到原来的工作区、全局开关与预览。
5. **失败时停止**：生产升级中若移除失败、安装失败、条数不符、旧 ID 不兼容或名单读回不一致，立即停止，**不要自动回滚、不要重启**，交由用户决定是否按备份恢复；任何恢复不得用旧备份覆盖并发的动态数据。

## 明确限制

- **只提醒，不执行**：不消费、不修改、不「完成」任何 feed 条目，也不保存处理状态。待办是否处理由拿到提醒的模型/用户决定。
- **非实时唤醒**：提醒只在下一次提示组装时进入模型上下文。空闲会话不会因此变忙；模型不再发请求时，工作台更新也不会自己触发一轮对话，也不会补历史。
- **不执行命令**：`feed` 只能是文件路径（绝对 / 相对工作区 / `~`）。插件不会 shell 出去跑任何程序；需要命令产出的内容请先由工作台写进文件。
- **提醒数据不做持久化**：插件不为提醒另建数据库；宿主负责把 runtime-context 快照记入会话日志。插件重启后缓存重建。名单文件例外——它只由设置页显式原子保存到原 `~/.dsh/ai-feed-reminder.json`，不是运行期自动写入。
- **会话范围是精确白名单**：`selected` 只认 `SessionHeader.id` 的完整精确字符串；空数组、未知 ID、相对/模糊匹配都不命中，绝不回退为全部会话。`all` 也只覆盖普通用户会话，子代理不注入。
- **会话列表只取元数据**：设置页只显示当前工作区路径下的普通会话标题与短 ID，不读会话正文，不显示其它工作区的会话；手动完整 ID 仅用于精确匹配，不会验证其内容。
- **任意文本/JSON**：任何可读文本文件都能当提醒；只有 `dsh-ai-feed/v1` 会按条目渲染，其它整段注入；不支持一个 feed 里嵌套多份文档。
- **一个会话只命中一个工作区**：按「最深路径前缀胜出」选一条配置；`priority` 只在同一目录有两条配置时决定用哪条，不会把多个工作区拼在一起。
- 旧 `.dsh/wb-reminder.json` 不再作为开关，文件保留或删除由工作区所有者决定；本插件不读它。

## 许可证

MIT。原始 `LICENSE` 版权与许可全文原样保留，未做改写。
