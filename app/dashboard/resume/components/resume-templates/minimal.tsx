import type { ParsedProfile } from '@/lib/resume'
import type { TemplateCustomization } from '../resume-templates-tab'

export function Minimal({ profile, customization }: { profile: ParsedProfile, customization: TemplateCustomization }) {
  const { primaryColor, spacing } = customization
  const py = spacing === 'compact' ? 'py-4' : spacing === 'relaxed' ? 'py-12' : 'py-8'
  const gap = spacing === 'compact' ? 'gap-4' : spacing === 'relaxed' ? 'gap-10' : 'gap-8'
  const itemGap = spacing === 'compact' ? 'mb-4' : spacing === 'relaxed' ? 'mb-8' : 'mb-6'

  return (
    <div className={`p-10 ${py} text-slate-800 bg-white max-w-[800px] mx-auto`}>
      <header className="mb-10 text-center">
        <h1 className="text-3xl font-light tracking-widest mb-3" style={{ color: primaryColor }}>
          {profile.name || 'Your Name'}
        </h1>
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-500 uppercase tracking-widest">
          {profile.email && <span>{profile.email}</span>}
          {profile.phone && <span>{profile.phone}</span>}
          {profile.location && <span>{profile.location}</span>}
        </div>
      </header>

      <div className={`flex flex-col ${gap}`}>
        {profile.summary && (
          <section>
            <p className="text-sm leading-loose text-slate-600 text-justify">{profile.summary}</p>
          </section>
        )}

        {profile.experience && profile.experience.length > 0 && (
          <section>
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-6 pb-2 border-b">Experience</h2>
            <div>
              {profile.experience.map((exp, i) => (
                <div key={i} className={itemGap}>
                  <div className="flex justify-between items-baseline mb-2">
                    <h3 className="text-sm font-semibold text-slate-800">{exp.role}</h3>
                    <span className="text-xs text-slate-400">{exp.period}</span>
                  </div>
                  <div className="text-sm text-slate-500 mb-3">{exp.company}</div>
                  {exp.bullets && exp.bullets.length > 0 && (
                    <ul className="space-y-2">
                      {exp.bullets.map((b, j) => (
                        <li key={j} className="text-sm text-slate-600 leading-relaxed pl-4 relative before:content-[''] before:absolute before:left-0 before:top-2 before:w-1 before:h-1 before:bg-slate-300 before:rounded-full">{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Combine Education and Skills into two columns */}
        <div className="grid grid-cols-2 gap-8">
          {profile.education && profile.education.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-6 pb-2 border-b">Education</h2>
              <div className="space-y-6">
                {profile.education.map((edu, i) => (
                  <div key={i}>
                    <h3 className="text-sm font-semibold text-slate-800">{edu.degree}</h3>
                    <div className="text-sm text-slate-500 mt-1">{edu.school}</div>
                    {edu.year && <div className="text-xs text-slate-400 mt-1">{edu.year}</div>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {(profile.skills?.length > 0 || profile.technologies?.length > 0) && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-6 pb-2 border-b">Skills</h2>
              <div className="text-sm leading-loose text-slate-600">
                {[...(profile.skills || []), ...(profile.technologies || [])].join(' • ')}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
