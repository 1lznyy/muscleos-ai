# MuscleOS AI v1.0.0 · 力量训练分析与进阶追踪

[English](README.md) · [两分钟 v1.0 演示](docs/demo/MuscleOS-v1-Demo.mp4) · [设计报告](docs/design-report-v1.pdf) · [版本说明](CHANGELOG.md) · [技术案例](docs/engineering.md) · [v1.0 验收记录](docs/verification-v1.md) · [早期组件覆盖率](docs/coverage.md)

[在线体验](https://muscleos-ai.1lznyy.workers.dev/) · [源码仓库](https://github.com/1lznyy/muscleos-ai)

项目用于记录力量训练、审查训练分布并核对进阶条件。点击“一键体验”即可使用独立的访客空间。查看一周的总容量后，选择人体图中的胸部，可以看到具体的卧推记录。

![训练总览](docs/screenshots/v1-overview.png)

## 训练复盘与 AI 私教

打开「AI 私教 → 训练复盘 → 查看报告」，对比相邻两个 7、14 或 30 天周期。任一周期出现个人记录时，两期都排除示例数据。单项力量分析固定看近 30 天。复盘在浏览器本地完成，无需开启云端模型。

- 9 个可直接访问的页面路径，例如 `/#/dashboard`、`/#/coach`、`/#/exercises`；支持刷新、收藏和前进后退，不重复加载训练状态。
- 部署本版本后，AI 私教可主动开启「云端 Agent」。通过 Cloudflare Workers AI 的 GLM-4.7-Flash 调用六种只读工具（容量、肌群、力量、历史、瓶颈分析、知识检索），界面显示真实调用记录和回复来源；默认关闭云端发送。
- 服务器从已登录账号读取训练记录，不信任客户端伪造统计；每次最多两轮生成请求、三次工具调用及一次向量请求，超时或异常回退规则分析。周期保存仍需手动确认。
- 本机仍支持 Ollama，优先使用已安装的 qwen2.5:7b，再回退 3b。未安装模型仍可使用训练规则。
- [Agent 设计、测试和上线验收](docs/agent.md)。此前公网两次请求均回退。本次增加分阶段诊断和独立向量回退；新版真实推理仍待部署验收，参阅[公网评测](docs/cloud-eval.md)。

## 在 Windows 上运行

先安装 Node.js 24 系列。首次使用请先按下方命令安装依赖并构建。构建完成后可双击本目录中的 Start-MuscleOS.cmd，保留终端，在浏览器访问 [本地入口](http://127.0.0.1:5187/)。Git 仓库默认忽略这两个构建目录。从 Git 克隆或改动源代码后请重新构建。

在含 package.json 的目录打开 PowerShell。

~~~powershell
npm.cmd ci
npm.cmd run test:coverage
Start-Process .\coverage\index.html
npm.cmd run build
node .\local-build\launch.mjs
~~~

需要热更新时改用 npm.cmd run dev。Vite 使用 5173 端口，将 /api 代理到 8787。本机版在 data 目录创建 SQLite 文件。请将新版本解压到新目录，切勿覆盖已有个人数据库或把 data 提交到仓库。

## 复现一次完整操作

1. 使用新访客进入总览，保持示例数据开启，选择近 7 天。
2. 记录今天的杠铃卧推，填入 80 kg、6 次、4 组。新增容量应为 1,920 kg。
3. 等待弹窗关闭后刷新。打开训练日志核对记录，点击胸部确认筛选结果。
4. 打开力量纪录并选择个人记录。80 kg 做 6 次对应 96 kg 的估算值。
5. 在 AI 私教页询问“卧推可以加重吗”。查看回答依据，最后退出体验，清理本次临时访客。

访客有效期两小时。v1.0 默认用户名密码登录，旧账号由「旧登录码迁移」一次性绑定，迁移成功后停用旧码、保留原账号 ID 与全部训练记录。支持验证原密码后修改密码。当前未提供邮箱找回，请保管密码。云端和本机使用各自的账号与数据库。详见 [认证设计](docs/auth.md)。

## 架构与实现

~~~mermaid
flowchart TB
    V["Vue 3 主应用"] -->|model 属性| R["muscle-map 内的 React"]
    R -->|muscle-select| V
    V -->|JSON| A["Hono API"]
    A --> S["Store 接口"]
    S --> L["SQLite 本地数据库"]
    S --> D["Cloudflare D1"]
    A -->|本地可选| M["Ollama"]
~~~

Vue 的 HeatPanel.vue 通过 DOM 属性传入分组计数和当前选择。MuscleMap.tsx 把 React 根节点挂载到 Shadow DOM，使用 CustomEvent 返回用户选择。断开连接时调用 unmount。Vue 使用 ref 和 computed 管理可见记录及统计。VolumeChart.vue 用 SVG 绘制容量曲线。

- shared/training.ts 负责输入校验、日期归属、容量汇总与周报。
- shared/performance.ts 负责十四天计划、力量估算和同重量进阶。
- server/api.ts 验证会话与账号归属，提供训练、周期、体重与档案接口。
- migrations 建立 accounts、sessions、entries、cycles、weigh_ins、coach_memory、account_credentials 七张表。

## 私教模式

![AI 私教](docs/screenshots/progression.png)

部署本轮代码后，线上版本默认使用训练规则，也能主动开启云端 Agent。启动本地版时，普通提问可调用本机 11434 端口上已安装的 Ollama qwen2.5:7b 或 3b。未安装模型也能运行。模型缺失、超时或连接失败时显示规则来源。加重和停滞判断以固定规则为依据，训练计划由模板生成并经用户确认后应用。

## 测试与局限

Vitest 和 V8 覆盖 src、shared、server，排除 src/main.ts。每个文件的四项阈值为 60%。本次复核 93 项测试通过，全范围语句 93.10%、分支 92.29%、函数 90.26%、行 96.08%。前端行覆盖率 93.79%。部分入口、模型和平台适配使用测试替身。

只按主练肌群累计组数，无法反映所有协同肌贡献。力量估算只处理 1 至 10 次重复。手机视口检查不能代替真机回归。

## 部署

本地运行无需云端密钥。云端配置在 wrangler.jsonc 中，静态文件来自 dist，入口是 server/worker.ts。DB 绑定 D1，AUTH_LIMITER 对认证 POST 实施每来源 IP 每分钟约 12 次的限制。COACH_LIMITER 对私教 POST 每来源 IP 每分钟约 4 次。校园网共享出口可能触发限流。AI 绑定需遵循 Cloudflare 账户免费额度和计费策略；限流不等同于总预算上限。

本机模拟时先完成构建，再依次运行 npm.cmd run d1:setup、npm.cmd run cloud:check、npm.cmd run d1:dev。预检仅打包，不发布。独立部署时请先登录自己的 Cloudflare 账号，创建自己的 D1 数据库，替换 Worker 名称、数据库名和 database_id，核对限流命名空间。确认目标后再执行远程迁移和部署。

~~~powershell
npx.cmd wrangler d1 migrations apply DB --remote
npm.cmd run build
npm.cmd run cloud:check
npx.cmd wrangler deploy
~~~

勿上传登录码、数据库、令牌或 .env 文件。第三方许可见 THIRD-PARTY.txt 和 src/fonts/OFL.txt。

## 训练历史迁移

### 动作库

168 个动作按 11 个训练部位浏览，支持细分肌群、器械、名称搜索、精选、按个人训练天数排序的常练和收藏。打开左侧「动作库」，或从「记录训练」点击当前动作进入移动端适配的选择器。选择卡片后回到原记录表单；数据库中的六大主练肌群保持不变。正式账号收藏按账号存储于当前浏览器，访客仅在会话中保留；不是跨设备云同步。肌群图为部位示意，不是动作教学照片。

![新版动作库](docs/screenshots/catalog-desktop.png)

动作库现有168项。正式账号在训练日志点击「导入历史 CSV」，选择 UTF-8 CSV 文件，表头为 日期,动作,组号,重量kg,次数,容量kg,已完成。预览确认后按日写入，已存在个人训练记录的日期整日跳过。只导入已完成、正重量、正次数的组。不同训练日独立提交，意外中断后重试不会重复写入已有日期。图片需先整理成 CSV，当前未集成 OCR。

个人档案支持记录历史体重、身高、年龄和性别，采用 Mifflin–St Jeor 公式估算静息能量消耗。该数值不含活动消耗，优先使用最新称重。

线上部署沿用原 Worker 与 D1。升级 v1.0 必须先应用 0003（记忆）与 0004（凭证）的增量迁移，再部署 Worker；不需要重建数据库。个人训练记录、登录凭证不可进入公开仓库。

[历史版本说明](README.history.md)

## Coach memory

Memory v2 将手动保存的偏好存入 D1（本机服务使用 SQLite），同一公网账号跨设备登录后自动读取。使用版本号防止旧设备覆盖新记忆；清空也会同步。访客仅在当前页面有效。旧浏览器偏好由用户确认后迁移，规则引擎不读取记忆。详见 [云端记忆实现及验收](docs/memory.md)。

## RAG · [检索实战指南](docs/rag.md)

Eight curated passages, keyword retrieval plus BGE-M3 cosine similarity (optional), source previews and opt-in reviewed JSONL export. Feedback stays in the browser. No automatic training. The vector index is an in-memory scan of eight passages, not an external vector database. Real embedding quality and latency remain unverified.
