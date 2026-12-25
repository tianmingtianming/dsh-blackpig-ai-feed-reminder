# 黑猪 ai 提醒（`dsh-blackpig-ai-feed-reminder`）

> **免责声明（请先看）**
>
> 这是我这个爱好者给自己做的小工具，并非官方插件。提醒可能漏报、误报，重要的事请自己核实，别只靠它。使用前请备份配置，别把密码、密钥等敏感信息放进提醒文件。是否使用由你决定，使用风险由你自行承担。

`黑猪 ai 提醒` 是一个通用的 DeepSeek Harness（DSH）Host-only 提醒插件：按一份**全局工作区名单**，给名单里的每个工作区读取它自己的**提醒文件**，在 AI 下一次准备回复时，把文件内容作为一条**只读、可撤回的运行时上下文**带给模型。它不注册工具、不拦截工具调用、不发网络请求、不执行命令、不写业务数据、不调用 `followup`/`steer`，也不唤醒空闲会话。

本包的主要能力：

- **多工作区名单**：一份 `~/.dsh/ai-feed-reminder.json` 管所有工作区；每个工作区配置自己的提醒文件、启停状态和提醒范围。
- **每个工作区可选提醒范围**：`sessionScope: "all"` 提醒该工作区下所有普通会话；`sessionScope: "selected"` 只提醒 `sessionIds` 里精确列出的会话，可多选。空选择或未知范围不会放宽到全部会话。
- **动态重新判定**：开关关闭时创建的会话、后来才加入名单的工作区、后来才勾选或取消勾选的会话，都会在该会话**下一次自然组装**时按最新名单重新判断，不需要新建会话或重载插件；也不会补发或唤醒。
- **提醒文件自动识别**：任意可读文本/JSON 都能作为提醒文件；符合 `dsh-ai-feed/v1` 的结构化文档按条目显示，其余内容按纯文本整段带入。一个工作区可以配置多个提醒文件。
- **设置页**：DSH 设置里的 **黑猪ai提醒** 页面可以即时新增、编辑、启停、删除工作区，修改提醒范围，按工作区读取可选会话（显示标题 + 短 ID），支持搜索和手动完整会话 ID 兜底。
- **只读上下文**：不读会话正文；会话列表只使用宿主 `sessionQuery` 的会话头和折叠标题元数据。明显凭据会被遮盖，文本受大小上限约束。

本包版本号为 `1.3.3`。npm 上同一个版本号发布后不可重发、不可覆盖，所以每次发版都先升 `version`，再新建 annotated tag 和 GitHub Release，最后 `npm publish`。包面向 `0.3.0-rc.2` 及以上宿主编写，`engines.dsh` 为 `>=0.3.0-rc.2`（2026-12-18 实测宿主 `0.3.0-rc.4`）。

仓库目标地址（由原仓库 `tianmingtianming/dsh-ai-feed-reminder` 更名保留历史，目标名精确为 `tianmingtianming/dsh-blackpig-ai-feed-reminder`）：

```text
https://github.com/tianmingtianming/dsh-blackpig-ai-feed-reminder
```

## 更名与运行标识

- **显示名**：全中文「黑猪ai提醒」；用于插件页标题与侧栏栏目，设置页主标题为「黑猪 ai 提醒」。
- **新包名**：`dsh-blackpig-ai-feed-reminder`。profile 的 `dependencies`、`dsh.profile.bundles` 和 `node_modules` 目录都使用新包名。
- **保留旧运行标识**：Cordis 插件条目 `id` 与导出插件名仍是 `dsh-ai-feed-reminder`；运行时上下文名仍是 `dsh-ai-feed-reminder:workspace-feed`；设置接口路由 `dsh-ai-feed-reminder/settings`、token 请求头、页面注入的全局变量名都保持原样。这样升级后仍是同一个插件实例，不会在 Cordis 里多注册一份。
- **名单文件位置不变**：默认名单仍是 `~/.dsh/ai-feed-reminder.json`；环境变量仍是 `DSH_AI_FEED_REMINDER_CONFIG`；插件配置键仍是 `allowlistFile`。但名单内容**只认下文的新结构**，旧格式不会被识别，也不会自动转换。
- **禁止并行安装两份**：不要把旧包 `dsh-ai-feed-reminder` 和新包 `dsh-blackpig-ai-feed-reminder` 同时留在 profile 的依赖和 bundle 列表里。否则旧、新两份插件都会注册同一个上下文名，可能重复带进提醒或注册冲突。升级时必须先移除旧包，再安装新包，并核对三处（`dependencies`、`bundles`、`node_modules`）只有新包。

