import { Clock, Flame, CheckCircle2 } from 'lucide-react';

export default function StatsBar() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
      <div className="flex items-center gap-4 bg-card border border-border p-5 rounded-2xl shadow-sm">
        <div className="p-3 bg-rose-100 text-rose-600 rounded-xl shrink-0">
          <Clock className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-0.5">
            Horas esta semana
          </p>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold text-primary">12,5 h</p>
            <span className="text-xs text-muted-foreground font-medium">
              +3,2 h vs. la anterior
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 bg-card border border-border p-5 rounded-2xl shadow-sm">
        <div className="p-3 bg-fuchsia-100 text-fuchsia-600 rounded-xl shrink-0">
          <Flame className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-0.5">
            Racha de estudio
          </p>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold text-primary">5 días</p>
            <span className="text-xs text-muted-foreground font-medium">
              Tu récord: 9 días
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 bg-card border border-border p-5 rounded-2xl shadow-sm">
        <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl shrink-0">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-0.5">
            Pomodoros completados
          </p>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold text-primary">18</p>
            <span className="text-xs text-muted-foreground font-medium">
              Esta semana
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
