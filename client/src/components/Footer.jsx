import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  return (
    <footer className="bg-navy text-slate-300 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <BrandLogo light />
          <p className="text-sm text-slate-400 max-w-md leading-relaxed">
            An AI-powered, location-aware smart lost and found ecosystem helping individuals, campuses,
            offices, malls, and public transit networks reunite belongings safely and free of cost.
          </p>
          <div className="flex flex-wrap gap-3 pt-2 text-xs text-teal-soft">
            <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-full">
              <Heart className="w-3.5 h-3.5" /> Free for Everyone
            </span>
            <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> Privacy-First
            </span>
            <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-full">
              <MapPin className="w-3.5 h-3.5" /> Mappls Ready
            </span>
            <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" /> AI Image Matching
            </span>
          </div>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Platform</h4>
          <ul className="space-y-2 text-sm text-slate-400">
            <li><Link to="/browse" className="hover:text-white transition">Browse Lost & Found</Link></li>
            <li><Link to="/report?type=lost" className="hover:text-white transition">Report Lost Item</Link></li>
            <li><Link to="/report?type=found" className="hover:text-white transition">Report Found Item</Link></li>
            <li><Link to="/matches" className="hover:text-white transition">AI Potential Matches</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Trust & Sustainability</h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            Core recovery services are always free. Personal contact details stay hidden by default until
            you decide to share them. Supported via optional sponsorships, CSR, and innovation grants.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
          <span>© 2026 FOUNDIT! Smart Lost & Found Platform</span>
          <span>Losing something shouldn&apos;t mean losing it forever.</span>
        </div>
      </div>
    </footer>
  );
}
