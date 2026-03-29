// In-memory cache for exchange rates
const rateCache = {};
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

async function getRates(baseCurrency) {
  const cacheKey = baseCurrency.toUpperCase();
  const cached = rateCache[cacheKey];
  
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.rates;
  }

  try {
    const response = await fetch(`https://api.exchangerate-api.com/v4/latest/${cacheKey}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    
    rateCache[cacheKey] = {
      rates: data.rates,
      timestamp: Date.now(),
    };
    
    return data.rates;
  } catch (err) {
    console.error('Failed to fetch exchange rates:', err.message);
    // Return cached even if expired as fallback
    if (cached) return cached.rates;
    return null;
  }
}

async function convertToBase(amount, fromCurrency, baseCurrency) {
  const from = fromCurrency.toUpperCase();
  const base = baseCurrency.toUpperCase();

  if (from === base) {
    return { convertedAmount: parseFloat(amount), rate: 1 };
  }

  const rates = await getRates(base);
  if (!rates || !rates[from]) {
    console.warn(`No rate found for ${from} → ${base}, using 1:1`);
    return { convertedAmount: parseFloat(amount), rate: 1 };
  }

  const rate = rates[from];
  // rates[from] = how much 1 baseCurrency = X fromCurrency
  // so amount_in_fromCurrency / rate = amount_in_baseCurrency
  const convertedAmount = parseFloat((parseFloat(amount) / rate).toFixed(2));
  
  return { convertedAmount, rate: parseFloat(rate.toFixed(6)) };
}

module.exports = { getRates, convertToBase };
