---
name: purple-game-ui-2
description: "Design and implement reusable dark-violet browser game interfaces, including game sections, HUDs, status feedback, panels, buttons, and responsive layouts. Use when a browser game should match this project's violet and magenta glass visual language while keeping its own playfield and rules. Do not use to copy the memory game's 4x4 board, eight-pair structure, or pairing mechanics into unrelated games."
---

# Purple Game UI

## 目标

用一套已经在这款主页翻牌游戏中成立的深紫视觉语言，快速做出与现有页面协调、但玩法各自独立的浏览器小游戏界面。这个 Skill 提供视觉与交互层的决策依据，不代替目标游戏的规则、关卡和状态机设计。

## 按需读取

1. 先读 [视觉语言](references/visual-language.md)，确定颜色角色、排版、表面层级和动效。
2. 再读 [界面模式](references/interface-patterns.md)，根据目标游戏的信息结构组织 HUD、操作、反馈和主视区。
3. 落地和验收前读 [证据、边界与检查表](references/evidence-and-scope.md)，确认哪些规则有材料依据、哪些只属于翻牌游戏。
4. 需要现成起点时，按需取用 [基础令牌与组件](assets/purple-game-tokens.css)；它只包含通用视觉组件，不包含任何棋盘或玩法。

## 核心规则

- 建立清晰的四层关系：深紫页面底色、较亮的紫红分区、半透明玻璃面板、带反馈的交互表面。紫色负责氛围和层级，粉色负责焦点、进度和状态，白色负责主要内容。
- 主视区优先。先确定玩家持续操作或观察的区域，再围绕它安排 HUD、说明和按钮；HUD、浮层或面板不得遮挡、压缩或抢走主视区的注意力。
- 面板使用低透明度白紫渐变、1px 半透明白边、大圆角和深紫柔和阴影。不要把所有表面做成同一亮度或同一材质。
- 标题使用白色大字号、较紧字距和短粉紫渐变下划线；小标题使用粉色、较小字号和宽字距。正文使用中等透明度的白色，避免在光晕上使用低对比度灰字。
- HUD 使用语义化列表或等价结构，一只指标一张紧凑数据卡。数值使用粗体和等宽数字，避免计时、分数或倒计时导致布局抖动。
- 状态反馈必须同时有文字，不能只靠颜色、光晕或动画。状态变化使用 `aria-live="polite"`；成功或胜利可提高边框亮度、增加柔和光晕并同步改变操作文案。
- 主按钮使用胶囊形半透明描边样式，悬停反白并轻微上浮。所有交互对象需要可见的键盘焦点、明确状态和足够的触控面积。
- 动效只表达状态变化。遵守 `prefers-reduced-motion: reduce`，不要添加不可关闭的持续脉冲、强闪烁或大幅位移。
- 沿用目标项目的技术栈、系统字体和本地资源。除非用户明确批准，不新增依赖、远程字体、图片或动画库。

## 工作顺序

1. 从目标游戏规则列出四个界面部分：常驻 HUD、操作控件、临时反馈、游戏主视区。
2. 根据主视区形态决定布局。桌面“信息面板 + 主视区”只是可选结构，不是默认答案；网格、画布、列表或全屏场景应使用各自的尺寸策略。
3. 先映射颜色、间距、圆角、边框和阴影令牌，再实现组件，避免把翻牌页面的选择器直接当成通用组件。
4. 同时完成桌面与窄屏，至少检查约 390px 宽度，并检查进行中、成功、失败和禁用状态。
5. 在目标项目根目录运行其构建或检查命令，并报告结果。

## 边界

- 可以迁移：色彩角色、标题节奏、玻璃面板、胶囊按钮、HUD 数据卡、状态点、胜利反馈、响应式原则和无障碍要求。
- 不要迁移：4×4 棋盘、八对图案、翻面结构、配对判定、计时起点、步数规则、具体文案、固定 32rem 棋盘宽度，或翻牌页面的双栏比例。
- 现有材料没有覆盖复杂菜单、音效、触屏方向控制、全屏画布和多人 HUD。需要这些能力时，基于同一视觉层级谨慎扩展，并明确哪些部分尚未验证。
