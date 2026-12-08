# 资产管理页面 README

更新日期：2026-10-16。页面入口：`/assets-skills`。

本文面向产品、前端、后端和评测数据同学，说明当前资产管理页的页面结构、筛选与二级交互，以及完整展示这些信息所需的数据。当前实现是本地 Mock Demo；文中的“真实数据接入要求”用于后续接口对接，不表示服务已经接入。

## 1. 页面解决什么问题

资产管理围绕“资产 → 固定版本 → 归因及进化轮次 → 驱动进化的来源 Trace”组织信息，回答以下问题：

1. 某类资产在所选时间内的产物表现如何，包含哪些具体资产？
2. 某个资产的不同版本分别得多少分，目前部署在哪里？
3. 某个版本由哪些归因驱动形成，经历过哪些进化轮次？
4. 每一轮关联哪些经过 Eval Agent 评测的 Trace，能否回查原始任务及评测？
5. 能否下载保留筛选范围、分数、版本、状态和回查链接的 HTML 报告？

这里的“资产”是统一分析目录，既包括 Skill，也包括 Memory、Tool、System Prompt 等能力对象。目录资产与旧版用于文件审核、脱敏的 `Asset` 实体不同，接入时应使用稳定的目录资产 ID。

### 核心口径

| 概念 | 含义 |
| --- | --- |
| 资产版本 | 某个资产自身的固定版本，不是 Agent 发布版本 |
| 源版本 | 出现问题、被评测并驱动本次进化的执行版本 |
| 进化版本 | 本轮进化形成的结果版本，可以尚未部署 |
| 驱动进化的关联 Trace | 有明确归因和来源关系、经过评测、实际驱动该轮进化的任务 Trace |
| 版本产物分 | 使用这个版本执行后生成的产物的最终评分 |
| 来源 Trace 分 | 驱动该版本进化的旧任务产物评分，可能来自更早版本 |
| 进化阶段 | 本轮进化目前处理到哪里 |
| 版本生效状态 | 结果版本是否部署、灰度、上线、对用户生效或回滚 |

例如：`1.1.0` 的低分 Trace 驱动形成 `1.2.0`。选择 `1.2.0` 时，产物平均分统计 `1.2.0` 自己的产物；下方驱动 Trace 仍显示来源执行版本 `1.1.0`。这两组评分分别统计。

## 2. 页面和二级交互结构

当前资产详情通过同页筛选和展开呈现，没有独立的 `/assets/:id` 子页面。

```text
资产管理 /assets-skills
├─ 范围筛选
│  ├─ 资产类型 → 具体资产 → 资产版本
│  └─ 个人 Skill：资产类型 → User ID → 个人 Skill → 资产版本
├─ 类别总览                         选择类型、未选具体资产
│  ├─ 汇总指标与月度平均分历史
│  └─ 分类资产表现 → 点击资产进入同页具体资产状态
└─ 具体资产                         已选具体资产
   ├─ 资产表现：版本指标、历史分数图、版本状态表
   ├─ 进化历史：归因、源/结果版本、阶段、生效状态
   │  └─ 点击 Trace 数量 → 展开并定位该轮驱动 Trace
   └─ Trace 产物表现                默认收起，每页 10 条
      └─ 点击 Trace ID → Case / Trace 详情 → 返回来源

下载报告 → 独立 HTML 文件，保留平台回查链接
```

本期可见页面不提供“上传个人资产”“规划个人 Skill”“资产治理台账”，也不展示触发数据集、准出数据集或数据集跳转。底层旧实体和数据集记录保留，不等于删除历史数据。

## 3. 范围筛选

### 3.1 筛选项

| 筛选项 | 选项及逻辑 | 需要的数据 |
| --- | --- | --- |
| 资产类型 | 品味库 Skill、生产 Skill、个人 Skill、Memory、Tool、System Prompt、其他能力 | 资产目录的 `kind` |
| User ID | 仅个人 Skill 出现，固定为第二项，必须先选择用户 | 个人资产的明确 owner 绑定关系 |
| 具体资产 / 个人 Skill | 普通类型列出该类型资产；个人 Skill 只列出已选用户的 Skill | 目录 ID、名称、类型、owner、Skill ID |
| 资产版本 | 选定具体资产后启用；支持默认最新、某个固定版本、全部版本（历史） | 该资产版本清单、当前版本引用、版本状态 |
| 搜索资产 / 版本 / 进化项 | 匹配资产名称、ID、描述、类型、版本及关联归因；作用于资产候选范围 | 可搜索的目录、版本和归因字段 |
| 预设时间窗口 | 全部时间，或明确起止时间的业务窗口 | 窗口 ID、名称、起止时间 |
| 开始 / 结束 datetime | 支持两个自定义时间，也支持单边时间条件 | 可比较的完整时间戳 |
| 下载报告 | 普通资产选择类型或具体资产后启用；个人 Skill 还需有有效 User ID；结束早于开始时禁用 | 当前筛选下的完整统计和明细 |
| 重置筛选 | 清除资产页筛选、版本、用户及 Trace 定位条件 | 不修改底层数据 |

