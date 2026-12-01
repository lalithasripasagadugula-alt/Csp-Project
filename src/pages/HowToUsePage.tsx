import { useEffect, useState } from 'react';
import { PlayCircle, Video } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { TutorialVideo } from '../types.ts';

export function HowToUsePage() {
  const { t, language } = useApp();
  const [videos, setVideos] = useState<TutorialVideo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ videos: TutorialVideo[] }>('/api/tutorials')
      .then((res) => setVideos(res.videos || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {t.howToUse.title}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-2">{t.howToUse.subtitle}</p>
      </div>

      {/* Responsive Tutorial Video Player or Informative Placeholder */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>
        ) : videos.length > 0 ? (
          <div className="space-y-6">
            {videos.map((v) => (
              <div key={v.id} className="space-y-3">
                <div className="flex items-center gap-2">
                  <PlayCircle className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-bold text-slate-900">
                    {language === 'te' ? v.titleTe : v.titleEn}
                  </h2>
                </div>
                {(v.descriptionEn || v.descriptionTe) && (
                  <p className="text-sm text-slate-600">
                    {language === 'te' ? v.descriptionTe : v.descriptionEn}
                  </p>
                )}
                <video
                  controls
                  preload="metadata"
                  src={v.videoUrl}
                  className="w-full rounded-xl border border-slate-200 max-h-[480px] bg-slate-900"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
            <Video className="w-10 h-10 mx-auto text-slate-400" />
            <h2 className="text-base font-bold text-slate-800">{t.howToUse.noVideoTitle}</h2>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">{t.howToUse.noVideoDesc}</p>
          </div>
        )}
      </div>

      {/* 7 Tutorial Topics */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.howToUse.topicsHeading}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {t.howToUse.topics.map((topic, idx) => (
            <div key={idx} className="p-5 rounded-2xl bg-white border border-slate-200 space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">{topic.title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{topic.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
