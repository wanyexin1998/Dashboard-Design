# 图表实验室 · Chart Studies 02

51 个可交互数据组件的参考模板与设计规格：15 种图表、14 种指标组件、22 种筛选 / 页签 / 表格。组件共用深浅两套图表主题和读数浮层。图表使用各自的示例，经营指标和查询组件共享基础数据。页面是单个 HTML 文件，无外部依赖，可离线打开。

- **成品**：[`chart-studies.html`](chart-studies.html)，用浏览器直接打开
- **设计规格**：[`视频图表设计蒸馏.md`](视频图表设计蒸馏.md)，与页面逐节对齐（页脚「阅读完整设计规范」也指向它）
- **逐组件验收**：[逐一查看 51 个组件的操作方式和核对要点](docs/studies-02.md)

[![深色图表主题下的组件总览，含活动圆环和打卡热力格](docs/preview.png)](chart-studies.html)

## 使用

- 点击顶栏「查找组件」或按 Ctrl / ⌘ + K。可以输入名称、编号或用途，比如 `K4`、`毛利率`、`转化漏斗`、`跨页勾选`。用空格组合分组与操作方式，比如 `图表 拖动`。按 ↑ ↓ 浏览，Enter 定位，Esc 关闭。
- F04、F09 的区域多选可直接输入中文。「清空搜索」保留已选区域，底部「清空」移除全部勾选。按 Esc 先清搜索，再关闭列表。
- 点击卡片的书签图标，在查找窗口切到「只看收藏」。收藏保存在当前浏览器；受限预览器无法持久保存时，本次浏览仍可用。
- 桌面悬停或键盘聚焦查看数据，手机点按后在图下阅读。勾选「减少动态效果」可直接查看终值。系统开启高对比度时，文字与控件使用系统配色，数据图形和色板保留可辨识的底色与标记。
- 点按密集的时间轴，在图下用前后按钮逐分钟、逐日或逐月核对数据。按 Esc 关闭读数。
- K03 与 K09 的迷你图在窄屏上有独立的前后箭头。用它们逐小时、逐日或逐月查看，主数值保留整个统计期的结果。K08 切换排序后，方向键按新的名次移动。
- 筛选后的条形、成对日期柱和交叉矩阵也能逐项查看。F07 到 F10 的结果栏可展开详细数字。F10「清空全部」将阈值降至 0 万，「重播」恢复示例的 60 万。
- 用 Tab 进入图表、图例或页签里的一组数据。按方向键逐项读数，Home / End 跳到首尾，Esc 收起。对于一一对应的图形与图例，按一次 Tab 即可离开整组。
- T05 的处理和撤回会在切换截至日时保留，重播后复位。通过链接恢复的页签会在自己的栏内滚入视野。
- T08 点「＋ 新建视图」后，在「范围」里选择一个区域或渠道。选华南可看当地各渠道的营收，选直营可看该渠道在各区域的分布。各视图独立保留选择，同一时间最多六个，刷新或重播后恢复示例。
- 按 Delete 关闭焦点所在的可关闭页签，也可以点页签旁的 × 或面板里的「关闭此视图」。
- 窄屏下可以直接横滑表格，也可点表格上方的箭头翻列。行名保持可见。表格外框获得焦点时，按 ← → 可翻列。
- F11 的截至日联动筛选、页签、表格及 K04 / K05。切换截至日后，相关卡片收起旧读数。其他卡片使用独立样本。切换图表底色和使用组件索引都保留现有示例状态。
- 单独看卡片时，先核对卡内标出的统计日期。B03 的交叉值是营收，单位为万元。T07「履约」按周更新，调早截至日后仍保留原有周报。
- 「设计规范」提供品牌色、深色图表与浅色图表各 6 个样本。点选查看 CSS 变量名和色值，浏览器不允许写入剪贴板时可手动复制。
- 本项目是交互参考册。订单、营收、提醒等均为演示数据，视图增删和待办状态只在本次浏览中有效。

## 组件

