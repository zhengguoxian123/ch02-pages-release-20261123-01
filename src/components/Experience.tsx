const experience = [
  {
    period: '2024.02 - 至今',
    company: '通用机器人 AI 实验室',
    role: 'Agent 架构负责人',
    detail: '具身 Agent 系统设计、任务调度框架、工具调用协议、真机闭环验证',
  },
  {
    period: '2021.07 - 2024.01',
    company: '大厂 AI 研究院',
    role: '大模型应用算法工程师',
    detail: '多模态 Agent、检索增强 RAG、复杂任务拆解、评测体系搭建',
  },
  {
    period: '2020.01 - 2021.06',
    company: 'AI 初创公司',
    role: '算法实习生',
    detail: '对话式 Agent、Function Calling 早期方案验证',
  },
]

function Experience() {
  return (
    <section
      className="content-section reveal-section"
      id="experience"
      aria-labelledby="experience-title"
    >
      <div className="section-heading">
        <p className="section-kicker">Experience</p>
        <h2 id="experience-title">工作经历</h2>
      </div>
      <ol className="timeline">
        {experience.map((item) => (
          <li className="timeline-item" key={`${item.period}-${item.company}`}>
            <p className="timeline-date">{item.period}</p>
            <div className="timeline-content">
              <h3>{item.company}</h3>
              <p className="timeline-role">{item.role}</p>
              <p className="timeline-detail">{item.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default Experience
