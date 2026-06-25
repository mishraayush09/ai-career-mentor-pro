'use client'

import { useState, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Download, Printer, Palette, Type, Layout, Settings } from 'lucide-react'
import type { ParsedProfile } from '@/lib/resume'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx'

// Import templates (to be created)
import { ModernProfessional } from './resume-templates/modern-professional'
import { Minimal } from './resume-templates/minimal'
import { Executive } from './resume-templates/executive'
import { Developer } from './resume-templates/developer'
import { Fresher } from './resume-templates/fresher'
import { Creative } from './resume-templates/creative'
import { Corporate } from './resume-templates/corporate'

export interface TemplateCustomization {
  fontFamily: string
  fontSize: number
  primaryColor: string
  spacing: 'compact' | 'normal' | 'relaxed'
  showPhoto: boolean
}

const TEMPLATES = [
  { id: 'modern-professional', name: 'Modern Professional', component: ModernProfessional },
  { id: 'minimal', name: 'Minimal & Clean', component: Minimal },
  { id: 'executive', name: 'Executive', component: Executive },
  { id: 'developer', name: 'Software Developer', component: Developer },
  { id: 'fresher', name: 'Entry Level / Fresher', component: Fresher },
  { id: 'creative', name: 'Creative Portfolio', component: Creative },
  { id: 'corporate', name: 'Classic Corporate', component: Corporate },
]

const FONTS = [
  { id: 'Inter, sans-serif', name: 'Inter (Modern Sans)' },
  { id: 'Roboto, sans-serif', name: 'Roboto (Clean Sans)' },
  { id: 'Merriweather, serif', name: 'Merriweather (Classic Serif)' },
  { id: 'Lora, serif', name: 'Lora (Elegant Serif)' },
  { id: 'Fira Code, monospace', name: 'Fira Code (Developer)' },
]

const COLORS = [
  { id: '#0f172a', name: 'Slate (Default)' },
  { id: '#2563eb', name: 'Royal Blue' },
  { id: '#059669', name: 'Emerald' },
  { id: '#7c3aed', name: 'Violet' },
  { id: '#dc2626', name: 'Crimson' },
  { id: '#d97706', name: 'Amber' },
]