| 分组 | 数量 | 组件 |
|---|---|---|
| 进度与目标 | 3 | 01 活动圆环 · 03 仪表盘 · 07 目标线 |
| 时间与趋势 | 7 | 02 打卡热力格 · 04 柱状图 · 05 专注分段图 · 06 面积图 · 11 折线图 · 12 双柱＋折线组合图 · 13 瀑布图 |
| 组成与分类 | 3 | 08 分段占比条 · 09 环形占比图 · 10 气泡图 |
| 结构与策略 | 2 | 14 四象限图（波士顿矩阵） · 15 树状图 |
| 指标与概览 | 14 | K01 数值卡 · K02 对比卡 · K03 趋势卡 · K04 目标进度卡 · K05 进度环卡 · K06 阈值状态卡 · K08 排行卡 · K09 日 / 月 / 年三联卡 · P01 指标条 · P02 主次面板 · P03 指标页签驱动图表 · P04 宫格看板 · P05 记分卡表格 · P07 转化链 |
| 筛选与查询 | 11 | F01 快捷时间 · F02 日期区间 · F03 单选下拉 · F04 多选下拉 · F05 级联筛选 · F06 维度筛选 · F07 已选条件回显 · F08 筛选抽屉 · F09 图表联动 · F10 结果条与空态 · F11 日期面板 |
| 切换与导航 | 6 | T01 下划线页签 · T02 药丸页签 · T05 徽标页签 · T06 页签溢出 · T07 纵向页签 · T08 动态页签 |
| 表格与明细 | 5 | B01 明细表 · B03 交叉表 · B05 分组小计 · B06 可展开行 · B07 对比列组 |

## 目录

```
chart-studies.html        构建产物（与源码一起提交），直接打开即可
视频图表设计蒸馏.md        设计规格：令牌、交互系统、逐个组件、无障碍、扩展约定、修复记录、待办
src/page.html             页面模板：外壳、15 个图表、ChartKit、ChartInspector（读数浮层）、启动代码，含六对注入标记
src/catalog/              页面视觉、导航、索引、键盘查找、本地收藏与交互色板
src/kpi/                  指标模块：kpi.css + kpi1–5.js（KpiKit、DATA、K01–K09、P01–P07）
src/ftt/                  筛选 / 页签 / 表格模块：ftt.css + ftt0–5.js（Hash、AsOf、FilterData、FilterKit、TabKit、TableKit 与 22 个组件）
tools/build.mjs           构建脚本，只依赖 Node
tools/gallery/            离线视觉图集生成器与页面模板（开发工具）
tools/data/               示例数据的生成脚本（留档，构建不运行）
tests/                    Playwright 验收脚本；tests/run.mjs 一键跑全部
docs/studies-02.md        第二版各组件验收说明
docs/proposals/           第二版设计方案和第一阶段四份组件方案的离线副本（指标、筛选、页签、表格）
docs/phase-2-kickoff.md   第二阶段准备：交付清单、验收基线、技术债、可选方向、待定问题
```

## 构建与验收

需要 Node 18 或更高版本。

