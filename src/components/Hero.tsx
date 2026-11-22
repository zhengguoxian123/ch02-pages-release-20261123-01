function Hero() {
  return (
    <section
      className="hero reveal-section"
      id="intro"
      aria-labelledby="hero-title"
    >
      <p className="hero-kicker">基本信息</p>
      <h1 id="hero-title">虚拟人（XuNR）</h1>
      <p className="hero-summary">
        大模型 Agent 架构研发，聚焦具身场景下 Agent 可靠性、工具调用与任务编排。
      </p>
      <div className="hero-focus">
        <h2>现在关注</h2>
        <p>
          Agent 任务规划、工具链编排、输出校验、长上下文状态管理、具身 Agent 仿真与真机对齐。
        </p>
      </div>
      <a className="button" href="#projects">
        查看项目
      </a>
    </section>
  )
}

export default Hero