## 全局名单（唯一激活依据）

默认读取：

```text
~/.dsh/ai-feed-reminder.json
```

即本机 `C:\Users\you\.dsh\ai-feed-reminder.json`。完整结构示例（一个「全部会话」工作区 + 一个「仅指定会话」工作区）：

```json
{
  "global": {
    "enabled": true,
    "maxItems": 30,
    "maxChars": 6000,
    "maxTextChars": 4000,
    "maxFeedBytes": 1048576
  },
  "workspaces": [
    {
      "name": "示例工作区 · 提醒",
      "path": "D:\\work\\demo-workspace",
      "files": [
        "workspace/workbench/ai-feed.json",
        "workspace/notes/todo.md"
      ],
      "enabled": true,
      "sessionScope": "all",
      "sessionIds": []
    },
    {
      "name": "只提醒指定会话的示例",
      "path": "D:\\work\\docs-workspace",
      "files": ["workspace/workbench/ai-feed.json"],
      "enabled": true,
      "sessionScope": "selected",
      "sessionIds": ["session-0123abcd-0000-0000-0000-000000000000"]
    }
  ]
}
```

本版只认 `{ "global": { "enabled", "maxItems", "maxChars", "maxTextChars", "maxFeedBytes" }, "workspaces": [ { "name", "path", "files", "enabled", "sessionScope", "sessionIds" } ] }` 这一种结构；旧写法不再识别，也不会自动转换。

位置覆盖（从高到低）：

1. 环境变量 `DSH_AI_FEED_REMINDER_CONFIG`，值是名单 JSON 的绝对路径。
2. 插件行 config 的可选项 `allowlistFile`。
3. 默认 `~/.dsh/ai-feed-reminder.json`（`os.homedir() + .dsh`）。

设置页只读取名单，打开或重载时不会改写文件；只有明确的操作（切换总开关、切换工作区开关、编辑弹窗点「保存」、删除后确认、修改高级设置数字）才会原子写回原路径。

### 名单 JSON 的规则

- 顶层必须是对象，含 `global` 和 `workspaces` 数组；`workspaces` 缺失或不是数组、文件不存在/读不出/坏 JSON，都等于**没有任何工作区被允许**（安全默认）。
- 本版只认新结构：`workspaces` 的每一项必须是对象，包含 `name`、`path`、`files`、`enabled`、`sessionScope`、`sessionIds` 六个字段；旧格式的名单（包括缺少 `workspaces` 的写法、直接写路径的写法等）不再识别，也不会自动补齐。升级前请按新结构重写，或由发布流程一次性转换。
- `path` 必填，必须是绝对路径；相对路径项被忽略。
- 路径匹配使用 `path.resolve` 归一化后的**目录前缀**：cwd 等于工作区根或在其子目录中才算命中，必须有目录边界。`D:\work\demo-workspace2` 不会误匹配 `D:\work\demo-workspace`。Windows 上盘符和目录名按实际大小写不敏感的比较规则匹配。
- 多个条目都命中时，**最长（最具体）的路径前缀胜出**。若更具体的条目 `enabled: false`，它构成明确的子目录排除项，不会回退去用更宽的上层条目。两个条目长度相同（归一化后只有同一目录）时，**位置靠后的条目胜出**。
- **不使用工作区里的 `.dsh/wb-reminder.json` 作为开关。** 那个局部文件即使还在、内容还是启用状态，也不会让工作区获得提醒；本插件不读它，也不会改或删它。