资产类型枚举：`TASTE_SKILL`、`PRODUCTION_SKILL`、`PERSONAL_SKILL`、`MEMORY`、`TOOL`、`SYSTEM_PROMPT`、`OTHER_CAPABILITY`。

### 3.2 个人 Skill 必选级联

顺序固定为：**个人 Skill → User ID → 该用户的个人 Skill → 版本**。

- 未选 User ID：个人 Skill 下拉和版本下拉禁用，不展示跨用户统计、历史或报告。
- 选定用户、未选具体 Skill：可查看该用户全部个人 Skill 的汇总，并可下载这个用户范围的报告。
- 选定具体 Skill：显示该 Skill 的版本、表现、进化历史及驱动 Trace。
- 切换或清空用户：清空原 Skill、版本、进化轮次、Trace 展开及页码。
- 切换到其他资产类型：清除 User ID 条件。
- 直接打开个人 Skill 链接且未指定用户：从明确的资产 owner 关系恢复用户。
- URL 显式指定未知用户：清空无效用户和下游条件，不回退到全部用户。
- URL 指定有效用户但 Skill 属于其他用户：保留用户，清空冲突 Skill 和下游条件。

owner 不能根据“谁调用了 Trace”反推；同名 Skill 在不同用户下是不同资产实例。个人产物和驱动 Trace 还会检查其 Session 用户是否与 owner 一致。

### 3.3 版本与切换清理

“最新版本”优先由目录的 `currentVersionId` 决定，缺失时使用当前状态版本，再回退到排序后的可用版本；不是直接取数字最大的版本号。全部版本的正式 URL 值是 `__ALL_ASSET_VERSIONS__`，兼容旧值 `ALL`。

| 用户操作 | 联动结果 |
| --- | --- |
| 修改资产类型 | 清除用户、具体资产、版本及 Trace 定位 |
| 修改 User ID | 清除具体 Skill、版本及 Trace 定位 |
| 修改具体资产 | 回到默认最新版本，清除 Trace 定位 |
| 修改版本 | 清除 Trace 轮次定位、展开及页码，重新计算所选版本数据 |
| 搜索排除了当前资产 | 清除该资产和版本，展示匹配的类别范围 |
| 返回该类型全部资产 / 该用户全部 Skill | 清除具体资产、版本及 Trace 定位，保留搜索和资产时间条件 |

### 3.4 时间窗口口径

预设窗口与自定义 datetime 互斥：选预设会清空手动起止时间；修改任一手动时间会清除预设窗口 ID。起止边界均包含，结束早于开始时显示错误并禁止下载。

同一筛选窗口对不同数据使用不同业务时间：

| 区域 | 用于筛选的时间 | 说明 |
| --- | --- | --- |
| 产物平均分、已评测产物、类别月度曲线 | `queryAt` | Query 发生时间；旧数据依次回退到 Trace 开始时间、评测时间 |
| 进化历史、进化项数、驱动 Trace | 进化贡献记录的 `createdAt` | 按进化记录时间限定轮次，再查该轮来源 Trace |
| 具体资产曲线横轴 | 版本 `effectiveFrom` → `releasedAt` → `createdAt` | 是版本生效或创建时间，不是来源 Trace 的 Query 时间 |
| 当前部署状态 | 当前版本部署记录 | 历史时间筛选不会把当前部署状态改写成当时状态 |

因此，窗口内的进化记录可以引用窗口前的 Query，曲线上的版本时间也可以早于筛选起点。统计仍来自窗口内的对应产物。

真实数据应提供带时区的 ISO 8601 时间。当前 datetime 输入按浏览器本地时区解释，报告时间以 `Asia/Shanghai` 展示；类别月份和图中日期标签直接使用记录中的年月/日期，正式接入需统一月度统计时区。

## 4. 类别总览

显示条件：已选资产类型、未选具体资产；个人 Skill 还必须选定 User ID。

### 4.1 指标与曲线

