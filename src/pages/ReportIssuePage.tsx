import React, { useEffect, useState } from 'react';
import { CheckCircle2, Compass, ImagePlus, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { ISSUE_CATEGORIES } from '../i18n/translations.ts';
import { CategoryIcon, getCategoryStyle } from '../components/CategoryIcon.tsx';
import { CivicMap } from '../components/CivicMap.tsx';
import type { CategoryKey } from '../types.ts';

interface PhotoPreview {
  file: File;
  previewUrl: string;
}

export function ReportIssuePage() {
  const { user, t, language, selectedCategory, navigate, showToast, refreshNotifications } = useApp();
  const [category, setCategory] = useState<CategoryKey | null>(selectedCategory);
  const [subcategory, setSubcategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(user?.city || '');
  const [area, setArea] = useState(user?.area || '');
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [incidentDateTime, setIncidentDateTime] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [contactInfo, setContactInfo] = useState(user?.phone || '');
  const [photos, setPhotos] = useState<PhotoPreview[]>([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedComplaintId, setSubmittedComplaintId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedCategory) {
      setCategory(selectedCategory);
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (user) {
      setCity((prev) => prev || user.city);
      setArea((prev) => prev || user.area);
      setContactInfo((prev) => prev || user.phone);
    }
  }, [user]);

  useEffect(() => {
    if (category) {
      const catMeta = ISSUE_CATEGORIES.find((c) => c.key === category);
      if (catMeta && catMeta.subcategories.length > 0) {
        setSubcategory(catMeta.subcategories[0].key);
      }
    }
  }, [category]);

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [photos]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const valid: PhotoPreview[] = [];
    for (const f of files) {
      if (!/^image\/(jpeg|jpg|png)$/i.test(f.type)) continue;
      if (photos.length + valid.length >= 6) break;
      valid.push({ file: f, previewUrl: URL.createObjectURL(f) });
    }
    setPhotos((prev) => [...prev, ...valid]);
    e.target.value = '';
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      const copy = [...prev];
      const removed = copy.splice(index, 1)[0];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return copy;
    });
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatusMsg(t.report.gpsDenied);
      return;
    }
    setGpsLoading(true);
    setGpsStatusMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsStatusMsg(t.report.gpsSuccess);
        setGpsLoading(false);
      },
      () => {
        setGpsStatusMsg(t.report.gpsDenied);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('login');
      return;
    }
    if (!category) return;

    setError(null);
    if (title.trim().length < 4) {
      setError(
        language === 'te'
          ? 'దయచేసి సమస్య శీర్షికను కనీసం 4 అక్షరాలలో ఇవ్వండి.'
          : 'Issue title must be at least 4 characters.'
      );
      return;
    }
    if (description.trim().length < 10) {
      setError(
        language === 'te'
          ? 'దయచేసి కనీసం 10 అక్షరాల వివరమైన వివరణ ఇవ్వండి.'
          : 'Please provide a detailed description of at least 10 characters.'
      );
      return;
    }
    if (!city.trim() || !area.trim() || !street.trim()) {
      setError(
        language === 'te'
          ? 'గ్రామం/నగరం, ప్రాంతం మరియు వీధి పేరు తప్పనిసరి.'
          : 'Village/City, Area, and Street Name are required.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('category', category);
      fd.append('subcategory', subcategory);
      fd.append('description', description.trim());
      fd.append('city', city.trim());
      fd.append('area', area.trim());
      fd.append('location', street.trim());
      fd.append('landmark', landmark.trim());
      if (latitude.trim()) fd.append('latitude', latitude.trim());
      if (longitude.trim()) fd.append('longitude', longitude.trim());
      fd.append('incidentDateTime', incidentDateTime);
      fd.append('contactInfo', contactInfo.trim());
      photos.forEach((p) => fd.append('images', p.file));

      const res = await fetch('/api/complaints', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'CivicConnect' },
        body: fd,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed.');
      }

      setSubmittedComplaintId(data.complaint.complaintId);
      await refreshNotifications();
      showToast(`${t.report.successTitle}: ${data.complaint.complaintId}`, 'success');
    } catch (err: any) {
      setError(err?.message || 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedComplaintId) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white rounded-2xl border border-emerald-200 p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{t.report.successTitle}</h1>
          <p className="text-sm text-slate-600">{t.report.successSub}</p>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs font-semibold text-slate-500">{t.report.complaintIdLabel}</div>
            <div className="text-2xl font-mono font-bold text-emerald-700 mt-1 tabular-nums">
              {submittedComplaintId}
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              {t.report.trackBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmittedComplaintId(null);
                setTitle('');
                setDescription('');
                setPhotos([]);
                setCategory(null);
              }}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold"
            >
              {t.report.reportAnother}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeCategoryMeta = ISSUE_CATEGORIES.find((c) => c.key === category);
  const parsedLat = latitude && !Number.isNaN(Number(latitude)) ? Number(latitude) : null;
  const parsedLng = longitude && !Number.isNaN(Number(longitude)) ? Number(longitude) : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {t.report.pageTitle}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">{t.report.pageSub}</p>
      </div>

      {!user && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-sm font-medium text-amber-900">{t.report.loginNotice}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
            >
              {t.nav.userLogin}
            </button>
            <button
              type="button"
              onClick={() => navigate('register')}
              className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold"
            >
              {t.auth.registerBtn}
            </button>
          </div>
        </div>
      )}

      {!category ? (
        <div className="space-y-4">
          <p className="text-sm font-semibold text-slate-700">{t.categories.selectPrompt}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ISSUE_CATEGORIES.map((cat) => {
              const st = getCategoryStyle(cat.key);
              const desc = t.categories[`${cat.key}_desc` as keyof typeof t.categories];
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className="text-left p-6 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all space-y-3"
                >
                  <div className={`w-12 h-12 rounded-xl ${st.bg} ${st.text} border ${st.border} flex items-center justify-center`}>
                    <CategoryIcon category={cat.key} className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{t.categories[cat.key]}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
                  <div className="pt-2 text-xs text-slate-500">
                    {cat.subcategories.slice(0, 3).map((s) => (language === 'te' ? s.te : s.en)).join(' · ')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl ${getCategoryStyle(category).bg} ${getCategoryStyle(category).text} border ${getCategoryStyle(category).border} flex items-center justify-center`}
              >
                <CategoryIcon category={category} className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{t.categories[category]}</h2>
                <p className="text-xs text-slate-500">{t.report.formTitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCategory(null)}
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              {t.report.changeCategory}
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.report.issueTitle} *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.report.issueTitlePh}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.report.subcategoryLabel} *
                </label>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-600"
                >
                  {activeCategoryMeta?.subcategories.map((sub) => (
                    <option key={sub.key} value={sub.key}>
                      {language === 'te' ? sub.te : sub.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.report.descriptionLabel} *
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.report.descriptionPh}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                required
              />
            </div>

            {/* Multiple Image Uploads */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                {t.report.uploadPhotos}
              </label>
              <label className="flex items-center justify-center gap-2 px-4 py-6 rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 cursor-pointer transition-colors">
                <ImagePlus className="w-5 h-5 text-emerald-700" />
                <span className="text-sm font-medium text-slate-700">
                  {language === 'te' ? 'ఫోటోలను ఎంచుకోండి (JPG, JPEG, PNG)' : 'Select JPG, JPEG, or PNG images'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg"
                  multiple
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
              </label>

              {photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {photos.map((p, i) => (
                    <div key={i} className="relative rounded-xl overflow-hidden border border-slate-200 aspect-square bg-slate-100">
                      <img src={p.previewUrl} alt={`Upload preview ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        aria-label={t.report.removePhoto}
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-900/75 text-white hover:bg-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Location & GPS */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {language === 'te' ? 'స్థానం & GPS వివరాలు' : 'Location & GPS Coordinates'}
                </h3>
                <button
                  type="button"
                  onClick={detectGps}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors"
                >
                  <Compass className="w-4 h-4" />
                  <span>{gpsLoading ? t.report.detectingGps : t.report.detectGps}</span>
                </button>
              </div>

              {gpsStatusMsg && (
                <p className="text-xs font-medium text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                  {gpsStatusMsg}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.report.cityLabel} *
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.report.areaLabel} *
                  </label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.report.streetLabel} *
                  </label>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.report.landmarkLabel}
                  </label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.report.latLabel}
                  </label>
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="e.g., 17.385044"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.report.lngLabel}
                  </label>
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="e.g., 78.486671"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <CivicMap
                mode="picker"
                latitude={parsedLat}
                longitude={parsedLng}
                onSelectCoordinates={(lat, lng) => {
                  setLatitude(String(lat));
                  setLongitude(String(lng));
                }}
                heightClass="h-[300px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.report.dateTimeLabel}
                </label>
                <input
                  type="datetime-local"
                  value={incidentDateTime}
                  onChange={(e) => setIncidentDateTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.report.contactLabel}
                </label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting || !user}
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors disabled:opacity-50"
              >
                {submitting ? t.report.submitting : t.report.submitBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