export function ResumeTemplatesTab({ profile }: { profile: ParsedProfile }) {
  const [selectedTemplate, setSelectedTemplate] = useState('modern-professional')
  const [isExporting, setIsExporting] = useState(false)
  const resumeRef = useRef<HTMLDivElement>(null)

  const [customization, setCustomization] = useState<TemplateCustomization>({
    fontFamily: 'Inter, sans-serif',
    fontSize: 14,
    primaryColor: '#0f172a',
    spacing: 'normal',
    showPhoto: false
  })

  const updateCustomization = (key: keyof TemplateCustomization, value: any) => {
    setCustomization(prev => ({ ...prev, [key]: value }))
  }

  const exportPDF = async () => {
    if (!resumeRef.current) return
    setIsExporting(true)
    try {
      // Temporarily scale up for better quality
      const canvas = await html2canvas(resumeRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      })
      
      const imgData = canvas.toDataURL('image/jpeg', 1.0)
      
      // A4 dimensions in mm
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })
      
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width
      
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight)
      pdf.save(`${profile.name?.replace(/\s+/g, '_') || 'resume'}_generated.pdf`)
    } catch (error) {
      console.error('PDF export failed:', error)
      alert('Failed to generate PDF. Please try printing instead.')
    } finally {
      setIsExporting(false)
    }
  }

  const exportDocx = async () => {
    setIsExporting(true)
    try {
      // Generate a clean, single-column DOCX format
      // Note: Replicating complex web layouts in DOCX is highly error-prone, 
      // so we use a clean ATS-friendly single column format for the Word export.
      
      const children: any[] = [
        new Paragraph({
          text: profile.name || 'Resume',
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: [profile.email, profile.phone, profile.location].filter(Boolean).join(' | ') })
          ]
        })
      ]

      if (profile.summary) {
        children.push(new Paragraph({ text: "Professional Summary", heading: HeadingLevel.HEADING_2, spacing: { before: 240 } }))
        children.push(new Paragraph({ text: profile.summary }))
      }

      if (profile.experience?.length) {
        children.push(new Paragraph({ text: "Work Experience", heading: HeadingLevel.HEADING_2, spacing: { before: 240 } }))
        profile.experience.forEach(exp => {
          children.push(new Paragraph({
            children: [
              new TextRun({ text: exp.role, bold: true }),
              new TextRun({ text: ` at ${exp.company}` }),
              new TextRun({ text: exp.period ? ` (${exp.period})` : '', italics: true })
            ]
          }))
          if (exp.summary) {
            children.push(new Paragraph({ text: exp.summary }))
          }
          if (exp.bullets?.length) {
            exp.bullets.forEach(b => {
              children.push(new Paragraph({ text: b, bullet: { level: 0 } }))
            })
          }
        })
      }

      if (profile.education?.length) {
        children.push(new Paragraph({ text: "Education", heading: HeadingLevel.HEADING_2, spacing: { before: 240 } }))
        profile.education.forEach(edu => {
          children.push(new Paragraph({
            children: [
              new TextRun({ text: edu.degree, bold: true }),
              new TextRun({ text: `, ${edu.school}` }),
              new TextRun({ text: edu.year ? ` (${edu.year})` : '', italics: true })
            ]
          }))
        })
      }

      if (profile.skills?.length || profile.technologies?.length) {
        children.push(new Paragraph({ text: "Skills", heading: HeadingLevel.HEADING_2, spacing: { before: 240 } }))
        const allSkills = [...(profile.skills || []), ...(profile.technologies || [])]
        children.push(new Paragraph({ text: allSkills.join(', ') }))
      }

      const doc = new Document({
        sections: [{ properties: {}, children }]
      })

      const blob = await Packer.toBlob(doc)
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${profile.name?.replace(/\s+/g, '_') || 'resume'}_ats_friendly.docx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error) {
      console.error('DOCX export failed:', error)
      alert('Failed to generate DOCX.')
    } finally {
      setIsExporting(false)
    }
  }

  const printResume = () => {
    // In a real app, we might open a new window or use a print stylesheet.
    // For now, we'll just trigger the browser print dialogue. 
    // The print.css in global styles should hide the rest of the UI.
    window.print()
  }

  const ActiveTemplate = TEMPLATES.find(t => t.id === selectedTemplate)?.component || ModernProfessional

  return (
    <div className="grid lg:grid-cols-12 gap-6 h-[calc(100vh-12rem)] min-h-[800px]">
      {/* Sidebar: Customization Controls */}
      <Card className="lg:col-span-3 h-full overflow-y-auto flex flex-col">
        <CardHeader className="pb-4 border-b shrink-0">
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings className="h-5 w-5" /> Design Options
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 pt-6 flex-1">
          <div className="space-y-3">
            <Label className="flex items-center gap-2"><Layout className="h-4 w-4" /> Template Style</Label>
            <Select value={selectedTemplate} onValueChange={(val) => val && setSelectedTemplate(val)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TEMPLATES.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <Label className="flex items-center gap-2"><Type className="h-4 w-4" /> Typography</Label>
            <Select value={customization.fontFamily} onValueChange={(v) => updateCustomization('fontFamily', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FONTS.map(f => <SelectItem key={f.id} value={f.id} style={{ fontFamily: f.id }}>{f.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="pt-2">
              <div className="flex justify-between text-xs text-muted-foreground mb-2">
                <span>Base Size</span>
                <span>{customization.fontSize}px</span>
              </div>
              <input 
                type="range"
                className="w-full"
                value={customization.fontSize} 
                min={11} max={18} step={1}
                onChange={(e) => updateCustomization('fontSize', parseInt(e.target.value, 10))}
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label className="flex items-center gap-2"><Palette className="h-4 w-4" /> Accent Color</Label>
            <div className="grid grid-cols-6 gap-2">
              {COLORS.map(c => (
                <button
                  key={c.id}
                  className={`w-8 h-8 rounded-full border-2 transition-all ${customization.primaryColor === c.id ? 'border-foreground scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c.id }}
                  title={c.name}
                  onClick={() => updateCustomization('primaryColor', c.id)}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <Label>Spacing Density</Label>
            <Select value={customization.spacing} onValueChange={(v) => updateCustomization('spacing', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="compact">Compact (Fit more)</SelectItem>
                <SelectItem value="normal">Normal (Balanced)</SelectItem>
                <SelectItem value="relaxed">Relaxed (Easy to read)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
        
        <div className="p-4 border-t bg-muted/20 shrink-0 space-y-2">
          <Button className="w-full gap-2" onClick={exportPDF} disabled={isExporting}>
            <Download className="h-4 w-4" /> Export as PDF
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="w-full gap-2" onClick={exportDocx} disabled={isExporting}>
              <Download className="h-4 w-4" /> Word (.docx)
            </Button>
            <Button variant="outline" className="w-full gap-2" onClick={printResume} disabled={isExporting}>
              <Printer className="h-4 w-4" /> Print
            </Button>
          </div>
          <p className="text-xs text-center text-muted-foreground mt-2">
            Note: Word export uses an ATS-friendly single column format, not the visual template layout.
          </p>
        </div>
      </Card>

      {/* Main View: Live Preview */}
      <div className="lg:col-span-9 h-full bg-muted/30 rounded-lg border overflow-auto flex items-center justify-center p-4 print:p-0 print:border-none print:m-0 print:bg-white">
        <div 
          className="bg-white shadow-xl w-full max-w-[850px] mx-auto min-h-[1100px] print:shadow-none print:m-0 print:w-full print:max-w-none"
          style={{ 
            fontFamily: customization.fontFamily,
            fontSize: `${customization.fontSize}px`
          }}
        >
          {/* We wrap the template in a div we can target with html2canvas */}
          <div ref={resumeRef} className="w-full h-full bg-white print:p-0">
            <ActiveTemplate profile={profile} customization={customization} />
          </div>
        </div>
      </div>
    </div>
  )
}
