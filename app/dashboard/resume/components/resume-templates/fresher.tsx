import type { ParsedProfile } from '@/lib/resume'
import type { TemplateCustomization } from '../resume-templates-tab'

export function Fresher({ profile, customization }: { profile: ParsedProfile, customization: TemplateCustomization }) {
  const { primaryColor, spacing } = customization
  const py = spacing === 'compact' ? 'py-4' : spacing === 'relaxed' ? 'py-10' : 'py-8'
  const gap = spacing === 'compact' ? 'mb-4' : spacing === 'relaxed' ? 'mb-8' : 'mb-6'

  return (
    <div className={`p-10 ${py} text-slate-800 bg-white`}>
      <header className="mb-8 text-center bg-slate-50 p-6 rounded-xl">
        <h1 className="text-3xl font-bold mb-2" style={{ color: primaryColor }}>{profile.name || 'Your Name'}</h1>
        <div className="flex flex-wrap justify-center gap-3 text-sm text-slate-600">
          {profile.email && <span>{profile.email}</span>}
          {(profile.email && profile.phone) && <span>•</span>}
          {profile.phone && <span>{profile.phone}</span>}
          {((profile.email || profile.phone) && profile.location) && <span>•</span>}
          {profile.location && <span>{profile.location}</span>}
        </div>
      </header>

      {profile.summary && (
        <section className={gap}>
          <h2 className="text-lg font-semibold mb-2 flex items-center gap-2" style={{ color: primaryColor }}>
            Objective
          </h2>
          <p className="text-[15px] leading-relaxed text-slate-700 bg-slate-50 p-4 rounded-lg">{profile.summary}</p>
        </section>
      )}

      {/* Education First for Freshers */}
      {profile.education && profile.education.length > 0 && (
        <section className={gap}>
          <h2 className="text-lg font-semibold mb-3 border-b-2 pb-1 inline-block" style={{ color: primaryColor, borderColor: primaryColor }}>
            Education
          </h2>
          <div className="space-y-4 pl-2 border-l-2 border-slate-200">
            {profile.education.map((edu, i) => (
              <div key={i} className="relative pl-4">
                <div className="absolute w-2 h-2 rounded-full -left-[5px] top-1.5" style={{ backgroundColor: primaryColor }} />
                <h3 className="font-bold text-[16px] text-slate-800">{edu.degree}</h3>
                <div className="flex justify-between items-center text-sm text-slate-600 mt-1">
                  <span>{edu.school}</span>
                  <span className="font-medium px-2 py-0.5 rounded bg-slate-100">{edu.year}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {profile.projects && profile.projects.length > 0 && (
        <section className={gap}>
          <h2 className="text-lg font-semibold mb-3 border-b-2 pb-1 inline-block" style={{ color: primaryColor, borderColor: primaryColor }}>
            Academic & Personal Projects
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profile.projects.map((proj, i) => (
              <div key={i} className="p-4 border rounded-lg shadow-sm hover:shadow-md transition-shadow">
                <p className="text-[14px] text-slate-700 leading-relaxed font-medium">{proj}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-8">
        {(profile.skills?.length > 0 || profile.technologies?.length > 0) && (
          <section className={gap}>
            <h2 className="text-lg font-semibold mb-3 border-b-2 pb-1 inline-block" style={{ color: primaryColor, borderColor: primaryColor }}>
              Skills & Tools
            </h2>
            <div className="flex flex-wrap gap-2">
              {[...(profile.skills || []), ...(profile.technologies || [])].map((s, i) => (
                <span key={i} className="text-[13px] px-3 py-1 rounded-full text-white font-medium" style={{ backgroundColor: primaryColor }}>
                  {s}
                </span>
              ))}
            </div>
          </section>
        )}

        {profile.certifications && profile.certifications.length > 0 && (
          <section className={gap}>
            <h2 className="text-lg font-semibold mb-3 border-b-2 pb-1 inline-block" style={{ color: primaryColor, borderColor: primaryColor }}>
              Certifications
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              {profile.certifications.map((cert, i) => (
                <li key={i} className="text-[14px] text-slate-700">{cert}</li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {profile.experience && profile.experience.length > 0 && (
        <section className={gap}>
          <h2 className="text-lg font-semibold mb-3 border-b-2 pb-1 inline-block" style={{ color: primaryColor, borderColor: primaryColor }}>
            Internships & Experience
          </h2>
          <div className="space-y-4">
            {profile.experience.map((exp, i) => (
              <div key={i} className="bg-slate-50 p-4 rounded-lg">
                <div className="flex justify-between items-baseline mb-1">
                  <h3 className="font-bold text-[15px]">{exp.role}</h3>
                  <span className="text-[13px] font-semibold text-slate-500">{exp.period}</span>
                </div>
                <div className="text-[14px] text-slate-600 mb-2">{exp.company} {exp.location ? `- ${exp.location}` : ''}</div>
                {exp.bullets && exp.bullets.length > 0 && (
                  <ul className="list-disc pl-4 space-y-1 mt-2">
                    {exp.bullets.map((b, j) => (
                      <li key={j} className="text-[13px] text-slate-700">{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

    </div>
  )
}
