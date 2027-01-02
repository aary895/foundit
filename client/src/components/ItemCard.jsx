import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Calendar, Sparkles, ShieldAlert, CheckCircle2, ImageOff } from 'lucide-react';
import { formatShortDate } from '../lib/constants';
import { resolveMediaUrl } from '../lib/api';

export function ItemCard({ item }) {
  const isLost = item.type === 'lost';
  const isReturned = ['returned', 'found_resolved'].includes(item.status);

  return (
    <Link
      to={`/items/${item.id}`}
      className="group bg-white rounded-2xl border border-slate-200/80 shadow-card hover:shadow-soft hover:border-teal/40 transition-all overflow-hidden flex flex-col"
    >
      {/* Image */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {item.imageUrl ? (
          <img
            src={resolveMediaUrl(item.imageUrl)}
            alt={item.title}
            className={`w-full h-full object-cover group-hover:scale-[1.03] transition duration-300 ${
              item.sensitive ? 'sensitive-blur' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1.5">
            <ImageOff className="w-8 h-8 opacity-60" />
            <span className="text-xs font-medium">Text-only report</span>
          </div>
        )}

        {/* Type / Status Badge */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {isReturned ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-sm">
              <CheckCircle2 className="w-3 h-3" /> {item.status === 'found_resolved' ? 'Found' : 'Returned'}
            </span>
          ) : (
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold shadow-sm text-white ${
                isLost ? 'bg-coral' : 'bg-teal'
              }`}
            >
              {isLost ? 'LOST' : 'FOUND'}
            </span>
          )}

          {item.sensitive && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-navy/85 text-white backdrop-blur-sm">
              <ShieldAlert className="w-3 h-3 text-amber-300" /> Sensitive
            </span>
          )}
        </div>

        {/* AI Match Score Pill */}
        {!isReturned && item.topMatchScore >= 48 && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-navy shadow-sm border border-teal/30">
            <Sparkles className="w-3 h-3 text-teal" />
            {item.topMatchScore}% match
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 mb-1">
          <span className="text-teal truncate">{item.category}</span>
          {item.distanceKm !== null && item.distanceKm !== undefined && (
            <span className="shrink-0 bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
              {item.distanceKm < 1 ? `${Math.round(item.distanceKm * 1000)}m` : `${item.distanceKm} km`}
            </span>
          )}
        </div>

        <h3 className="font-bold text-navy text-base leading-snug line-clamp-1 group-hover:text-teal transition">
          {item.title}
        </h3>
        <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed flex-1">
          {item.description}
        </p>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-coral shrink-0" />
            <span className="truncate">{item.location?.name}</span>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 text-[11px]">
            <Calendar className="w-3 h-3" />
            {formatShortDate(item.dateOccurred)}
          </span>
        </div>
      </div>
    </Link>
  );
}
