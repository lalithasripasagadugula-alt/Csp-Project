import { CheckCircle2, Droplet, Globe2, Recycle, Users } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';

export function CleanCityTipsPage() {
  const { t } = useApp();

  const iconMap: Record<string, any> = {
    waste: Recycle,
    water: Droplet,
    community: Users,
    sdg11: Globe2,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
        <div className="lg:col-span-7 space-y-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.tips.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.tips.subtitle}</p>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-xl overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100">
            <img
              src="/src/assets/images/clean_city_sustainability_1796137114015.jpg"
              alt="Clean urban waste segregation bins and rainwater harvesting garden"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {t.tips.sections.map((sec) => {
          const Icon = iconMap[sec.id] || CheckCircle2;
          return (
            <div key={sec.id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">{sec.title}</h2>
              </div>
              <ul className="space-y-3">
                {sec.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
