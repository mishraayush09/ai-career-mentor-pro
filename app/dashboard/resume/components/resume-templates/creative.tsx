import type { ParsedProfile } from '@/lib/resume'
import type { TemplateCustomization } from '../resume-templates-tab'

export function Creative({ profile, customization }: { profile: ParsedProfile, customization: TemplateCustomization }) {
  const { primaryColor, spacing } = customization
  const py = spacing === 'compact' ? 'py-4' : spacing === 'relaxed' ? 'py-10' : 'py-8'
  const gap = spacing === 'compact' ? 'gap-4' : spacing === 'relaxed' ? 'gap-10' : 'gap-8'

  // Convert hex to rgba for backgrounds
  const hex2rgb = (hex: string) => {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    return `${r}, ${g}, ${b}`
  }
  const bgLight = `rgba(${hex2rgb(primaryColor)}, 0.05)`
  const bgSolid = primaryColor

  return (
    <div className={`flex h-full min-h-[1100px] bg-white`}>
      {/* Sidebar */}
      <div className="w-[35%] text-white p-8 flex flex-col" style={{ backgroundColor: bgSolid }}>
        <div className="mb-10 text-center">
          <div className="w-32 h-32 mx-auto rounded-full bg-white/20 border-4 border-white/50 mb-4 flex items-center justify-center text-5xl font-bold">
            {profile.name?.charAt(0) || 'U'}
          </div>
          <h1 className="text-3xl font-bold leading-tight mb-2">{profile.name || 'Your Name'}</h1>
          <div className="text-sm opacity-80 uppercase tracking-widest">{profile.experience_level || 'Professional'}</div>
        </div>

        <div className="space-y-8 flex-1">
          <section>
            <h2 className="text-lg font-bold uppercase tracking-wider mb-4 border-b border-white/30 pb-2">Contact</h2>
            <div className="space-y-3 text-sm opacity-90">
              {profile.phone && <div className="flex items-center gap-3"><span>📞</span> {profile.phone}</div>}
              {profile.email && <div className="flex items-center gap-3"><span className="break-all">✉️ {profile.email}</span></div>}
              {profile.location && <div className="flex items-center gap-3"><span>📍</span> {profile.location}</div>}
            </div>
          </section>

          {(profile.skills?.length > 0 || profile.technologies?.length > 0) && (
            <section>
              <h2 className="text-lg font-bold uppercase tracking-wider mb-4 border-b border-white/30 pb-2">Expertise</h2>
              <ul className="space-y-2">
                {[...(profile.skills || []), ...(profile.technologies || [])].map((s, i) => (
                  <li key={i} className="text-sm font-medium opacity-90 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-white rounded-full" /> {s}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {profile.education && profile.education.length > 0 && (
            <section>
              <h2 className="text-lg font-bold uppercase tracking-wider mb-4 border-b border-white/30 pb-2">Education</h2>
              <div className="space-y-4">
                {profile.education.map((edu, i) => (
                  <div key={i}>
                    <h3 className="font-bold text-sm leading-tight">{edu.degree}</h3>
                    <div className="text-sm opacity-80 mt-1">{edu.school}</div>
                    {edu.year && <div className="text-xs opacity-60 mt-1">{edu.year}</div>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className={`w-[65%] p-10 ${py} flex flex-col ${gap}`}>
        {profile.summary && (
          <section>
            <div className="relative">
              <span className="absolute -top-4 -left-4 text-6xl opacity-20 font-serif" style={{ color: primaryColor }}>"</span>
              <p className="text-[15px] leading-relaxed text-slate-700 italic relative z-10">{profile.summary}</p>
            </div>
          </section>
        )}

        {profile.experience && profile.experience.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold uppercase tracking-wider mb-6 flex items-center gap-3" style={{ color: primaryColor }}>
              <span className="w-8 h-1" style={{ backgroundColor: primaryColor }} /> Experience
            </h2>
            <div className="space-y-8">
              {profile.experience.map((exp, i) => (
                <div key={i} className="relative">
                  <div className="flex justify-between items-baseline mb-1">
                    <h3 className="text-lg font-bold text-slate-800">{exp.role}</h3>
                  </div>
                  <div className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: primaryColor }}>
                    {exp.company} <span className="w-1 h-1 rounded-full bg-slate-300" /> <span className="text-slate-500 font-medium">{exp.period}</span>
                  </div>
                  {exp.bullets && exp.bullets.length > 0 && (
                    <ul className="space-y-2">
                      {exp.bullets.map((b, j) => (
                        <li key={j} className="text-[14.5px] text-slate-600 leading-relaxed flex gap-3">
                          <span className="mt-1.5 w-1.5 h-1.5 rounded-sm shrink-0" style={{ backgroundColor: primaryColor }} />
                          <span>{b}</span>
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
            <h2 className="text-2xl font-bold uppercase tracking-wider mb-6 flex items-center gap-3" style={{ color: primaryColor }}>
              <span className="w-8 h-1" style={{ backgroundColor: primaryColor }} /> Selected Work
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {profile.projects.map((proj, i) => (
                <div key={i} className="p-4 rounded-xl text-sm text-slate-700 leading-relaxed font-medium border-l-4" style={{ backgroundColor: bgLight, borderColor: primaryColor }}>
                  {proj}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
