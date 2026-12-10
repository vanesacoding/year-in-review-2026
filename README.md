# 我的2026年终总结

10个小问，生成8种动物中的年度小动物与一句判词。用一张暖色纸质明信片留下这一年，年度雷达与完整回顾供自己展开查看。

[打开工具](https://vanesacoding.github.io/year-in-review-2026/#directory)

## 当前产品

首页只有一条年度10问主线，没有板块选择、照片或旧记录入口。第1、2、3、5、6、8题可自由多选；第4、9、10题单选；第7题为五档程度选择。仅第3题提供一句选填文字，所有题都能略过、回退与续答。

八种年度动物为小狐狸、河狸、小猫、海獭、水豚、小熊、猫头鹰和小企鹅。动物描述这一年的状态，不是固定人格或临床量表。每题拥有固定计分额度，多选共享额度，情绪不直接给动物加分；至少三个不同问题共同支持才匹配，信息不足时保留普通回顾，不随机分配。

默认分享图保留动物插画、年度主题、一句判词、分段手写短文、收尾句与底部入口二维码。结果页只有一个主按钮“保存分享图”。“我的年度回顾”单独呈现探索、行动、联结、自主、安顿、沉淀六个侧面，以及完整叙事和全部10题原回答；它不是原来的六项生活满意度评分。“更多”中可改回答、改卡片文字或保存完整回顾。

## 记录与隐私

现版记录键为year-review-2026-annual10-v3。旧版year-review-2026-questions-v2保持只读，仅按明确的题目映射接续旧个人回答，不导入其他关系或照片数据。原记录不覆盖，旧60题配置、数据与设计文档保留为归档。

新缓存读取失败或未知版本时锁定覆盖写入。原有顺序保存与错误提示继续保留。回答只在本机处理，无账号、云端生成或运行时网络依赖；二维码打开首页，不带私人答案。

## 内容与实现

- 当前题库：[年度10问配置](docs/年度10问配置.json)，由scripts/sync-assessment.mjs生成assessment-data.mjs。
- 状态与接续：assessment-model.mjs；计分、雷达与回顾：assessment-result.mjs。
- 页面：assessment-views.mjs；入口：assessment-app.mjs；图片：assessment-image.mjs。
- [10题与结果逻辑](docs/年度10问与结果逻辑.md)；[新增插画素材](docs/新增动物插画素材.md)。

手写字体与全部插画本地打包。字体基于[LXGW WenKai](https://github.com/lxgw/LxgwWenKai/releases/tag/v1.530)，保留[SIL OFL许可](assets/year-hand-OFL.txt)。

## 开发与发布

- npm ci
- npm test
- npm run dev
- npm run build
- npm run build:minitool
- npm run check:minitool

测试同时验证当前10题配置和旧题库归档完整性。归档的旧实现保留回归测试，但不作为当前网页与小工具的打包入口。

网页输出dist，main推送后自动发布GitHub Pages。小红书包为output/我的2026年终总结-小红书小工具.zip，所有资源离线打包，经典脚本目标ES2017 / Chrome61。静态审计和SDK模拟检查不能代替创服平台与Android、iOS真机验收，详见[上传指南](docs/小红书上传指南.md)。
