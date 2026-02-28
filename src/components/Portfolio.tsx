import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { useCryptoStore } from '../store';
import { Plus, Trash2 } from 'lucide-react';

export default function Portfolio() {
  const { portfolio, setPortfolio, prices } = useCryptoStore();
  const [symbol, setSymbol] = useState('BTC');
  const [qty, setQty] = useState('');
  const [avgBuy, setAvgBuy] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchPortfolio = async () => {
    try {
      const res = await api.get('/portfolio');
      setPortfolio(res.data.portfolio);
    } catch (err) {
      console.error('Failed to fetch portfolio', err);
    }
  };

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/portfolio', {
        symbol,
        qty: parseFloat(qty),
        avg_buy: parseFloat(avgBuy)
      });
      setQty('');
      setAvgBuy('');
      fetchPortfolio();
    } catch (err) {
      console.error('Failed to add to portfolio', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (sym: string) => {
    try {
      await api.delete(`/portfolio/${sym}`);
      fetchPortfolio();
    } catch (err) {
      console.error('Failed to delete from portfolio', err);
    }
  };

  return (
    <div className="mt-12">
      <h2 className="text-2xl font-bold tracking-tight mb-6">Portfolio Manager</h2>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold mb-4">Add Asset</h3>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-1">Symbol</label>
                <select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-sm focus:ring-emerald-500 focus:border-emerald-500"
                >
                  {['BTC', 'ETH', 'SOL', 'BNB'].map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-1">Quantity</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-sm focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-1">Average Buy Price ($)</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={avgBuy}
                  onChange={(e) => setAvgBuy(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-sm focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="0.00"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2 text-sm font-medium transition-colors disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Add to Portfolio
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-800/50 text-zinc-400 border-b border-zinc-800">
                <tr>
                  <th className="px-6 py-4 font-medium">Asset</th>
                  <th className="px-6 py-4 font-medium">Holdings</th>
                  <th className="px-6 py-4 font-medium">Avg Buy</th>
                  <th className="px-6 py-4 font-medium">Current Price</th>
                  <th className="px-6 py-4 font-medium">P&L</th>
                  <th className="px-6 py-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {portfolio.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-zinc-500">
                      No assets in your portfolio yet.
                    </td>
                  </tr>
                ) : (
                  portfolio.map((item) => {
                    const currentPrice = prices.find(p => p.symbol === item.symbol)?.price || 0;
                    const currentValue = item.qty * currentPrice;
                    const totalCost = item.qty * item.avg_buy;
                    const pnl = currentValue - totalCost;
                    const pnlPercent = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

                    return (
                      <tr key={item.symbol} className="hover:bg-zinc-800/30 transition-colors">
                        <td className="px-6 py-4 font-medium">{item.symbol}</td>
                        <td className="px-6 py-4">
                          <div>{item.qty}</div>
                          <div className="text-xs text-zinc-500">${currentValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </td>
                        <td className="px-6 py-4">${item.avg_buy.toLocaleString()}</td>
                        <td className="px-6 py-4">${currentPrice.toLocaleString()}</td>
                        <td className={`px-6 py-4 font-medium ${pnl >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                          <div>{pnl >= 0 ? '+' : ''}${pnl.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                          <div className="text-xs">{pnl >= 0 ? '+' : ''}{pnlPercent.toFixed(2)}%</div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => handleDelete(item.symbol)}
                            className="text-zinc-500 hover:text-red-500 transition-colors p-2"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
