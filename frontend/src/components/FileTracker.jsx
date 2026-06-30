import React, { useEffect, useState, useCallback } from 'react';
import { Search, AlertTriangle, FileText, RefreshCw, Clock, Layers } from 'lucide-react';
import api from '../api';
import WorkDetailDrawer from './WorkDetailDrawer';

const daysBadge = (days, threshold) => {
    if (days === null || days === undefined) return 'bg-gray-100 text-gray-400';
    if (days > threshold) return 'bg-red-100 text-red-700';
    if (days > 7) return 'bg-amber-100 text-amber-700';
    return 'bg-green-100 text-green-700';
};

const FileTracker = () => {
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({ total_tracked: 0, delayed: 0, delay_threshold_days: 15, by_holder: [] });
    const [config, setConfig] = useState({ holders: [], delay_threshold_days: 15 });
    const [loading, setLoading] = useState(false);

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [holderFilter, setHolderFilter] = useState('');
    const [delayedOnly, setDelayedOnly] = useState(false);

    const [selectedWork, setSelectedWork] = useState(null);
    const [drawerOpen, setDrawerOpen] = useState(false);

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 400);
        return () => clearTimeout(t);
    }, [search]);

    useEffect(() => {
        api.get('/file-config').then(res => setConfig(res.data)).catch(() => {});
    }, []);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const params = { limit: 500 };
            if (debouncedSearch) params.search = debouncedSearch;
            if (holderFilter) params.holder = holderFilter;
            if (delayedOnly) params.delayed_only = true;

            const [listRes, sumRes] = await Promise.all([
                api.get('/file-tracker', { params }),
                api.get('/file-tracker/summary', { params: debouncedSearch ? { search: debouncedSearch } : {} }),
            ]);
            setRows(listRes.data);
            setSummary(sumRes.data);
        } catch (err) {
            console.error('Failed to load file tracker', err);
        } finally {
            setLoading(false);
        }
    }, [debouncedSearch, holderFilter, delayedOnly]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const openWork = (row) => {
        // The drawer expects a work-like object with at least id, work_name, work_code.
        setSelectedWork({
            id: row.work_id,
            work_name: row.work_name,
            work_name_brief: row.work_name_brief,
            work_code: row.work_code,
            current_status: row.current_status,
        });
        setDrawerOpen(true);
    };

    const handleCloseDrawer = () => {
        setDrawerOpen(false);
        // Refresh so any movement recorded in the drawer is reflected on the board.
        fetchData();
    };

    const threshold = summary.delay_threshold_days || 15;

    return (
        <div className="h-full overflow-auto p-4">
            {/* Summary chips */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <div className="bg-white rounded-xl border p-4 shadow-sm">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold uppercase"><FileText size={14} /> Files Tracked</div>
                    <p className="text-2xl font-extrabold text-indigo-900 mt-1">{summary.total_tracked}</p>
                </div>
                <div className="bg-white rounded-xl border p-4 shadow-sm">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold uppercase"><AlertTriangle size={14} /> Delayed >{threshold}d</div>
                    <p className="text-2xl font-extrabold text-red-600 mt-1">{summary.delayed}</p>
                </div>
                <div className="bg-white rounded-xl border p-4 shadow-sm col-span-2">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold uppercase mb-2"><Layers size={14} /> By Desk</div>
                    <div className="flex flex-wrap gap-1.5">
                        {summary.by_holder.length === 0 && <span className="text-xs text-gray-400 italic">No files in register yet</span>}
                        {summary.by_holder.map(h => (
                            <button
                                key={h.holder}
                                onClick={() => setHolderFilter(holderFilter === h.holder ? '' : h.holder)}
                                className={`text-xs px-2 py-1 rounded-full border transition ${holderFilter === h.holder ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'}`}
                                title={`${h.delayed} delayed`}
                            >
                                {h.holder}: <span className="font-bold">{h.count}</span>
                                {h.delayed > 0 && <span className="text-red-500 font-bold"> ({h.delayed}!)</span>}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Controls */}
            <div className="bg-white rounded-xl border shadow-sm">
                <div className="p-3 border-b flex flex-col md:flex-row gap-3 items-center justify-between">
                    <div className="flex items-center gap-2">
                        <FileText size={18} className="text-indigo-600" />
                        <h2 className="font-bold text-gray-800">Live File Register</h2>
                    </div>
                    <div className="flex gap-2 w-full md:w-auto items-center flex-wrap">
                        <div className="relative flex-1 md:w-64">
                            <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search work / file no..."
                                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                        <select
                            value={holderFilter}
                            onChange={(e) => setHolderFilter(e.target.value)}
                            className="border rounded-lg text-sm py-2 px-2 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="">All desks</option>
                            {config.holders.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                        <label className="flex items-center gap-1.5 text-sm text-gray-600 cursor-pointer select-none">
                            <input type="checkbox" checked={delayedOnly} onChange={(e) => setDelayedOnly(e.target.checked)} className="accent-red-600" />
                            Delayed only
                        </label>
                        <button onClick={fetchData} className="p-2 rounded-lg border hover:bg-gray-50 text-gray-500" title="Refresh">
                            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="flex justify-center py-12">
                        <div className="animate-spin h-8 w-8 border-2 border-indigo-600 border-t-transparent rounded-full"></div>
                    </div>
                ) : rows.length === 0 ? (
                    <div className="p-10 text-center text-gray-400">
                        <FileText size={40} className="mx-auto mb-3 text-gray-300" />
                        <p className="text-sm">No files are being tracked yet.</p>
                        <p className="text-xs mt-1">Open any work from the Table tab and use "Update File Status" to add it to the register.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50 border-b text-gray-600">
                                <tr>
                                    <th className="p-3 font-semibold">Work</th>
                                    <th className="p-3 font-semibold">Stage</th>
                                    <th className="p-3 font-semibold">Currently With</th>
                                    <th className="p-3 font-semibold text-center">Days Pending</th>
                                    <th className="p-3 font-semibold">Since</th>
                                    <th className="p-3 font-semibold text-center">Moves</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.map(r => (
                                    <tr key={r.work_id} onClick={() => openWork(r)} className="hover:bg-indigo-50/40 cursor-pointer transition">
                                        <td className="p-3 max-w-xs">
                                            <p className="font-medium text-gray-800 truncate" title={r.work_name}>{r.work_name}</p>
                                            <p className="text-[11px] text-gray-400">{r.work_code} · {r.panchayat}, {r.block}</p>
                                        </td>
                                        <td className="p-3">
                                            <span className="text-xs font-medium text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded">{r.current_stage}</span>
                                        </td>
                                        <td className="p-3 font-medium text-gray-700">{r.current_holder || '-'}</td>
                                        <td className="p-3 text-center">
                                            <span className={`inline-block min-w-[2.5rem] font-bold text-sm px-2 py-1 rounded-full ${daysBadge(r.days_pending, threshold)}`}>
                                                {r.days_pending ?? '-'}
                                            </span>
                                        </td>
                                        <td className="p-3 text-gray-500 text-xs whitespace-nowrap">
                                            {r.stage_since ? new Date(r.stage_since).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                                        </td>
                                        <td className="p-3 text-center text-gray-500">{r.movement_count}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <WorkDetailDrawer
                work={selectedWork}
                isOpen={drawerOpen}
                onClose={handleCloseDrawer}
            />
        </div>
    );
};

export default FileTracker;