### 工作区字段（`workspaces[]` 的每一项）

| 字段 | 说明 |
| --- | --- |
| `name` | 显示名，设置页列表和提醒里的小标题都用它。空名称保存后由后端补成默认名「工作区监督台」。 |
| `path` | 必填，工作区根目录绝对路径。相对路径的提醒文件都从这里开始找。 |
| `files` | 提醒文件路径数组，可为空。每项是字符串路径：相对工作区根、绝对路径、`~` 开头的路径都可以。多个文件按数组顺序读取。 |
| `enabled` | 是否启用。`false` 时保留配置但不提醒；保存时跳过该工作区的路径与文件检查。 |
| `sessionScope` | `all`（全部会话）或 `selected`（仅指定会话）。 |
| `sessionIds` | `sessionScope: "selected"` 时要提醒的会话完整 ID 列表（字符串，精确匹配）。为 `all` 时写 `[]`。空选择不会放宽到全部会话。 |

### 会话范围与动态生效

- **工作区 + 会话双匹配**：先按工作区路径选中最具体的一条，再检查这条的 `enabled`、全局开关和会话范围；条件都通过才带回提醒，不会拿同一路径的另一条配置或更宽的上层条目兜底。
- **全局开关和工作区开关优先**：`global.enabled: false` 时所有会话静默；某工作区 `enabled: false` 时即使它的会话在 `sessionIds` 里也不发。
- **仅指定会话**：只按宿主 `SessionHeader.id` 完整字符串精确匹配。设置页勾选、搜索、手动输入都只是编辑这个完整 ID；未知 ID、空选择、拼写错误不会匹配任何会话。设置页显示的「短 ID」只用于辨认，不参与匹配。
- **子代理不串发**：`origin: "subagent"` 或 `delegationDepth > 0` 的子代理会话永不带回提醒，即使它在同一工作区、`all` 模式，甚至其 ID 被手动写进 `sessionIds`。`all` 指该工作区下所有普通用户会话。
- **动态重新判定**：插件只注册一个根作用域的运行时上下文提供者；每次宿主自然组装提示词时，它重新读取当前名单和当前会话头，并重新判断全局开关、工作区开关、会话范围及提醒文件。关闭时创建的会话、后加名单的会话、后被勾选/取消勾选的会话都在下一次自然组装生效，无需重启、重载或新会话。
- **不唤醒、不补历史**：插件不设定时器、不主动向会话发消息、不调用 `followup`/`steer`；空闲会话不会因此启动。下一次真正要请求模型时，最新的上下文快照里最多只有本插件的一条提醒；宿主可能把以往轮次的快照当作历史消息保留，那是历史，不会再次激活或重复注册。取消后下一次快照不再包含提醒。

## 提醒文件与格式

**提醒文件可以是任意文本/JSON 文件。** 外部工作台生成的 `dsh-ai-feed/v1` JSON 会自动按条目渲染；其它文件（`.md` / `.txt` / 任意结构 `.json` / `.yaml` 等）整段当提醒。

### 格式自动识别

- 文件是合法 JSON 且顶层 `schema === "dsh-ai-feed/v1"` 且 `items` 是数组：按结构化条目渲染，标题用工作区的 `name`（缺省「工作区监督台」）。
- 否则任何可读文本文件都按**纯文本整段**带入：文件内容（先脱敏）原样放进 `【工作区提醒】`，每个文件用 `〔<工作区 name>〕` 作小标题。多个文件按 `files` 顺序拼到同一段提醒里。
- 识别永远自动，没有强制按结构化或纯文本读取的开关。
- 空文件、超过字节上限（默认 1 MiB）、不可读文件会跳过并记日志，不影响其它文件和工作区。
- 文件按 `files` 数组顺序处理，结果共用同一个有序队列：结构化文件每个条目占一个单位；纯文本文件整体占一个单位。整段提醒只有一个「【工作区提醒】有 N 件需要处理」标题；有结构化条目时，顶层 `〔<name>〕` 标题只出现一次；纯文本文件各自带一个 `〔<name>〕` 块标题。

