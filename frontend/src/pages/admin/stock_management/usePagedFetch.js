import { useEffect, useState } from 'react';
import API from '../../../services/api';

// url থেকে পাতা ধরে data আনে; params বা refreshKey বদলালে আবার আনে
const usePagedFetch = (url, params, refreshKey = 0) => {
  const [state, setState] = useState({ rows: [], total: 0, loading: true, error: '' });
  const key = JSON.stringify(params);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    API.get(url, { params })
      .then(({ data }) => {
        if (cancelled) return;
        // পুরনো backend হলেও (purchases নামে পাঠালে) যেন crash না করে
        const rows = data.rows ?? data.purchases ?? [];
        setState({ rows, total: data.total ?? rows.length, loading: false, error: '' });
      })
      .catch((err) => {
        if (!cancelled)
          setState((s) => ({ ...s, loading: false, error: err.response?.data?.message || 'লোড করা যায়নি।' }));
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, key, refreshKey]);

  return state;
};

export default usePagedFetch;