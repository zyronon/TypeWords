# TypeWords 重设计规范 v1 · 静谧书桌

> 状态：待确认（视觉样张 `docs/design/mockups/01-words-home.html` 已确认）
> 范围：全应用 UI/UX 重做
> 风格方向：静谧书桌
> 技术栈约束：Nuxt 4 + Vue 3 + UnoCSS + Pinia，现有功能、数据与 i18n 体系保留

---

## 1. Design Brief

- **目标**：统一全应用视觉语言，降低学习首页与练习界面的认知负担，让用户打开应用后立刻知道「学什么、现在做什么」，并在长时间打字学习中保持舒适。
- **受众**：以桌面端为主、使用键盘进行单词与文章打字记忆的中文学习者；也存在移动端访问与多语言用户。
- **内容**：单词学习、文章背诵、词库/书籍管理、统计、设置、帮助与资源。
- **媒介**：Web 应用（Nuxt），支持明暗主题、响应式与键盘操作。
- **成功标准**：
  1. 首页主操作唯一且稳定，首屏无需滚动即可完成「继续学习」决策；
  2. 全应用使用同一套颜色、字体、圆角、阴影与间距 token；
  3. 练习页在 1440 / 768 / 375 三种视口下无遮挡、无横向滚动；
  4. 明暗主题、空/加载/错误/禁用状态完整；
  5. 键盘可操作、焦点可见、对比度达到 WCAG AA；
  6. 不破坏现有学习数据、快捷键、同步与本地存储逻辑。

### 现状核心问题（来自盘点）

1. 视觉语言分裂：落地页是紫色渐变营销风，应用内是冷灰卡片堆叠；暗色模式覆盖不完整。
2. 首页信息平权：任务、统计、词库、推荐多卡片竞争注意力，主操作权重随设置变化。
3. 卡片噪音：大量 `rounded-xl + shadow-lg`、多层灰阶、硬编码颜色。
4. 移动端导航与布局问题：练习页导航无激活态、右上角控件被遮挡、设置页无响应式。
5. 可访问性缺口：hover-only 菜单、可点击 `div`、无 focus-visible、无 focus trap。
6. 流程断层：测试与文章练习无结果页、词库/书籍详情深链刷新失效、错误无重试。

---

## 2. 核心概念：静谧书桌

把应用想象成一张安静的书桌：

- **纸张**是背景与内容承载面，而不是一层层悬浮卡片；
- **书**是词库与文章，用书脊、封面与书架建立心智；
- **便签**只留给当下要做的事（今日任务、对话框、练习面板）；
- **墨色文字 + 墨绿主色 + 琥珀提示**构成克制的语义系统；
- 信息层级通过**位置、字号、留白与细线**建立，而不是靠阴影和色块。

### 设计原则

1. **一个焦点**：每个页面只允许一个视觉中心和一个主操作。
2. **静默的辅助信息**：辅助信息用数据本身表达，不写解释句；页面不出现教学式说明文案（首次引导除外）。
3. **纸张与线条**：优先用留白、字号、hairline 分隔；`sheet` 样式只用于真正需要被拿起的对象。
4. **语义固定**：墨绿 = 主操作/进度/正确；琥珀 = 复习/提醒；朱砂 = 错误/危险。
5. **暗色是同一张桌子在夜里**：暖黑底、暖白字，不使用冷灰。

---

## 3. 设计决策摘要

| Decision | Intent | Reasoning | Trade-off | Validation |
|---|---|---|---|---|
| 暖纸色体系取代冷灰 | 降低长时间学习刺激 | 暖底 + 墨字更接近纸张与阅读场景，和衬线英文自然衔接 | 需要重新校准所有灰阶与对比度 | 明暗主题下对比度 ≥ 4.5:1 |
| 墨绿单一主色 + 琥珀仅作复习提示 | 固定操作语义 | 解决现有主按钮权重随模式互换的问题 | 视觉冲击弱于紫色渐变，需要靠排版建立记忆点 | 用户测试能指出主操作 |
| 衬线用于标题/英文正文，无衬线用于界面 | 建立书桌气质同时保证可读性 | 标题与练习中的英文是内容主体；控件与元信息需要清晰 | 宋体在小字号下可读性差，需限制在 ≥16px | 1440 与 375 视口检查 |
| 首页合并为「当前词库 + 今日便签 + 账本横条 + 书架」 | 降低首页模块竞争 | 决策信息集中，统计与阅读降级为支撑 | 推荐词库从首页移除，需保证发现入口可达 | 首屏即可开始学习 |
| 侧栏收窄为 76px 书页边栏 | 释放横向空间 | 现有 4.5rem 收起态已存在，沿用用户肌肉记忆 | 窄屏或无图标经验的用户需要文字标签 | 图标 + 10px 标签可见，提供 tooltip |
| 首页不展示推荐词库 | 明确页面职责 | 选词库属于词库库页面，不在学习首页争抢焦点 | 新用户发现词库依赖「发现更多」与首次引导 | 从首页两步内到达词库库 |
| 保留现有 CSS 变量别名 | 降低迁移风险 | 全仓大量 `bg-primary/second/...` 与 `card` 依赖旧变量 | 短期内存在新旧 token 并存 | 逐页替换后移除历史别名 |