### 结构化文档（`dsh-ai-feed/v1`）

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

- `items` 中每个对象取 `title`、`detail`、`suggested_action`、`severity`。三个正文字段都为空的项忽略；`severity` 仅识别 `error` / `warning` / `info`，显示 `[错误]` / `[警告]` / `[提示]`。
- 文本转成单行（连续空白压成一个空格），控制字符变空格。
- 插件不使用 `generated_at`、`workspace`、`id`、`kind`、`source` 渲染。

### 纯文本文件

- 每个文件最多 `maxTextChars`（默认 4000）个 UTF-16 代码单元，超过截断并加「…已截断」。
- 带入前对整段文本做与结构化文档相同的脱敏（`[已隐去敏感信息]`）。
- 换行保留（按文件分组）；不改写原意。

### 长度与脱敏

- 默认最多显示 30 个单位（`maxItems`），整段最长 6000 个 UTF-16 代码单元（`maxChars`）；纯文本每个文件最多 4000 个 UTF-16 代码单元（`maxTextChars`）。
- 脱敏是 best-effort：覆盖常见 token / 私钥 / 密码赋值等，不是通用秘密扫描器；文件产出方仍应避免把密钥写进提醒文件。

## 提醒内容与截断

满足条件时，插件通过一个根作用域的运行时上下文提供者，以原运行时名称 `dsh-ai-feed-reminder:workspace-feed`（`interpolate: false`，默认 order `1000`）贡献文本；对不允许的会话/全局关闭时返回空串，宿主不会把它并入当前快照。宿主把它作为 user-role 的 runtime-context 快照；没有模型可见的系统提示词段落被改写。

一个工作区有一个结构化提醒文件和一个纯文本提醒文件时，带进的内容形如：

```text
【工作区提醒】有 2 件需要处理：

〔示例工作区〕
1. [警告] 示例待办事项
   详情：示例工作区待办详情
   建议：示例工作区建议
2. 〔示例工作区〕
示例提醒文件内容：先核对事实，再给结论；涉及费用或删除的操作先征得用户确认。

请查看以上提醒；能直接处理的按建议处理，涉及付费、删除或对外发送等操作先征得用户确认。
```

边界行为：

- **名单外不带回**：cwd 不在任何启用名单项下、名单为空/缺失/损坏、`global.enabled: false`、工作区禁用、会话不在所选列表、或子代理会话时，提供者返回空串，该会话不产生任何提醒文本。
- **没有内容不带回**：所有提醒文件都缺失、为空、超过字节上限或没有可显示条目时，`text()` 返回空串。
- **按 mtime 缓存**：每个提醒文件的 `mtimeMs` 和 `size` 相同就直接复用上次解析结果；变化了才重读。同一内容会得到完全相同的字符串，宿主只在文本内容变化时追加一条上下文更新。缓存只在内存里，不落盘。
- **文件缺失或坏掉不会抛错**：统计、读文件、JSON 解析全都在容错分支里；坏文件就是没有可显示的内容，跳过原因会记日志（每条只记一次）。
- **限制长度**：先按 `maxItems` 取最前面的单位，再在 `maxChars` 内尽量多显示；只丢末尾，不丢开头。显示不下时追加「…另有 N 条未显示（提醒内容已截断）。」。没有可显示单位时不产生提醒。极端情况下直接截断再加「（已截断）」。
- **敏感串过滤**：带入前对标题、详情、建议和工作区名称做一次 best-effort 遮盖，替换为 `[已隐去敏感信息]`。当前覆盖 `sk-...`、`sk_live_...`、GitHub/Slack/AWS/Google token、JWT、`Bearer ...`、URL 内嵌密码、常见 `api_key` / `token` / `password` / `authorization` 赋值（含 JSON 引号写法），以及「密钥/密码/口令/令牌」标签。**这是针对明显凭据格式的防线，不是通用秘密扫描器**：自定义格式或普通业务文本里的敏感内容仍可能漏过，文件产出方仍应避免把密钥写进报告。

