# 声音反馈

声音用于加强操作确认、成功、失败和结算反馈，不替代视觉、文字或无障碍状态。默认不播放背景音乐，也不在无用户手势时自动播放。

本 Skill 的声音资源是为跨玩法复用而新增的通用反馈，不是从翻牌游戏现有实现中提取的。翻牌游戏的配对成功、失败停留时间和特定事件节奏不能直接套用到其他游戏。

## 资源清单

资源位于 `assets/sounds/`，均为 44.1 kHz、单声道、16-bit PCM WAV，可离线使用。

| 事件 | 文件 | 听感 | 适用场景 |
| --- | --- | --- | --- |
| `select` | `ui-select.wav` | 短促玻璃点击 | 选择卡片、按钮、菜单项、开关 |
| `success` | `success.wav` | 明亮上行双音 | 配对成功、收集物品、完成一步操作 |
| `error` | `error.wav` | 柔和下行低音 | 无效操作、错误、碰撞、扣除生命 |
| `complete` | `complete.wav` | 四音上行结束句 | 胜利、通关、整轮完成 |
| `start` | `start.wav` | 短促上扬扫音 | 开始一局或进入主要游戏区域 |

不要给移动、悬停、逐帧更新或持续环境效果绑定音效，除非玩法明确需要且提供单独的音量控制。短时间重复的碰撞或得分事件应降低音量并使用节流。

## 事件映射

先按玩法确定事件，再从通用资源中选择最接近的反馈；不要把翻牌的“配对成功/失败”规则写进其他游戏。

| 玩法事件 | 推荐声音 | 规则 |
| --- | --- | --- |
| 开始一局 | `start` | 每局最多一次；无用户手势时不要播放 |
| 普通选择 | `select` | 单击、选择、切换时使用；可关闭 |
| 正向事件 | `success` | 收集、正确、达成阶段目标；连续得分时限频 |
| 负向事件 | `error` | 错误、失败、碰撞；高频碰撞降低音量并节流 |
| 整轮结算 | `complete` | 胜利或完整结束时播放一次；失败结算也可用较低音量 |

翻牌类游戏可以映射为翻牌 `select`、配对 `success`、不匹配 `error`、全部完成 `complete`，但具体停留时间和连击规则仍应由该玩法决定。动作类游戏通常映射为起局 `start`、收集 `success`、受伤 `error`、胜利 `complete`。

## 复用播放接口

将 `assets/game-sound.js` 和 `assets/sounds/` 一并复制到项目，并保持目录关系。使用 ES module 导入：

```js
import { createGameSound } from './assets/game-sound.js'

const sound = createGameSound({
  baseUrl: new URL('./assets/sounds/', import.meta.url),
  volume: 0.65,
})

sound.bindUnlock()
void sound.preload()
```

在用户首次点击或按键后再解锁音频；`bindUnlock()` 会自动监听一次 `pointerdown` 或 `keydown`。如果游戏使用全屏画布或自定义输入层，可将画布或输入容器传给 `bindUnlock(canvas)`。

播放时按事件调用：

```js
sound.play('select')
sound.play('success')
sound.play('error', { volume: 0.72 })
sound.play('complete')
```

接口约定：

| 接口 | 行为 |
| --- | --- |
| `sound.enabled` | 当前是否启用声音，读取上次持久化状态 |
| `sound.supported` | 当前环境是否支持 Web Audio |
| `sound.setEnabled(boolean)` | 设置并持久化开关状态 |
| `sound.toggle()` | 切换开关；重新开启时播放一次 `select` |
| `sound.play(event, options?)` | 异步播放事件音效；默认自动节流 |
| `sound.preload()` | 预取音频；不会在无手势时创建可播放的音频上下文 |
| `sound.unlock()` | 在用户手势中解锁音频并解码预留资源 |
| `sound.bindUnlock(target?)` | 自动绑定一次用户手势，返回清理函数 |
| `sound.destroy()` | 停止活动音源并释放音频上下文 |

可选配置：

| 配置 | 默认值 | 用途 |
| --- | --- | --- |
| `baseUrl` | `./sounds/` | 音频目录的绝对 URL 或相对于文档的路径 |
| `volume` | `0.65` | 总音量，范围 `0..1` |
| `enabledByDefault` | `true` | 首次使用且无已保存状态时的默认值 |
| `storageKey` | `purple-game-sound-enabled` | 声音开关的 `localStorage` 键 |
| `sounds` | 默认资源表 | 覆盖或增加事件到音频文件的映射 |
| `throttleMs` | 按事件预设 | 覆盖同一事件的最小播放间隔 |

每个页面只创建一个实例。React 中应放在模块级单例或 `useRef` 中，不要在每次渲染时重新创建音频上下文。即使浏览器不支持音频或资源加载失败，游戏也必须继续可玩，不得因声音异常阻断状态机。

## 声音开关

声音开关属于操作控件层，应放在 HUD、说明或游戏面板的控制区，不要覆盖主视区。使用胶囊按钮和现有玻璃体系，触控目标不小于 44px，同时显示文字状态，不能只用图标或颜色表达开关。

```html
<button
  class="pg-action pg-sound-toggle"
  id="soundToggle"
  type="button"
  aria-pressed="true"
>
  <span class="pg-sound-toggle__icon" aria-hidden="true">♪</span>
  <span id="soundToggleLabel">声音：开</span>
</button>
```

```js
const soundToggle = document.querySelector('#soundToggle')
const soundToggleLabel = document.querySelector('#soundToggleLabel')

function syncSoundToggle() {
  soundToggle.setAttribute('aria-pressed', String(sound.enabled))
  soundToggleLabel.textContent = sound.enabled ? '声音：开' : '声音：关'
  soundToggle.disabled = !sound.supported
}

syncSoundToggle()
soundToggle.addEventListener('click', () => {
  sound.toggle()
  syncSoundToggle()
})
```

开关状态持久化到 `localStorage`，刷新后保持用户选择。若浏览器不支持声音，保留可见但禁用的开关，或在状态文案中说明不支持；不要隐藏功能后让用户困惑。

## 混音与无障碍

- 默认总音量保持克制，单次反馈不要造成削波；同类声音不必同时播放多个实例。
- 成功和结算可以比选择和错误稍响，但不得让连续得分或碰撞声音盖住游戏主体。
- 声音只作辅助：视觉状态、文字结果和 `aria-live` 必须能独立说明发生了什么。
- 不在页面加载时自动播放背景音乐。若未来加入持续音乐或环境声，需要提供独立音量控制、暂停策略及页面不可见时的停止逻辑。
- 在用户关闭声音后，所有 `play()` 调用应立即无操作，仍保留视觉反馈。
- 游戏暂停、页面隐藏或组件卸载时，停止持续音源并清理音频上下文。

## 验证清单

- [ ] 五类 WAV 文件存在、可解码，目录与事件映射一致。
- [ ] 首次用户手势前没有自动声音，手势后事件音效可播放。
- [ ] 声音开关有可见文字、`aria-pressed`、键盘焦点和至少 44px 触控面积。
- [ ] 刷新页面后声音开关状态保持；关闭后所有音效静音。
- [ ] 连续触发同名事件不会形成刺耳叠音。
- [ ] 音频资源加载失败或不支持 Web Audio 时，游戏仍可完成全部交互。
- [ ] 视觉与 `aria-live` 反馈不依赖声音。
- [ ] 没有远程音频、新增依赖或不可关闭的背景音乐。
