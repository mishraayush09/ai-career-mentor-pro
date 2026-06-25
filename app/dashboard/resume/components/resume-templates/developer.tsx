import type { ParsedProfile } from '@/lib/resume'
import type { TemplateCustomization } from '../resume-templates-tab'

export function Developer({ profile, customization }: { profile: ParsedProfile, customization: TemplateCustomization }) {
  const { primaryColor, spacing } = customization
  const py = spacing === 'compact' ? 'py-4' : spacing === 'relaxed' ? 'py-10' : 'py-8'

  return (
    <div className={`p-8 ${py} text-slate-300 bg-slate-900 min-h-full font-mono`}>
      <header className="mb-8">
        <h1 className="text-3xl font-bold mb-2 text-white">
          <span style={{ color: primaryColor }}>const</span> <span className="text-blue-300">{profile.name?.replace(/\s+/g, '') || 'developer'}</span> = {'{'}
        </h1>
        <div className="pl-6 text-sm space-y-1">
          {profile.email && <div><span className="text-sky-300">email</span>: <span className="text-emerald-300">"{profile.email}"</span>,</div>}
          {profile.phone && <div><span className="text-sky-300">phone</span>: <span className="text-emerald-300">"{profile.phone}"</span>,</div>}
          {profile.location && <div><span className="text-sky-300">location</span>: <span className="text-emerald-300">"{profile.location}"</span>,</div>}
        </div>
        <div className="text-3xl font-bold text-white">{'}'};</div>
      </header>

      {/* Main Content Layout */}
      <div className="space-y-6">
        
        {(profile.technologies?.length > 0 || profile.skills?.length > 0) && (
          <section>
            <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
              <span style={{ color: primaryColor }}>{'>'}</span> Skills
            </h2>
            <div className="flex flex-wrap gap-2 pl-4">
              {[...(profile.technologies || []), ...(profile.skills || [])].map((tech, i) => (
                <span key={i} className="px-2 py-1 text-xs border border-slate-700 bg-slate-800 rounded text-sky-200">
                  {tech}
                </span>
              ))}
            </div>
          </section>
        )}

        {profile.experience && profile.experience.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <span style={{ color: primaryColor }}>{'>'}</span> Experience
            </h2>
            <div className="space-y-6 pl-4 border-l-2 border-slate-700 ml-1">
              {profile.experience.map((exp, i) => (
                <div key={i} className="relative pl-4">
                  <div className="absolute w-3 h-3 rounded-full -left-[23px] top-1.5" style={{ backgroundColor: primaryColor }} />
                  <div className="flex justify-between items-baseline mb-1">
                    <h3 className="text-base font-bold text-white">{exp.role}</h3>
                    <span className="text-xs text-slate-400">{exp.period}</span>
                  </div>
                  <div className="text-sm text-sky-300 mb-2">@ {exp.company}</div>
                  {exp.bullets && exp.bullets.length > 0 && (
                    <ul className="space-y-1.5">
                      {exp.bullets.map((b, j) => (
                        <li key={j} className="text-sm text-slate-400 flex gap-2">
                          <span className="text-slate-600">{'>'}</span> <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {profile.projects && profile.projects.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <span style={{ color: primaryColor }}>{'>'}</span> Projects
            </h2>
            <div className="grid grid-cols-2 gap-4 pl-4">
              {profile.projects.map((proj, i) => (
                <div key={i} className="p-3 border border-slate-700 bg-slate-800/50 rounded">
                  <div className="text-sm font-semibold text-emerald-300">./{proj.split(' ')[0] || 'project'}</div>
                  <p className="text-xs text-slate-400 mt-2">{proj}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {profile.education && profile.education.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
              <span style={{ color: primaryColor }}>{'>'}</span> Education
            </h2>
            <div className="pl-4 space-y-2">
              {profile.education.map((edu, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="text-sky-200">{edu.degree}</span>
                  <span className="text-slate-400">{edu.school} {edu.year ? `[${edu.year}]` : ''}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