## 全局设置（`global`）

```json
{
  "enabled": true,
  "maxItems": 30,
  "maxChars": 6000,
  "maxTextChars": 4000,
  "maxFeedBytes": 1048576
}
```

- `enabled: false` 是**总开关**：关掉后所有工作区、所有会话都不带任何提醒；配置保留。再次打开后，同一个会话在下一次自然组装即可恢复收到最新提醒，不需要新建会话。
- `maxItems`（1–200，默认 30）每轮最多显示多少个单位。
- `maxChars`（200–100000，默认 6000）整段提醒的总字数上限。
- `maxTextChars`（200–100000，默认 4000）每个纯文本文件最多带入多少字。
- `maxFeedBytes`（1024–16777216，默认 1048576，即 1 MiB）单个提醒文件的最大字节数；超过就跳过该文件。
- 不写某个上限时，运行时直接用上面的内置默认值（插件 config 不参与上限）。运行时里，缺失或非数字的值回落默认值，数值超出范围会被夹到允许的上下限；在设置页里，超出范围或非整数会报错并阻止这次保存。设置页保存时始终写出全部 4 个实际上限。

## 设置页（黑猪 ai 提醒）

入口：在 DSH 里打开 **设置 → 黑猪ai提醒**（官方 `settings.section` 侧栏栏目；也在 **插件 → dsh-blackpig-ai-feed-reminder → 页面** 的 bundle 配置区出现）。使用 `settings.section`、`settings.section.icon`、`plugins.bundle.config` 三个官方客户端 slot；用 `webServer` 可选服务提供一个本机 JSON 接口，并把带一次性 token 的接口地址交给宿主页面，不读取其它插件 DOM，不改 profile 的 `cordis.patch.yml`。`plugins.bundle.config` 的键跟随新包名。

页面结构：

