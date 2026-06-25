// lib/serialize-profile.ts
// Shared helper to convert a ParsedProfile into human-readable text
// for AI prompts. Used by multiple API routes.

import type { ParsedProfile } from '@/lib/resume'

/**
 * Converts a ParsedProfile object into a human-readable text block
 * suitable for inclusion in AI prompts.
 */
export function serializeProfile(profile: ParsedProfile): string {
  const lines: string[] = []

  if (profile.name)    lines.push(`Name: ${profile.name}`)
  if (profile.summary) lines.push(`Summary: ${profile.summary}`)

  if (profile.skills?.length)
    lines.push(`Skills: ${profile.skills.join(', ')}`)

  if (profile.technologies?.length)
    lines.push(`Technologies: ${profile.technologies.join(', ')}`)

  if (profile.experience?.length) {
    lines.push('Work Experience:')
    for (const exp of profile.experience) {
      const period = exp.period ? ` (${exp.period})` : ''
      lines.push(`  - ${exp.role} at ${exp.company}${period}`)
      if (exp.summary) lines.push(`    ${exp.summary}`)
      if (exp.bullets?.length) {
        for (const b of exp.bullets) lines.push(`    • ${b}`)
      }
    }
  }

  if (profile.education?.length) {
    lines.push('Education:')
    for (const edu of profile.education) {
      lines.push(`  - ${edu.degree}, ${edu.school}${edu.year ? ` (${edu.year})` : ''}`)
    }
  }

  if (profile.certifications?.length)
    lines.push(`Certifications: ${profile.certifications.join(', ')}`)

  if (profile.projects?.length)
    lines.push(`Projects: ${profile.projects.join('; ')}`)

  if (profile.experience_level)
    lines.push(`Experience Level: ${profile.experience_level}`)

  if (profile.total_years_experience != null)
    lines.push(`Total Years of Experience: ${profile.total_years_experience}`)

  return lines.join('\n')
}