| 展示项 | 当前计算口径 |
| --- | --- |
| 资产数 | 当前类型、用户和搜索范围内的目录资产数；无评分资产仍保留 |
| 产物平均分 | 所选时间内去重后、有有效最终评分的产物平均分，范围 0–2 |
| 已评测产物 | 参与平均分的有效产物数，不是所有 Trace 数 |
| 进化项数 | 当前范围内按 `evolutionRecordId` 去重的进化轮次数；相同归因的不同轮次分别计数 |
| 驱动进化的关联 Trace | 当前范围内经精确来源关系校验后，按规范 Trace ID 去重的数量 |
| 类别产物平均分历史 | X 轴为 Query 发生月份，Y 轴为 0–2 平均分，每点显示具体分数 |

类别曲线覆盖窗口内**全部历史执行版本**的产物，不只统计当前线上版本。平均分按产物计算，不能先求各资产均分再简单平均；多个资产关联同一产物时，类别总体只计算一次。

### 4.2 分类资产表现列表

每行一个资产：资产名称及 ID、当前版本、当前状态、窗口产物均分、评测产物数、进化项数、驱动进化的关联 Trace 数、最近更新时间。

点击资产名称或行，在同一资产页进入具体资产状态，默认最新版本，保留搜索和资产时间条件。单资产行保留各自的产物关系；同一产物可能关联多行，因此不能简单相加每行的产物数量来代替类别总量。

## 5. 具体资产与版本表现

选定具体资产后展示：资产表现、进化历史、Trace 产物表现三个区域。

资产表现包含产物平均分、已评测产物、进化项数、驱动进化的关联 Trace，以及版本曲线和版本表。

| 版本模式 | 曲线、版本表 | 历史与驱动 Trace |
| --- | --- | --- |
| 默认最新 / 固定版本 | 只展示这个版本的数据；有分数时可只有一个点 | 只展示结果版本为此版本的轮次及来源 |
| 全部版本（历史） | 展示所有有评分版本的点，标注时间、版本号和分数；版本表保留无分版本 | 展示该资产在窗口内所有轮次，包括结果版本尚待确认的历史记录 |

版本表列：资产版本、当前状态、平均产物分（0–2）、评测产物数、驱动进化的关联 Trace 数、各归因关联的 Trace 数。

曲线缺分不补零；只有一个评分点时显示点、数值和版本，不虚构历史连线。全部版本没有任何评分时显示“暂无评测结果”。

## 6. 进化历史与轮次下钻

每行是某个资产的归因及进化轮次关联记录，按进化时间倒序展示：

| 列 | 内容及交互 |
| --- | --- |
| 归因 / 进化项 | 对应归因名称，沿用平台归因字典，不自行拼接新分类 |
| 源版本 → 进化版本 | 同时保留问题发生版本与形成版本；缺少可证明结果时显示待确认 |
| 进化时间 | 该条贡献记录创建时间 |
| 驱动进化的关联 Trace | 去重数量；点击后展开下方明细，仅定位该轮次，回到第 1 页；0 条时不可点击 |
| 进化阶段 | 带文字的状态圆点、原因、已知事件时间 |
| 版本生效状态 | 独立的生效状态、原因和已知时间；个人 Skill 标明绑定用户 |

同一归因可以多次进化，不能只按归因名称合并历史。点击某轮次 Trace 数量只缩小下方明细范围，不改变上方版本表现指标和曲线。通过“恢复全部记录”回到当前资产、版本和时间条件下的全部驱动 Trace。

当前资产页历史是带时间的表格和状态说明，不提供独立时间轴子页面。完整模块、归因及流转详情通过来源 Trace 进入 Case / Trace 查看。

### 6.1 进化阶段

正常路径为：待确认 → 积累中（仅聚类）→ 待进化 → 进化中 → 待验证 → 验证中 → 验证通过。直接优化可跳过积累；失败及拒绝为独立分支。

| 状态 | 代表什么，需要什么证据 |
| --- | --- |
| 待确认 | 归因尚未确认，或缺少精确来源、模块评分、有效评测修订关系 |
| 优化方式待确认 | 尚未明确直接优化/聚类优化，或所选方式不符合归因规则 |
| 规则待配置 | 聚类阈值、计数、统计口径或规则引用不完整 |
| 积累中 | 已确认聚类优化，但当前有效样本未达到已配置条件 |
| 待进化 | 条件已满足，尚无处理中的可靠证据 |
| 进化中 | 精确关联的分流已交付/接收，或问题修复、候选编写正在进行 |
| 待验证 | 候选已就绪或存在实验关联，尚无运行中的验证及通过结论 |
| 验证中 | 该轮精确关联的实验/验证正在运行 |
| 待人工复核 | 验证需要人工确认 |
| 验证通过 | 该轮存在明确通过的验证/准出结论；不等于已上线 |
| 验证未通过 | 明确的验证拒绝或准出未通过 |
| 执行失败 | 验证执行失败，不能等同于质量得零分 |
| 分流被拒绝 | 对应处理路径拒绝接收 |
| 不进入进化 | 归因被人工拒绝 |

