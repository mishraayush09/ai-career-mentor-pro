import type { ParsedProfile } from '@/lib/resume'
import type { TemplateCustomization } from '../resume-templates-tab'

export function Corporate({ profile, customization }: { profile: ParsedProfile, customization: TemplateCustomization }) {
  const { primaryColor, spacing } = customization
  const py = spacing === 'compact' ? 'py-4' : spacing === 'relaxed' ? 'py-10' : 'py-8'
  const mb = spacing === 'compact' ? 'mb-4' : spacing === 'relaxed' ? 'mb-8' : 'mb-6'

  return (
    <div className={`p-10 ${py} text-slate-900 bg-white`}>
      <header className="border-t-8 border-b border-slate-300 pb-6 mb-6" style={{ borderTopColor: primaryColor }}>
        <div className="pt-4 flex flex-col items-center">
          <h1 className="text-3xl font-bold tracking-widest uppercase mb-3 text-slate-800">
            {profile.name || 'Your Name'}
          </h1>
          <div className="flex flex-wrap justify-center gap-4 text-sm font-medium text-slate-600">
            {profile.location && <span>{profile.location}</span>}
            {profile.phone && <span>{profile.phone}</span>}
            {profile.email && <span>{profile.email}</span>}
          </div>
        </div>
      </header>

      {profile.summary && (
        <section className={mb}>
          <div className="flex gap-4">
            <h2 className="w-1/4 text-sm font-bold uppercase tracking-widest text-slate-500 pt-1 shrink-0">Summary</h2>
            <p className="w-3/4 text-[14px] leading-relaxed text-slate-700">{profile.summary}</p>
          </div>
        </section>
      )}

      {profile.experience && profile.experience.length > 0 && (
        <section className={mb}>
          <div className="flex gap-4 border-t border-slate-200 pt-4">
            <h2 className="w-1/4 text-sm font-bold uppercase tracking-widest text-slate-500 pt-1 shrink-0">Experience</h2>
            <div className="w-3/4 space-y-6">
              {profile.experience.map((exp, i) => (
                <div key={i}>
                  <div className="flex justify-between items-baseline mb-1">
                    <h3 className="font-bold text-[15px] text-slate-800">{exp.company}</h3>
                    <span className="text-sm font-semibold text-slate-600">{exp.period}</span>
                  </div>
                  <div className="text-[14px] font-medium text-slate-600 italic mb-2">{exp.role} {exp.location ? `| ${exp.location}` : ''}</div>
                  {exp.bullets && exp.bullets.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1">
                      {exp.bullets.map((b, j) => (
                        <li key={j} className="text-[13.5px] text-slate-700 leading-normal">{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {profile.education && profile.education.length > 0 && (
        <section className={mb}>
          <div className="flex gap-4 border-t border-slate-200 pt-4">
            <h2 className="w-1/4 text-sm font-bold uppercase tracking-widest text-slate-500 pt-1 shrink-0">Education</h2>
            <div className="w-3/4 space-y-4">
              {profile.education.map((edu, i) => (
                <div key={i} className="flex justify-between items-baseline">
                  <div>
                    <h3 className="font-bold text-[15px] text-slate-800">{edu.school}</h3>
                    <div className="text-[14px] text-slate-600 italic">{edu.degree}</div>
                  </div>
                  <span className="text-sm font-semibold text-slate-600">{edu.year}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {(profile.skills?.length > 0 || profile.technologies?.length > 0) && (
        <section className={mb}>
          <div className="flex gap-4 border-t border-slate-200 pt-4">
            <h2 className="w-1/4 text-sm font-bold uppercase tracking-widest text-slate-500 pt-1 shrink-0">Expertise</h2>
            <div className="w-3/4 text-[14px] leading-relaxed text-slate-700">
              {[...(profile.skills || []), ...(profile.technologies || [])].join(' • ')}
            </div>
          </div>
        </section>
      )}

      {profile.certifications && profile.certifications.length > 0 && (
        <section className={mb}>
          <div className="flex gap-4 border-t border-slate-200 pt-4">
            <h2 className="w-1/4 text-sm font-bold uppercase tracking-widest text-slate-500 pt-1 shrink-0">Certifications</h2>
            <ul className="w-3/4 list-disc pl-4 space-y-1">
              {profile.certifications.map((cert, i) => (
                <li key={i} className="text-[14px] text-slate-700 leading-normal">{cert}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

    </div>
  )
}
