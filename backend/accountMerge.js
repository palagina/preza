// Brings over what the same Google account has on other installations, so a new device
// restores Pro and doesn't get a fresh free allowance. Returns true when Pro was restored.
export async function mergeAccountIntoInstallation(usersCollection, installationId, googleSub) {
  const current = await usersCollection.findOne({ installationId });
  const others = await usersCollection.find({ googleSub, installationId: { $ne: installationId } }).toArray();
  if (!current || others.length === 0) return false;

  const all = [current, ...others];
  const activeSource = current.subscriptionStatus === 'active' ? null : others.find((o) => o.subscriptionStatus === 'active');
  const primary = activeSource || all.reduce((a, b) => ((b.lifetimeGenerations || 0) > (a.lifetimeGenerations || 0) ? b : a));

  const set = {
    lifetimeGenerations: Math.max(...all.map((u) => u.lifetimeGenerations || 0)),
    monthlyUsed: primary.monthlyUsed || 0,
    extraQuota: all.reduce((sum, u) => sum + (u.extraQuota || 0), 0),
  };
  if (primary.lastMonthlyReset) set.lastMonthlyReset = primary.lastMonthlyReset;

  if (activeSource) {
    for (const key of ['subscriptionStatus', 'plan', 'currentPeriodEnd', 'dodoSubscriptionId', 'dodoCustomerId']) {
      if (activeSource[key] !== undefined) set[key] = activeSource[key];
    }
  }
  await usersCollection.updateOne({ installationId }, { $set: set });

  // The subscription and extra balance live on one installation at a time.
  const otherIds = others.map((o) => o.installationId);
  await usersCollection.updateMany({ installationId: { $in: otherIds } }, { $set: { extraQuota: 0 } });
  if (activeSource) {
    await usersCollection.updateOne(
      { installationId: activeSource.installationId },
      { $set: { subscriptionStatus: 'none', movedToInstallationId: installationId }, $unset: { dodoSubscriptionId: '' } }
    );
  }
  return Boolean(activeSource);
}
