'use client';

import { GraduationCap } from 'lucide-react';

export default function PanelIzquierdo() {
  return (
    <div className="hidden lg:flex lg:w-[45%] flex-col p-10 bg-primary text-primary-foreground">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-12">
        <img
          src="/brand/logo.svg"
          alt="Logo StudySync"
          className="w-10 h-10 dark:hidden"
        />
        <img
          src="/brand/logo_oscuro.svg"
          alt="Logo StudySync"
          className="w-10 h-10 hidden dark:block"
        />
        <span className="text-xl font-semibold tracking-tight">StudySync</span>
      </div>

      {/* Tarjeta con ilustración y tagline */}
      <div className="bg-background rounded-2xl p-6 mb-8">
        <img
          src="/illustrations/hero-students.svg"
          alt="Estudiantes estudiando juntos"
          className="w-full rounded-xl mb-5"
        />
        <p className="text-foreground text-lg leading-snug">
          Estudia <strong className="text-accent">en compañía</strong>, aunque
          cada uno esté en su casa.
        </p>
      </div>

      {/* Badges */}
      <div className="flex flex-wrap gap-2 mb-auto">
        {[
          '⏱ Pomodoro sincronizado',
          '💬 Chat, archivos y pizarra',
          '🏆 Horas y logros',
        ].map((badge) => (
          <span
            key={badge}
            className="px-4 py-2 rounded-full bg-primary-foreground/10 text-sm text-primary-foreground/90"
          >
            {badge}
          </span>
        ))}
      </div>

      <p className="mt-8 flex items-center gap-2 text-primary-foreground/50 text-sm">
        <GraduationCap size={16} className="flex-shrink-0" />
        Exclusivo para la comunidad de la Universidad de La Laguna
      </p>
    </div>
  );
}