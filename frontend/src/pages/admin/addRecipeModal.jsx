import React, { useEffect, useState } from 'react';
import { ChefHat, Plus, Trash2, X, Check } from 'lucide-react';
import API from '../../services/api';

const emptyRow = { ingredientId: '', quantity: '', isRemovable: false };
const emptyIngredient = { name: '', baseUnit: 'GM', stockQty: '' };
const inputClass =
  'w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500';

const AddRecipeModal = ({ item, onClose }) => {
  const [ingredients, setIngredients] = useState([]);
  const [rows, setRows] = useState([emptyRow]);
  const [subRows, setSubRows] = useState([]);
  const [recipeId, setRecipeId] = useState(null);
  const [newIng, setNewIng] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const showError = (err) => setError(err.response?.data?.message || 'সেভ/লোড করা যায়নি।');

  useEffect(() => {
    const load = async () => {
      try {
        const [ing, rec] = await Promise.all([API.get('/ingredients'), API.get('/recipes')]);
        setIngredients(ing.data);
        const recipe = rec.data.find((r) => r.menuItems?.some((m) => m.id === item.id));
        if (recipe) {
          setRecipeId(recipe.id);
          const direct = recipe.items.filter((i) => i.ingredientId);
          if (direct.length)
            setRows(direct.map((i) => ({
              ingredientId: i.ingredientId,
              quantity: Number(i.quantity),
              isRemovable: i.isRemovable,
            })));
          setSubRows(recipe.items.filter((i) => i.subRecipeId).map((i) => ({
            subRecipeId: i.subRecipeId,
            quantity: Number(i.quantity),
          })));
        }
      } catch (err) {
        setLoadFailed(true);
        showError(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [item.id]);

  const updateRow = (index, key, value) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: value } : r)));

  const addIngredient = async () => {
    setError('');
    setBusy(true);
    try {
      const { data } = await API.post('/ingredients', { ...newIng, stockQty: Number(newIng.stockQty || 0) });
      setIngredients((prev) => [...prev, data]);
      setRows((prev) => [
        ...prev.filter((r) => r.ingredientId),
        { ...emptyRow, ingredientId: data.id },
      ]);
      setNewIng(null);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setError('');
    const filled = rows.filter((r) => r.ingredientId);
    if (!filled.length && !subRows.length) return setError('অন্তত একটা ingredient দিন।');
    if (filled.some((r) => !(Number(r.quantity) > 0))) return setError('প্রতিটার পরিমাণ দিন।');

    setBusy(true);
    try {
      const payload = { name: item.name, items: [...filled, ...subRows] };
      let id = recipeId;
      if (id) {
        await API.put(`/recipes/${id}`, payload);
      } else {
        const { data } = await API.post('/recipes', payload);
        id = data.id;
        setRecipeId(id);
      }
      await API.put(`/menu/${item.id}/recipe`, { recipeId: id });
      onClose();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl p-6 shadow-2xl space-y-4">
        <div className="flex justify-between items-center border-b border-slate-800 pb-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <ChefHat className="text-orange-500" size={20} /> {item.name} — রেসিপি
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        <p className="text-xs text-slate-400">১টা আইটেম বানাতে যা যা লাগে তা দিন।</p>
        {error && <div className="bg-rose-950/60 border border-rose-500/40 text-rose-200 px-3 py-2 rounded-xl text-xs">{error}</div>}

        {loading ? (
          <p className="text-sm text-slate-400 text-center py-6">লোড হচ্ছে...</p>
        ) : (
          <>
            {rows.map((row, index) => {
              const unit = ingredients.find((i) => i.id === Number(row.ingredientId))?.baseUnit;
              return (
                <div key={index} className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-3 space-y-2">
                  <div className="flex gap-2 items-center">
                    <select value={row.ingredientId} onChange={(e) => updateRow(index, 'ingredientId', e.target.value)} className={inputClass}>
                      <option value="">Ingredient বাছুন</option>
                      {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                    <input type="number" min="0" step="any" placeholder="পরিমাণ" value={row.quantity}
                      onChange={(e) => updateRow(index, 'quantity', e.target.value)} className={`${inputClass} !w-24`} />
                    <span className="text-xs text-slate-400 w-8">{unit}</span>
                    <button type="button" onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))} className="text-slate-500 hover:text-rose-400">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    <input type="checkbox" checked={row.isRemovable} onChange={(e) => updateRow(index, 'isRemovable', e.target.checked)} className="accent-orange-500" />
                    Customer এটা বাদ দিতে পারবে
                  </label>
                </div>
              );
            })}

            <div className="flex justify-between text-xs font-bold">
              <button type="button" onClick={() => setRows((prev) => [...prev, emptyRow])} className="text-orange-400 flex items-center gap-1">
                <Plus size={14} /> আরেকটা row
              </button>
              <button type="button" onClick={() => setNewIng(newIng ? null : emptyIngredient)} className="text-emerald-400">
                তালিকায় নেই? নতুন ingredient
              </button>
            </div>

            {newIng && (
              <div className="border border-emerald-500/30 rounded-2xl p-3 space-y-2">
                <input placeholder="নাম, যেমন: Chicken" value={newIng.name} onChange={(e) => setNewIng({ ...newIng, name: e.target.value })} className={inputClass} />
                <div className="flex gap-2">
                  <select value={newIng.baseUnit} onChange={(e) => setNewIng({ ...newIng, baseUnit: e.target.value })} className={inputClass}>
                    <option value="GM">গ্রাম (GM)</option>
                    <option value="ML">মিলিলিটার (ML)</option>
                    <option value="PCS">পিস (PCS)</option>
                  </select>
                  <input type="number" min="0" placeholder="এখন stock কত" value={newIng.stockQty} onChange={(e) => setNewIng({ ...newIng, stockQty: e.target.value })} className={inputClass} />
                  <button type="button" disabled={busy} onClick={addIngredient} className="bg-emerald-600 text-white px-4 rounded-xl text-sm font-bold disabled:opacity-50">যোগ</button>
                </div>
              </div>
            )}
          </>
        )}

        <button type="button" disabled={busy || loading || loadFailed} onClick={save}
          className="w-full bg-orange-600 hover:bg-orange-500 text-white py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-50">
          <Check size={16} /> {busy ? 'অপেক্ষা করুন...' : 'রেসিপি সংরক্ষণ করুন'}
        </button>
      </div>
    </div>
  );
};

export default AddRecipeModal;