---

## 4. 设计 Token

实现位置：`app/assets/css/main.scss`（CSS 变量）、`uno.config.ts`（shortcuts）。新 token 为唯一事实来源，旧变量做映射别名，阶段完成后再清理。

### 4.1 颜色

#### Light

| Token | 值 | 用途 |
|---|---|---|
| `--paper` | `#f5f1e8` | 页面背景 |
| `--paper-raised` | `#fbf8f1` | 便签、对话框、面板、输入框 |
| `--paper-sunken` | `#ebe5d8` | 轨道、hover 底、弱分隔块 |
| `--paper-hover` | `#e6dfd1` | 列表/导航 hover |
| `--rail` | `#efe9dc` | 侧栏/书页边栏 |
| `--ink` | `#2a241d` | 主文字 |
| `--ink-soft` | `#5f5649` | 次文字 |
| `--ink-faint` | `#8a7f6e` | 弱文字/占位 |
| `--hairline` | `#dcd3c2` | 主分隔线/边框 |
| `--hairline-soft` | `#e8e1d4` | 次级分隔线 |
| `--green` | `#40594a` | 主操作、进度、正确、选中 |
| `--green-deep` | `#2f4438` | 主操作 hover/active |
| `--green-wash` | `#e4ebe2` | 选中底、成功浅底 |
| `--amber` | `#a9763c` | 复习、到期、提醒 |
| `--amber-wash` | `#f1e4d2` | 复习浅底 |
| `--red` | `#a34b3c` | 错误、危险、删除 |
| `--red-wash` | `#f3dfda` | 错误浅底 |
| `--focus-ring` | `rgba(64, 89, 74, 0.35)` | 焦点环 |
| `--scrollbar` | `#c9c0ae` | 滚动条 |

#### Dark

| Token | 值 |
|---|---|
| `--paper` | `#1e1b16` |
| `--paper-raised` | `#26221c` |
| `--paper-sunken` | `#191612` |
| `--paper-hover` | `#2e2921` |
| `--rail` | `#221e18` |
| `--ink` | `#e9e2d5` |
| `--ink-soft` | `#bbb1a0` |
| `--ink-faint` | `#8d8373` |
| `--hairline` | `#3a3329` |
| `--hairline-soft` | `#302a22` |
| `--green` | `#93b09b` |
| `--green-deep` | `#aac4b2` |
| `--green-wash` | `#2c3a30` |
| `--amber` | `#c99761` |
| `--amber-wash` | `#3a2f22` |
| `--red` | `#cc7a6b` |
| `--red-wash` | `#3d2621` |
| `--focus-ring` | `rgba(147, 176, 155, 0.35)` |
| `--scrollbar` | `#4a4338` |

#### 旧变量映射（兼容期）

