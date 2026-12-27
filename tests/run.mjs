#!/usr/bin/env node
// 一键验收：依次跑各套检查，逐项给出 ✓ / ✗，任一失败时退出码为 1。
//   node tests/run.mjs          常规验收（约 12–17 分钟）
//   node tests/run.mjs --full   另跑读数浮层扫动（约 12–18 分钟）与 6 倍降速开销测量
// 需要先 npm install（Playwright）；首次在新机器上还要 npx playwright install chromium。
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, PAGE } from './lib.mjs';

const full = process.argv.includes('--full');
const T = f => path.join(ROOT, 'tests', f);
const count = (s, re) => (s.match(re) || []).length;
const suites = [
  ['产物与源码一致', [path.join(ROOT, 'tools', 'build.mjs'), '--check'], s => /✓ chart-studies\.html 与源码一致/.test(s)],
  ['隔离文档中加载 51 张卡、零网络请求、存储受限', [T('offline.mjs')], s => /offline GREEN/.test(s)],
  ['15 种图表的读数、选择、键盘与重播（桌面深色 / 手机浅色）', [T('charts.mjs')], s => count(s, /^charts GREEN (1320 dark|390 light)$/gm) === 2],
  ['空态、日期与区域配对、跨页勾选、交叉表逐格导航', [T('data-states.mjs')], s => /data states GREEN/.test(s)],
  ['22 个截至日的表格、484 组条形与图例、提醒及日期恢复', [T('calendar.mjs')], s => /calendar GREEN/.test(s)],
  ['六种页签的 167 个数据点、单日趋势、待办撤回与分组小计', [T('tab-readings.mjs')], s => /tab readings GREEN/.test(s)],
  ['8 幅响应式图形的显隐、尺寸、探查、重播与动画中断', [T('plot-layout.mjs')], s => /plot layout GREEN/.test(s)],
  ['11 处筛选读数、条件切换、空结果与按实际选项数播报', [T('filter-results.mjs')], s => /filter results GREEN/.test(s)],
  ['115 个筛选数据点、66 组同期标记、矩阵与 53 天对比', [T('filter-series.mjs')], s => /filter series GREEN/.test(s)],
  ['13 张卡的触屏逐点浏览、首尾限制与切换指标', [T('stepper.mjs')], s => /stepper GREEN/.test(s)],
  ['5 张迷你图的 99 个样本、排行中断与动态键盘顺序', [T('inline-reading.mjs')], s => /inline readings GREEN/.test(s)],
  ['T08 自建视图的 220 组日期与范围、键盘关闭和加载中改选', [T('view-scope.mjs')], s => /view scope GREEN 220/.test(s)],
  ['18 组图例与指标的键盘导航、排序与待办操作名称', [T('series-keys.mjs')], s => /series keys GREEN/.test(s)],
  ['图形、图例、口径、排序、全选与阈值滑块的点按范围', [T('touch-bounds.mjs')], s => /touch bounds GREEN/.test(s)],
  ['页签链接、徽标归零、视图上限与切换时取消加载', [T('tab-layout.mjs')], s => /tab layout GREEN/.test(s)],
  ['组件索引、收藏、设计色板、行导航、重试、20 档宽度', [T('catalog.mjs')], s => /catalog GREEN/.test(s)],
  ['按编号和用途检索、输入法组词与收藏恢复', [T('find-study.mjs')], s => /find study GREEN/.test(s)],
  ['自定义文字间距、数字对齐与阈值端点', [T('type-spacing.mjs')], s => /type spacing GREEN/.test(s)],
  ['首屏占位、无脚本说明和深浅主题的可见卡片过渡', [T('theme-window.mjs')], s => /theme window GREEN/.test(s)],
  ['中文组词、软键盘可见范围和区域搜索恢复', [T('ime.mjs')], s => /ime GREEN/.test(s)],
  ['实际字号、图形边界、四象限面积与树图布局', [T('legibility.mjs')], s => /legibility GREEN/.test(s)],
  ['弹层触屏开合、纵横屏边界', [T('overlays.mjs')], s => /overlays GREEN/.test(s)],
  ['多点触控、滑块边界、重播复位与联动读数', [T('gestures.mjs')], s => /gestures GREEN/.test(s)],
  ['八处宽表的列导航、固定表头与排序焦点', [T('table-scroll.mjs')], s => /table scroll GREEN/.test(s)],
  ['筛选 / 页签 / 表格交互断言 · 深色', [T('fint.mjs'), PAGE, 'dark'], s => /pass \d+ fail 0\b/.test(s) && /errors: none/.test(s)],
  ['筛选 / 页签 / 表格交互断言 · 浅色', [T('fint.mjs'), PAGE, 'light'], s => /pass \d+ fail 0\b/.test(s) && /errors: none/.test(s)],
  ['指标组件交互断言 · 深色', [T('kint.mjs'), PAGE, 'dark'], s => /pass \d+ fail 0\b/.test(s) && /errors: none/.test(s)],
  ['指标组件交互断言 · 浅色', [T('kint.mjs'), PAGE, 'light'], s => /pass \d+ fail 0\b/.test(s) && /errors: none/.test(s)],
  ['三档视口无横向溢出、控制台 0 报错', [T('qa.mjs'), PAGE, 'qa'], s => count(s, /cards 51 scrollWidth (\d+) viewport \1\b/g) === 3 && /errors: none/.test(s)],
  ['键盘焦点环（键盘有、指针无）', [T('kbd.mjs'), PAGE], s => count(s, /^PASS /gm) >= 12 && count(s, /^FAIL /gm) === 0],
  ['宿主 console 没有 assert 时 51 张卡照常建出', [T('noassert.mjs'), PAGE], s => /"cards":51,"empty":0/.test(s) && /errors: none/.test(s)],
  ['第一阶段收尾修复回归（地址后退、选择顺序、截至日、播报、胶囊…）', [T('regress.mjs'), PAGE], s => /pass \d+ fail 0\b/.test(s) && /errors: none/.test(s)],
  ['单卡重播、整页重播、截至日和快速切换只播报一次', [T('announcements.mjs')], s => /announcements GREEN/.test(s)],
  ['51 张卡片的键盘、Esc 和触屏读数，宽窄两档', [T('readout/all-cards.mjs')], s => /all readings GREEN/.test(s)],
  ['短窗口逐行聚焦、首末采样点与导线避让', [T('readout/short.mjs')], s => /short readings GREEN/.test(s)],
  ['读数浮层：同帧采样、定位、键盘优先与 81 档目标线', [T('readout/sampling.mjs')], s => /sampling GREEN/.test(s)],
  ['读数浮层：点击后移出 / 卡内空白持续移动都会关闭', [T('readout/loop2.mjs'), PAGE], s => /\bGREEN\b/.test(s) && count(s, /0 \/ 51$/gm) === 2],
  ['读数浮层：触屏固定、点外关闭，窄屏停靠区保留读数', [T('readout/touch.mjs'), PAGE], s => /\bGREEN\b/.test(s)],
];
if (full) suites.push(
  ['axe · 双主题桌面和手机、自建视图、日历与系统强制配色', [T('accessibility.mjs')], s => count(s, /^(1320|390) (dark|light) \[\]$/gm) === 4 && count(s, /^view (1320|390) (dark|light) \[\]$/gm) === 4 && count(s, /^calendar (dark|light) \[\]$/gm) === 2 && count(s, /^forced (1320|390) (light|dark) (dark|light) \[\]$/gm) === 8],
  ['读数浮层：扫动时面板始终跟到指针（全部卡片）', [T('readout/stutter.mjs'), PAGE], s => /\bGREEN\b/.test(s) && /合计 51 张卡/.test(s)],
  ['读数浮层：6 倍降速下逐卡指针事件与帧回调执行耗时 p95 ≤ 16ms', [T('readout/lag.mjs'), PAGE, '', '6'], s => /p95 > 16ms 的卡片： 0/.test(s) && /实测卡片 51 /.test(s)],
);

let failed = 0;
for (const [name, argv, ok] of suites) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, argv, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const outText = (r.stdout || '') + (r.stderr || '');
  const pass = r.status === 0 && ok(outText);
  if (argv[0]===T('readout/lag.mjs')) {
    mkdirSync(T('out'),{recursive:true});
    writeFileSync(T('out/readout-lag.txt'),outText);
  }
  if (!pass) failed++;
  console.log(`${pass ? '✓' : '✗'} ${name}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  const lines=outText.trim().split('\n');
  if (!pass) {
    const details=lines.length>28?[...lines.slice(0,8),'…',...lines.slice(-19)]:lines;
    console.log(details.map(l=>'    '+l).join('\n'));
  }
  if (argv[0]===T('readout/lag.mjs')) {
    console.log('    逐卡明细已写入 tests/out/readout-lag.txt');
    if(pass)for (const line of lines) if (/^(实测卡片|P95 最高)/.test(line)) console.log('    '+line);
  }
}
console.log(failed ? `\n${failed} 项未通过` : '\n全部通过');
process.exit(failed ? 1 : 0);