一条历史行关联多条来源路径时，当前实现优先暴露阻塞/失败或较早阶段，并展示该阶段已知时间，不用某一条路径的通过覆盖其他路径。低分、用户偏好比例或旧 `COMPLETED` 字段都不能单独证明进化已完成。

### 6.2 版本状态与生效状态

版本表读取版本部署元数据，历史行再结合该轮精确发布关系。两处含义一致，但文字侧重点不同：

| 实际记录 | 版本表 | 进化历史中的生效状态 |
| --- | --- | --- |
| Production + ACTIVE | Production · 使用中 | 已上线；个人 Skill 为已对用户生效 |
| Production + CANARY | Production · 灰度中 | 灰度中 |
| Staging + ACTIVE | Staging · 验证中 | 验证环境 |
| NOT_DEPLOYED | 未部署，或待建设 · 未部署 | 未部署 |
| OFFLINE | 历史版本 · 已下线 | 已下线 |
| 精确关联的发布已回滚 | 版本表仍读取部署元数据 | 已回滚，保留回滚原因 |
| 没有结果版本、环境或部署证据 | 当前版本 · 部署待确认 / 候选版本 / 历史版本 / 待建设 | 待确认 |

状态旁的时间来自实际事件或部署更新时间；没有记录则显示“状态时间未记录”，不使用任意更新时间补出虚假的流转时间。

## 7. Trace 产物表现及关联子页面

### 7.1 默认收起与分页

仅选择具体资产后显示本区。默认收起，保留标题、驱动 Trace 数和展开按钮。展开后每页 10 条，收起再展开保留当前页；刷新通过 URL 恢复状态。记录减少时页码限制在有效范围内。

| 列 | 数据含义 |
| --- | --- |
| Trace ID | 完整 ID，点击打开对应 Case / Trace 的评测详情 |
| Query | 该来源评测包记录的任务内容 |
| 产物类型 | PPT / Word / Excel / 生图等实际场景 |
| Trace 执行版本 | 来源任务实际使用的资产版本 |
| 对应进化版本 | 此来源在当前范围内驱动形成的结果版本，可以多值 |
| 驱动归因 | 此来源在当前范围内关联的归因标签，可以多值 |
| 产物评分（0–2） | 来源任务对应评测的产物分，不是新版本平均分 |
| Query 时间 | 来源任务发生时间 |

先按资产、结果版本、用户、时间和选定轮次筛选，再对 Trace 去重和合并标签。同一 Trace 驱动多个已选轮次时只显示一行，保留这些轮次对应的结果版本与归因，不能混入未选中的轮次标签。

### 7.2 哪些 Trace 可以进入

来源必须能追溯到：进化记录 → Finding/人工归因 → 对应评测包 → 对应模块评分 → 原始 Trace。评测包至少已评测或部分已评测，Trace、Case、Session、模块、Skill 及源版本关系必须匹配。

以下内容不直接计入驱动来源：同 Case 下没有明确来源关系的兄弟 Trace、只有验证用途的回归/泛化样本、只有外部统计数量而无实际来源的样本、版本不匹配或用户不匹配的任务。评测修订失效的来源可保留为历史，但不能据此推断当前进化完成。

来源分数按以下顺序读取：存在对应 OUTCOME 模块时，使用其有效人工评分或自动评分，该模块没有可用分数则显示未评分；不存在此模块时，才继续读取包的最终产物分，再查可证明关联的最终产物评测。历史 0–1 分只在展示层转换到 0–2，不改写原始记录。人工仅留结论而未给分时保持未评分，不强行补自动分。

### 7.3 Case / Trace 回查与返回

链接带有 `traceId`、`caseId`、`packageId`、`caseView=eval`、`timeRange=all` 和完整 `returnTo`。使用具体评测包是为了回查驱动进化时的原始评测；不会把它静默替换成一次不相关的新评测。

目标详情当前有 Session 对话、评测中心、产物评测三个 Tab，默认进入评测中心。可以继续查看模块评分、Evidence、人工复核和对应模块的归因/流转历史。此前单独提出的 Case / Trace 改版要求不属于本 README 新增功能。

关闭 Case 详情后，通过“返回来源”恢复原资产、用户、版本、时间、进化轮次、Trace 展开状态和页码。类别列表中的资产链接也保留资产页筛选上下文。

## 8. 下载报告

