import { useEffect, useState } from 'react'
import AvoidGame from './components/AvoidGame'
import Hero from './components/Hero'
import Education from './components/Education'
import Experience from './components/Experience'
import MemoryGame from './components/MemoryGame'
import Projects from './components/Projects'

const navigationItems = [
  { id: 'intro', label: '基本信息' },
  { id: 'education', label: '教育' },
  { id: 'experience', label: '工作经历' },
  { id: 'projects', label: '项目与开源' },
  { id: 'memory', label: '记忆翻牌' },
  { id: 'avoid', label: '躲避游戏' },
] as const

function App() {
  const [activeSection, setActiveSection] = useState<string>('intro')

  useEffect(() => {
    const sections = navigationItems
      .map(({ id }) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null)

    const activeObserver = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries.find((entry) => entry.isIntersecting)
        if (visibleEntry) {
          setActiveSection(visibleEntry.target.id)
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            revealObserver.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )

    sections.forEach((section) => activeObserver.observe(section))
    document
      .querySelectorAll<HTMLElement>('.reveal-section')
      .forEach((section) => revealObserver.observe(section))

    return () => {
      activeObserver.disconnect()
      revealObserver.disconnect()
    }
  }, [])

  return (
    <div className="site-layout">
      <aside className="sidebar">
        <div className="sidebar-inner">
          <nav aria-label="页面导航">
            <ul>
              {navigationItems.map(({ id, label }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    aria-current={activeSection === id ? 'location' : undefined}
                    onClick={() => setActiveSection(id)}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </aside>

      <div className="site-content">
        <main className="page-shell">
          <Hero />
          <Education />
          <Experience />
          <Projects />
          <MemoryGame />
          <AvoidGame />
        </main>

        <footer className="site-footer">
          <p>
            风格参考：
            <a href="https://html5up.net/hyperspace">Hyperspace</a> by{' '}
            <a href="https://html5up.net">HTML5 UP</a>（
            <a href="https://html5up.net/license">CCA 3.0</a>）
          </p>
        </footer>
      </div>
    </div>
  )
}

export default App
