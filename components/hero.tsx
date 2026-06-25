"use client"

import Image from "next/image"
import Link from "next/link"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { FileSearch, Mic, MessageSquare, Sparkles } from "lucide-react"

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 size-[480px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute right-0 top-40 size-72 rounded-full bg-chart-2/10 blur-3xl" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
            <Sparkles className="size-3.5 text-primary" />
            All-in-one AI career intelligence platform
          </div>

          <h1 className="mt-6 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            AI Career Mentor <span className="text-primary">Pro</span>
          </h1>

          <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
            Your personal AI recruiter, career coach, interview mentor, and resume
            intelligence platform — all working together to land your next role.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" className="h-11 px-5 text-sm" render={<Link href="/dashboard/resume" />}>
              <FileSearch className="size-4" />
              Analyze Resume
            </Button>
            <Button size="lg" variant="outline" className="h-11 px-5 text-sm" render={<Link href="/dashboard/interview" />}>
              <Mic className="size-4" />
              Start AI Interview
            </Button>
            <Button size="lg" variant="ghost" className="h-11 px-5 text-sm" render={<Link href="/dashboard/chatbot" />}>
              <MessageSquare className="size-4" />
              Talk to Career Assistant
            </Button>
          </div>

          <dl className="mt-12 grid max-w-md grid-cols-3 gap-6">
            {[
              { k: "120K+", v: "Resumes analyzed" },
              { k: "94%", v: "Match accuracy" },
              { k: "10+", v: "AI career tools" },
            ].map((s) => (
              <div key={s.v}>
                <dt className="text-2xl font-bold text-foreground">{s.k}</dt>
                <dd className="text-xs text-muted-foreground">{s.v}</dd>
              </div>
            ))}
          </dl>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="relative"
        >
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-primary/5">
            <Image
              src="/hero-illustration.png"
              alt="AI career platform dashboard illustration"
              width={720}
              height={720}
              className="h-auto w-full"
              priority
            />
          </div>
        </motion.div>
      </div>
    </section>
  )
}