报告为独立 HTML 文件，下载动作保留当前平台页面，不将其替换为报告。文件包含内置样式与 SVG 曲线，离线打开可以查看排版、颜色、坐标轴、版本标注、具体分数、状态和表格。

| 内容 | 导出规则 |
| --- | --- |
| 筛选快照 | 资产类型、资产、版本、User ID（个人 Skill）、起止时间、报告生成时间 |
| 类别或版本表现 | 与页面相同的汇总与曲线；具体资产保留每版本状态 |
| 进化历史 | 具体资产报告包含；若已定位某轮次，只导出该轮次历史 |
| 驱动 Trace | 导出全部筛选记录，不受页面每页 10 条或默认收起影响 |
| 平台链接 | 返回资产管理、具体资产、精确 Case / Trace，均为生成时平台 origin 的绝对 URL |
| 不包含 | 触发/准出数据集、创建资产入口、后台执行服务 |

类别报告也可以包含该类别的驱动 Trace；平台页面的 Trace 明细区仍要求先选择具体资产。轮次定位只影响报告的历史与驱动明细，不缩小上方版本表现统计。

本地生成报告时链接指向当前本地平台；正式部署后应从正式平台地址生成，或提供稳定的公开平台基址。离线内容可读，但平台跳转需要目标服务可访问且具备相应权限。报告是下载时快照，之后的数据变化不会改写已下载文件。

## 9. 完整展示所需的数据

下表“需要”指页面完整可用所需的数据，不等于当前 TypeScript 字段全部必填。旧数据允许缺字段并显示待确认；真实接口应尽量明确提供。

### 9.1 资产目录与用户绑定

当前模型：`AssetCatalogEntry`，个人 Skill 辅助实体为 `Skill`。

| 字段 | 要求及用途 |
| --- | --- |
| `id`、`name`、`description` | 稳定目录资产 ID、名称、描述，用于选择、搜索、链接 |
| `kind` | 上述七类资产枚举 |
| `status` | 目录生命周期：ACTIVE / CANDIDATE / DEPRECATED / PLANNED |
| `ownerScope`、`visibility` | SYSTEM / TEAM / USER；PUBLIC / PRIVATE |
| `ownerUserId` | 个人 Skill 必需；目录和关联 Skill 的绑定不能冲突 |
| `skillId` | Skill 类资产的具体 Skill 实例 ID |
| `currentVersionId` | 指向该资产的当前版本，用于默认版本选择和列表当前版本 |
| `legacyAssetId` | 可选，兼容旧资产书签 |
| `createdAt`、`updatedAt` | 资产建立和更新时间 |

当前 User ID 列表从已绑定个人资产中提取，不是全量用户目录。真实接入需提供用户到个人 Skill 实例的明确关系，并在服务端落实访问控制。

### 9.2 资产版本及部署

当前模型：`AssetVersion`。

| 字段 | 要求及用途 |
| --- | --- |
| `id`、`assetId`、`version` | 版本唯一 ID、所属目录资产、可读版本号；同一版本号不能跨资产混用 |
| `status`、`description` | 生命周期和版本说明 |
| `createdAt`、`updatedAt` | 版本建立和更新时间 |
| `effectiveFrom`、`releasedAt`、`effectiveTo` | 生效、发布、失效时间；用于曲线定位和版本语义 |
| `sourceEvolutionRecordIds` | 该版本关联的进化记录 |
| `deployment.environment` | Production / Staging；实际环境必须明确 |
| `deployment.status` | ACTIVE / CANARY / OFFLINE / NOT_DEPLOYED |
| `deployment.source`、`deployment.updatedAt` | MOCK / SERVICE / LOCAL，以及实际部署状态更新时间 |

生命周期 ACTIVE 与 Production 上线不是同一字段。正式接入还需明确个人版本实际生效用户；当前页面用目录 owner 表示个人生效范围。

### 9.3 版本产物表现

当前模型：`AssetPerformanceRecord`，关联 `Trace`、`Artifact`、`OutcomeEval`。

| 字段 | 要求及用途 |
| --- | --- |
| `id`、`assetId`、`assetVersionId` | 唯一记录及真实执行资产/版本关系 |
| `traceId`、`caseId` | 来源任务的稳定 ID |
| `artifactId` | 应明确提供，用于按产物去重和支持一条 Trace 多个产物 |
| `outcomeEvalId` | 应关联到最终产物评测，避免把细维度分当最终分 |
| `score`、`scoreScale` | 有效数值 0–2；缺分保持缺失，量纲为 `0-2` |
| `queryAt` | 明确的任务发生时间，服务于窗口及月度统计 |
| `scoredAt`、`updatedAt`、`createdAt` | 用于评测时间和新旧结果排序 |
| `evolutionRecordIds` | 如有，保留关联轮次；不单靠该字段推断驱动来源 |

