import { useEffect, useRef } from 'react'
import { mountAvoidGame } from '../avoid-game'

function AvoidGame() {
  const rootRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) {
      return
    }

    const cleanup = mountAvoidGame(root)
    return () => cleanup()
  }, [])

  return (
    <section
      className="content-section avoid-game-section reveal-section"
      id="avoid"
      aria-labelledby="avoid-title"
      ref={rootRef}
    >
      <div className="section-heading">
        <p className="section-kicker">Playground / Arcade</p>
        <h2 id="avoid-title">60秒躲避与收集</h2>
      </div>

      <div className="avoid-game">
        <div className="avoid-game-toolbar">
          <p className="avoid-game-caption">Temporal Arcade / Run 01</p>
          <button
            className="sound-toggle"
            id="soundToggle"
            type="button"
            aria-pressed="true"
          >
            <span className="sound-toggle__icon" aria-hidden="true">♪</span>
            <span id="soundToggleLabel">声音：开</span>
          </button>
        </div>

        <div className="game-panel">
          <div className="game-layout">
            <aside className="hud-rail" aria-label="本局数据">
              <dl className="hud">
                <div className="hud-card hud-card--time">
                  <dt>时间</dt>
                  <dd><span id="timeValue">60</span><span className="hud-unit">s</span></dd>
                </div>
                <div className="hud-card hud-card--score">
                  <dt>得分</dt>
                  <dd id="scoreValue">000</dd>
                </div>
                <div className="hud-card hud-card--lives">
                  <dt>生命</dt>
                  <dd id="livesValue">03</dd>
                </div>
              </dl>
            </aside>

            <div className="arena-shell" id="arenaShell">
              <canvas
                id="gameCanvas"
                tabIndex={-1}
                role="img"
                aria-label="暮光竞技场。按方向键或 WASD 移动，收集光核并躲避锋刃。"
              >
                你的浏览器需要支持 Canvas 才能运行这个游戏。
              </canvas>

              <span className="arena-corner arena-corner--tl" aria-hidden="true"></span>
              <span className="arena-corner arena-corner--tr" aria-hidden="true"></span>
              <span className="arena-corner arena-corner--bl" aria-hidden="true"></span>
              <span className="arena-corner arena-corner--br" aria-hidden="true"></span>

              <div
                className="start-overlay"
                id="startOverlay"
                role="dialog"
                aria-labelledby="briefingTitle"
                aria-describedby="briefingCopy"
              >
                <div className="briefing-card">
                  <p className="overline">Field Briefing</p>
                  <h3 id="briefingTitle">60 秒生存协议</h3>
                  <p className="briefing-copy" id="briefingCopy">
                    收集光核得分，躲避坠落锋刃。碰撞会扣除生命；时间归零或生命耗尽时，本轮结束。
                  </p>
                  <ul className="rule-list" aria-label="本局规则">
                    <li><strong>光核 +10</strong><span>出现后 9 秒消失</span></li>
                    <li><strong>锋刃 -1 生命</strong><span>碰撞后短暂无敌</span></li>
                    <li><strong>60 秒</strong><span>单一难度 · 3 点生命</span></li>
                  </ul>
                  <div className="control-guide" aria-label="操作方式">
                    <span className="keycap">↑ ↓ ← →</span>
                    <span className="control-guide__or">或</span>
                    <span className="keycap">W A S D</span>
                    <span className="control-guide__label">
                      移动<span className="touch-copy"> · 触屏拖动</span>
                    </span>
                  </div>
                  <button className="primary-button" id="startButton" type="button">
                    确认规则 · 开始计时
                    <span aria-hidden="true">→</span>
                  </button>
                  <p className="briefing-hint">计时将在确认后立即开始。</p>
                </div>
              </div>

              <div
                className="result-overlay"
                id="resultOverlay"
                role="dialog"
                aria-labelledby="resultTitle"
                aria-describedby="resultCopy"
                hidden
              >
                <div className="result-card">
                  <p className="overline" id="resultKicker">Run Complete</p>
                  <h3 id="resultTitle">时间归零</h3>
                  <p className="result-copy" id="resultCopy">你已穿过整段暮光。</p>
                  <div className="result-score">
                    <span>本局得分</span>
                    <strong id="finalScore">000</strong>
                  </div>
                  <button
                    className="primary-button restart-button"
                    id="restartButton"
                    type="button"
                  >
                    再开一局
                    <span aria-hidden="true">↻</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <p className="visually-hidden" id="liveStatus" aria-live="polite"></p>
      </div>
    </section>
  )
}

export default AvoidGame
