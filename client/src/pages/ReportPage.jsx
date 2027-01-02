import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Lock,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch, resolveMediaUrl } from '../lib/api';
import { CATEGORIES, COLORS } from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import { MapPicker } from '../components/MapPicker';

export function ReportPage() {
  const { user, openAuthModal } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [type, setType] = useState(searchParams.get('type') === 'found' ? 'found' : 'lost');
  const [form, setForm] = useState({
    title: '',
    category: 'Bags & Backpacks',
    color: 'Black',
    brand: '',
    description: '',
    dateOccurred: new Date().toISOString().slice(0, 10),
    tags: '',
    sensitive: false,
    verificationQuestion: '',
    verificationHint: '',
  });
  const [location, setLocation] = useState({
    name: '',
    address: '',
    areaType: 'College / University',
    lat: 18.5186,
    lng: 73.8143,
    source: 'map',
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [duplicates, setDuplicates] = useState([]);
  const [textMatches, setTextMatches] = useState([]);
  const [checkingText, setCheckingText] = useState(false);
  const [textChecked, setTextChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCheckWithoutPhoto = async () => {
    setError('');
    setCheckingText(true);
    setTextChecked(true);
    try {
      const res = await apiFetch('/items/text-search-matches', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          category: form.category,
          color: form.color,
          brand: form.brand,
          locationName: location.name,
          lat: location.lat,
          lng: location.lng,
          dateOccurred: form.dateOccurred,
        }),
      });
      setTextMatches(res.matches || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingText(false);
    }
  };

  // Debounced duplicate check while typing
  useEffect(() => {
    if (!user || form.title.trim().length < 5) {
      setDuplicates([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch('/items/check-duplicates', {
          method: 'POST',
          body: JSON.stringify({
            type,
            title: form.title,
            description: form.description,
            category: form.category,
            color: form.color,
            brand: form.brand,
            locationName: location.name,
            lat: location.lat,
            lng: location.lng,
          }),
        });
        setDuplicates(res.duplicates || []);
      } catch {
        setDuplicates([]);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [user, type, form.title, form.description, form.category, form.color, form.brand, location.name, location.lat, location.lng]);

  const handleFilePicked = (file) => {
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!location.name.trim()) {
      setError('Please select a location on the map or enter the place name manually.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('type', type);
      fd.append('title', form.title);
      fd.append('category', form.category);
      fd.append('color', form.color);
      fd.append('brand', form.brand);
      fd.append('description', form.description);
      fd.append('dateOccurred', form.dateOccurred);
      fd.append('tags', form.tags);
      fd.append('sensitive', String(form.sensitive));
      fd.append('verificationQuestion', form.verificationQuestion);
      fd.append('verificationHint', form.verificationHint);
      fd.append('locationName', location.name);
      fd.append('locationAddress', location.address || '');
      fd.append('areaType', location.areaType || 'Public Place');
      fd.append('locationSource', location.source || 'map');
      if (typeof location.lat === 'number') fd.append('lat', String(location.lat));
      if (typeof location.lng === 'number') fd.append('lng', String(location.lng));
      if (imageFile) fd.append('image', imageFile);

      const res = await apiFetch('/items', {
        method: 'POST',
        body: fd,
      });

      navigate(`/items/${res.item.id}?justCreated=true&matches=${res.matchesFound}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-soft space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-soft text-teal flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-navy">Sign in to submit a report</h1>
          <p className="text-sm text-slate-600">
            Accounts let us protect sensitive items, send real-time AI match alerts, and connect you privately
            with owners or finders. It is always 100% free.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={() => openAuthModal('login')}
              className="px-6 py-2.5 rounded-xl bg-teal hover:bg-teal-hover text-white font-semibold text-sm transition"
            >
              Sign In
            </button>
            <button
              onClick={() => openAuthModal('register')}
              className="px-6 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-white font-semibold text-sm transition"
            >
              Create Free Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-navy">Submit a Report</h1>
        <p className="text-sm text-slate-500 mt-1">
          Our AI matching engine immediately compares your report against active listings using photo, text,
          category, color, brand, date, and distance.
        </p>
      </div>

      {/* Lost / Found Switcher */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <button
          type="button"
          onClick={() => setType('lost')}
          className={`p-4 rounded-2xl border-2 text-left transition ${
            type === 'lost'
              ? 'border-coral bg-coral-soft/40 shadow-sm'
              : 'border-slate-200 bg-white hover:border-coral/40'
          }`}
        >
          <span className="text-xs font-extrabold uppercase tracking-wider text-coral">I Lost an Item</span>
          <p className="text-xs text-slate-600 mt-1">Get notified when someone posts a matching found item.</p>
        </button>
        <button
          type="button"
          onClick={() => setType('found')}
          className={`p-4 rounded-2xl border-2 text-left transition ${
            type === 'found'
              ? 'border-teal bg-teal-soft/40 shadow-sm'
              : 'border-slate-200 bg-white hover:border-teal/40'
          }`}
        >
          <span className="text-xs font-extrabold uppercase tracking-wider text-teal">I Found an Item</span>
          <p className="text-xs text-slate-600 mt-1">Upload a photo and help reunite it safely with its owner.</p>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {/* Duplicate warning */}
        {duplicates.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
              <AlertTriangle className="w-4 h-4" />
              Similar {type} report(s) already exist — check before posting a duplicate:
            </div>
            <div className="space-y-1.5">
              {duplicates.map((d) => (
                <a
                  key={d.id}
                  href={`/items/${d.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-xl border border-amber-200 hover:border-amber-400"
                >
                  <span className="font-semibold text-navy">{d.title} · {d.locationName}</span>
                  <span className="text-amber-700 font-bold">{d.similarity}% similar</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Photo Upload */}
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-navy">1. Item Photograph</h2>
              <p className="text-xs text-slate-500">
                Optional for lost items — you can check existing found items without uploading any photo!
              </p>
            </div>
            <div className="flex items-center gap-2">
              {type === 'lost' && (
                <button
                  type="button"
                  onClick={handleCheckWithoutPhoto}
                  disabled={checkingText}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-navy hover:bg-navy-light text-white px-3.5 py-2 rounded-xl transition disabled:opacity-60"
                >
                  <Search className="w-3.5 h-3.5 text-teal-300" />
                  {checkingText ? 'Checking...' : 'Check Found Items Without Photo'}
                </button>
              )}
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold bg-teal-soft/60 text-teal px-2.5 py-1 rounded-full">
                <Sparkles className="w-3 h-3" /> Boosts AI Accuracy
              </span>
            </div>
          </div>

          {type === 'lost' && textChecked && (
            <div className="rounded-2xl bg-slate-50 border border-teal/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-navy flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal" />
                  AI Text Check Results (No Photo Required)
                </span>
                <button
                  type="button"
                  onClick={() => setTextChecked(false)}
                  className="text-[11px] font-semibold text-slate-500 hover:text-navy"
                >
                  Hide
                </button>
              </div>
              {textMatches.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No matching found items yet. Try adding a category/colour below or submit your lost report so we
                  notify you when one is found.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {textMatches.map((m) => (
                    <Link
                      key={m.item.id}
                      to={`/items/${m.item.id}`}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-teal transition"
                    >
                      {m.item.imageUrl ? (
                        <img
                          src={resolveMediaUrl(m.item.imageUrl)}
                          alt={m.item.title}
                          className="w-12 h-12 rounded-lg object-cover bg-slate-100 shrink-0"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-navy truncate">{m.item.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{m.item.location?.name}</p>
                        {m.score > 0 && (
                          <span className="text-[10px] font-bold text-teal">{m.score}% {m.confidence} Match</span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              <div className="flex justify-end">
                <Link to="/browse?type=found" className="text-xs font-bold text-teal hover:underline">
                  Browse All Found Items →
                </Link>
              </div>
            </div>
          )}

          {imagePreview ? (
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 max-h-72">
              <img
                src={imagePreview}
                alt="Preview"
                className={`w-full max-h-72 object-contain ${form.sensitive ? 'sensitive-blur' : ''}`}
              />
              <button
                type="button"
                onClick={() => {
                  setImageFile(null);
                  setImagePreview('');
                }}
                className="absolute top-3 right-3 p-2 rounded-xl bg-navy/85 text-white hover:bg-red-600 transition"
                aria-label="Remove photo"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center bg-slate-50/70 space-y-4">
              <p className="text-sm text-slate-600 font-medium">
                Capture directly with your camera or upload from your gallery
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-navy-light transition"
                >
                  <Camera className="w-4 h-4" /> Take Photo
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-navy text-sm font-semibold hover:bg-slate-50 transition"
                >
                  <ImagePlus className="w-4 h-4 text-teal" /> Upload from Gallery
                </button>
              </div>
              <p className="text-[11px] text-slate-400">JPG, PNG, or WEBP up to 6 MB</p>
            </div>
          )}

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0])}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0])}
          />
        </section>

        {/* Step 2: Details */}
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy">2. Item Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-navy block mb-1">Item Title *</label>
              <input
                type="text"
                required
                placeholder="e.g., Black Wildcraft Laptop Backpack"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-navy block mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => {
                  const cat = e.target.value;
                  const autoSensitive = ['ID Cards & Documents', 'Wallets & Purses'].includes(cat);
                  setForm({ ...form, category: cat, sensitive: autoSensitive || form.sensitive });
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-navy block mb-1">Date {type === 'lost' ? 'Lost' : 'Found'} *</label>
              <input
                type="date"
                required
                value={form.dateOccurred}
                onChange={(e) => setForm({ ...form, dateOccurred: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-navy block mb-1">Primary Colour</label>
              <select
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal"
              >
                {COLORS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-navy block mb-1">Brand (Optional)</label>
              <input
                type="text"
                placeholder="e.g., Apple, Fossil, Wildcraft, Titan"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-navy block mb-1">Description *</label>
              <textarea
                rows={4}
                required
                placeholder="Describe distinctive marks, stickers, scratches, case details, or surroundings (avoid exposing private ID numbers or passwords)."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-navy block mb-1">Tags (comma-separated, optional)</label>
              <input
                type="text"
                placeholder="e.g., library, laptop, charger, keychain"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>
          </div>

          {/* Sensitive Item & Ownership Verification */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.sensitive}
                onChange={(e) => setForm({ ...form, sensitive: e.target.checked })}
                className="mt-1 rounded border-slate-300 text-teal focus:ring-teal"
              />
              <div>
                <span className="text-sm font-bold text-navy flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  Mark as Sensitive Item (ID card, document, wallet, phone)
                </span>
                <p className="text-xs text-slate-500 mt-0.5">
                  Blurs photo previews publicly and warns users not to share confidential details.
                </p>
              </div>
            </label>

            <div>
              <label className="text-xs font-semibold text-navy block mb-1">
                Ownership Verification Question (Recommended)
              </label>
              <input
                type="text"
                placeholder="e.g., What sticker or keychain is inside the front pocket?"
                value={form.verificationQuestion}
                onChange={(e) => setForm({ ...form, verificationQuestion: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>
          </div>
        </section>

        {/* Step 3: Map Location */}
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy">3. Where was it {type === 'lost' ? 'last seen' : 'found'}?</h2>
          <MapPicker
            mode="picker"
            value={location}
            onChange={setLocation}
            pinColor={type === 'lost' ? '#EA580C' : '#0D9488'}
            height="320px"
          />
        </section>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-5 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`inline-flex items-center gap-2 px-7 py-3 rounded-2xl text-white font-bold text-sm shadow-lg transition disabled:opacity-60 ${
              type === 'lost' ? 'bg-coral hover:bg-coral-hover' : 'bg-teal hover:bg-teal-hover'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Submitting & Running AI Match...' : `Submit ${type === 'lost' ? 'Lost' : 'Found'} Report`}
          </button>
        </div>
      </form>
    </div>
  );
}