平均分公式：去重后有效最终产物分之和 ÷ 有效产物数。相同产物重评时选最新记录，排序依次比较 `scoredAt`、`updatedAt`、`createdAt`、ID。最新记录缺分时保持缺分，不拿旧分补齐。没有 artifact ID 的旧数据依次按评测 ID、规范 Trace ID 兜底去重。

现有模型兼容未关联 `OutcomeEval` 的旧分析记录，以及明确标记为最终评分的旧维度名；正式数据应提供 `outcomeEvalId` 和 `isFinal`，不依赖兼容规则判断最终分。

### 9.4 进化索引与实际来源链

当前索引：`AssetEvolutionContribution`；事实来源包括 `EvolutionRecord`、`EvaluationFinding`、人工归因和 `ModuleEvolutionBinding`。

| 字段 / 对象 | 要求及用途 |
| --- | --- |
| 索引 `id`、`assetId`、`evolutionRecordId` | 稳定关联某资产的某次进化 |
| `sourceAssetVersionId` | 明确来源版本；旧 `assetVersionId` 仅作为来源版本兼容值 |
| `resultAssetVersionId` | 明确结果版本；不能默认等于用户正在筛选的版本 |
| `attributionId`、`attributionLabel` | 归因字典 ID 和对应显示名称 |
| `createdAt`、`updatedAt` | 进化记录时间与更新时间 |
| `traceIds` | 来源索引，可用于校验；展示还需证明下述完整关系 |
| `EvolutionRecord.target` | Skill：具体 Skill + 固定源版本 + 归因；非 Skill：模块对象 + 目标 ID + 目标版本 + 归因 |
| `sourceFindingIds`、`sourceAttributionIds` | 本轮明确来源，不能用 Case 全量关联替代 |
| `optimizationMode`、`triggerRuleId` | 直接优化/聚类优化及实际触发规则 |
| Finding、Binding、评测包 | 精确对应 Trace、Case、Session、模块评分、自动评测修订和归因 |
| 分流、Issue、Cluster、Variant | 证明接收、积累、处理中或候选就绪 |
| Experiment、Decision、Release、治理事件 | 证明验证、准出、部署/回滚及发生时间；不要求在资产页展示数据集 |

仅有贡献索引里的 `status=COMPLETED` 或 `traceIds` 不足以生成当前阶段和有效驱动数量。结果版本缺失时，只允许从精确关联、唯一可证明的候选版本恢复，否则显示待确认。

```mermaid
flowchart LR
    A[资产目录及 owner] --> V[固定资产版本]
    V --> P[版本执行产物与最终评分]
    V --> E[归因及进化轮次]
    E --> B[Finding / 模块评分 / 评测包]
    B --> T[来源 Trace / Case / Session]
    E --> S[分流 / 候选 / 实验 / 准出]
    E --> R[结果版本及部署记录]
```

### 9.5 回查需要的任务及评测数据

最小可回查数据包括：Trace ID、Case ID、Session ID、Query、Query 时间、产物类型、实际执行版本、Session 用户、产物 ID、评测包 ID/状态、模块评分及修订 ID、Finding、Evidence，以及对应 Case / Trace 详情可读取的原始记录。

Trace ID 和 Session ID 一律以字符串存储、传输和比较，即使全部由数字组成也不能转为 JavaScript `number`，避免长 ID 精度丢失。存在旧别名时应保留到规范 ID 的映射。

### 9.6 时间窗口数据

每个预设窗口需要 `id`、`name`、`timeRange.from`、`timeRange.to`。自定义起止不要求建立新的窗口实体。数据服务应允许按 Query 时间统计产物，同时按进化事件时间查历史，不能只提供一个不说明含义的 `time` 字段。

## 10. 真实数据接入清单

以下是数据服务职责建议，当前没有新增这些 API，也不固定接口路径：

| 数据能力 | 输入范围 | 返回内容 |
| --- | --- | --- |
| 用户/资产候选 | 类型、User ID、搜索 | 有权限的用户与资产列表、owner、当前版本引用 |
| 版本清单 | 目录资产 ID | 全部历史版本、生命周期、时间、部署状态 |
| 表现统计 | 类型或资产、用户、版本、Query 时间窗口 | 去重分母、平均分、月度/版本分数点、分类行或版本行 |
| 进化历史 | 资产、用户、结果版本、进化时间窗口 | 轮次、归因、源/结果版本、阶段、生效状态、原因和实际事件时间 |
| 驱动 Trace | 上述范围及可选轮次 ID | 完整来源关系、来源评测包、Query、分数、版本、归因及分页总量 |
| 回查和报告 | 精确引用、完整筛选 | 可访问的详情；报告需支持全量导出，不能只返回当前页 |

