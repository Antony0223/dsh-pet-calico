# dsh-pet-calico 🐱

一只可爱的**三花猫**桌面宠物插件，为 DSH Web / Desktop 界面带来一只会陪伴你、会饿、会困、会撒娇的小猫咪。

A cute **calico cat** desktop pet plugin for DSH (Web & Desktop). A little companion that purrs, gets hungry, naps, and crawls along the edges of your screen.

[English](#features) · [中文](#功能特性)

---

## 功能特性 Features

- **漂浮桌面宠物 / Floating pet**：CSS/SVG 手绘三花猫（白底 + 橘斑 + 黑斑），悬浮在应用角落，可**拖动**、可**最小化**成小圆球，位置自动记忆。
- **只沿边缘爬行 / Edge-only crawling**：猫咪会自己决定**沿着屏幕边缘匍匐爬行**（侧视爬行猫：四肢着地压低身体、对角步态交替迈步、尾巴竖起轻摇、可水平/垂直/斜向爬向边缘、走到一半会回头换朝向），**绝不进入中央对话区挡文字**；走完休息 9 秒。
- **原地蹦跳 / Hop**（带落地挤压感）、**伸懒腰 / Stretch**、**舔毛 / Groom**（身体前倾低头舔抬起的前爪）。
- **眼神跟随 / Eye tracking**：瞳孔追着鼠标看（转身朝左时方向自动修正）。
- **状态系统 / Stats**：饱食 🐟 / 心情 💗 / 精力 ⚡ 随时间自然衰减，表情与姿势随状态变化（开心/饿/困/难过/睡觉）。
- **互动玩法 / Interactions**：
  - ❤️ 抚摸 Pet —— 呼噜呼噜冒爱心
  - 🐟 喂食 Feed —— 小鱼干 + 进食动画
  - 🧶 玩耍 Play —— 毛线球 + 蹦跳动画
  - 😴 睡觉 Sleep / 🔔 叫醒 Wake —— 睡眠中精力快速恢复，冒 💤
- **成长系统 / Growth**：互动得经验，升级时（Lv.2、Lv.3…）庆祝 ✨🎉。
- **动作配台词 / Speech bubbles**：每个动作都有可爱台词（中英双语），含状态触发与随机闲聊。
- **AI 工作感应 / Work mode**：会话运行时猫咪安静陪伴，头顶打字动画，偶尔打气。
- **三花主题 / Calico themes**：注册「三花·暖阳 / Calico Day」与「三花·月夜 / Calico Night」两套配色，面板一键切换。
- **隐藏找回 / Paw recovery**：隐藏后原地出现 🐾 小爪印，点击找回。
- **持久化 / Persistence**：状态存于 `localStorage`，多标签页同步。

## 安装 Install

> ⚠️ 插件集合在 host 启动时扫描，安装后需要**重启 DSH 服务/App** 并刷新页面。

**方式一：本地目录（开发中）**

```sh
dsh plugin --profile web add /绝对/路径/dsh-pet-calico        # web profile
dsh plugin --profile desktop add /绝对/路径/dsh-pet-calico    # DSH Desktop profile
```

**方式二：发布到 npm 后（未来可用）**

```sh
dsh plugin --profile web add dsh-pet-calico
```

安装会自动把 `dsh-pet-calico` 追加到 `~/.dsh/profiles/<name>/package.json` 的
`dsh.profile.bundles` 并创建 `link:` 依赖（后续改动即时生效）。

## 使用 Usage

| 操作 Action | 效果 Effect |
| --- | --- |
| 单击猫咪 Click the cat | **抚摸 Pet**（心情 ↑、爱心 + 台词） |
| 拖动猫咪 Drag the cat | 移动位置（自动记忆） |
| 悬停猫咪 Hover | 猫咪停下等你；出现 ⚙（面板）与 —（最小化）按钮 |
| 点击 ⚙ | 打开 / 关闭宠物面板 |
| 点击最小化气泡 Click mini bubble | 恢复猫咪（气泡也可拖动） |
| 面板内 In panel | 改名、状态条、互动、切主题、显示/隐藏、重置 |
| 通用设置 General settings | 「三花猫宠物」行切换显示/隐藏 |

## 开发 Debug

```sh
# 冒烟测试：stub DOM + 真实 React 渲染，覆盖工厂加载、apply、组件渲染与状态引擎
node smoke-test.mjs
```

## 结构 Structure

```
dsh-pet-calico/
├── package.json          # dsh.bundle.patch + dsh.client 声明（浏览器插件清单）
├── cordis.patch.yml      # 往 Loader 插入 dsh-pet-calico 行（排在全部内置插件之后）
├── lib/
│   ├── index.js          # host 半：占位插件（保证 loader 条目激活，供 client 扫描）
│   └── client.js         # 浏览器半：整只猫咪（SVG/动画/状态/互动/主题/设置）
├── smoke-test.mjs        # 无浏览器冒烟测试
└── README.md / LICENSE
```

## License

MIT