- **顶部**：标题「黑猪 ai 提醒」+ 副标题；右侧「总开关」开关和「已开启 / 已关闭」状态。侧栏 label 仍是「黑猪ai提醒」。
- **工具行**：左侧显示「现在有 N 个工作区会提醒」（N 为当前启用的工作区数）；总开关关闭时改成「总开关已关：所有工作区都不会提醒」。右侧是「重新读一遍」（只重新 `GET /state`）和主按钮「＋ 添加工作区」。
- **工作区卡片**：名称、等宽小字路径；右侧是启用开关（开「已启用」/ 关「已停用」）+「编辑」「删除」文字按钮。信息行显示「提醒文件」（1 个显示原字符串；多个显示第一个 + 「等 N 个」；没有文件显示「没配提醒文件」）与「提醒范围」（「全部会话」/「仅指定 N 个会话」/「仅指定 0 个会话（不提醒）」）。启用且文件可读时显示绿色「文件正常」徽标（服务端提供可用大小时显示为「文件正常 · 21.4 KB」）；文件缺失或读不到时显示红色「找不到这个文件」；停用的卡片不显示徽标并整体灰化。底部状态行：启用且有文件且可读 → 绿点「下次 AI 回复时会带上提醒」；启用但文件缺失 → 红点「文件找不到，改好之前不会提醒」；停用 → 灰点「已停用，不会提醒」；没配文件 → 灰点「没有提醒文件，不会提醒」。文件状态与大小只来自 `GET /state` 返回的预览数据，不额外发请求。
- **高级设置（一般不用改）**：默认折叠的 `<details>`，展开后是 2×2 数字输入——每轮最多提醒（条）、提醒总字数上限（字）、单个文件最大（MB）、纯文本每份最多（字）；下附上限说明与「配置文件：`<名单文件路径>`」。MB 输入与字节按 1 MB = 1048576 字节换算，显示最多保留 2 位小数；失焦且数值有变化时立即保存。
- **页脚**：「怎么生效：AI 每次准备回复时才会读提醒文件，文件没变不重读；插件不会自己叫醒会话。子目录里的会话，用离它最近的那条配置。」
- **添加 / 编辑工作区弹窗**：
  - 标题「添加工作区」或「编辑工作区」；字段「工作区名称」（提示「列表里显示，也会作为提醒的小标题」）、「根目录」（提示「这个工作区文件夹的绝对路径」）。
  - 「提醒文件」：可增删的多行路径输入；每行带「删除」，下方「＋ 再加一个文件」，提示「写相对路径从根目录算；可以是待办列表 JSON，也可以是普通文字文件。」。添加时默认带一行 `workspace/workbench/ai-feed.json`。
  - 「提醒范围」：单选「全部会话」（提示「这个工作区下的所有会话都会收到提醒（子代理除外）。」）或「仅指定会话」。选「仅指定会话」后显示搜索框（placeholder「按会话标题搜索」）、会话复选列表、已选数量，以及展开可见的小详情「找不到？手动填完整会话 ID」+ 输入框 +「添加」。
  - 「启用这个工作区」开关（提示「关掉后保留配置，只是不发提醒。」）；右下「取消」「保存」。
  - 保存失败时弹窗保持打开，并在弹窗内列出错误；取消、点击遮罩或按 Esc 关闭弹窗（保存请求进行中时禁用关闭）。
- **交互与保存**：没有页面底部的草稿保存栏，也没有单独的检查按钮。所有改动都即时生效——总开关、卡片启用开关、删除（先弹确认，确认后删）、弹窗「保存」、高级设置数字都在操作时组装完整 `{ global, workspaces }` 并 `POST /save`。保存成功时用响应刷新页面状态，并弹 2 秒 toast「已保存」；失败时显示可读的错误列表并把这次改动恢复到改动前，弹窗内失败则保留弹窗和草稿。页面初始加载和「重新读一遍」都只 `GET /state`；页面状态只以 `/state` 响应为来源。
- **接口**：`GET /state`（当前生效的 `global` + `workspaces` + 文件预览）、`GET /sessions?workspace=<路径>&q=<关键词>`（会话元数据列表）、`POST /save`（完整 `{ global, workspaces }`）。校验通过后写同目录临时文件、`fsync`、原子 `rename` 覆盖目标；失败（含 422 错误列表）不写文件。会话列表读取只来自宿主 `sessionQuery.listSessions()` 的会话头（ID、cwd、origin、delegationDepth、createdAt）和 `readTitleSnapshots()` 的折叠标题；**不调用 `readSession`、`listEvents`、`readSurface` 等正文读取接口**。

会话列表不可用或接口缺失时，设置页显示原因并保留「手动填完整会话 ID」的兜底；提醒注册照旧工作。Web 服务或 `sessionQuery` 缺失时，设置 API 对应能力降级，但不会影响已有提醒。

### 动态变化

- 名单按 `mtimeMs + size` 缓存；文件变化才重读。缺失/坏 JSON/超长（超过 256 KiB）都按空名单处理。
- 插件激活时只注册**一个**根作用域上下文提供者，不按 `agent/created` 为每个 agent 单独注册，也不在名单为空时跳过注册。每次自然组装时由提供者按当前会话重新判断。
- 已获准的会话每次 `text()` 被宿主评估时都会重新检查 cwd、会话头和名单：名单改成空、移除该工作区、置 `enabled: false`、把 `global.enabled` 设为 `false`、移动 cwd、改 `files`/`name`/范围、把该会话取消勾选或把范围改回全部，下一次提示组装就会得到空串或新文字。移除后重新加回，同一已注册会话会再次看到提醒。
- 创建时未获准、后来才加入名单或后来才被勾选的会话，因为根提供者本来就对所有会话可见，也会在下一次自然组装直接生效，不需要新建会话或重载插件。
- 插件不为扫描变化而加定时器，不用 `followup`/`steer` 唤醒空闲会话；不会补历史轮次。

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
    order: 1000                    # 运行时上下文排序位置