接入前还需补齐以下契约：

- 非 Skill 资产应有明确的 `assetId ↔ targetId` 映射。当前模块目标以类别匹配为主，不能声称已解决同类别多个 Memory/Tool 实例的全部隔离问题。
- 一条 Trace 同时调用多个资产/Skill 时，应提供每次实际调用的资产及版本关系；当前单个 `skillVersion` 字段不能完整表达多 Skill、多版本执行。
- 模块/产物评分与人工复核应带精确评测包及修订标识。当前版本表现与来源 Trace 评分来自不同投影，正式服务需显式约定最终评分的自动/人工优先规则。
- 当前状态与历史事件分别返回，至少包含状态、原因、事件发生时间、来源引用；缺时间保留缺失。
- 统一统计时区、缺分语义、同产物重复评测规则、共享产物去重规则和版本生效时间。
- 个人资产的用户绑定与权限需由真实身份服务保证，本地筛选不是身份认证。

## 11. 可供对接的展示数据示例

下面是说明界面关系的投影示例，不是完整数据库实体，也不是已发布的接口。示例中的新版本平均分和旧来源评分特意不同。

```json
{
  "scope": {
    "assetType": "PERSONAL_SKILL",
    "ownerUserId": "mock-personal-user-10001",
    "assetId": "asset-catalog-skill-personal-10001-ppt",
    "version": "1.2.0"
  },
  "performance": {
    "averageScore": 1.8,
    "evaluatedArtifactCount": 3,
    "evolutionRecordCount": 1,
    "drivingTraceCount": 12
  },
  "history": [
    {
      "evolutionRecordId": "example-evolution-round-2",
      "attributionLabel": "skill sop错误",
      "sourceVersion": "1.1.0",
      "resultVersion": "1.2.0",
      "createdAt": "2026-10-12T01:00:00Z",
      "drivingTraceCount": 12,
      "stage": { "label": "待验证", "reason": "候选已就绪，尚未运行验证" },
      "effect": { "label": "未部署", "reason": "结果版本尚未部署" }
    }
  ],
  "drivingTraces": [
    {
      "traceId": "2088000000000000001000",
      "caseId": "example-source-case",
      "packageId": "example-source-evaluation-package",
      "query": "按我的个人模板生成经营复盘 PPT",
      "verticalScenario": "PPT",
      "sourceVersion": "1.1.0",
      "resultVersions": ["1.2.0"],
      "attributionLabels": ["skill sop错误"],
      "evolutionRecordIds": ["example-evolution-round-2"],
      "score": 0.5,
      "queryAt": "2026-10-09T02:00:00Z"
    }
  ]
}
```

`drivingTraceCount=12` 表示完整范围数量；示例只截取一条明细。正式分页应明确区分总量和本页条数。

## 12. URL 与恢复逻辑

| 参数 | 用途 |
| --- | --- |
| `assetType` | 资产类别 |
| `assetUserId` | 个人 Skill 绑定用户 |
| `assetId` | 目录资产 ID，兼容 Skill ID 和旧资产别名后归一为目录 ID |
| `assetVersion` | 默认省略；固定可读版本号，或 `__ALL_ASSET_VERSIONS__` |
| `assetQuery` | 搜索词 |
| `assetTimeWindowId` | 预设窗口 ID |
| `assetTimeFrom`、`assetTimeTo` | 自定义 datetime，覆盖预设选择 |
| `assetTraceRecordId` | 定位的进化轮次 |
| `assetTracesOpen` | `1` 展开；默认收起 |
| `assetTracePage` | 驱动明细页码，从 1 开始 |
| `returnTo` | 返回来源页面的路径和完整查询条件 |

旧 `skill`、`skillId`、`skillVersion`、`skillCategory` 参数在资产页归一后清除，避免两套状态互相影响。资产页时间实际使用 `assetTime*` 参数，不将外部页面遗留的通用 `timeRange` 当作资产窗口。

常用本地入口：