| 旧变量 | 映射到 |
|---|---|
| `--color-primary` | `var(--paper)` |
| `--color-primary2` / `--color-second` / `--color-card-bg` / `--bg-card-primary` | `var(--paper-raised)` |
| `--color-third` / `--bg-card-secend` | `var(--paper-sunken)` |
| `--color-fourth` | `var(--paper-hover)` |
| `--color-fifth` / `--color-card-active` | `var(--amber-wash)` |
| `--color-main-text` | `var(--ink)` |
| `--color-sub-text` / `--color-font-3` | `var(--ink-faint)` |
| `--color-font-1`（补齐缺失） | `var(--ink-faint)` |
| `--color-font-2` | `var(--ink-soft)` |
| `--color-link` / `--color-select-bg` | `var(--green)` |
| `--color-item-border` / `--color-line` / `--book-border` | `var(--hairline)` |
| `--color-input-bg` / `--color-textarea-bg` / `--color-card-bg` | `var(--paper-raised)` |
| `--color-input-color` / `--color-article` / `--color-translate-main` | `var(--ink)` |
| `--color-input-border` | `var(--hairline)` |
| `--color-input-icon` / `--color-translate-second` / `--color-progress-bar` | `var(--ink-faint)` / `var(--paper-sunken)` |
| `--color-label-bg` | `var(--paper-sunken)` |
| `--color-tooltip-bg` | `var(--paper-raised)` |
| `--color-reverse-white` / `--color-reverse-black` | 保持明暗翻转语义 |
| `--bg-history` / `--bg-book` | `var(--paper-raised)` / 书封 token |

> 约定：新增组件只允许使用新 token；旧组件迁移时逐步替换。禁止再引入 `--el-*`、`--hw-*`、裸 hex、`gainsboro` 等硬编码颜色。

### 4.2 字体

| Token | 值 | 用途 |
|---|---|---|
| `--font-ui` | `"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", -apple-system, sans-serif` | 界面、正文（中文） |
| `--font-serif` | `"Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif` | 页面/区块标题、书名、中文译文 |
| `--font-en` | `"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif` | 英文单词、文章正文、大号数字百分比 |
| `--font-mono` | `"SF Mono", ui-monospace, Menlo, monospace` | 音标、计数、日期、快捷键、进度元数据 |

| 层级 | 字号 / 行高 | 字体 | 用途 |
|---|---|---|---|
| Display | 42 / 1.25（移动 32） | serif | 当前词库名、页面主标题 |
| H1 | 30 / 1.3 | serif | 二级页面标题 |
| H2 | 19 / 1.4 | serif | 区块标题 |
| H3 | 16 / 1.5 | serif | 卡片/文章标题 |
| Body | 14 / 1.6 | ui | 默认正文 |
| Small | 12 / 1.6 | ui | 导航标签、辅助信息 |
| Micro | 11 / 1.4，字距 0.14em | ui | 眉题（如「正在学习」） |
| Metric | 26–62 / 1 | en | 统计数字、百分比 |
| Practice word | 用户设置（默认 48） | en | 练习单词展示 |
| Practice article | 1.6rem / 2.4（移动 1.35rem / 2.1） | en（译文 serif） | 文章练习正文 |

### 4.3 间距、圆角、阴影、层级

- 间距基数 4px：`4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64`。
- 区块垂直节奏：首页 40–44px；页面主内边距 56px（≤1080 视口 32px，≤720 视口 18px）。
- 内容版心：普通页面 `max-width: 1080px`；阅读/帮助正文 `max-width: 780px`。
- 圆角：书封 2–6px；控件 6–8px；便签/对话框 10–12px；胶囊 999px。
- 阴影：只保留 `--shadow-sheet`（便签）、`--shadow-dialog`、`--shadow-pop`（浮层）三档；列表、卡片默认无阴影。
- z-index：导航 100；面板 500；对话框 999+；Toast 9999。

### 4.4 动效

- 控件 hover/focus：150–180ms ease。
- 面板/对话框：250–300ms ease。
- 页面切换与列表：不做花哨位移；保留现有练习反馈（正确/错误抖动、光标闪烁）但颜色 token 化。
- 全站尊重 `prefers-reduced-motion: reduce`。

---

## 5. 布局外壳

### 5.1 桌面侧栏（书页边栏）

- 宽度 76px，固定左侧，`--rail` 背景，右侧 1px hairline。
- 顶部 36×36 方章 logo「TW」（衬线），可点击回首页。
- 主导航：单词 / 文章 / 反馈 / 文档 / 帮助；每项 56px 宽，图标 19px + 10px 标签竖排。
- 激活态：`paper-raised` 底 + `green` 图标文字 + 左侧 2px 墨绿标记。
- 底部：主题切换、设置；分隔线 32px。
- 可选：保留「展开侧栏」能力时，展开宽度 208px，样式为书页目录；默认收起。
- 移动端（≤720px）：变为顶部横向滚动导航条，logo + 图标文字同行。

### 5.2 顶栏