```

插件 config 只识别 `allowlistFile` 和 `order` 两个键；`maxItems` / `maxChars` / `maxTextChars` / `maxFeedBytes` **不是插件配置**，写在这里会被忽略。`allowlistFile` 只指定全局名单 JSON 的位置，不是某个工作区的提醒文件路径；不配置时用 `~/.dsh/ai-feed-reminder.json`。四个上限只存于名单 JSON 的 `global`：缺省分别为 **30 / 6000 / 4000 / 1048576**（`order` 只在插件 config 里）。**工作区局部 `.dsh/wb-reminder.json` 不是配置入口**。

## 安装与生效

这是一个普通 bundle 包，靠 `package.json` 的 `dsh.bundle.patch` 指向本包自己的 `cordis.patch.yml`。安装到 profile 时需要：

1. 包在 profile 的 `node_modules/dsh-blackpig-ai-feed-reminder` 里可解析；
2. profile 的 `package.json` 的 `dependencies` 有 `dsh-blackpig-ai-feed-reminder`；
3. `dsh.profile.bundles` 含 `dsh-blackpig-ai-feed-reminder`（或者由宿主插件管理器以等效方式启用）。

推荐由 DSH 的 Plugins > Add plugin 或 `plugin_manager` 的 `install_bundle` 完成安装。主安装源是 npm：

```text
dsh plugin --profile desktop add dsh-blackpig-ai-feed-reminder
```

版本发布后 24 小时内，包管理器可能还选不到最新版；这时显式写版本号，例如 `dsh plugin --profile desktop add dsh-blackpig-ai-feed-reminder@1.3.3`（更多参数按宿主 `dsh plugin --help`）。包的 npm 页面是 `https://www.npmjs.com/package/dsh-blackpig-ai-feed-reminder`。

也可以直接从 GitHub Release 的 tgz 安装：本版 Release 页面为 `https://github.com/tianmingtianming/dsh-blackpig-ai-feed-reminder/releases/tag/v1.3.3`，本版资产为 `https://github.com/tianmingtianming/dsh-blackpig-ai-feed-reminder/releases/download/v1.3.3/dsh-blackpig-ai-feed-reminder-1.3.3.tgz`。无论从 npm 还是从 Release 安装，都只替换已安装的包目录，不会改动 `~/.dsh/ai-feed-reminder.json` 名单，也不会改动名单里引用的提醒文件。

安装器/当前宿主什么时候重新组合配置由 DSH 决定：**插件本身不会重启宿主、不会主动加载自己，也不会调用 `agent.followup()` / `steer()` 去唤醒会话。** 若当前进程尚未加载本插件，需要重启 DSH（或由宿主完成一次 profile 重组）之后才会生效；何时重启由用户/协调者决定。桌面版 DSH 没有常驻刷新按钮：**关掉整个 DSH 窗口再重新打开**即可。升级到 1.3.3 时，请确认名单已经使用本文的新结构；本版不会识别旧格式。

### 从旧包升级（重要）

旧包名 `dsh-ai-feed-reminder` 和新包名 `dsh-blackpig-ai-feed-reminder` 不能同时安装。推荐按下面的顺序在**备份后**升级，整个过程不要改写名单文件：

