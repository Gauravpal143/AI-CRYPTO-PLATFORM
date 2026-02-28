import { useEffect, useState } from 'react';
import { api } from '../api';
import { useCryptoStore } from '../store';
import { TrendingUp, TrendingDown, BrainCircuit, Activity } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, YAxis } from 'recharts';
import Portfolio from '../components/Portfolio';

export default function Dashboard() {
  const { prices, setPrices } = useCryptoStore();
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<Record<string, any>>({});
  const [sentiments, setSentiments] = useState<Record<string, any>>({});

  const fetchPrices = async () => {
    try {
      const res = await api.get('/crypto/prices?symbols=BTC,ETH,SOL,BNB');
      setPrices(res.data.prices);
    } catch (err) {
      console.error('Failed to fetch prices', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  const handlePredict = async (symbol: string) => {
    setPredicting(symbol);
    try {
      const [predRes, sentRes] = await Promise.all([
        api.post('/ai/predict', { symbol, horizon: '1h' }),
        api.get(`/sentiment/${symbol}`)
      ]);
      setPredictions(prev => ({ ...prev, [symbol]: predRes.data }));
      setSentiments(prev => ({ ...prev, [symbol]: sentRes.data }));
    } catch (err) {
      console.error('Prediction failed', err);
    } finally {
      setPredicting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Activity className="w-8 h-8 text-emerald-500 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Market Overview</h1>
        <p className="text-zinc-400 mt-1">Real-time prices and AI-driven insights.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {prices.map((crypto) => (
          <div key={crypto.symbol} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 hover:border-zinc-700 transition-colors">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-semibold">{crypto.symbol}</h3>
                <div className="text-2xl font-bold mt-1">
                  ${crypto.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className={`flex items-center gap-1 text-sm font-medium px-2 py-1 rounded-md ${crypto.change24h >= 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                {crypto.change24h >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                {Math.abs(crypto.change24h).toFixed(2)}%
              </div>
            </div>

            {/* Mock mini chart */}
            <div className="h-16 mt-4 opacity-50">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={[
                  { val: crypto.price * 0.98 },
                  { val: crypto.price * 1.01 },
                  { val: crypto.price * 0.99 },
                  { val: crypto.price * 1.02 },
                  { val: crypto.price }
                ]}>
                  <YAxis domain={['dataMin', 'dataMax']} hide />
                  <Line type="monotone" dataKey="val" stroke={crypto.change24h >= 0 ? '#10b981' : '#ef4444'} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-6 pt-4 border-t border-zinc-800">
              {predictions[crypto.symbol] ? (
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-zinc-400">1h Prediction:</span>
                    <span className="font-mono text-emerald-400">${predictions[crypto.symbol].predicted.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-zinc-400">Confidence:</span>
                    <span className="font-mono text-zinc-300">{(predictions[crypto.symbol].confidence * 100).toFixed(1)}%</span>
                  </div>
                  {sentiments[crypto.symbol] && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-zinc-400">Sentiment:</span>
                      <span className="font-mono text-zinc-300">{(sentiments[crypto.symbol].bullish * 100).toFixed(1)}% Bullish</span>
                    </div>
                  )}
                  <p className="text-xs text-zinc-500 italic mt-2">{predictions[crypto.symbol].reasoning}</p>
                </div>
              ) : (
                <button
                  onClick={() => handlePredict(crypto.symbol)}
                  disabled={predicting === crypto.symbol}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {predicting === crypto.symbol ? (
                    <Activity className="w-4 h-4 animate-pulse" />
                  ) : (
                    <BrainCircuit className="w-4 h-4 text-indigo-400" />
                  )}
                  {predicting === crypto.symbol ? 'Analyzing...' : 'AI Predict (1h)'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Portfolio />
    </div>
  );
}