- 高度 64px，仅底部分隔线；内容与版心对齐（max-width 1080）。
- 左侧：日期（或当前页面的面包屑/名称）；右侧：语言切换 + 主题（若未放侧栏）。
- 语言菜单改为可点击 + 键盘可操作，不再 hover-only。
- 浮动的右上角图标组取消，避免与页面标题、搜索按钮重叠。

### 5.3 页面骨架

- 普通页面：`顶栏 → 标题/焦点区 → 账本横条/内容区 → 书架/列表`。
- 练习页面：全屏画布（不套版心），中心为打字区，底部悬浮「账本条」，右侧/抽屉为内容面板。
- 响应式断点沿用业务关键值：`1440px`（面板切模态）、`768px`（移动导航）、`480px`（紧凑 footer）；视觉断点补充 `1080px`、`720px`。

---

## 6. 组件规范

### 按钮

| 类型 | 样式 | 用途 |
|---|---|---|
| Primary | `green` 填充、纸白文字、圆角 8、高 40–44 | 每屏唯一主操作 |
| Outline | 透明底 + hairline 边框 + ink 文字 | 次操作（自由练习、继续练习） |
| Quiet/Text | 无边框、`ink-soft`，hover 变 `green` 或加下划线 | 修改、管理、查看词表 |
| Danger | `red` 文字/边框；破坏性确认用 `red` 填充 | 删除、清空数据 |
| Icon | 34×34 圆角 8，hover `paper-sunken` | 工具按钮，必须有 aria-label 与 tooltip |

- 高度：small 34 / normal 40 / large 44；相邻按钮间距 ≥8px，取消旧的自动 `margin-left: 1rem`。
- 禁用态：opacity 0.5 + `cursor: not-allowed`，周边给出原因入口（tooltip 或说明链接）。
- 加载态：按钮内联旋转图标，保持宽度不跳动。
- 移除 `orange` 类型；所有模式切换不再改变主按钮颜色。

### 便签 / Sheet

- `paper-raised` + 1px `hairline` + 圆角 10 + `--shadow-sheet`。
- 用于：今日任务、练习侧面板、对话框、空状态卡片。
- 普通列表分组不用 Sheet，改用 hairline 分隔。

### 书封（Book cover）

- 竖版比例 128×176（移动 118×166），圆角 2/6，左侧 6px 书脊 + 1px 高光。
- 封面底色：`--cover-sage / ochre / slate / clay / neutral`；深色主题使用暗对应色。
- 内容：左上角分类小字或「在读」标记；中部衬线书名；底部 3px 进度条 + 百分比。
- 在读：1px `green` 描边 + 2px offset + 「在读」标记；hover 上浮 4px。
- 新建词库：虚线空书位 108×176，只有 `+` 与「新建词库」。

### 表单与输入

- 输入框 `paper-raised` 底、1px hairline、圆角 6、高度 38–40；focus 边框 `green` + 3px `--focus-ring`。
- 文本域同样式；错误态边框 `red` + 下方 12px 错误文字并与输入框 `aria-describedby` 关联。
- Select / Radio / Checkbox / Slider 统一圆角与主色，移除默认蓝色。

### 对话框 / 面板 / 抽屉

- 遮罩 `rgba(30, 25, 18, 0.45)`；窗口 `paper-raised`、圆角 12、hairline、`--shadow-dialog`。
- 标题用 serif 20px；关闭按钮 34px 图标按钮；底部操作右对齐（取消在左、确认在右、危险操作使用 danger）。
- 增加焦点陷阱、初始焦点与关闭后焦点归还。
- 移动端全屏化：底部抽屉或全屏页，最大宽度 100%，内边距 16px。

### Toast / Tooltip / Popover

- Toast：`paper-raised` 便签 + 左侧 3px 语义色条 + 语义图标；不再使用整块饱和色背景。
- Tooltip：`paper-raised` + hairline + `--shadow-pop`，最大宽度 280px；同时支持 focus 触发。
- Popover/菜单：`paper-raised` 便签，列表项 hover `paper-sunken`。

### 列表 / 表格

- 列表行：无卡片包裹，行间 1px `hairline-soft`；hover `paper-raised`；主标题 + 次要元信息；右侧操作默认弱化，hover 明确。
- 表格：表头 `paper-sunken`、行高 ≥44、数字等宽、无斑马纹；分页弱化到右下。
- 空/加载/错误：空状态用衬线一句话 + 单一操作；加载用 `paper-sunken` 骨架行；错误用内联提示 + 重试按钮，不静默留白。

### 练习底部账本条

