const education = [
  {
    period: '2018-2021',
    school: '浙江大学',
    degree: '计算机科学硕士',
    detail: '大模型推理与符号规划方向',
  },
  {
    period: '2014-2018',
    school: '东南大学',
    degree: '软件工程本科',
    detail: '',
  },
]

function Education() {
  return (
    <section
      className="content-section reveal-section"
      id="education"
      aria-labelledby="education-title"
    >
      <div className="section-heading">
        <p className="section-kicker">Learning</p>
        <h2 id="education-title">教育</h2>
      </div>
      <ol className="timeline">
        {education.map((item) => (
          <li className="timeline-item" key={`${item.period}-${item.school}`}>
            <p className="timeline-date">{item.period}</p>
            <div className="timeline-content">
              <h3>{item.school}</h3>
              <p className="timeline-role">{item.degree}</p>
              {item.detail && <p className="timeline-detail">{item.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default Education
