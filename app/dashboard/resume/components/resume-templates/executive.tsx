import type { ParsedProfile } from '@/lib/resume'
import type { TemplateCustomization } from '../resume-templates-tab'

export function Executive({ profile, customization }: { profile: ParsedProfile, customization: TemplateCustomization }) {
  const { primaryColor, spacing } = customization
  const py = spacing === 'compact' ? 'py-4' : spacing === 'relaxed' ? 'py-10' : 'py-8'

  return (
    <div className={`p-10 ${py} text-slate-900 bg-white`}>
      <header className="border-b-4 pb-6 mb-8 text-center" style={{ borderColor: primaryColor }}>
        <h1 className="text-4xl font-serif font-bold mb-3">{profile.name || 'Your Name'}</h1>
        <div className="flex justify-center items-center gap-3 text-sm text-slate-600">
          {profile.location && <span>{profile.location}</span>}
          {(profile.location && profile.phone) && <span>|</span>}
          {profile.phone && <span>{profile.phone}</span>}
          {(profile.phone && profile.email) && <span>|</span>}
          {profile.email && <span style={{ color: primaryColor }}>{profile.email}</span>}
        </div>
      </header>

      {profile.summary && (
        <section className="mb-8">
          <p className="text-[15px] leading-relaxed text-slate-700 font-serif text-justify">{profile.summary}</p>
        </section>
      )}

      <div className="space-y-8">
        {profile.experience && profile.experience.length > 0 && (
          <section>
            <h2 className="text-xl font-bold font-serif mb-4 uppercase tracking-wide border-b border-slate-200 pb-2" style={{ color: primaryColor }}>Professional Experience</h2>
            <div className="space-y-6">
              {profile.experience.map((exp, i) => (
                <div key={i}>
                  <div className="flex justify-between items-end mb-1">
                    <h3 className="text-[17px] font-bold">{exp.role}</h3>
                    <span className="text-sm font-semibold">{exp.period}</span>
                  </div>
                  <div className="text-[15px] font-serif italic text-slate-700 mb-3">{exp.company} {exp.location ? `- ${exp.location}` : ''}</div>
                  {exp.bullets && exp.bullets.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1.5">
                      {exp.bullets.map((b, j) => (
                        <li key={j} className="text-[14px] text-slate-800 leading-normal">{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-2 gap-8">
          {profile.education && profile.education.length > 0 && (
            <section>
              <h2 className="text-xl font-bold font-serif mb-4 uppercase tracking-wide border-b border-slate-200 pb-2" style={{ color: primaryColor }}>Education</h2>
              <div className="space-y-4">
                {profile.education.map((edu, i) => (
                  <div key={i}>
                    <h3 className="font-bold text-[15px]">{edu.degree}</h3>
                    <div className="text-[14px] text-slate-700">{edu.school} {edu.year ? `- ${edu.year}` : ''}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(profile.skills?.length > 0 || profile.technologies?.length > 0) && (
            <section>
              <h2 className="text-xl font-bold font-serif mb-4 uppercase tracking-wide border-b border-slate-200 pb-2" style={{ color: primaryColor }}>Core Competencies</h2>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
                {[...(profile.skills || []), ...(profile.technologies || [])].map((s, i) => (
                  <li key={i} className="text-[14px] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: primaryColor }} />
                    {s}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
