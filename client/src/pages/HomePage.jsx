import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Heart,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Train,
  GraduationCap,
  ShoppingBag,
  Plane,
  Trees,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ItemCard } from '../components/ItemCard';
import { MapPicker } from '../components/MapPicker';

export function HomePage() {
  const [stats, setStats] = useState(null);
  const [recentItems, setRecentItems] = useState([]);

  useEffect(() => {
    apiFetch('/items/stats/summary').then(setStats).catch(() => {});
    apiFetch('/items?status=active&sort=newest')
      .then((data) => setRecentItems((data.items || []).slice(0, 6)))
      .catch(() => {});
  }, []);

  const venues = [
    { icon: GraduationCap, label: 'Colleges & Universities' },
    { icon: Building2, label: 'Corporate Offices' },
    { icon: ShoppingBag, label: 'Shopping Malls' },
    { icon: Train, label: 'Metro & Railways' },
    { icon: Plane, label: 'Airports' },
    { icon: Trees, label: 'Parks & Tourism' },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_20%_20%,#0D9488_0%,transparent_45%),radial-gradient(circle_at_85%_80%,#EA580C_0%,transparent_40%)]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-24 relative grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-3.5 py-1.5 rounded-full text-xs font-semibold text-teal-soft">
              <Sparkles className="w-3.5 h-3.5" />
              AI Image Matching · Location-Aware · 100% Free to Use
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
              Losing something shouldn&apos;t mean{' '}
              <span className="text-teal-300">losing it forever.</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              FOUNDIT! unites lost and found reports across campuses, offices, malls, metros, and airports on
              one intelligent platform — matching uploaded photos, descriptions, colors, and locations
              automatically.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/report?type=lost"
                className="inline-flex items-center gap-2 bg-coral hover:bg-coral-hover text-white font-bold px-6 py-3.5 rounded-2xl shadow-lg shadow-coral/25 transition"
              >
                <Search className="w-4 h-4" />
                I Lost Something
              </Link>
              <Link
                to="/report?type=found"
                className="inline-flex items-center gap-2 bg-teal hover:bg-teal-hover text-white font-bold px-6 py-3.5 rounded-2xl shadow-lg shadow-teal/25 transition"
              >
                <Camera className="w-4 h-4" />
                I Found Something
              </Link>
              <Link
                to="/browse"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold px-5 py-3.5 rounded-2xl transition"
              >
                Browse & Map
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right: Live Stats Card */}
          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-soft">
                  Live Platform Pulse
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Active Ecosystem
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="bg-navy-dark/50 rounded-2xl p-4 border border-white/10">
                  <p className="text-3xl font-extrabold text-white">{stats?.activeReports ?? '—'}</p>
                  <p className="text-xs text-slate-300 mt-1">Active Listings</p>
                </div>
                <div className="bg-navy-dark/50 rounded-2xl p-4 border border-white/10">
                  <p className="text-3xl font-extrabold text-teal-300">{stats?.potentialMatches ?? '—'}</p>
                  <p className="text-xs text-slate-300 mt-1">AI Matches Found</p>
                </div>
                <div className="bg-navy-dark/50 rounded-2xl p-4 border border-white/10">
                  <p className="text-3xl font-extrabold text-emerald-300">{stats?.returnedItems ?? '—'}</p>
                  <p className="text-xs text-slate-300 mt-1">Returned to Owners</p>
                </div>
                <div className="bg-navy-dark/50 rounded-2xl p-4 border border-white/10">
                  <p className="text-3xl font-extrabold text-amber-300">{stats?.registeredUsers ?? '—'}</p>
                  <p className="text-xs text-slate-300 mt-1">Community Members</p>
                </div>
              </div>

              <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10 flex items-start gap-3 text-xs text-slate-200">
                <ShieldCheck className="w-5 h-5 text-teal-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-white">Privacy by default.</span> Phone numbers and emails
                  stay hidden until you choose to share them inside an encrypted 1-to-1 chat.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Where FOUNDIT works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6 relative z-10">
        <div className="bg-white rounded-2xl shadow-soft border border-slate-200/80 px-5 py-4 flex flex-wrap items-center justify-center lg:justify-between gap-4">
          {venues.map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700">
              <div className="w-8 h-8 rounded-xl bg-teal-soft/50 text-teal flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              {label}
            </div>
          ))}
        </div>
      </section>

      {/* How AI Matching Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-teal">Smart Recovery Flow</span>
          <h2 className="text-3xl font-extrabold text-navy mt-2">
            From scattered notice boards to intelligent matching
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              icon: Camera,
              color: 'bg-coral-soft text-coral',
              title: 'Snap or Describe in Seconds',
              desc: 'Take a photo with your camera, upload from gallery, or submit a text-only report. Pin the exact or approximate place on our interactive Mappls-ready map.',
            },
            {
              step: '02',
              icon: Sparkles,
              color: 'bg-teal-soft text-teal',
              title: 'Multi-Factor AI Matching',
              desc: 'Our matching engine compares visual similarity, descriptions, category, color, brand, date, and distance to surface ranked potential matches automatically.',
            },
            {
              step: '03',
              icon: MessageSquare,
              color: 'bg-sky-100 text-sky-700',
              title: 'Verify & Reunite Safely',
              desc: 'Chat privately in real time, confirm ownership using custom verification questions, and mark items "Returned to Owner" to archive them securely.',
            },
          ].map(({ step, icon: Icon, color, title, desc }) => (
            <div key={step} className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card hover:shadow-soft transition">
              <div className="flex items-center justify-between mb-4">
                <div className={`w-11 h-11 rounded-2xl ${color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-2xl font-extrabold text-slate-200">{step}</span>
              </div>
              <h3 className="text-lg font-bold text-navy">{title}</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Active Reports */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-coral">Live Feed</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy mt-1">Recent Lost & Found Reports</h2>
          </div>
          <Link
            to="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-teal hover:text-teal-hover"
          >
            View all reports <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {recentItems.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      </section>

      {/* Interactive Map Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal">
              <MapPin className="w-3.5 h-3.5" /> Location-Oriented Search
            </span>
            <h2 className="text-3xl font-extrabold text-navy">
              Search your campus or neighbourhood — not the whole country.
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Filter reports by college, shopping mall, metro station, airport, or exact radius around you.
              Built with a modular Mappls (MapmyIndia) integration layer and interactive fallback maps.
            </p>
            <div className="space-y-2 pt-1 text-sm text-slate-700">
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-teal" /> Exact or approximate pin selection</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-teal" /> Current GPS location & manual address entry</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-teal" /> Instant distance calculation for AI match scoring</div>
            </div>
            <Link
              to="/browse?view=map"
              className="inline-flex items-center gap-2 bg-navy hover:bg-navy-light text-white font-semibold px-5 py-3 rounded-xl text-sm transition mt-2"
            >
              Explore Full Map <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="lg:col-span-7">
            <MapPicker mode="browse" items={recentItems} height="360px" />
          </div>
        </div>
      </section>

      {/* Free Sustainability Mission Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-4">
        <div className="bg-gradient-to-r from-teal to-[#0F766E] text-white rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-lg">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-soft">
              <Heart className="w-3.5 h-3.5" /> Our Promise
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Recovering your belongings should never sit behind a paywall.
            </h2>
            <p className="text-sm text-emerald-50/90 leading-relaxed">
              Reporting, browsing, receiving AI matches, and chatting with finders are always free. FOUNDIT!
              sustains itself through non-intrusive partnerships, CSR initiatives, and innovation grants.
            </p>
          </div>
          <Link
            to="/report"
            className="shrink-0 bg-white text-navy hover:bg-slate-100 font-bold px-6 py-3.5 rounded-2xl text-sm shadow-sm transition"
          >
            Submit a Free Report
          </Link>
        </div>
      </section>
    </div>
  );
}
