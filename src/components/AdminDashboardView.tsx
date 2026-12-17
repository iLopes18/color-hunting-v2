import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  RefreshCw,
  Search,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import {
  clearAllSpinRecords,
  deleteSpinRecord,
  fetchSpinRecords,
  subscribeSpinRecords,
  type SpinRecord,
} from '../firebase';
import {
  getSliceById,
  HIDDEN_WEIGHTS,
  TOTAL_WEIGHT,
  WHEEL_SLICES,
  type WheelColor,
} from '../lib/wheel';

type ColorFilter = 'all' | WheelColor;

function formatDateTime(date: Date | null): string {
  if (!date) return 'A guardar...';
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function escapeCsvField(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function AdminDashboardView() {
  const [records, setRecords] = useState<SpinRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [colorFilter, setColorFilter] = useState<ColorFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    setLoadingRecords(true);
    setDataError(null);

    const unsubscribe = subscribeSpinRecords(
      (items) => {
        setRecords(items);
        setLoadingRecords(false);
        setDataError(null);
      },
      (err) => {
        setLoadingRecords(false);
        const msg = err.message.toLowerCase();
        if (msg.includes('permission')) {
          setDataError(
            'Sem permissão para ler a coleção "spins". Confirma se as regras do Firestore (firestore.rules) foram publicadas.',
          );
        } else {
          setDataError('Não foi possível carregar os registos do Firestore.');
        }
      },
    );

    return unsubscribe;
  }, []);

  async function handleRefresh() {
    setLoadingRecords(true);
    setDataError(null);
    try {
      const fresh = await fetchSpinRecords();
      setRecords(fresh);
    } catch {
      setDataError('Não foi possível atualizar os registos.');
    } finally {
      setLoadingRecords(false);
    }
  }

  async function handleDeleteOne(id: string) {
    setBusyAction(true);
    try {
      await deleteSpinRecord(id);
      setConfirmDeleteId(null);
    } catch {
      setDataError('Não foi possível eliminar o registo.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleClearAll() {
    if (records.length === 0) return;
    setBusyAction(true);
    try {
      await clearAllSpinRecords(records.map((r) => r.id));
      setConfirmClearAll(false);
    } catch {
      setDataError('Não foi possível limpar todos os registos.');
    } finally {
      setBusyAction(false);
    }
  }

  function handleExportCsv() {
    const header = ['Nome / Equipa', 'Cor', 'Data e Hora'];
    const rows = filteredRecords.map((item) => {
      const slice = getSliceById(item.color);
      return [
        escapeCsvField(item.participantName),
        escapeCsvField(slice.label),
        escapeCsvField(formatDateTime(item.createdAt)),
      ].join(',');
    });
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roda-das-cores-registos-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const colorCounts = useMemo(() => {
    const counts: Record<WheelColor, number> = {
      red: 0,
      green: 0,
      yellow: 0,
      brown: 0,
      white: 0,
    };
    for (const r of records) {
      counts[r.color] = (counts[r.color] ?? 0) + 1;
    }
    return counts;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((item) => {
      const matchesColor = colorFilter === 'all' || item.color === colorFilter;
      const matchesName =
        q === '' || item.participantName.toLowerCase().includes(q);
      return matchesColor && matchesName;
    });
  }, [records, searchTerm, colorFilter]);

  return (
    <section className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900">
            Registo de Jogadas
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Lista de equipas e participantes guardada em tempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={loadingRecords}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 ${loadingRecords ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#18181B] rounded-lg hover:bg-zinc-800 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {dataError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{dataError}</span>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs font-medium text-zinc-500">Total de Jogadas</p>
          <p className="mt-2 font-mono text-2xl font-medium text-zinc-900 tabular-nums">
            {records.length}
          </p>
        </div>

        {WHEEL_SLICES.map((slice) => (
          <div
            key={slice.id}
            className="bg-white border border-zinc-200 rounded-xl p-4"
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-3 h-3 rounded-sm shrink-0 ${slice.swatchClass}`}
                aria-hidden="true"
              />
              <p className="text-xs font-medium text-zinc-600 truncate">
                {slice.label}
              </p>
            </div>
            <p className="mt-2 font-mono text-2xl font-medium text-zinc-900 tabular-nums">
              {colorCounts[slice.id]}
            </p>
          </div>
        ))}
      </div>

      {/* Main Content Split: Recorded Spins Table + Admin Hidden Probabilities Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Recorded Spins Table */}
        <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-zinc-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search
                  className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Pesquisar por nome ou equipa..."
                  className="w-full min-h-[40px] pl-9 pr-3.5 py-2 text-sm bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>

              {records.length > 0 && (
                <div className="flex items-center gap-2 shrink-0">
                  {confirmClearAll ? (
                    <>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleClearAll()}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 cursor-pointer whitespace-nowrap"
                      >
                        Confirmar limpeza
                      </button>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => setConfirmClearAll(false)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 rounded-md hover:bg-zinc-200 cursor-pointer whitespace-nowrap"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Limpar tudo</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Interactive Color Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setColorFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  colorFilter === 'all'
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Todas
              </button>
              {WHEEL_SLICES.map((slice) => (
                <button
                  key={slice.id}
                  type="button"
                  onClick={() => setColorFilter(slice.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    colorFilter === slice.id
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {slice.label}
                </button>
              ))}
            </div>
          </div>

          {loadingRecords ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-10 bg-zinc-100 rounded animate-pulse"
                />
              ))}
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-zinc-900">
                {records.length === 0
                  ? 'Ainda não existem jogadas registadas.'
                  : 'Nenhum resultado corresponde ao filtro atual.'}
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                {records.length === 0
                  ? 'Assim que uma equipa ou pessoa rodar a roda, o nome e a cor aparecerão aqui.'
                  : 'Ajusta a pesquisa ou o filtro de cor para ver outras jogadas.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Nome / Equipa</th>
                    <th className="py-3 px-5">Cor</th>
                    <th className="py-3 px-5">Data e Hora</th>
                    <th className="py-3 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {filteredRecords.map((item) => {
                    const slice = getSliceById(item.color);
                    const isConfirming = confirmDeleteId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-zinc-50/80 transition-colors"
                      >
                        <td className="py-3 px-5 font-medium text-zinc-900">
                          {item.participantName}
                        </td>
                        <td className="py-3 px-5">
                          <div className="inline-flex items-center gap-2.5">
                            <span
                              className={`w-3.5 h-3.5 rounded-sm shrink-0 ${slice.swatchClass}`}
                              aria-hidden="true"
                            />
                            <span className="text-zinc-800">{slice.label}</span>
                          </div>
                        </td>
                        <td className="py-3 px-5 font-mono text-xs text-zinc-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(item.createdAt)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleDeleteOne(item.id)}
                                className="text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs font-medium text-zinc-500 hover:text-zinc-700 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="text-xs font-medium text-zinc-500 hover:text-red-600 transition-colors cursor-pointer"
                            >
                              Eliminar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Hidden Probabilities Table (Admin Only) */}
        <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-zinc-900">
            Probabilidades Configuradas
          </h2>
          <p className="mt-1 text-xs text-zinc-500 leading-relaxed">
            Visível apenas nesta página de administração. Todas as fatias na roda têm o mesmo tamanho visual (72°).
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs font-medium text-zinc-500">
                  <th className="py-2 pr-3">Cor</th>
                  <th className="py-2 px-2 text-right">Peso</th>
                  <th className="py-2 px-2 text-right">Teórica</th>
                  <th className="py-2 pl-2 text-right">Real</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {WHEEL_SLICES.map((slice) => {
                  const weight = HIDDEN_WEIGHTS[slice.id];
                  const theoreticalPct = ((weight / TOTAL_WEIGHT) * 100).toFixed(1);
                  const observedCount = colorCounts[slice.id];
                  const observedPct =
                    records.length > 0
                      ? ((observedCount / records.length) * 100).toFixed(1)
                      : '0.0';

                  return (
                    <tr key={slice.id}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-3 h-3 rounded-sm shrink-0 ${slice.swatchClass}`}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-zinc-800">
                            {slice.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-zinc-700 tabular-nums">
                        {weight}/5
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-zinc-600 tabular-nums">
                        {theoreticalPct}%
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-xs text-zinc-900 tabular-nums">
                        {observedPct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </aside>
      </div>
    </section>
  );
}
