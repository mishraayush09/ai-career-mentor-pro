import type { ParsedProfile } from '@/lib/resume'
import type { TemplateCustomization } from '../resume-templates-tab'

export function ModernProfessional({ profile, customization }: { profile: ParsedProfile, customization: TemplateCustomization }) {
  const { primaryColor, spacing } = customization
  
  // Spacing scales
  const gap = spacing === 'compact' ? 'gap-2' : spacing === 'relaxed' ? 'gap-6' : 'gap-4'
  const py = spacing === 'compact' ? 'py-4' : spacing === 'relaxed' ? 'py-10' : 'py-8'
  const itemGap = spacing === 'compact' ? 'mb-3' : spacing === 'relaxed' ? 'mb-6' : 'mb-4'

  return (
    <div className={`p-8 ${py} text-slate-800 bg-white`}>
      {/* Header */}
      <header className="border-b-2 pb-6 mb-6" style={{ borderColor: primaryColor }}>
        <h1 className="text-4xl font-bold uppercase tracking-tight mb-2" style={{ color: primaryColor }}>
          {profile.name || 'Your Name'}
        </h1>
        
        {/* Contact Info */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-slate-600">
          {profile.email && <span>{profile.email}</span>}
          {profile.email && profile.phone && <span>•</span>}
          {profile.phone && <span>{profile.phone}</span>}
          {(profile.email || profile.phone) && profile.location && <span>•</span>}
          {profile.location && <span>{profile.location}</span>}
        </div>
      </header>

      {/* Two Column Layout */}
      <div className="grid grid-cols-12 gap-8">
        
        {/* Main Column */}
        <div className={`col-span-8 flex flex-col ${gap}`}>
          {profile.summary && (
            <section>
              <h2 className="text-lg font-bold uppercase tracking-wider mb-2 border-b pb-1" style={{ color: primaryColor }}>
                Professional Summary
              </h2>
              <p className="leading-relaxed text-sm text-slate-700">{profile.summary}</p>
            </section>
          )}

          {profile.experience && profile.experience.length > 0 && (
            <section>
              <h2 className="text-lg font-bold uppercase tracking-wider mb-4 border-b pb-1" style={{ color: primaryColor }}>
                Work Experience
              </h2>
              <div>
                {profile.experience.map((exp, i) => (
                  <div key={i} className={itemGap}>
                    <div className="flex justify-between items-baseline mb-1">
                      <h3 className="font-bold text-slate-900">{exp.role}</h3>
                      <span className="text-xs font-semibold px-2 py-1 bg-slate-100 rounded text-slate-600">
                        {exp.period || 'Date'}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-slate-700 mb-2">{exp.company} {exp.location ? `- ${exp.location}` : ''}</div>
                    {exp.summary && <p className="text-sm text-slate-600 mb-2">{exp.summary}</p>}
                    {exp.bullets && exp.bullets.length > 0 && (
                      <ul className="list-disc pl-5 space-y-1">
                        {exp.bullets.map((b, j) => (
                          <li key={j} className="text-sm text-slate-700 leading-snug">{b}</li>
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
              <h2 className="text-lg font-bold uppercase tracking-wider mb-4 border-b pb-1" style={{ color: primaryColor }}>
                Key Projects
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                {profile.projects.map((proj, i) => (
                  <li key={i} className="text-sm text-slate-700 leading-snug">{proj}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Sidebar Column */}
        <div className={`col-span-4 flex flex-col ${gap}`}>
          
          {(profile.skills?.length > 0 || profile.technologies?.length > 0) && (
            <section>
              <h2 className="text-lg font-bold uppercase tracking-wider mb-3 border-b pb-1" style={{ color: primaryColor }}>
                Skills
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {[...(profile.skills || []), ...(profile.technologies || [])].map((s, i) => (
                  <span key={i} className="text-xs px-2 py-1 rounded bg-slate-100 text-slate-700 font-medium">
                    {s}
                  </span>
                ))}
              </div>
            </section>
          )}

          {profile.education && profile.education.length > 0 && (
            <section>
              <h2 className="text-lg font-bold uppercase tracking-wider mb-3 border-b pb-1" style={{ color: primaryColor }}>
                Education
              </h2>
              <div className="space-y-4">
                {profile.education.map((edu, i) => (
                  <div key={i}>
                    <h3 className="font-bold text-sm text-slate-900 leading-tight">{edu.degree}</h3>
                    <div className="text-sm text-slate-700 mt-1">{edu.school}</div>
                    {edu.year && <div className="text-xs text-slate-500 mt-0.5">{edu.year}</div>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {profile.certifications && profile.certifications.length > 0 && (
            <section>
              <h2 className="text-lg font-bold uppercase tracking-wider mb-3 border-b pb-1" style={{ color: primaryColor }}>
                Certifications
              </h2>
              <ul className="space-y-2">
                {profile.certifications.map((cert, i) => (
                  <li key={i} className="text-sm text-slate-700 leading-snug">{cert}</li>
                ))}
              </ul>
            </section>
          )}

        </div>
      </div>
    </div>
  )
}