1. **先备份并核验**：profile 的 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`node_modules\.modules.yaml`、`node_modules\dsh-ai-feed-reminder\`（逐文件哈希），以及当前生效的名单文件 `~/.dsh/ai-feed-reminder.json`（或 `DSH_AI_FEED_REMINDER_CONFIG` / `allowlistFile` 指向的文件）和名单里每个工作区的提醒文件。动态数据（提醒文件、带 `.tags` 的看板文件、会话存储等）在升级前后都可能被其他进程更新，备份必须是**升级前即时读取并核对 mtime/大小/哈希的副本**，不能拿较旧的备份去覆盖并发更新后的文件。
2. **移除旧包**：通过 DSH 插件管理器卸载旧包，或命令行 `dsh plugin --profile desktop remove dsh-ai-feed-reminder`。确认 `dependencies` 不再有旧名、`dsh.profile.bundles` 不再有旧名、`node_modules\dsh-ai-feed-reminder` 已移除。
3. **安装新包**：用新仓库 Release 的 tgz URL 执行 `dsh plugin --profile desktop add <URL>` 或插件管理器安装。确认 `dependencies`、`bundles`、`node_modules` 三处只有新包 `dsh-blackpig-ai-feed-reminder`，落盘文件与 tgz 解包逐文件一致。安装后 `dsh.profile.bundles` 条数应与升级前相同（只是旧名替换为新名），其它插件不动。
4. **核对旧 ID 与名单**：profile 的 `cordis.patch.yml` 不应新增另一条旧插件行；运行时只有一条 Cordis 条目 `id: dsh-ai-feed-reminder` 指向新包模块。启动或重载后确认插件只加载一份、没有重复注册。确认名单已是新结构，再在设置页核对工作区、总开关与文件预览；确认无误前不要做会写回名单的操作。
5. **失败时停止**：生产升级中若移除失败、安装失败、条数不符、旧 ID 不匹配或名单读回不一致，立即停止，**不要自动回滚、不要重启**，交由用户决定是否按备份恢复；任何恢复不得用旧备份覆盖并发的动态数据。

## 明确限制

- **只提醒，不执行**：不消费、不修改、不「完成」任何提醒条目，也不保存处理状态。是否处理由拿到提醒的模型/用户决定。
- **非实时唤醒**：提醒只在下一次提示组装时进入模型上下文。空闲会话不会因此变忙；模型不再发请求时，工作台更新也不会自己触发一轮对话，也不会补历史。
- **不执行命令**：提醒文件只能是文件路径（绝对 / 相对工作区 / `~` 三种写法都从 `path` 解析）。插件不会 shell 出去跑任何程序；需要命令产出的内容请先由工作台写进文件。
- **提醒数据不做持久化**：插件不为提醒另建数据库；宿主负责把 runtime-context 快照记入会话日志。插件重启后缓存重建。名单文件例外——它只由设置页即时保存到原 `~/.dsh/ai-feed-reminder.json`，不是运行期自动写入。
- **会话范围是精确白名单**：`selected` 只认 `SessionHeader.id` 的完整精确字符串；空数组、未知 ID、相对/模糊匹配都不命中，绝不回退为全部会话。`all` 也只覆盖普通用户会话，子代理不带回提醒。
- **会话列表只取元数据**：设置页只显示当前工作区路径下的普通会话标题与短 ID，不读会话正文，不显示其它工作区的会话；手动完整 ID 仅用于精确匹配，不会验证其内容。
- **任意文本/JSON**：任何可读文本文件都能当提醒；只有 `dsh-ai-feed/v1` 会按条目渲染，其它整段带入；不支持一个文件里嵌套多份文档。
- **一个会话只命中一个工作区**：按「最深路径前缀胜出」选一条配置；同一目录有两条配置时，位置靠后的条目胜出；不会把多个工作区拼在一起。
- **只认新名单结构**：旧格式不会被识别或自动转换；升级前必须按上文的新结构准备名单。

## 许可证

MIT。原始 `LICENSE` 版权与许可全文原样保留，未做改写。