- 悬浮底部，宽度与练习区一致；`paper-raised` + 顶部 hairline + 圆角 10 + `--shadow-sheet`。
- 第一行：4px 进度线；第二行：记录 / 时间 / 正确率（serif 数字 + 11px 标签）；第三行：图标工具条，按钮 36px，支持移动端 44px 触控。
- 折叠态：仅保留 6px 进度细条与展开按钮。

### 侧面板（练习页 / 词表面板）

- `paper-raised` Sheet，左侧 1px hairline；标题为衬线书名 + 计数。
- 列表项同通用列表；活跃/正在练习词用 `green-wash` 底 + 左侧 2px 绿条。
- ≤1440px 变为全屏抽屉或模态，避免在内容区上直接叠加导致遮挡；打开时焦点移入面板。

### 设置导航

- 左侧目录式 tabs（宽 180px，每项 40px），激活态 `paper-raised` + 左侧 2px 绿条；右侧内容区 `paper-raised` 便签或直接版心。
- 移动端 tabs 变为横向滚动条；tab 状态同步到 `?index=` 并可刷新/分享。
- 危险操作归入「危险区域」，与普通操作分开，需二次确认。

### 图标

- 以 Fluent 线性图标（`*20Regular`）为主，统一 18/20px；激活态可用 Filled。
- 保持现有 `unplugin-icons` 自动导入，不一次性替换全部图标名；逐页统一尺寸与 `currentColor`。
- 所有纯图标按钮必须有 `aria-label` 或可见 tooltip。

---

## 7. 页面蓝图（全应用）

### `/` 落地页

- 布局：使用与主应用同一纸色体系（`paper` + `rail` 顶栏或同款顶栏），移除紫色渐变与 Google Fonts 依赖。
- 顶栏：方章 logo + 单词 / 文章 / 资源 / 帮助 + GitHub + 主题切换；移动端提供真实可展开菜单（修复当前死按钮）。
- Hero：左文右「打字 Demo 便签」。标题用本机 Georgia/宋体，强调墨绿；CTA 主按钮「开始练习」，次按钮 GitHub；价值点改为简短标签，数字不写死或走 i18n。
- Demo 卡片：纸面便签 + 顶部细标签；输入正确 `green`、错误 `red`；空闲态提供清晰聚焦提示（不持续抖动）；键盘焦点可见。
- 移动端：单列，先说明与 CTA，再 Demo（可用可点击键盘触发或直接跳转练习），小程序码放在页面较后位置；移除「手机未优化」作为首屏干扰。
- 底部：简洁页脚（开源地址、文档、帮助），无广告位。

### `/words` 单词首页（已确认样张）

- 结构：书页边栏 + 顶栏 → `desk`（左当前词库：眉题/衬线书名/词数/更换词库/大号百分比/进度线/调整进度；右今日任务便签：新词数/复习数/开始智能学习主按钮/自由练习/任务词表）→ 账本横条（三项统计 + 7 天柱状 + 继续阅读）→ 书架（4 本书 + 新建词库；管理、发现更多）。
- 无词库状态：左侧书位展示「选择一本词库」，主按钮「选择词库」；今日便签禁用并弱化；书架仅显示新建入口。
- 模式选择：原下拉多模式收进「开始智能学习」旁的次级菜单或独立「练习模式」入口，不改变主按钮外观；`智能/复习/随机复习/测试/自定义` 逻辑保留。
- 每日目标修改、进度调整、任务词表沿用现有对话框，但改为新样式。
- 统计：沿用现有日历数据；日历入口在「书桌记录」区域，点击某天打开新样式记录对话框。
- 移除：首页推荐词库列表、重复词库选择入口、硬编码颜色。

### `/dict-list` 词库库

- 版心 1080；页头：返回 + 衬线标题「词库」+ 搜索框（默认展开，占位「搜索词库」）。
- 分组按分类/标签，标题用 H2，列表行展示：迷你书封 36×48、书名、词数、当前在读标记、右侧「选择/查看」。
- 状态：加载骨架 6 行；错误行内重试；搜索无结果用衬线空状态 + 清除搜索；当前词库在浏览模式也标注「在读」。
- 修复搜索空值保护与 i18n 缺失。

### `/dict` 词库详情 / 编辑

