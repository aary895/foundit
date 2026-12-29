import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Filter, LayoutGrid, Map as MapIcon, Search, SlidersHorizontal, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AREA_TYPES, CATEGORIES } from '../lib/constants';
import { ItemCard } from '../components/ItemCard';
import { MapPicker } from '../components/MapPicker';

export function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [view, setView] = useState(searchParams.get('view') === 'map' ? 'map' : 'grid');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(true);

  const [filters, setFilters] = useState({
    search: searchParams.get('q') || '',
    type: searchParams.get('type') || '',
    category: searchParams.get('category') || 'All',
    areaType: searchParams.get('areaType') || 'All',
    status: searchParams.get('status') || 'active',
    dateFrom: '',
    dateTo: '',
    sort: 'newest',
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v && v !== 'All') qs.set(k, v);
      });
      const data = await apiFetch(`/items?${qs.toString()}`);
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(loadItems, 200);
    return () => clearTimeout(t);
  }, [loadItems]);

  const resetFilters = () => {
    setFilters({
      search: '',
      type: '',
      category: 'All',
      areaType: 'All',
      status: 'active',
      dateFrom: '',
      dateTo: '',
      sort: 'newest',
    });
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-navy">Browse Lost & Found</h1>
          <p className="text-sm text-slate-500 mt-1">
            Search reports by keyword, location, area type, category, or date.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilters((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-navy hover:bg-slate-50 transition"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>

          <div className="bg-white border border-slate-200 rounded-xl p-1 flex">
            <button
              onClick={() => setView('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                view === 'grid' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grid
            </button>
            <button
              onClick={() => setView('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                view === 'map' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Map
            </button>
          </div>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 sm:p-5 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search item, brand, color, campus..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={filters.type}
                onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal"
              >
                <option value="">Lost & Found</option>
                <option value="lost">Lost Only</option>
                <option value="found">Found Only</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={filters.areaType}
                onChange={(e) => setFilters({ ...filters, areaType: e.target.value })}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal"
              >
                <option value="All">All Locations / Areas</option>
                {AREA_TYPES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-medium text-navy"
              >
                <option value="active">Active Listings</option>
                <option value="returned">Returned Archive</option>
                <option value="all">Active + Returned</option>
              </select>

              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
                title="From date"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
                title="To date"
              />

              <select
                value={filters.sort}
                onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-medium text-navy"
              >
                <option value="newest">Sort: Newest</option>
                <option value="match">Sort: Highest AI Match</option>
                <option value="oldest">Sort: Oldest</option>
              </select>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-500">
                {loading ? 'Searching...' : `${items.length} reports found`}
              </span>
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-coral hover:underline font-semibold"
              >
                <X className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 h-80 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center">
          <Filter className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-navy">No matching reports found</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Try loosening your filters or submit a Lost/Found report so our AI matching engine can alert you
            automatically when a match arrives.
          </p>
          <button
            onClick={resetFilters}
            className="mt-4 px-4 py-2 rounded-xl bg-teal text-white text-sm font-semibold hover:bg-teal-hover"
          >
            Clear Filters
          </button>
        </div>
      ) : view === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 sticky top-20">
            <MapPicker
              mode="browse"
              items={items}
              height="560px"
              onSelectItem={(item) => navigate(`/items/${item.id}`)}
            />
          </div>
          <div className="lg:col-span-5 grid grid-cols-1 gap-4 max-h-[620px] overflow-y-auto pr-1">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
