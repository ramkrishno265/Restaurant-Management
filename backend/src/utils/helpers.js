const fail = (status, message) => Object.assign(new Error(message), { status });

const handle = (fn) => async (req, res) => {
  try {
    const restaurantId = req.user?.restaurantId;
    if (!restaurantId) throw fail(403, "Restaurant পাওয়া যায়নি");
    await fn(req, res, restaurantId);
  } catch (e) {
    if (e.code === "P2002") return res.status(409).json({ message: "এই নাম বা item আগেই আছে" });
    if (e.code === "P2003") return res.status(409).json({ message: "অন্য জায়গায় ব্যবহার হচ্ছে, delete করা যাবে না" });
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({ message: e.status ? e.message : "Server error" });
  }
};

// সব id এই restaurant-এর কিনা
async function assertOwned(model, ids, restaurantId) {
  const unique = [...new Set(ids)];
  const count = await model.count({ where: { id: { in: unique }, restaurantId } });
  if (count !== unique.length) throw fail(404, "ভুল id দেওয়া হয়েছে");
}

module.exports = { fail, handle, assertOwned };