- 桌面：顶部返回 + 衬线词库名 + 右侧操作（开始学习主按钮、创建副本、测试、编辑）。
- 主体两栏：左侧单词表（Sheet 内表格，搜索/排序/导入/导出/添加工具条），右侧编辑表单（Sheet，10 个字段分组：基础信息、释义、例句、短语、同义词、词根词源）；字段不再挤在一个长列表，使用可折叠分组。
- 修改未保存时切换词或离开需确认；保存按钮区分 dirty/disabled。
- 移动端：顶部 tabs「单词 / 编辑」；表单字段单列。
- 实现层修复：支持按路由 `id` 加载（深链/刷新），不依赖 `runtimeStore.editDict`。

### `/practice-words/[id]` 单词练习

- 画布：`paper` 背景，无卡片包围；顶部轻量条：返回、当前词库名、组进度。
- 中心：音标（mono，`ink-faint`）→ 大号衬线英文单词（用户字号设置保留）→ 释义（`ink-soft`）→ 例句区。输入正确字符 `green`，错误 `red`；错误抖动保留但缩短为 300ms；光标用 `green`。
- 操作行：掌握 / 笔记 / 收藏 / 收藏到词库 / 跳过，用 36px 图标按钮 + tooltip；hover 才显示快捷键提示。
- 释义/例句：保持现有显隐策略与设置；区块用 hairline 分隔，不再用虚线 `#ababab`。
- 右侧面板：Sheet 样式词表，标题含词库名与组切换；当前词高亮 `green-wash` + 左绿条；可通过底部按钮开合。
- 底部账本条：进度线 / 记录 / 时间（可暂停）/ 错误数 / 工具栏；暂停横幅改为页面顶部便签条，不再覆盖操作。
- 完成态：`Statistics` 对话框改为新便签样式（衬线标题 + 数字网格 + 主要操作「再来一组 / 返回词库」），结算中显示内联 loading。
- 冲突/同步对话框：说明简短、操作明确（重新加载主按钮 / 保留当前进度次按钮）；不可通过点击遮罩误关。
- 移动端：工具栏 3 列布局、触控 44px；面板全屏抽屉；注意安全区。

### `/words-test/[id]` 单词测试

- 单栏版心 780；顶部：进度 `3 / 20`（mono）与退出按钮；标题用衬线。
- 题干：单词（衬线大号）+ 发音 + 收藏；选项四行纸面列表（A–D 字母键帽 + 释义），hover `paper-raised`，选中/正确/错误用固定语义色；提交后显示单词与读音。
- 新增结果态：完成后展示结果便签（答对 x/y、错词列表入口、再来一次、返回词库），不再静默跳转。
- 退出时若有进度需确认；键盘 A–D / Enter 保留，选项可聚焦。

### `/articles` 文章首页

- 复用 `/words` 结构：当前书籍（书封 + 书名 + 进度）与「今日阅读」便签（本周记录、开始/继续阅读）；账本横条（本周 7 天与三项统计）；书架（我的书籍 + 新建）。
- 移除与 words 不一致的硬编码统计样式；无书状态与无词库状态同构。
- 推荐书籍从首页移除，保留「发现更多」入口到 `/book-list`。

### `/book-list` 书籍库

- 与 `/dict-list` 同一列表模式（搜索 + 列表行 + 迷你书封 + 开始/查看）；修复返回按钮大小写 bug、补齐加载/错误/空状态与 i18n。

### `/book/[id]` 书籍详情 / 阅读

- 桌面：顶部返回 + 书名 + 操作（开始学习主按钮、创建副本、编辑、恢复默认弱化）。
- 阅读区：左侧目录列表（Sheet / 细线列表），右侧文章阅读面（`paper` 上直接排版，正文英文衬线 `ink`，译文中文衬线 `ink-faint`，按句对齐）。
- 错位修复：译文定位改为基于 DOM 行内流式对齐或 ResizeObserver 重算，不依赖一次 `getBoundingClientRect`。
- 底部音频工具条保留（播放/倍速/音量/自动下一句/译文/显示模式）；无音频的文章仍显示译文与显示模式控制。
- 移动端：目录变为抽屉；正文单列 1.35rem，译文在句下展开。

### `/practice-articles/[id]` 文章练习

- 画布与单词练习同构：顶部返回 + 书名/篇名；正文排版在纸面上：英文衬线，已输入 `green`、错误 `red`、未输入 `ink-faint`；空格标记用 `hairline`/`green`。
- 底部账本条：进度、记录、时间、正确率与工具（设置/跳过/播放/听写/译文/面板），与单词练习共用组件。
- 新增完成态结果便签；修复书籍完成标记写错字段的问题。
- 面板为目录列表；≤1440px 全屏抽屉。
- 移动端保留隐藏输入与点按聚焦逻辑；去除覆盖子组件样式的脆弱选择器。