- [资产管理](http://127.0.0.1:4174/assets-skills)
- [生产 Skill 类别总览](http://127.0.0.1:4174/assets-skills?assetType=PRODUCTION_SKILL)
- [PPT Builder 全部版本](http://127.0.0.1:4174/assets-skills?assetType=PRODUCTION_SKILL&assetId=asset-catalog-skill-ppt-builder&assetVersion=__ALL_ASSET_VERSIONS__)
- [个人 Skill 先选用户](http://127.0.0.1:4174/assets-skills?assetType=PERSONAL_SKILL)
- [个人 PPT Skill 全部版本](http://127.0.0.1:4174/assets-skills?assetType=PERSONAL_SKILL&assetUserId=mock-personal-user-10001&assetId=asset-catalog-skill-personal-10001-ppt&assetVersion=__ALL_ASSET_VERSIONS__)

## 13. Mock 数据与验收场景

当前新增个人 Mock 覆盖两位用户 `mock-personal-user-10001`、`mock-personal-user-10002`；每位有 PPT 和 Word 两个独立 Skill，各含 `1.0.0`、`1.1.0`、`1.2.0` 三个版本。两位用户的同名 Skill 不合并。

第一位用户的个人 PPT 最新版本示例有 12 条旧版本驱动来源；选择全部版本可看到两轮历史、15 条来源，适合测试分页、版本区别和报告全量导出。增量加载保留已有用户修改、人工复核及冻结历史，不用重置本地存储获得新示例。

部分 Mock 同时存在“待验证”和“已对用户生效”：前者来自验证链路，后者来自独立部署记录。这种状态组合不构成验证通过证明，真实接入应按服务端治理规则解释并处理。

| 验收动作 | 应看到的结果 |
| --- | --- |
| 只选生产 Skill | 完整资产列表、整体月度曲线；无分资产保留 |
| 切换为个人 Skill，未选用户 | User ID 第二，Skill 第三且禁用；无跨用户统计或下载 |
| 选择用户，再选择 Skill | 仅该用户资产，版本可选，表现与历史一致 |
| 切换/清空用户 | 原 Skill、版本、轮次、展开、页码都清除 |
| 选择全部版本 | 各版本分数、部署状态及对应历史同时出现 |
| 修改时间窗口 | 产物按 Query 时间、进化按记录时间过滤，缺分不补零 |
| 点击某轮 Trace 数量 | 下方自动展开，仅显示该轮，页码为 1 |
| 收起、展开、刷新 | 保留当前有效页及范围 |
| 点击 Trace ID，再返回来源 | 精确回查 Case / Trace，回到原资产和定位状态 |
| 在第二页下载报告 | 导出全部筛选 Trace，包含版本/状态/评分及有效链接 |
| 来源、规则、版本或部署信息缺失 | 待确认、待配置或未记录，不生成假完成/假上线 |

当前评分、用户、版本和部署都是 Mock；没有连接真实资产生成、评测执行、身份或发布服务。本 README 不新增页面、不触发真实进化或发布。

## 14. 实现与验收参考

| 内容 | 参考文件 |
| --- | --- |
| 页面筛选、区域展示、跳转、下载 | [AssetsSkillsPage.tsx](../../src/evolution/pages/AssetsSkillsPage.tsx) |
| 资产及版本等数据模型 | [domain.ts](../../src/evolution/domain.ts) |
| 最终产物聚合、去重、月度统计 | [assetCategoryWorkbench.ts](../../src/evolution/data/assetCategoryWorkbench.ts) |
| 精确来源、源/结果版本、进化阶段及生效状态 | [assetEvolutionWorkbench.ts](../../src/evolution/data/assetEvolutionWorkbench.ts) |
| 折叠、分页和 Trace 列 | [AssetDrivingTraceSection.tsx](../../src/evolution/components/AssetDrivingTraceSection.tsx) |
| 曲线及版本状态 | [AssetPerformanceChart.tsx](../../src/evolution/components/AssetPerformanceChart.tsx)、[AssetVersionStatusBadge.tsx](../../src/evolution/components/AssetVersionStatusBadge.tsx) |
| HTML 报告 | [AssetReportDocument.tsx](../../src/evolution/components/AssetReportDocument.tsx) |
| 个人多用户、多版本示例 | [personalAssetFixtures.ts](../../src/evolution/data/personalAssetFixtures.ts) |
| 页面联动测试 | [assetUserTraceWorkbench.test.tsx](../../src/evolution/pages/assetUserTraceWorkbench.test.tsx)、[assetManagementWorkbench.test.tsx](../../src/evolution/pages/assetManagementWorkbench.test.tsx) |
| 浏览器回查与下载验收 | [asset-user-evolution-traces.spec.ts](../../e2e/asset-user-evolution-traces.spec.ts)、[asset-management-workbench.spec.ts](../../e2e/asset-management-workbench.spec.ts) |
| 已有逐项验收记录 | [资产用户绑定与驱动 Trace 验收](../../openspec/changes/asset-user-evolution-trace-workbench/acceptance.md) |