```bash
npm run build            # src/ → chart-studies.html
npm run build:artifact   # 另生成 dist/chart-widgets-demo.html（发布到 Claude Artifact 用）
npm run check            # 只核对 chart-studies.html 是否与源码一致

npm ci                           # 按锁文件安装 Playwright 与 axe-core（仅测试使用）
npx playwright install chromium  # 新机器上第一次跑测试前执行
npm run gallery                  # 生成 51 个组件的四组截图与离线对照页
npm test                         # 常规验收，约 12–17 分钟，逐项给出 ✓ / ✗
npm run test:charts              # 逐个校验 15 张图的数值、键盘、交互与复位
npm run test:catalog             # 检索、收藏、色板、键盘、状态与 20 档宽度
npm run test:a11y                # 桌面 / 手机，axe 检查页面和日历，另测 8 组系统强制配色
node tests/offline.mjs           # 受限文档、零网络请求
node tests/data-states.mjs       # 多选、跨页、跨卡、异步状态、逐格读数
node tests/calendar.mjs          # 22 个截至日的两张表、484 组条形和图例、动态提醒、日期边界与分享链接
node tests/gestures.mjs          # 多点触控、重叠滑块、目标线拖动、日期联动后的旧读数
node tests/table-scroll.mjs      # 八处表格的窄屏列导航、固定行头与排序焦点
node tests/announcements.mjs     # 九组操作的播报次数、来源与内容，含快速切换和重播
node tests/overlays.mjs          # 日期、下拉、级联、抽屉与溢出菜单
node tests/readout/sampling.mjs  # 合并同帧悬停、优先处理键盘操作、核对 81 档目标值
node tests/readout/all-cards.mjs # 51 张卡，逐卡检查键盘、Esc 与触屏点按
node tests/readout/short.mjs     # 横屏和短窗口内的焦点、读数与导线
node tests/find-study.mjs        # 51 个编号、用途检索、中文输入、收藏和键盘定位
node tests/type-spacing.mjs      # 加大字距后的关键数字、状态对齐与阈值端点
node tests/theme-window.mjs      # 首屏布局、无脚本说明、主题切换的动画范围
node tests/ime.mjs               # 中文输入法候选、区域搜索、模拟键盘占用可见空间
node tests/legibility.mjs       # 屏幕字号、绘图区边界、气泡面积与横竖树图
node tests/touch-bounds.mjs      # 图形、排序、图例与全选框的实际点按范围
node tests/stepper.mjs           # 13 个时间序列的触屏操作与键盘切换
node tests/inline-reading.mjs    # 5 张迷你图的 99 个点与排行中断恢复
node tests/series-keys.mjs       # 18 组图例和指标、视图关闭、排序和待办名称
node tests/view-scope.mjs        # T08 自建视图，22 个日期与 10 种范围交叉验证
node tests/filter-series.mjs     # 日期柱、矩阵、长区间、22 个截至日的业务线同期对比
node tests/filter-results.mjs    # 11 组筛选联动、旧读数清理与空结果
node tests/plot-layout.mjs       # 8 幅图形的变宽、变窄、边界探查、重播与动画中断
node tests/tab-layout.mjs        # 链接定位、清空徽标、创建视图到上限与取消加载
node tests/tab-readings.mjs      # 167 个页签读数、单日趋势、处理和撤回、折叠小计
npm run test:full                # 常规验收 + axe + 读数浮层扫动与 6 倍降速开销（含帧回调）
```

全量检查按卡片验收。性能检查的逐卡结果保存在 `tests/out/readout-lag.txt`，包括可见读数次数、事件与回调开销、帧间隔。扫动从可见标记开始，检查浮层是否跟随指针。性能检查在 Chromium 模拟 6 倍 CPU 降速时，逐卡记录指针移动事件及其调度的帧回调执行时间。每张卡的 P95 门槛为 16 毫秒，缺少可见读数会报错。这个数值不含等待绘制的时间，不能直接换算为整页帧率。

图集使用实际页面和逐组件验收说明，输出到 `dist/chart-studies-gallery/`。保留整个目录，打开 `index.html` 即可用方向键翻页，对照 1320px 与 390px 视口或同一视口下的深浅图表。运行截图脚本的系统需安装中文字体。

验收脚本默认使用本地文件。若浏览器限制了 `file://`，可在仓库根目录启动 `python3 -m http.server 8051 --bind 127.0.0.1`，再给测试命令设置环境变量 `STUDIES_ORIGIN=http://127.0.0.1:8051/`。生产页面不依赖本地服务。

改动流程：改 `src/` → `npm run build` → `npm test` → 同步规格对应小节（修 bug 在第 8 节记一行）→ 把源码和产物一起提交。不要直接改 `chart-studies.html`。

新增或修改组件的约定见规格第 7 节，AI 助手的工作说明见 [`CLAUDE.md`](CLAUDE.md)。

## 阶段

- **第一阶段（2026-09-22 → 09-23，已完成）**：以 15 图表基线（REFERENCE EDITION / 01）为起点，先后完成：深 / 浅图表主题与 102 个语义 token；14 个指标组件；22 个筛选 / 页签 / 表格组件（附页面级截至日与地址状态）；读数浮层跟随与性能、焦点环、Artifact 宿主兼容等修复；最后逐节核对规格与页面。修复记录见规格第 8 节，已拍板的决策见第 9 节「已决」。
- **第二阶段**：参见[设计方案](docs/proposals/studies-02.md)与[逐组件验收说明](docs/studies-02.md)。[启动记录](docs/phase-2-kickoff.md)保留了第一阶段末的技术基线。

第一阶段的在线版发布在 Claude Artifact：<https://claude.ai/artifact/Wq1FezNUc9hMVe5pHCVk16>（仅作者可见，分享需在 Artifact 页面设置）。