### `/setting` 设置

- 版心 1080；左侧目录 tabs：通用 / 记忆曲线 / 单词 / 文章 / 音效 / 数据 / 同步 / 快捷键 / 更新日志 / 关于；桌面 sticky，移动端横向滚动。
- 右侧内容按组用 hairline 分段；每个设置项：标题 + 简短说明（只在此类必要处保留）+ 控件右对齐；卡片只用于分组强调。
- 数据管理：导出/导入为主操作；「清空全部数据」「跳过导出」等危险操作红字并归入危险区域，需确认。
- 同步：保留功能，但以状态卡展示连接状态与操作；过时提示不占据主视觉。
- 快捷键：按键录制可 Esc 取消、重复冲突提示、恢复默认；控件可键盘聚焦。
- 响应式补齐；`?index=` 与当前 tab 双向同步；错误横幅跳转使用正确索引。

### `/help` `/doc` `/feedback` `/about` `/error`

- Help：版心 780；标题 + 简短引导 + 可折叠问答列表（hairline 分隔）；修复答案 key 对调、硬编码与移动端宽度；底部保留反馈与 GitHub 入口但排版为按钮/链接。
- Doc：版心 1080；页头标题 + 分类筛选（下划线 tabs，非圆按钮）；资源以列表/封面卡片网格展示，遵循新 token；修复 `dark:` 跟随系统的问题（改为 `html.dark` 或 token）；去重数据；i18n。
- Feedback / About：统一为一个关于页结构（保留两个路由重定向或同组件），内容分组（项目、联系、开源、版本），移动端自适应。
- Error：使用 `empty` layout 但补全样式与主题 token；提供「返回首页」主按钮与「返回上一页」次按钮，文案 i18n。

---

## 8. 状态与可访问性规范

### 状态矩阵

| 状态 | 视觉 | 行为 |
|---|---|---|
| Loading | 骨架行/块，`paper-sunken`；按钮内联 spinner | 保持布局稳定，禁止整页白屏 |
| Empty | 衬线一句（如「还没有词库」）+ 一个主操作 | 不写长篇说明 |
| Error | 内联便签/行内提示 + `red` 图标 + 重试按钮 | 不吞异常；网络失败保留已有内容 |
| Pending/Disabled | opacity 0.5，禁用语义 | 说明为何不可用（tooltip/链接） |
| Success | Toast 便签 3 秒；关键结果用结果便签 | 不打断输入焦点 |
| Offline/Sync 冲突 | 顶部便签条或明确对话框 | 提供可理解的二选一操作 |

### 可访问性清单

- 所有交互元素使用 `button`/`a`，或具备 `role`、`tabindex`、键盘事件。
- 全局 `:focus-visible`：2px `green` 轮廓 + 2px offset；深色用 `--green` 亮色。
- 对话框：焦点陷阱、Esc 关闭（不可关闭的冲突框除外）、关闭后焦点归还。
- Tooltip 支持 hover + focus；语言菜单可点击展开并用方向键/ Esc。
- `aria-current="page"` 用于导航激活态；移动端练习路由正确高亮。
- 图标按钮 `aria-label`；表单 label 关联、错误 `aria-describedby`、Toast `aria-live="polite"`。
- 对比度：正文 ≥4.5:1，大字 ≥3:1；`ink-faint` 仅用于非关键元信息。
- `prefers-reduced-motion` 下禁用装饰动画、光标闪烁降级为静态。
- 触控目标 ≥44px（移动端）。

---

## 9. 迁移与实现约束

