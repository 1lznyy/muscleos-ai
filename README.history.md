# MuscleOS AI · Step 8.7

公网访问：https://muscleos-ai.1lznyy.workers.dev

Vue 3 + React + TypeScript 健身训练平台。八个页面共享训练记录与档案。前端通过 REST API 与 Hono 通信，双击版使用本机 SQLite，Workers 入口使用 D1。两个环境的数据和账号各自独立。智能周报通过训练规则生成，私教对话可选用本机 Ollama。

## 快速体验（Windows 11）

1. 使用 Node.js 24，完整解压到新文件夹。只体验新版无需安装依赖。若需保留之前的记录，启动前先看下一节。
2. 双击 Start-MuscleOS.cmd。保留终端，浏览器未自动打开时访问 [本机入口](http://127.0.0.1:5187/)。
3. 点“一键体验”进入独立示例空间，或创建个人账号并妥善保存一次性展示的 48 位登录码。登录码可重复使用，等同于账号凭证。无密码找回、邮箱绑定或跨环境同步。不要发送给他人、提交到 Git 或录入演示视频。
4. 点“退出体验”会删除当前访客记录。直接关闭网页不会主动退出。访客权限有效 2 小时，过期数据在后续创建会话时清理。个人登录保持 7 天，主动退出仅结束当前会话，个人记录保留。
5. 结束时在终端按 Ctrl+C。该服务只监听本机，未配置公网限流，不要将本机端口直接映射到公网。

## 从 Step 4–7 升级

停止旧服务并保留旧目录。在新版目录下创建 data，复制旧目录的 data/muscleos.sqlite 到新版同名位置，**不要覆盖已经使用的新库**。第一次启动将创建训练周期和体重表，不改变原账号的登录码。端口已换成 5187，请重新登录。Step 4 创建的个人账号使用原先保存的登录码。若账号最初从 Step 3 迁移，请自行使用 Step 4 的 data/Step3-Key.txt 中的原码。此版本不会重复签发旧码。不要向任何人发送登录码或数据库。旧访客会话不会转为个人账号。

## 从 Step 3 直接升级

- 退出旧服务器。保留旧目录，复制旧版 data/muscleos.sqlite 到全新 Step 8 文件夹下的 data/muscleos.sqlite。不要覆盖已有新版数据库或复制整个 node_modules。
- 首次双击启动时，程序检查旧版训练表，将它归档在数据库副本中，按原顺序导入记录和个人资料。原版目录不受影响。重复启动不会再次迁移。若同名登录码文件已经存在，程序会拒绝覆盖并回滚导入。
- 迁移成功后，**自己**打开新版 data/Step3-Key.txt，将其中的登录码填入首页“个人登录码”。不要选择新建或一键体验来查找旧记录。妥善备份到密码管理器后可将本机明文码移出项目。数据库本身未加密，请保护整个 data 目录。
- 检查旧数据时可将训练日志切换到近 30 天。默认近 7 天是包含今天的滚动窗口，跨日后最早一天会移出统计。身高体重填 0 表示未设置。

## 新功能和验收

- 训练周期默认按胸背肩、胸肩、胸背肩、胸腿组合编排，另设 4 天休息。预览后点“启用模板”，或编辑起始日期、增肌／维持／减脂阶段、每日动作和目标，再保存。阶段仅作标记，不自动改变训练量。模板重量是可编辑的示例值。
- 第一天是选定的起始日期。每 14 天循环，系统显示当前一轮，保存模板修改后按新目标重新统计达标情况。数据按北京时间分日。跨午夜使用时请刷新页面。每个账号当前保存一套模板。编辑时先保存再切换页面。
- 按“记录”预填计划，当天同动作、重量与次数都达到目标才累计达标组。示例记录不计入周期完成度。休息日无需打卡。总览上的每周目标按训练日期数独立计算。
- 力量纪录页可选择动作，个人和示例两套历史分开。最大重量取单个动作的历史最大负重，实测单次只取 1 次组。1 次组直接显示实测值，2 至 10 次组使用 Epley 公式 e1RM = 重量 × (1 + 次数 / 30)，保留一位小数。超过 10 次的组保留容量，不参与估算。曲线取每个训练日的最高有效值，最多显示最近 10 个有效训练日。横轴按训练次序等距展示。
- 双渐进是独立的 4 × 6–8 规则，仅适合采用该区间的动作，不会自动更改计划。最近两次训练日在同一重量下都满足至少 4 组且每组至少 8 次，才出现加重提示。不同日期、重量与动作独立判断。没有记录动作质量与力竭程度，估算值仅供趋势对照。公式参考 [Sports 2023 论文](https://pmc.ncbi.nlm.nih.gov/articles/PMC10534482/)。
- 体重在力量纪录页单独记录。同一天再次保存会更新原值。近 7 天与前 7 天只按有记录的日期求均值，没有数据时不显示差值。体重日志与档案中的静态体重分开。

## 演示建议

1. 首页点击人体预览上的胸部，再点一键体验。每个访客都会获得新建的 17 条示例记录，其中 10 条在最近 7 天。
2. 在总览选择胸肌，新增 80 kg × 6 次 × 3 组杠铃卧推。总容量增加 1,440 kg，胸部增加 3 组。肌群筛选只作用于记录明细，整段统计仍包括其他部位。
3. 刷新确认数据保留。训练日志支持搜索、按肌群筛选、编辑、复制到今天及确认删除。编辑保留原日期和示例标记，复制得到个人记录。
4. 查看肌群占比、动作排行和本地规则周报。每条训练只统计一个主练肌群，颜色表示累计组数。周报使用最近 7 天并对比之前 7 天，不受总览周期影响。
5. 在训练周期启用模板。默认卧推目标为 80 kg × 6 次 × 4 组，第 2 步已有 3 组，点记录会自动预填剩余 1 组。保存后回到总览查看进度。
6. 在力量纪录查看个人卧推估算值 96 kg，切换示例查看多日曲线。在训练日志补录另一日期的记录，选择全部可查看超过 30 天的历史。
7. 在档案关闭示例展示，确认个人记录保留。退出体验，换新访客检查数据隔离。

## 从源码构建

压缩包带可运行的 dist 和 local-build。Git 仓库默认忽略预构建目录。克隆源码或编辑后在项目根目录执行以下 PowerShell 命令。

~~~powershell
npm.cmd ci
npm.cmd run test:coverage
Start-Process .\coverage\index.html
npm.cmd run build
npm.cmd run dev
~~~

开发时 Vite 使用 5173，Node 后端使用 8787。双击版使用 5187，与开发版共用 SQLite 文件，请按需启动一个环境。编译或服务器运行中请勿移动数据库。当前覆盖率纳入 src、shared 和 server，排除 src/main.ts 启动入口；每文件四项门槛均为60%。

## 在本地模拟 Workers 和 D1

先安装依赖并构建，再执行以下命令。Wrangler 在 .wrangler 下维护独立的测试库，不读取本地个人训练库。

~~~powershell
npm.cmd run d1:setup
npm.cmd run cloud:check
npm.cmd run d1:dev
~~~

打开 http://127.0.0.1:8788/ 验证。cloud:check 仅进行部署预检。配置中的全零数据库 ID 是本地占位值。本项目尚未发布到线上。

## 真实云端部署准备

登录自己的 Cloudflare 账号后，在项目目录使用 npx.cmd wrangler login 和 npx.cmd wrangler d1 create muscleos-db。确认账号和数据库名称，将返回的实际 database_id 填入 wrangler.jsonc 中唯一的 DB 绑定，避免重复创建绑定。确认 Worker 名称未被其他项目占用。不要把 API 令牌、个人数据或登录码上传到仓库。

正式发布前配置注册和访客接口的频率限制，确认资源配额和域名。先对目标库执行 npx.cmd wrangler d1 migrations apply DB --remote，再执行 npm.cmd run build、npm.cmd run cloud:check 和 npx.cmd wrangler deploy。发布后以两个独立浏览器会话确认访客隔离、注册、重登、保存及手机访问，在校园网复测实际链接。数据库迁移只建空表，不上传旧库。当前包内未包含远程凭证。

## 代码导航

| 模块 | 责任 |
| --- | --- |
| src/SessionGate.vue | 登录码展示、登录、访客、恢复会话和退出 |
| src/App.vue | 八页导航、数据请求和表单 |
| src/MetricStrip.vue、VolumeChart.vue | 汇总指标与容量图 |
| src/HeatPanel.vue、MuscleMap.tsx | DOM 属性 model 下发数据，React 在 Shadow DOM 渲染，muscle-select 自定义事件回传选择，卸载时清理 React 根节点 |
| shared/training.ts | 输入校验、北京时间、累计容量与周报 |
| server/api.ts | 账号、会话、档案和训练记录的所有者校验 |
| server/sqlite.ts、server/worker.ts | SQLite 本机迁移和 D1 适配 |
| src/CycleBoard.vue、StrengthLab.vue | 两周计划编辑、体重和个人力量趋势 |
| shared/performance.ts | 时间窗口、组数判定、力量估算和双渐进 |
| migrations/0002_training.sql | cycles 和 weigh_ins，按账号隔离 |
| migrations/0001_accounts.sql | accounts、sessions、entries 表及索引 |

GET /api/auth 查询会话，POST /api/auth 创建会话（guest、register、login），DELETE /api/auth 退出。GET /api/workouts 返回当前账号的记录和资料。POST /api/workouts 新增，PUT 与 DELETE /api/workouts/:id 更新或删除。PUT /api/profile 更新档案。PUT /api/cycle 更新周期。PUT /api/weight 按日保存体重，DELETE /api/weight/:day 删除本人该日称重。GET /api/workouts 同时返回 cycle 与 weights。写请求使用 X-Muscle-Client，登录后还需 X-Muscle-Owner 防止旧标签页写入其他账号。归属由服务器根据 HttpOnly 会话 Cookie 判定。登录码由系统随机生成，数据库只保留摘要，本地旧库首次升级单独生成的凭证文件除外。

本版采用新绘制的左右对称肌群轮廓，旧版坐标与许可仅作历史保留。打包运行依赖许可见 THIRD-PARTY.txt。

## Step 6 私教演示

在 AI 私教页选“总结本周容量”或“卧推可以加重吗”。双击版与开发版会检查本机 127.0.0.1 的 11434 端口。可选安装 Ollama，在 PowerShell 执行 `ollama pull qwen2.5:3b` 并保持 Ollama 运行。也支持 qwen2.5:7b。模型回答显示 Ollama 标记。若未安装、接口失败、25 秒超时或使用 Workers 版，则显示本地规则来源。未附模型权重。测试覆盖模拟响应及实际断线场景。Step 7 用户本机已展示真实 Ollama qwen2.5:3b 回答；Step 8 云端工作区未运行真实模型。

模型只接收提问、前两条问题及训练统计摘要。请避免在问题里输入隐私信息。页面保留最近六轮展示，离开后清空。最近 30 天的最后三个有效训练日 e1RM 均未高于首日时，系统提示复核，不能据此确定生理停滞。

输入“减脂，每周四练，肩部优先”。模板解析每周一至七练、增肌／维持／减脂及首要部位。生成 14 天预览后，确认才覆盖当前周期，不改动历史日志。重量采用最近 30 天的个人记录或模板值，不代表安全训练上限。

## Step 7 设计工作流

Step 6 用户可在停止服务后将旧数据库副本放到新目录 data/muscleos.sqlite，使用原码登录。双击入口使用 5187 端口。Ollama 与训练配置沿用上版。询问“总结本周容量”验证模型来源。包含停滞、瓶颈、加重字样的问题使用训练规则，计划生成仍需用户确认。训练分析优先个人数据，纯示例模式在回答里标记。

项目级技能在 .agents/skills 中，仅服务于开发，编译时不会写入网页。保留各自许可。来源为 https://github.com/nextlevelbuilder/ui-ux-pro-max-skill 的 .claude/skills/ui-ux-pro-max，https://github.com/anthropics/skills 的 skills/frontend-design 和 https://github.com/pbakaus/impeccable 的 .agents/skills/impeccable。项目工作流程见 AGENTS.md。使用 Codex 打开本项目根目录，重新加载后在 /skills 中核实。Skydive 可以操作客户端，但不能仅凭启动网页推断技能执行成功。

## Step 8 最终精修与验收

本版将 UI 定稿为统一的训练工作台，改进桌面/手机导航、指标区、图表、肌群标签、私教对话、键盘焦点和空状态。修复仅开发代理下的同源校验不匹配问题，并将允许的来源限定为 Vite 的本机地址，不改变生产入口的校验。28 项测试全通过。本版尚未实际完成公有仓库或公网发布。

推荐 Windows 用户先停止旧服务，解压新版到新文件夹后双击 Start-MuscleOS.cmd；若只为验收，请使用独立访客空间，无需 npm ci、无需复制数据。若要延续个人训练，按升级章节复制旧数据库副本。旧版本及旧数据库保留不动。

## Step 8.5 视觉重构

解压后用 Node 24 双击 Start-MuscleOS.cmd。先关闭正在占用 5187 的旧版。旧数据只在服务停止后复制到新目录的空 data 文件夹，不要覆盖旧库。若只查看新版，直接进入一键体验即可。

打开 docs/compare.html 对比两个版本。新版使用真实逐日训练容量数据绘制交互面积图，空白训练日按 0 计。React 在 Shadow DOM 内绘制六类主要肌群的双侧示意图，颜色代表累计组数，不代表疲劳或受伤风险。图形可用键盘和鼠标筛选。训练周期增加日期、星期和达标进度。私教周报增加目标环，超过目标时环形图封顶，数字保留实际训练天数。

## Step 8.6 操作与验收

双击启动后点“一键体验”。总览默认显示单周期，点击“对比前 7 天”显示蓝色虚线。切换 14 或 30 天时使用前一个等长、不重叠的时间窗口。两期共用纵轴，横轴以当前周期日期为准。移动鼠标、点按或用 Tab 聚焦可查看对应日期。上期没有记录时隐藏对比，避免将缺失的历史解释为增长。单日未记录在折线图中按 0 展示。肌群条长按本期最高组数归一化，色阶仍使用固定阈值。手机端通过“更多”访问分析、周期、力量与档案。

本版 30 项测试通过，整体行覆盖率 96.22%。完整报告见 coverage/index.html。证据见 docs/evidence，旧版对比见 docs/compare.html。三种 Chromium 模拟视口检查了八页导航、对比和布局，另用访客验证本地训练记录、跨框架键盘事件、周期、体重、私教规则回退。尚未复测 Windows、实体手机和 Ollama，未发布公网。此前各版数据保留在原目录。

## Step 8.7 暗色主题

运行方法同上。前端目录为 src/。配色与表面样式集中在 src/tokens.css，Space Grotesk 拉丁可变字体和许可在 src/fonts/，构建时由 Vite 一起打包。以 8.6 源码为准，现有 Vue 页面切换、训练统计、接口、存储和 React 自定义元素 muscle-map 的 model 属性及 muscle-select 事件保持原有约定。容量图沿用 SVG，在相邻采样点间使用 0.35 的贝塞尔控制距离，悬浮或键盘聚焦时显示原始数据。肌群颜色等级对应 0、1–3、4–6、7–9、10+ 组。

本次 npm run build 成功，32 项测试通过，总行覆盖率 96.19%，src 行覆盖率 94.59%。本地 Chromium 访客检查涵盖 1440、1024、400 像素宽度。查看 docs/evidence 下的截图和记录，覆盖率可打开 coverage/index.html。未在 Windows 实机、实体手机、真实 Ollama 环境或公网复验此版。

## 最终交付说明
在线体验：https://muscleos-ai.1lznyy.workers.dev/
![训练总览](docs/screenshots/overview.png)
![AI私教](docs/screenshots/coach.png)
架构：Vue 3 → muscle-map Web Component（Shadow DOM + React）→ muscle-select CustomEvent → Vue 筛选；Hono API → SQLite 或 D1。当前项目没有 Pinia 依赖。
本地 Node >=24：npm ci、npm run dev；测试 npm test、npm run test:coverage；构建 npm run build；云端预检 npm run cloud:check。
本地 AI 尝试调用 127.0.0.1:11434 的 Ollama qwen2.5:3b 或 7b；不可用时使用规则分析。公网 Worker 使用规则回退，界面标识来源。
Cloudflare 使用 wrangler.toml 中 DB 和 AUTH_LIMITER 绑定；按已有迁移和 Wrangler 流程部署，不删除或重建已有 D1。不要提交 .env、密钥、个人数据库或 node_modules。
2026-12-21 测试37/37；V8 范围内语句93.7%、分支92.16%、函数91.87%、行95.81%；App.vue 语句89.07%，React MuscleMap.tsx 92.3%。启动和 Worker 适配部分使用 mock，不能代替端到端测试。历史 Step 数字仅供追溯。
