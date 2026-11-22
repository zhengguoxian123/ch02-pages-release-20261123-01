const projects = [
  {
    name: 'TaskOrbit',
    description: '分层式 Agent 任务编排框架，支持子任务回溯、失败重试、状态持久化',
  },
  {
    name: 'GuardRail',
    description: 'Agent 输出校验、格式约束、幻觉拦截与安全校验组件库',
  },
  {
    name: 'AgentBenchkit',
    description: '面向工具 Agent 的自动化评测集，覆盖规划、工具调用、错误恢复',
  },
]

function Projects() {
  return (
    <section
      className="content-section projects reveal-section"
      id="projects"
      aria-labelledby="project-title"
    >
      <div className="section-heading">
        <p className="section-kicker">Projects &amp; Open Source</p>
        <h2 id="project-title">项目与开源</h2>
      </div>
      <div className="project-grid">
        {projects.map((project) => (
          <article className="project-card" key={project.name}>
            <h3>{project.name}</h3>
            <p>{project.description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

export default Projects