1. **Token 兼容**：保留 `uno.config.ts` 的旧 shortcut 名称（`bg-primary`、`bg-second`、`card` 等），先改值并新增语义 token；后续逐页替换。`card` shortcut 改为无阴影、圆角 10、`paper-raised`。
2. **硬编码颜色岛屿**：优先替换 `WordTypingCore.vue`、`TypeWord.vue`、`article/TypingWord.vue`、`article/Space.vue`、`TypingArticle.vue`、`Progress.vue`、`Switch.vue`、`ToastComponent.vue`、`words.vue`、`articles.vue`、`doc.vue`。
3. **缺失变量**：补齐 `--color-font-1`，移除 `--el-*`、`--bg-color`、`--hw-*`。
4. **断点**：保留 1440 / 768 / 480 的行为契约；新增 `1080`、`720` 仅用于视觉布局。
5. **练习页布局耦合**：`PracticeLayout` 的 `practice / panel / footer` 三个 slot 与 `--toolbar-width`、`--article-width`、`--word-panel-margin-left` 等变量保留，先换皮再调几何，避免一次性重写练习逻辑。
6. **第三方**：`@imengyu/vue3-context-menu` 样式通过覆盖改为纸面主题；`vue-virtual-scroller` 保持；`vxe-table` 未使用不处理。
7. **i18n**：新增/迁移文案进入 `i18n/locales/zh.json` 与 `en.json`，其余语言可先回退；逐步替换盘点中列出的硬编码中文。
8. **主题**：`theme.ts` 修复 `auto` 实时跟随系统；`uno.config.ts` 增加 `dark: 'class'`（如 Uno 版本支持）或统一改 token；落地页移除独立 `--hw-*`。
9. **数据与逻辑不变**：存储、FSRS、同步、练习结算、快捷键、路由结构保持；只允许为修复 UI 阻塞 bug（深链加载、返回按钮、结果态、i18n）做必要逻辑改动，并在提交说明中标注。
10. **删除/替换现有文件**：不删除用户数据与已有功能入口；不覆盖未提交改动；分阶段提交前征求确认。

---

## 10. 实施阶段与验收

### Phase 0 · 设计基石
- 更新 `main.scss` 新 token + 旧变量映射 + 暗色；`uno.config.ts` 调整 shortcut；主题 hook 修复。
- 验收：`pnpm build` 通过；明暗主题全站不出现不可读区域；无新增硬编码颜色。

### Phase 1 · 基础组件与外壳
- `BaseButton / BaseIcon / Dialog / Toast / Tooltip / Switch / Progress / Input / Select / Checkbox / Textarea / PopConfirm / BasePage` 换肤；`default.vue` 76px 边栏 + 顶栏；`empty.vue`/`error.vue`。
- 验收：组件页/现有页面无布局破坏；键盘 focus 可见；基础组件暗色正常。

### Phase 2 · 单词学习首页与词库
- `/words` 按样张实现；`Book.vue` 书封；`/dict-list`、`/dict`。
- 验收：1440/768/375 截图核对；无词库/有词库/加载/错误状态完整；现有模式下拉、任务词表、设置对话框功能等价。

### Phase 3 · 练习核心
- `/practice-words/[id]`、`/words-test/[id]`、`WordTypingCore`、`TypeWord`、`WordMetaPanel`、`Panel`、`Footer`。
- 验收：打字正确/错误/光标/听写/自测/显示隐藏策略不回归；底部账本条在三种视口正常；结果态可用；快捷键测试通过。

### Phase 4 · 文章流程
- `/articles`、`/book-list`、`/book/[id]`、`/practice-articles/[id]`、`TypingArticle`、`ArticleAudio`。
- 验收：译文对齐不漂移；完成结果态；移动端输入聚焦正常；无音频文章控制可用。

### Phase 5 · 落地页、设置与次级页面
- `/`、`/setting`、`/help`、`/doc`、`/feedback`、`/about`；全站响应式与无障碍收尾；i18n 清理。
- 验收：暗色全页覆盖；移动端导航激活态正确；设置页工具栏可用；对比度与 focus 检查通过；最终 `pnpm build` 通过。

> 每个阶段完成后：提供改动摘要、截图/预览、实际运行的检查命令与结果；先审查 `git diff` 再询问是否提交。

---

## 11. 待验证事项与开放问题

1. 宋体标题在 Windows（SimSun/Noto Serif CJK）上的渲染效果与字重，需要实际跨平台检查。
2. 暖纸色在低亮度屏幕/强光下对比度，需要用户实测。
3. 76px 边栏对现有「展开侧栏」习惯的影响：是否保留 hover 自动展开，或仅提供固定收起态 + 设置项。
4. 落地页是否保留小程序码与互动 Demo 的优先级，需要产品确认。
5. 练习页主按钮之外的工具条图标较多，移动端是否需要进一步收进「更多」菜单。
6. i18n 14 种语言中，新文案是先补齐中英再逐步补全，还是一次性补齐。
